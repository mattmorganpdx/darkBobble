// The names of the music, and whose each is.
import { chapel } from './areas/chapel';
import { COMMON_TRACKS, type AreaSound, type FoeCues, type Mood, type Track } from './types';

const SOUNDS: Record<string, AreaSound> = {};
const BOSS = '-boss';

/** Every track of every loaded area, and the common ones. */
export const TRACKS: Track[] = [...COMMON_TRACKS];
/** Every enemy with sounds of its own, from whichever loaded area. */
export const FOE_CUES: Record<string, FoeCues> = {};

/** Adds what an area sounds like, by theme id. `src/areas` does it for each area but the Chapel. */
export function enlistSound(id: string, sound: AreaSound): void {
  SOUNDS[id] = sound;
  TRACKS.push(trackOf(id, 'explore'), trackOf(id, 'boss'));
  Object.assign(FOE_CUES, sound.foes);
}

/** An area with no music of its own, or that is not loaded, has the Chapel's. */
export const trackOf = (area: string, mood: Mood): Track => `${Object.hasOwn(SOUNDS, area) ? area : 'chapel'}${mood === 'boss' ? BOSS : ''}`;
export const moodOf = (track: Track): Mood => (track.endsWith(BOSS) ? 'boss' : 'explore');
export function soundOf(track: Track): AreaSound {
  const area = moodOf(track) === 'boss' ? track.slice(0, -BOSS.length) : track;
  return Object.hasOwn(SOUNDS, area) ? SOUNDS[area] : chapel;
}
export const cuesOf = (def: string | undefined): FoeCues | undefined => (def !== undefined && Object.hasOwn(FOE_CUES, def) ? FOE_CUES[def] : undefined);

enlistSound('chapel', chapel);
