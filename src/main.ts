import { demoChamber } from './data/demo';
import { attachInput } from './input/input';
import { Renderer } from './render/renderer';
import { battle } from './sim/battle';
import { DEFAULT_LOADOUT, DEFAULT_PHIALS } from './sim/tuning';
import type { BattleState, Command } from './sim/types';

/** A shot released this close to the end of playback, in seconds, is fired when playback ends rather than lost. */
const RELEASE_GRACE = 0.3;
/** Longest step the renderer is given, so a tab that was asleep does not jump. */
const MAX_FRAME = 1 / 20;

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ui = document.getElementById('ui') as HTMLElement;
// Dev only: the Gloam's art on a stage of its own. It never resolves, so the game below does not start.
if (import.meta.env.DEV && new URLSearchParams(location.search).get('demo') === 'combat') await (await import('./render/demo/combat')).run(canvas, ui);
// Says the outcome to screen readers, and stops the loading text, which shows while #ui is empty.
const status = document.createElement('div');
status.setAttribute('role', 'status');
status.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)';
ui.append(status);

const asked = Number(new URLSearchParams(location.search).get('seed') ?? NaN);
let seed = Number.isFinite(asked) ? Math.trunc(asked) : Math.floor(Math.random() * 1e6);

const renderer = new Renderer(canvas);
let state: BattleState;
let aim: number | null = null;
let pending: { angle: number; wait: number } | null = null;

function begin(): void {
  const chamber = demoChamber(seed);
  state = battle.start(chamber, DEFAULT_LOADOUT, { health: DEFAULT_LOADOUT.maxHealth, phials: DEFAULT_PHIALS, curse: 0 }, seed);
  pending = null;
  renderer.load(state, chamber.name);
  status.textContent = `${chamber.name}. Free them all.`;
  describe();
}

function act(command: Command): boolean {
  if (renderer.busy) return false;
  const events = battle.act(state, command);
  renderer.play(events);
  const end = events.find((e) => e.kind === 'end');
  if (end) status.textContent = `${end.phase === 'won' ? 'Vigil kept' : 'The light fails'}. ${state.player.motes} motes gathered.`;
  describe();
  return events.length > 0;
}

const input = attachInput(canvas, renderer, {
  aim(angle) {
    aim = angle;
  },
  fire(angle) {
    if (!act({ kind: 'fire', angle })) pending = { angle, wait: RELEASE_GRACE };
  },
  swap: () => void act({ kind: 'swap' }),
  phial: () => void act({ kind: 'phial' }),
  press() {
    if (state.phase === 'playing') return false;
    if (!renderer.busy) {
      seed++;
      begin();
    }
    return true;
  },
});

/** What scripts see on #ui. It follows the screen, not the sim: `won` means the banner is up. */
function describe(): void {
  const busy = String(renderer.busy);
  if (ui.dataset.busy !== busy) ui.dataset.busy = busy;
  const phase = renderer.busy ? 'playing' : state.phase;
  if (ui.dataset.phase !== phase) ui.dataset.phase = phase;
}

let last = performance.now();
function frame(now: number): void {
  const dt = Math.min(MAX_FRAME, Math.max(0, (now - last) / 1000));
  last = now;
  input.update(dt);
  if (pending) {
    const { angle } = pending;
    pending.wait -= dt;
    if (!renderer.busy) {
      pending = null;
      act({ kind: 'fire', angle });
    } else if (pending.wait <= 0) pending = null;
  }
  renderer.setAim(aim, aim === null || renderer.busy ? null : battle.trace(state, aim));
  renderer.frame(dt);
  describe();
  requestAnimationFrame(frame);
}

addEventListener('resize', () => renderer.resize());
begin();
requestAnimationFrame(frame);

if (import.meta.env.DEV) {
  Object.assign(window, {
    __vigil: {
      get state() {
        return state;
      },
      act,
    },
  });
}
