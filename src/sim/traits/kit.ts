// What most traits need: changing the board so that the screen follows, and remembering things from turn to turn.
import { place } from '../grid';
import type { Turn } from '../turn';
import type { Cell, CellRef, Enemy } from '../types';
import type { TraitId } from './index';

/** Says that a trait is at work, and changes cells of the board. Whatever that leaves hanging from nothing falls before the next shot. */
export function work(turn: Turn, enemy: Enemy, trait: TraitId, cells: Array<{ at: CellRef; cell: Cell | null }> = []): void {
  const { state, events } = turn;
  for (const { at, cell } of cells) {
    if (cell) place(state.rows, at, { ...cell });
    else if (state.rows[at.row]) state.rows[at.row][at.col] = null;
  }
  if (cells.length > 0) turn.stirred = true;
  events.push({ kind: 'trait', enemy: enemy.id, trait, cells });
}

/** 0 until something is kept under this name. */
export const recall = (enemy: Enemy, name: string): number => enemy.memory?.[name] ?? 0;
export function remember(enemy: Enemy, name: string, value: number): void {
  enemy.memory = { ...enemy.memory, [name]: value };
}

/** Puts up the shield its def names, or puts it up again. */
export function raiseShield({ events }: Turn, enemy: Enemy): void {
  if (enemy.shielded) return;
  enemy.shielded = true;
  events.push({ kind: 'shield', enemy: enemy.id, up: true });
}
