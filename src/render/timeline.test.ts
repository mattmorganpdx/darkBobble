import { describe, expect, it } from 'vitest';
import { Timeline } from './timeline';

describe('Timeline', () => {
  it('runs what is due in time order, and equal times in the order they were queued', () => {
    const time = new Timeline();
    const ran: string[] = [];
    time.at(0.3, () => ran.push('c'));
    time.at(0.1, () => ran.push('a'));
    time.at(0.1, () => ran.push('b'));
    time.at(0.9, () => ran.push('later'));
    time.advance(0.5);
    expect(ran).toEqual(['a', 'b', 'c']);
  });
  it('waits through a hold without losing anything', () => {
    const time = new Timeline();
    let ran = false;
    time.at(0.1, () => (ran = true));
    time.busyUntil(0.1);
    time.hold(0.08);
    expect(time.advance(0.05)).toBe(0);
    time.advance(0.08);
    expect(ran).toBe(false);
    expect(time.busy).toBe(true);
    time.advance(0.06);
    expect(ran).toBe(true);
    expect(time.busy).toBe(false);
  });
});
