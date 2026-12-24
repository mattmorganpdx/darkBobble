import { describe, expect, it } from 'vitest';
import { Pool, type Mortal } from './pool';

interface Dot extends Mortal {
  name: string;
}
const dots = (cap: number) => {
  const pool = new Pool<Dot>(cap, () => ({ age: 0, life: 0, name: '' }));
  const add = (name: string, life: number, delay = 0): void => void (pool.take(life, delay).name = name);
  const names = (): string[] => {
    const out: string[] = [];
    pool.each((d) => out.push(d.name));
    return out.sort();
  };
  return { pool, add, names };
};

describe('Pool', () => {
  it('drops what is over and keeps the rest', () => {
    const { pool, add, names } = dots(8);
    add('a', 0.1);
    add('b', 1);
    add('c', 0.1);
    pool.update(0.5);
    expect(names()).toEqual(['b']);
  });
  it('never holds more than its cap, and gives up the oldest first', () => {
    const { pool, add, names } = dots(3);
    for (const n of ['a', 'b', 'c', 'd', 'e']) add(n, 1);
    expect(pool.size).toBe(3);
    expect(names()).toEqual(['c', 'd', 'e']);
  });
  it('does not move what has not started', () => {
    const { pool, add } = dots(4);
    add('late', 1, 0.5);
    const moved: string[] = [];
    pool.update(0.2, (d) => moved.push(d.name));
    expect(moved).toEqual([]);
    pool.update(0.4, (d) => moved.push(d.name));
    expect(moved).toEqual(['late']);
  });
});
