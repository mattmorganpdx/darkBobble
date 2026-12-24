// The names of the music, and whose each is.
import { chapel } from './areas/chapel';
import * as registry from './areas/registry';
import { COMMON_TRACKS, type AreaSound, type FoeCues, type Mood, type Track } from './types';

const SOUNDS: Record<string, AreaSound> = registry;
const BOSS = '-boss';

/** An area with no music of its own has the Chapel's. */
export const trackOf = (area: string, mood: Mood): Track => `${Object.hasOwn(SOUNDS, area) ? area : 'chapel'}${mood === 'boss' ? BOSS : ''}`;
export const moodOf = (track: Track): Mood => (track.endsWith(BOSS) ? 'boss' : 'explore');
export function soundOf(track: Track): AreaSound {
  const area = moodOf(track) === 'boss' ? track.slice(0, -BOSS.length) : track;
  return Object.hasOwn(SOUNDS, area) ? SOUNDS[area] : chapel;
}

/** Every track there is. */
export const TRACKS: Track[] = [...COMMON_TRACKS, ...Object.keys(SOUNDS).flatMap((area) => [trackOf(area, 'explore'), trackOf(area, 'boss')])];

/** Every enemy with sounds of its own, from whichever area. */
export const FOE_CUES: Record<string, FoeCues> = Object.assign({}, ...Object.values(SOUNDS).map((sound) => sound.foes ?? {}));
export const cuesOf = (def: string | undefined): FoeCues | undefined => (def !== undefined && Object.hasOwn(FOE_CUES, def) ? FOE_CUES[def] : undefined);
