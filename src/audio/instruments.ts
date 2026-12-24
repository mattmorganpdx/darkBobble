// How each voice sounds. A voice builds a few nodes that end by themselves; `Rig` places and mixes them.

import { midiToHz } from './pitch';
import type { Note } from './types';

/** Exponential ramps cannot reach zero. */
const SILENT = 0.0001;
/** Partials above this are only hiss on a phone. */
const TOP_HZ = 9000;

/** Small seeded noise, so that every run sounds, and measures, the same. */
function noiseSource(seed: number): () => number {
  let s = seed;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 2 ** 31 - 1;
  };
}

/** The impulse of a stone hall: a short wait for the far wall, then a tail that loses its brightness as it dies. */
export function hallImpulse(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const { sampleRate } = ctx;
  const buffer = ctx.createBuffer(2, Math.ceil(seconds * sampleRate), sampleRate);
  const wait = Math.round(0.018 * sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    const rand = noiseSource(0xabcd + ch * 77);
    let low = 0;
    for (let i = wait; i < data.length; i++) {
      const t = (i - wait) / (data.length - wait);
      low += (rand() - low) * (0.6 * (1 - t) ** 2 + 0.05);
      data[i] = low * Math.exp(-6 * t) * (1 - t);
    }
  }
  return buffer;
}

type Partial = readonly [ratio: number, gain: number, length: number];
const GLASS: readonly Partial[] = [[1, 1, 1], [2.756, 0.3, 0.45], [5.404, 0.14, 0.2], [8.933, 0.06, 0.1]];
const TICK: readonly Partial[] = [[1, 0.7, 1], [2.32, 0.4, 0.6]];
/** Hum, prime, tierce, quint, nominal and up. */
const BELL: readonly Partial[] = [[0.5, 0.45, 1], [1, 1, 0.8], [1.189, 0.3, 0.6], [1.5, 0.22, 0.5], [2, 0.5, 0.5], [2.52, 0.2, 0.3], [3.01, 0.14, 0.22], [4.2, 0.07, 0.12]];
const CRACKED: readonly Partial[] = [[0.5, 0.4, 0.7], [1, 0.8, 1], [1.045, 0.7, 0.8], [1.41, 0.45, 0.45], [2.13, 0.45, 0.35], [2.94, 0.3, 0.2], [4.31, 0.15, 0.1]];

const ANVIL: readonly Partial[] = [[1, 0.6, 0.6], [2.41, 0.8, 1], [3.9, 0.6, 0.7], [5.6, 0.4, 0.4], [7.3, 0.25, 0.2]];

/** Where a sung vowel, between "oh" and "ah", is loud: centre Hz, width, gain. */
const FORMANTS = [[520, 170, 1], [950, 190, 0.6], [2600, 350, 0.1]] as const;

export interface Sound {
  out: AudioNode;
  sources: AudioScheduledSourceNode[];
}

export class Instruments {
  private readonly noise: AudioBuffer;
  private readonly vowels = new Map<number, PeriodicWave>();
  private readonly droneWave: PeriodicWave;

  constructor(private readonly ctx: BaseAudioContext) {
    this.noise = ctx.createBuffer(1, 2 * ctx.sampleRate, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    const rand = noiseSource(0x5eed);
    for (let i = 0; i < data.length; i++) data[i] = rand();
    // Strong overtones, or a phone's speaker would have nothing of it to play.
    this.droneWave = this.wave(14, (n) => 1 / n ** 0.85);
  }

  /** Builds the note to start at `t`. Peak level is about `note.gain`. */
  play(note: Note, t: number): Sound {
    return this[note.voice](note, t);
  }

  private wave(harmonics: number, gainOf: (n: number) => number): PeriodicWave {
    const imag = new Float32Array(harmonics + 1);
    for (let n = 1; n <= harmonics; n++) imag[n] = gainOf(n);
    return this.ctx.createPeriodicWave(new Float32Array(harmonics + 1), imag);
  }

  private osc(shape: OscillatorType | PeriodicWave, midi: number, t: number, end: number, to: AudioNode, slideTo?: number): OscillatorNode {
    const o = this.ctx.createOscillator();
    if (shape instanceof PeriodicWave) o.setPeriodicWave(shape);
    else o.type = shape as OscillatorType;
    o.frequency.setValueAtTime(midiToHz(midi), t);
    if (slideTo !== undefined) o.frequency.exponentialRampToValueAtTime(midiToHz(slideTo), end);
    o.connect(to);
    o.start(t);
    o.stop(end);
    return o;
  }

  private hiss(t: number, end: number, to: AudioNode, rate = 1): AudioBufferSourceNode {
    const source = this.ctx.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    source.playbackRate.value = rate;
    source.connect(to);
    // From somewhere else each time, so that repeats do not sound stamped out.
    source.start(t, (t * 7.3) % 2);
    source.stop(end);
    return source;
  }

  private filter(type: BiquadFilterType, midi: number, q: number): BiquadFilterNode {
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = midiToHz(midi);
    f.Q.value = q;
    return f;
  }

  private gain(value = 1): GainNode {
    const g = this.ctx.createGain();
    g.gain.value = value;
    return g;
  }

  /** Quick attack, exponential decay to silence at `end`. */
  private struck(t: number, peak: number, end: number, attack = 0.002): GainNode {
    const g = this.gain(0);
    g.gain.setValueAtTime(SILENT, t);
    g.gain.exponentialRampToValueAtTime(Math.max(SILENT, peak), t + attack);
    g.gain.exponentialRampToValueAtTime(SILENT, end);
    return g;
  }

  /** Swells, holds, and is gone at `end`. */
  private swell(t: number, peak: number, end: number, attack: number, release: number): GainNode {
    const g = this.gain(0);
    const up = Math.min(attack, (end - t) / 2);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + up);
    g.gain.setValueAtTime(peak, Math.max(t + up, end - release));
    g.gain.linearRampToValueAtTime(0, end);
    return g;
  }

  private partials(note: Note, t: number, table: readonly Partial[], attack: number): Sound {
    const out = this.gain();
    const hz = midiToHz(note.midi);
    const total = table.reduce((sum, [, gain]) => sum + gain, 0);
    const sources = table
      .filter(([ratio]) => hz * ratio < TOP_HZ)
      .map(([ratio, gain, length]) => {
        const end = t + note.length * length;
        const env = this.struck(t, (note.gain * gain) / total ** 0.5, end, attack);
        env.connect(out);
        return this.osc('sine', note.midi + 12 * Math.log2(ratio), t, end, env);
      });
    return { out, sources };
  }

  private glass(note: Note, t: number): Sound {
    const sound = this.partials(note, t, GLASS, 0.002);
    this.click(sound, t, note.gain * 0.3, 111);
    return sound;
  }

  private bell(note: Note, t: number): Sound {
    return this.partials(note, t, BELL, 0.004);
  }

  private cracked(note: Note, t: number): Sound {
    const sound = this.partials(note, t, CRACKED, 0.002);
    const rasp = this.struck(t, note.gain * 0.7, t + 0.14);
    const band = this.filter('bandpass', 91, 1.5);
    band.connect(rasp).connect(sound.out);
    sound.sources.push(this.hiss(t, t + 0.14, band));
    return sound;
  }

  /** Iron on iron: hardly any note, and a hard edge. */
  private anvil(note: Note, t: number): Sound {
    const sound = this.partials(note, t, ANVIL, 0.001);
    this.click(sound, t, note.gain * 0.5, 98);
    return sound;
  }

  /** Two small hard things meeting. */
  private tick(note: Note, t: number): Sound {
    const sound = this.partials(note, t, TICK, 0.001);
    this.click(sound, t, note.gain * 0.6, note.midi + 14);
    return sound;
  }

  /** The instant of contact. */
  private click({ out, sources }: Sound, t: number, gain: number, midi: number): void {
    const end = t + 0.018;
    const env = this.struck(t, gain, end, 0.001);
    const band = this.filter('bandpass', midi, 1);
    band.connect(env).connect(out);
    sources.push(this.hiss(t, end, band));
  }

  private mote(note: Note, t: number): Sound {
    const out = this.struck(t, note.gain, t + note.length, 0.004);
    return { out, sources: [this.osc('sine', note.midi, t, t + note.length, out)] };
  }

  /** A blow: a low tone that falls at once, and the knock and scuff above it, which are the parts a phone can play. */
  private thud(note: Note, t: number): Sound {
    const end = t + note.length;
    const out = this.gain();
    const drop = Math.min(0.12, note.length * 0.5);
    const body = this.struck(t, note.gain * 0.8, end, 0.004);
    body.connect(out);
    const low = this.osc('sine', note.midi, t, end, body);
    const knock = this.struck(t, note.gain * 0.6, t + note.length * 0.6, 0.003);
    knock.connect(out);
    low.frequency.exponentialRampToValueAtTime(midiToHz(note.to ?? note.midi - 12), t + drop);
    const mid = this.osc('triangle', note.midi + 26, t, t + note.length * 0.6, knock);
    mid.frequency.exponentialRampToValueAtTime(midiToHz(note.midi + 17), t + drop);
    const scuffEnd = t + Math.min(0.12, note.length * 0.6);
    const scuff = this.struck(t, note.gain * 0.9, scuffEnd, 0.003);
    const dull = this.filter('lowpass', 72, 0.7);
    dull.connect(scuff).connect(out);
    return { out, sources: [low, mid, this.hiss(t, scuffEnd, dull)] };
  }

  /** Air: a band of noise that moves. */
  private whoosh(note: Note, t: number): Sound {
    const end = t + note.length;
    // The band lets through a small part of the noise, so it is made up here.
    const out = this.swell(t, note.gain * 1.6, end, note.length * 0.3, note.length * 0.6);
    const band = this.filter('bandpass', note.midi, 1.4);
    band.frequency.setValueAtTime(midiToHz(note.midi), t);
    band.frequency.exponentialRampToValueAtTime(midiToHz(note.to ?? note.midi), end);
    band.connect(out);
    return { out, sources: [this.hiss(t, end, band)] };
  }

  /** Leather and cord taking the strain: a slow saw, each tooth of it a slip, heard through a hollow. */
  private creak(note: Note, t: number): Sound {
    const end = t + note.length;
    const out = this.swell(t, note.gain * 1.5, end, 0.01, note.length * 0.5);
    const hollow = this.filter('bandpass', 82, 4);
    hollow.connect(out);
    return { out, sources: [this.osc('sawtooth', note.midi - 12, t, end, hollow, (note.to ?? note.midi) - 12)] };
  }

  /** Noise whose loudness is itself noise, `rate` changes a second: gravel when slow, crackle when quick. */
  private rough(note: Note, t: number, out: GainNode, band: BiquadFilterNode, rate: number): Sound {
    const end = t + note.length;
    band.frequency.setValueAtTime(midiToHz(note.midi), t);
    band.frequency.exponentialRampToValueAtTime(midiToHz(note.to ?? note.midi), end);
    const grit = this.gain(0.5);
    const depth = this.gain(0.9);
    band.connect(grit).connect(out);
    depth.connect(grit.gain);
    return { out, sources: [this.hiss(t, end, band), this.hiss(t, end, depth, rate / this.ctx.sampleRate)] };
  }

  /** Stone dragged over stone. */
  private grind(note: Note, t: number): Sound {
    const out = this.swell(t, note.gain * 2, t + note.length, 0.06, note.length * 0.4);
    return this.rough(note, t, out, this.filter('bandpass', note.midi, 0.9), 55);
  }

  private flame(note: Note, t: number): Sound {
    const out = this.struck(t, note.gain * 1.4, t + note.length, 0.07);
    return this.rough(note, t, out, this.filter('bandpass', note.midi, 0.6), 24);
  }

  private bubble(note: Note, t: number): Sound {
    const end = t + note.length;
    const out = this.swell(t, note.gain, end, 0.015, note.length * 0.6);
    return { out, sources: [this.osc('sine', note.midi, t, end, out, note.to), this.osc('sine', note.midi + 12, t, end, this.into(out, 0.3), (note.to ?? note.midi) + 12)] };
  }

  /** Two voices a little apart, wavering. The vowel is in the waveform, which costs far less than filtering for it. */
  private choir(note: Note, t: number): Sound {
    const end = t + note.length;
    const out = this.swell(t, note.gain * 0.75, end, Math.min(1.8, note.length * 0.35), Math.min(2.2, note.length * 0.45));
    const vowel = this.vowel(note.midi);
    const voices = this.pair(vowel, note, t, out, 7);
    const depth = this.gain(9);
    // No two notes waver together.
    const waver = this.osc('sine', 0, t, end, depth);
    waver.frequency.setValueAtTime(4.6 + ((note.midi * 7) % 10) / 12, t);
    for (const o of voices) depth.connect(o.detune);
    return { out, sources: [...voices, waver] };
  }

  private vowel(midi: number): PeriodicWave {
    let wave = this.vowels.get(midi);
    if (!wave) {
      const hz = midiToHz(midi);
      wave = this.wave(Math.max(2, Math.min(32, Math.floor(4000 / hz))), (n) => {
        const f = n * hz;
        const sung = FORMANTS.reduce((sum, [centre, width, gain]) => sum + gain * Math.exp(-(((f - centre) / width) ** 2)), 0);
        return (0.12 + sung) / n ** 0.4;
      });
      this.vowels.set(midi, wave);
    }
    return wave;
  }

  private warm(note: Note, t: number): Sound {
    const end = t + note.length;
    const out = this.swell(t, note.gain, end, Math.min(0.9, note.length * 0.3), Math.min(1.6, note.length * 0.6));
    const lid = this.filter('lowpass', Math.max(76, note.midi + 19), 0.5);
    lid.connect(out);
    return { out, sources: [...this.pair('triangle', note, t, lid, 5), this.osc('sawtooth', note.midi, t, end, this.into(lid, 0.12))] };
  }

  private drone(note: Note, t: number): Sound {
    const end = t + note.length;
    const out = this.swell(t, note.gain, end, 2.5, 2.5);
    const lid = this.filter('lowpass', 69, 0.6);
    lid.connect(out);
    return { out, sources: this.pair(this.droneWave, note, t, lid, 4) };
  }

  private pluck(note: Note, t: number): Sound {
    const end = t + note.length;
    const out = this.struck(t, note.gain, end, 0.004);
    const lid = this.filter('lowpass', note.midi + 30, 0.6);
    lid.frequency.setValueAtTime(midiToHz(note.midi + 34), t);
    lid.frequency.exponentialRampToValueAtTime(midiToHz(note.midi + 12), t + note.length * 0.4);
    lid.connect(out);
    return { out, sources: [this.osc('triangle', note.midi, t, end, lid), this.osc('sawtooth', note.midi, t, end, this.into(lid, 0.18))] };
  }

  /** A short bow on a low string. */
  private stroke(note: Note, t: number): Sound {
    const end = t + note.length;
    const out = this.swell(t, note.gain, end, 0.025, note.length * 0.7);
    const lid = this.filter('lowpass', 81, 0.8);
    lid.connect(out);
    return { out, sources: this.pair('sawtooth', note, t, lid, 8) };
  }

  /** The same tone twice, `cents` either side of true. One is softer, so that they waver against each other and never cancel out. */
  private pair(shape: OscillatorType | PeriodicWave, note: Note, t: number, to: AudioNode, cents: number): OscillatorNode[] {
    return [[-cents, 0.68], [cents, 0.32]].map(([detune, level]) => {
      const o = this.osc(shape, note.midi, t, t + note.length, this.into(to, level), note.to);
      o.detune.value = detune;
      return o;
    });
  }

  private into(to: AudioNode, level: number): GainNode {
    const g = this.gain(level);
    g.connect(to);
    return g;
  }
}
