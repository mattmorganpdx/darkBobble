import { Instruments, hallImpulse } from './instruments';
import { gainOf } from './levels';
import { MIX } from './tuning';
import type { Duck, Levels, Note } from './types';

/** A way into the mix: straight, and by way of the hall. */
export interface Bus {
  dry: GainNode;
  wet: GainNode;
}

/** A note that has been scheduled. */
export interface Playing {
  end: number;
  /** Fades it out within `fade` seconds from `t`, whether or not it has begun. */
  stop(t: number, fade: number): void;
}

const HALL_SECONDS = 2.6;
const HALL_LEVEL = 0.9;
/** Seconds for a level to settle, so that a slider does not click. */
const SETTLE = 0.03;

/**
 * What the ceiling lets through: untouched up to `KNEE`, then bent so that nothing reaches full scale.
 * The compressor before it holds the level; this is only for the first instant, before that has reacted.
 */
const KNEE = 0.7;
function ceilingCurve(): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(2049);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / (curve.length - 1)) * 2 - 1;
    const over = Math.max(0, Math.abs(x) - KNEE);
    const room = 0.96 - KNEE;
    curve[i] = Math.sign(x) * (Math.min(Math.abs(x), KNEE) + room * Math.tanh(over / room));
  }
  return curve;
}

/** The sound graph. Works on a live context and on an offline one. */
export class Rig {
  readonly music: Bus;
  readonly sfx: Bus;
  /** Effects that nothing pushes down. */
  readonly banner: Bus;
  private readonly instruments: Instruments;
  private readonly master: GainNode;
  /** What music and effects go through on their way to the mix, dry and wet. */
  private readonly under: GainNode[];

  constructor(
    readonly ctx: BaseAudioContext,
    levels: Levels,
    /** Only for measuring how close the mix comes to the ceiling. */
    { ceiling = true } = {},
  ) {
    this.instruments = new Instruments(ctx);

    this.master = ctx.createGain();
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.knee.value = 8;
    limiter.ratio.value = 10;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.18;
    // Browsers make up for the compression by themselves, about 7 dB at these settings: taken off again here.
    const trim = ctx.createGain();
    trim.gain.value = 0.5;
    this.master.connect(limiter).connect(trim);
    if (ceiling) {
      const shaper = ctx.createWaveShaper();
      shaper.curve = ceilingCurve();
      trim.connect(shaper).connect(ctx.destination);
    } else trim.connect(ctx.destination);

    const hall = ctx.createConvolver();
    hall.buffer = hallImpulse(ctx, HALL_SECONDS);
    const back = ctx.createGain();
    back.gain.value = HALL_LEVEL;
    hall.connect(back).connect(this.master);

    const dryUnder = ctx.createGain();
    const wetUnder = ctx.createGain();
    dryUnder.connect(this.master);
    wetUnder.connect(hall);
    this.under = [dryUnder, wetUnder];

    this.music = this.bus(dryUnder, wetUnder);
    this.sfx = this.bus(dryUnder, wetUnder);
    this.banner = this.bus(this.master, hall);
    this.each(levels, (param, value) => param.setValueAtTime(value, 0));
  }

  /** A way in that leads into another, or into the mix itself. */
  bus(dry: AudioNode, wet: AudioNode): Bus {
    const made = { dry: this.ctx.createGain(), wet: this.ctx.createGain() };
    made.dry.connect(dry);
    made.wet.connect(wet);
    return made;
  }

  setLevels(levels: Levels): void {
    this.each(levels, (param, value) => param.setTargetAtTime(value, this.ctx.currentTime, SETTLE));
  }

  private each(levels: Levels, set: (param: AudioParam, value: number) => void): void {
    set(this.master.gain, gainOf(levels.master));
    for (const [bus, gain] of [[this.music, MIX.music * gainOf(levels.music)], [this.sfx, MIX.sfx * gainOf(levels.sfx)], [this.banner, MIX.sfx * gainOf(levels.sfx)]] as const) {
      set(bus.dry.gain, gain);
      set(bus.wet.gain, gain);
    }
  }

  /** Pushes music and effects down from `t`, and lets them back up. */
  duck(t: number, { depth, hold, release }: Duck): void {
    for (const { gain } of this.under) {
      gain.cancelScheduledValues(t);
      gain.setTargetAtTime(depth, t, 0.04);
      gain.setTargetAtTime(1, t + hold, release / 3);
    }
  }

  play(note: Note, t: number, bus: Bus): Playing {
    const { ctx } = this;
    const { out, sources } = this.instruments.play(note, t);
    const exit = ctx.createGain();
    out.connect(exit);
    let placed: AudioNode = exit;
    if (note.pan) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = note.pan;
      placed = exit.connect(panner);
    }
    placed.connect(bus.dry);
    let send: GainNode | null = null;
    if (note.wet) {
      send = ctx.createGain();
      send.gain.value = note.wet;
      placed.connect(send).connect(bus.wet);
    }
    let sounding = sources.length;
    for (const source of sources) {
      source.onended = () => {
        if (--sounding > 0) return;
        placed.disconnect();
        send?.disconnect();
      };
    }
    return {
      end: t + note.length,
      stop: (at, fade) => {
        exit.gain.setValueAtTime(1, at);
        exit.gain.linearRampToValueAtTime(0, at + fade);
        for (const source of sources) source.stop(at + fade);
      },
    };
  }

  /** The tone behind an aim. `tension` is 0 straight up, 1 at the limit. */
  aimTone(t: number): { set(tension: number, t: number): void; stop(t: number): void } {
    const { ctx } = this;
    const level = ctx.createGain();
    level.gain.setValueAtTime(0, t);
    level.connect(this.sfx.dry);
    const send = ctx.createGain();
    send.gain.value = 0.3;
    level.connect(send).connect(this.sfx.wet);
    const lid = ctx.createBiquadFilter();
    lid.type = 'lowpass';
    lid.frequency.value = 900;
    lid.connect(level);
    const strings = [0, 1].map(() => {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(293.66, t);
      o.connect(lid);
      o.start(t);
      return o;
    });
    strings[0].onended = () => {
      level.disconnect();
      send.disconnect();
    };
    return {
      set(tension, at) {
        level.gain.setTargetAtTime(0.016 + 0.02 * tension, at, 0.12);
        // One string tightens against the other: the further over, the quicker they beat.
        strings[1].detune.setTargetAtTime(8 + 50 * tension, at, 0.06);
      },
      stop(at) {
        level.gain.cancelScheduledValues(at);
        level.gain.setTargetAtTime(0, at, 0.04);
        for (const o of strings) o.stop(at + 0.3);
      },
    };
  }
}
