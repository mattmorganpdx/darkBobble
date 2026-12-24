import { describe, expect, it } from 'vitest';
import { MOTIF } from './motif';
import { inMode } from './pitch';
import { createScore } from './score';
import { MUSIC_VOICES } from './tuning';
import { moodOf, soundOf, trackOf, TRACKS } from './tracks';
import type { Bar, Track } from './types';

const bars = (track: Track, seed: number, count: number): Bar[] => {
  const next = createScore(track, seed);
  return Array.from({ length: count }, next);
};

it('names a track for each area and mood, and the Chapel’s for one without', () => {
  expect(TRACKS).toEqual(expect.arrayContaining(['title', 'chapel', 'chapel-boss']));
  expect([trackOf('chapel', 'explore'), trackOf('chapel', 'boss'), trackOf('nowhere', 'boss'), trackOf('toString', 'explore')]).toEqual(['chapel', 'chapel-boss', 'chapel-boss', 'chapel']);
  expect(moodOf('chapel-boss')).toBe('boss');
  expect(soundOf('gone-boss')).toBe(soundOf('chapel'));
});

it('has the title’s tune in pieces on the way to the last boss, and all of it there', () => {
  const pitches = (track: Track, voice: string, gain: number, count: number) => bars(track, 5, count).map(({ notes }) => notes.filter((n) => n.voice === voice && n.gain === gain).map((n) => n.midi));
  const inBars = [0, 1, 2, 3].map((place) => MOTIF.flatMap(([bar, , midi]) => (bar === place ? [midi] : [])));
  const { scraps } = soundOf('throne').explore;
  const heard = pitches('throne', scraps!.voice, scraps!.gain, 40).filter((bar) => bar.length > 0);
  expect(heard.length).toBeGreaterThan(5);
  expect(heard.length).toBeLessThan(30);
  for (const bar of heard) expect(inBars).toContainEqual(bar);
  const { tunes } = soundOf('throne-boss').boss;
  expect(pitches('throne-boss', tunes!.voice, tunes!.gain, 4)).toEqual(inBars);
});

describe.each(TRACKS)('the %s score', (track) => {
  it('is the same for the same seed and not for another', () => {
    expect(bars(track, 7, 60)).toEqual(bars(track, 7, 60));
    expect(bars(track, 7, 60)).not.toEqual(bars(track, 8, 60));
  });

  it('stays in its mode, in its bar, and quiet', () => {
    for (let seed = 0; seed < 20; seed++) {
      for (const { seconds, notes } of bars(track, seed, 100)) {
        expect(seconds).toBeGreaterThan(1);
        for (const note of notes) {
          // A drum has no pitch to speak of.
          if (note.voice !== 'thud') expect(inMode(note.midi), `${note.voice} ${note.midi}`).toBe(true);
          expect(note.at).toBeGreaterThanOrEqual(0);
          expect(note.at).toBeLessThan(seconds);
          expect(note.length).toBeGreaterThan(0);
          expect(note.gain).toBeGreaterThan(0);
          expect(note.gain).toBeLessThanOrEqual(0.2);
        }
      }
    }
  });

  it('never has too many notes sounding', () => {
    for (let seed = 0; seed < 10; seed++) {
      const edges: Array<[time: number, change: number]> = [];
      let start = 0;
      for (const { seconds, notes } of bars(track, seed, 100)) {
        for (const note of notes) edges.push([start + note.at, 1], [start + note.at + note.length, -1]);
        start += seconds;
      }
      edges.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      let sounding = 0;
      let most = 0;
      for (const [, change] of edges) most = Math.max(most, (sounding += change));
      expect(most).toBeLessThanOrEqual(MUSIC_VOICES);
    }
  });

  it('does not come round again', () => {
    const written = bars(track, 3, 64).map((bar) => JSON.stringify(bar));
    for (const period of [4, 8, 16]) {
      const same = written.slice(16).filter((bar, i) => bar === written[i + 16 - period]).length;
      expect(same, `every ${period} bars`).toBeLessThan(40);
    }
  });
});
