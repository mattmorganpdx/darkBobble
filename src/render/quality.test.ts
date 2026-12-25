import { beforeEach, describe, expect, it } from 'vitest';
import { frameTook, Governor, LEVELS, qualityLevel, setQuality } from './quality';

const LOWEST = LEVELS.length - 1;
/** Feeds it so many seconds of frames, each as long as `cost` says for the level it is at. */
function run(governor: Governor, seconds: number, cost: (level: number) => number): void {
  for (let ms = 0; ms < seconds * 1000; ) {
    const gap = cost(governor.level);
    governor.feed(gap);
    ms += gap;
  }
}

describe('Governor', () => {
  let governor: Governor;
  beforeEach(() => void (governor = new Governor()));

  it('stays at its best while frames keep up, whatever the screen shows a second', () => {
    for (const gap of [8.3, 11.1, 16.7]) run(governor, 60, () => gap);
    expect(governor.level).toBe(0);
  });

  it('is not moved by a hitch, or by a page that was asleep', () => {
    run(governor, 30, () => 16.7);
    for (let i = 0; i < 8; i++) governor.feed(180);
    governor.feed(90_000);
    run(governor, 30, () => 16.7);
    expect(governor.level).toBe(0);
  });

  it('steps down within a few seconds of slow frames, and only as far as it must', () => {
    run(governor, 3, () => 33);
    expect(governor.level).toBe(0);
    run(governor, 3, (level) => (level === 0 ? 33 : 16.7));
    expect(governor.level).toBe(1);
    run(governor, 15, (level) => (level === 0 ? 33 : 16.7));
    expect(governor.level).toBe(1);
  });

  it('goes as low as there is if that still helps', () => {
    run(governor, 30, (level) => [80, 60, 40][level]);
    expect(governor.level).toBe(LOWEST);
  });

  it('comes back up once there is room, one step at a time', () => {
    governor.level = LOWEST;
    run(governor, 25, () => 16.7);
    expect(governor.level).toBe(LOWEST - 1);
    run(governor, 60, () => 16.7);
    expect(governor.level).toBe(0);
  });

  it('tries less and less often to come up to what it cannot hold', () => {
    const changes: number[] = [];
    let was = 0;
    for (let second = 0; second < 600; second++) {
      run(governor, 1, (level) => (level === 0 ? 33 : 16.7));
      if (governor.level !== was) changes.push(second);
      was = governor.level;
    }
    const tries = changes.filter((_, i) => i % 2 === 1);
    expect(tries.length).toBeLessThanOrEqual(5);
    expect(tries[2] - tries[1]).toBeGreaterThan(tries[1] - tries[0]);
  });

  it('looks its best again if fewer pixels buy nothing: a phone saving its battery shows thirty a second whatever it is given', () => {
    run(governor, 20, () => 33.3);
    expect(governor.level).toBe(0);
    run(governor, 120, () => 33.3);
    expect(governor.level).toBe(0);
  });
});

describe('setQuality', () => {
  it('stays where it is put, and goes by the frames again on auto', () => {
    setQuality('low');
    expect(qualityLevel()).toBe(LOWEST);
    for (let i = 0; i < 2000; i++) frameTook(16.7);
    expect(qualityLevel()).toBe(LOWEST);
    setQuality('auto');
    expect(qualityLevel()).toBe(0);
    for (let i = 0; i < 130; i++) frameTook(40);
    expect(qualityLevel()).toBe(1);
  });
});
