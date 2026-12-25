import { MAX_ANGLE } from '../sim/types';
import { BattleEar } from './battle-ear';
import { CuePlayer } from './cue-player';
import { heartbeat } from './heartbeat';
import { clampLevels } from './levels';
import { MusicPlayer } from './music-player';
import { Rig } from './rig';
import { DEFAULT_LEVELS, SHOT_SPEED } from './tuning';
import { moodOf, trackOf } from './tracks';
import type { AudioApi, Cue, Levels, Mood, Track } from './types';
import { uiCue } from './ui-cues';

export { DEFAULT_LEVELS } from './tuning';
export type { AudioApi, Levels, Mood, Track, UiCue } from './types';

export interface AudioOptions {
  /** How fast the renderer flies a shot, in orb diameters a second. The ticks of a bank shot are timed by it. */
  shotSpeed?: () => number;
}

const PUMP_MS = 100;
/** Seconds of music written ahead. Outlasts a slow frame or a timer that comes late. */
const AHEAD = 0.6;
/** Browsers take a moment to start after a gesture: what is asked for in that time is still played. */
const WAKE_MS = 600;

/** The game's sound, from the first gesture on. Without Web Audio, as in Node, every method does nothing. */
export function createAudio({ shotSpeed = () => SHOT_SPEED }: AudioOptions = {}): AudioApi {
  let ctx: AudioContext | null = null;
  let rig: Rig | null = null;
  let cues: CuePlayer | null = null;
  let player: MusicPlayer | null = null;
  let levels: Levels = DEFAULT_LEVELS;
  /** What should be playing, also before there is anything to play it with. */
  let track: Track | null = null;
  let hidden = false;
  let wokenAt = -Infinity;
  let aiming: ReturnType<Rig['aimTone']> | null = null;
  let aimedAt = 0;
  let danger = 0;
  const ear = new BattleEar();
  let nextBeat = 0;

  /** The rig, if a sound asked for now would be heard now. On a stopped clock they would pile up and all go off together. */
  const listening = (): Rig | null => (ctx && !hidden && (ctx.state === 'running' || performance.now() - wokenAt < WAKE_MS) ? rig : null);

  function play(cue: Cue | null): void {
    const live = cue && listening();
    if (!live) return;
    cues?.play(cue, live.ctx.currentTime);
  }

  function pump(): void {
    if (!ctx || ctx.state !== 'running' || hidden) return;
    const now = ctx.currentTime;
    player?.pump(now, AHEAD);
    const pulse = heartbeat(danger);
    if (pulse && now >= nextBeat) {
      nextBeat = now + pulse.interval;
      play(pulse.cue);
    }
  }

  function start(): void {
    if (typeof AudioContext === 'undefined') return;
    try {
      ctx = new AudioContext();
      rig = new Rig(ctx, levels);
    } catch (e) {
      // Some browsers allow only so many contexts. The game goes on without sound, and tries again at the next touch.
      console.info('No sound for now', e);
      void ctx?.close();
      ctx = null;
      return;
    }
    cues = new CuePlayer(rig);
    player = new MusicPlayer(rig, () => (Math.random() * 2 ** 32) | 0);
    player.play(track, ctx.currentTime);
    setInterval(pump, PUMP_MS);
  }

  /** Safari may refuse to resume outside a gesture: the next `unlock` does it then. */
  const wake = (): void => {
    if (!ctx || ctx.state === 'running') return;
    wokenAt = performance.now();
    ctx.resume().catch(() => {});
  };

  function stopAim(): void {
    if (ctx) aiming?.stop(ctx.currentTime);
    aiming = null;
  }

  return {
    unlock() {
      if (!ctx) start();
      hidden = false;
      wake();
    },
    battle(event, lands) {
      if (event.kind === 'shot') stopAim();
      play(ear.hear(event, { shotSpeed: shotSpeed(), boss: track !== null && moodOf(track) === 'boss', lands }));
    },
    ui(cue, plus) {
      play(uiCue(cue, plus));
    },
    setSling(shot) {
      ear.sling = shot;
    },
    setRites(costs) {
      ear.riteCosts = [...costs];
    },
    setFoes(defs) {
      ear.foes = new Map(defs.entries());
    },
    aim(angle) {
      if (angle === null) return stopAim();
      const live = listening();
      if (!live) return;
      const now = live.ctx.currentTime;
      const tension = Math.min(1, Math.abs(angle) / MAX_ANGLE);
      const fresh = !aiming;
      // A finger moves far more often than anybody can hear.
      if (!fresh && now - aimedAt < 0.05) return;
      aiming ??= live.aimTone(now);
      aiming.set(Number.isFinite(tension) ? tension : 0, now);
      aimedAt = now;
    },
    danger(level) {
      danger = level;
    },
    music(next: Track | null, mood?: Mood) {
      track = next !== null && mood ? trackOf(next, mood) : next;
      if (ctx) player?.play(track, ctx.currentTime);
    },
    setLevels(next) {
      levels = clampLevels(next, levels);
      rig?.setLevels(levels);
    },
    suspend() {
      hidden = true;
      stopAim();
      ctx?.suspend().catch(() => {});
    },
    resume() {
      hidden = false;
      wake();
    },
  };
}
