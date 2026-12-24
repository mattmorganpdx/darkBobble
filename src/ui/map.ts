// The area as a map: worn paths between places, and a card at the foot about the place that is chosen.
import { rngOf, seedFrom } from '../core/rng';
import { AREAS } from '../data/areas';
import { hasChamber, nodeOf, openEdges } from '../world/area';
import type { AreaDef, AreaNode, Edge, GameState, Travelled } from '../world/types';
import { flameArt, iconArt, MENU } from './art';
import { art, button, el } from './dom';
import { routeTo } from './route';
import type { Screen } from './shell';
import { vitals } from './vitals';
import { WANDERERS } from '../data/wanderers';
import { PACK } from './gear-art';
import { count, goalOf, KINDS, plural } from './words';

export interface MapActions {
  /** Walk to a Lantern or a cleared chamber. */
  travel(steps: Travelled[]): void;
  /** Walk to a chamber and go in. No steps means the one stood at. */
  enter(steps: Travelled[]): void;
  /** Sit down at the Lantern stood at. */
  sit(): void;
  /** Walk to a merchant or a smith and deal with them. No steps means the one stood at. */
  speak(steps: Travelled[]): void;
  /** Walk to a chamber where a locked chest lies, and use a key on it. */
  unlock(steps: Travelled[]): void;
  /** What is carried. */
  pack(): void;
  menu(): void;
}

/** Milliseconds for the flame to cross one path, and the longest it may take in all. */
const STEP = 420;
const WALK_MOST = 1100;
/** Kept clear around the places, in pixels: the icons are drawn about their points. */
const MARGIN = { x: 30, top: 34, bottom: 34 };

interface Spot {
  x: number;
  y: number;
}

const isDone = (game: GameState, node: AreaNode): boolean => game.cleared.includes(node.id);

/** What to have chosen when the map opens: an unlit Lantern underfoot, then the next chamber on, then here. */
function firstChoice(game: GameState, area: AreaDef): string {
  const here = nodeOf(area, game.at);
  if (here.kind === 'lantern' && !game.kindled.includes(here.id)) return here.id;
  if (hasChamber(here) && !isDone(game, here)) return here.id;
  const joined = openEdges(area, game.shortcuts).flatMap(([a, b]) => (a === here.id ? [b] : b === here.id ? [a] : []));
  const next = joined.map((id) => nodeOf(area, id)).filter((n) => hasChamber(n) && !isDone(game, n));
  return (next.find((n) => n.kind !== 'treasure') ?? next[0] ?? here).id;
}

const hasChest = (game: GameState, node: AreaNode): boolean => game.lockedChests.some((chest) => chest.area === game.area && chest.node === node.id);

function statusOf(game: GameState, node: AreaNode, reachable: boolean): string {
  const { remnant } = game;
  if (remnant?.area === game.area && remnant.node === node.id) return `Your remnant hangs here: ${count(remnant.motes)} motes.`;
  if (hasChest(game, node)) {
    const { keys } = game.character.inventory;
    return keys > 0 ? `A locked chest lies here. You carry ${plural(keys, 'key')}.` : 'A locked chest lies here. It needs a key.';
  }
  if (node.kind === 'lantern') return game.kindled.includes(node.id) ? 'Lit. It will hold until you come back.' : 'Cold. Nobody has tended it in years.';
  if (isDone(game, node)) return node.kind === 'boss' ? 'It is over. The stair below is choked with tallow: the way down is not yet open.' : 'Still, for now. It fills again when you rest.';
  if (!reachable) return 'No way there yet.';
  if (!hasChamber(node)) return WANDERERS[node.who].seen;
  return { chamber: 'The clot hangs low here.', elite: 'Something in this one has a name.', treasure: 'Off the path. Something was left behind.', boss: 'Wax has run under the door.' }[node.kind];
}

export class MapScreen implements Screen {
  readonly name = 'map';
  readonly cloth = true;
  readonly el = el('div', { class: 'screen map' });
  private readonly area: AreaDef;
  private readonly chart = el('div', { class: 'chart' });
  private readonly card = el('section', { class: 'card', 'aria-live': 'polite' });
  private readonly you = art(flameArt('you')) as HTMLElement;
  private readonly spots = new Map<string, HTMLButtonElement>();
  private chosen: string;
  private walking = false;
  private readonly watch = new ResizeObserver(() => this.draw());

  constructor(
    private readonly game: GameState,
    private readonly on: MapActions,
  ) {
    this.area = AREAS[game.area];
    this.chosen = firstChoice(game, this.area);
    this.el.append(
      el('header', { class: 'plate' }, el('div', { class: 'bar' }, el('h1', {}, this.area.name), button(art(PACK), on.pack, { id: 'pack' }), button(art(MENU), on.menu, { id: 'menu' })), vitals(game)),
      this.chart,
      this.card,
    );
    this.el.querySelector('[data-id=menu]')!.setAttribute('aria-label', 'Menu');
    this.el.querySelector('[data-id=pack]')!.setAttribute('aria-label', 'What you carry');
    this.watch.observe(this.chart);
    this.describe();
  }

  /** Moves the flame along a walk. Resolves when it arrives. */
  async walk(steps: Travelled[]): Promise<void> {
    if (steps.length === 0) return;
    this.walking = true;
    this.el.inert = true;
    const points = [steps[0].from, ...steps.map((s) => s.to.id)].map((id) => this.place(nodeOf(this.area, id)));
    const move = this.you.animate(
      points.map((p) => ({ left: `${p.x}px`, top: `${p.y}px` })),
      { duration: Math.min(WALK_MOST, STEP * steps.length), easing: 'ease-in-out', fill: 'forwards' },
    );
    // `finished` never settles if the tab is hidden or the screen is swapped, so a timer stands behind it.
    await Promise.race([move.finished.catch(() => {}), new Promise((done) => setTimeout(done, WALK_MOST + 300))]);
  }

  private place(node: { x: number; y: number }): Spot {
    const { clientWidth: w, clientHeight: h } = this.chart;
    return { x: MARGIN.x + node.x * (w - 2 * MARGIN.x), y: MARGIN.top + node.y * (h - MARGIN.top - MARGIN.bottom) };
  }

  private draw(): void {
    const { clientWidth: w, clientHeight: h } = this.chart;
    if (w === 0 || h === 0 || this.walking) return;
    this.spots.clear();
    const { game, area } = this;
    this.chart.replaceChildren(art(this.ground(w, h)));
    for (const node of area.nodes) {
      const p = this.place(node);
      const reachable = routeTo(game, node.id) !== null;
      const state = [
        node.kind,
        node.kind === 'lantern' && game.kindled.includes(node.id) && 'lit',
        isDone(game, node) && 'done',
        reachable ? 'near' : 'far',
      ];
      const spot = button(art(iconArt(node.kind)), () => this.choose(node.id), { id: node.id });
      spot.className = `spot ${state.filter(Boolean).join(' ')}`;
      spot.style.cssText = `left:${p.x}px;top:${p.y}px`;
      spot.setAttribute('aria-label', `${node.name}, ${KINDS[node.kind]}${isDone(game, node) ? ', cleared' : ''}`);
      if (game.remnant?.area === area.id && game.remnant.node === node.id) spot.append(art(flameArt('remnant')));
      this.spots.set(node.id, spot);
      this.chart.append(spot);
    }
    const here = this.place(nodeOf(area, game.at));
    this.you.style.left = `${here.x}px`;
    this.you.style.top = `${here.y}px`;
    this.chart.append(this.you);
    this.mark();
  }

  private choose(id: string): void {
    if (this.walking) return;
    this.chosen = id;
    this.mark();
    this.describe();
  }

  private mark(): void {
    for (const [id, spot] of this.spots) spot.setAttribute('aria-pressed', String(id === this.chosen));
  }

  private describe(): void {
    const { game, area, on } = this;
    const node = nodeOf(area, this.chosen);
    const steps = routeTo(game, node.id);
    const here = node.id === game.at;
    const done = isDone(game, node);
    const goal = !hasChamber(node) || done ? '' : goalOf(node.chamber.goal, node.kind === 'boss' ? node.boss : undefined);
    const act = (label: string, run: () => void, cue: 'confirm' | 'none'): HTMLElement => button(label, run, { look: 'main', cue, id: 'go' });
    let action: HTMLElement;
    if (!steps) action = button('No way there yet', () => {}, { off: true, id: 'go' });
    else if (here && node.kind === 'lantern') action = act('Sit by the Lantern', on.sit, 'confirm');
    else if (node.kind === 'merchant' || node.kind === 'smith') action = act(`Speak with ${WANDERERS[node.who].short}`, () => on.speak(steps), here ? 'confirm' : 'none');
    else if (!here && (done || !hasChamber(node))) action = act('Travel', () => on.travel(steps), 'none');
    else if (here && (done || !hasChamber(node))) action = button('You are here', () => {}, { off: true, id: 'go' });
    else action = act('Enter', () => on.enter(steps), 'none');
    if (steps && hasChest(game, node) && game.character.inventory.keys > 0) {
      const open = button('Unlock the chest', () => on.unlock(steps), { look: 'main', cue: 'none', id: 'unlock' });
      action = here && done ? open : el('div', { class: 'pair' }, open, action);
    }
    const who = 'who' in node ? node.who : '';
    this.card.replaceChildren(
      el('p', { class: 'kind' }, [KINDS[node.kind], goal, who].filter(Boolean).join(' · ')),
      el('h2', {}, node.name),
      el('p', { class: game.remnant?.node === node.id ? 'pale' : '' }, statusOf(game, node, steps !== null)),
      action,
    );
  }

  /** The rock, the drowned chapel cut through the middle, and the paths. */
  private ground(w: number, h: number): string {
    const { game, area } = this;
    const rng = rngOf({ rng: seedFrom(area.id) });
    const jitter = (by: number): number => (rng.float() - 0.5) * by;
    const known = (id: string): boolean => routeTo(game, id) !== null;

    const path = ([from, to]: Edge, lift: boolean): string => {
      const a = this.place(nodeOf(area, from));
      const b = this.place(nodeOf(area, to));
      const bend = lift ? 0 : 0.16 * (rng.chance(0.5) ? 1 : -1);
      const mid = { x: (a.x + b.x) / 2 - (b.y - a.y) * bend, y: (a.y + b.y) / 2 + (b.x - a.x) * bend };
      const d = `M${a.x.toFixed(1)} ${a.y.toFixed(1)} Q${mid.x.toFixed(1)} ${mid.y.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
      const kind = `${lift ? 'lift' : ''} ${known(from) && known(to) ? 'open' : 'shut'}`;
      return `<g class="path ${kind}"><path class="bed" d="${d}"/><path class="wear" d="${d}"/><path class="steps" d="${d}"/></g>`;
    };
    const paths = area.edges.map((e) => path(e, false)).join('');
    const lifts = openEdges({ ...area, edges: [] }, game.shortcuts).map((e) => path(e, true)).join('');

    // The building, in section: a pointed roof, storeys on pillars, and the water it went down into.
    const left = w * 0.045;
    const right = w - left;
    const storeys = [0.2, 0.4, 0.6, 0.8].map((k) => k * h);
    const arch = (x: number, top: number, base: number, half: number): string =>
      `M${x - half} ${base} V${top + half * 1.3} Q${x - half} ${top + half * 0.35} ${x} ${top} Q${x + half} ${top + half * 0.35} ${x + half} ${top + half * 1.3} V${base}`;
    const bays = storeys
      .map((y, i) => {
        const n = i % 2 === 0 ? 4 : 3;
        const bay = (right - left) / n;
        return Array.from({ length: n }, (_, k) => arch(left + bay * (k + 0.5), y + 8, y + h * 0.2, bay * 0.4)).join(' ');
      })
      .join(' ');
    const cracks = Array.from({ length: 9 }, () => {
      let x = rng.float() * w;
      let y = rng.float() * h;
      let d = `M${x.toFixed(0)} ${y.toFixed(0)}`;
      for (let i = 0; i < 5; i++) d += ` L${(x += jitter(34)).toFixed(0)} ${(y += rng.float() * 22).toFixed(0)}`;
      return d;
    }).join(' ');
    const water = h * 0.445;
    const ripple = (y: number, by: number): string => {
      let d = `M0 ${y.toFixed(1)}`;
      for (let x = 0; x < w; x += 28) d += ` q7 ${-by} 14 0 t14 0`;
      return d;
    };
    const boss = area.nodes.find((n) => n.kind === 'boss');
    const door = boss ? this.place(boss) : { x: w / 2, y: h };
    const doorGlow = boss && !isDone(game, boss) ? 0.5 : 0.08;
    return `
<svg class="ground" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">
  <defs>
    <linearGradient id="deep" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#211d22"/><stop offset=".42" stop-color="#18171e"/><stop offset=".46" stop-color="#101a24"/><stop offset="1" stop-color="#07080c"/></linearGradient>
    <linearGradient id="sheen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5f93b0" stop-opacity=".26"/><stop offset="1" stop-color="#1c3446" stop-opacity="0"/></linearGradient>
    <radialGradient id="maw" gradientUnits="userSpaceOnUse" cx="${door.x}" cy="${door.y}" r="${w * 0.46}"><stop offset="0" stop-color="#b3301a" stop-opacity="${doorGlow}"/><stop offset=".5" stop-color="#5c1410" stop-opacity="${doorGlow * 0.5}"/><stop offset="1" stop-color="#5c1410" stop-opacity="0"/></radialGradient>
    <radialGradient id="edge" cx=".5" cy=".45" r=".75"><stop offset=".55" stop-color="#050407" stop-opacity="0"/><stop offset="1" stop-color="#050407" stop-opacity=".85"/></radialGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#deep)"/>
  <path class="bays" d="${bays}"/>
  <path class="walls" d="M${left} ${h} V${h * 0.17} L${w / 2} ${-h * 0.03} L${right} ${h * 0.17} V${h} ${storeys.map((y) => `M${left} ${y} H${right} M${left} ${y + 5} H${right}`).join(' ')}"/>
  <path class="cracks" d="${cracks}"/>
  <rect y="${water}" width="${w}" height="${h * 0.34}" fill="url(#sheen)"/>
  <path class="water" d="${ripple(water, 4)}"/><path class="water faint" d="${ripple(water + 9, 3)} ${ripple(water + 22, 2)}"/>
  <rect width="${w}" height="${h}" fill="url(#maw)"/>
  <rect width="${w}" height="${h}" fill="url(#edge)"/>
  ${lifts}${paths}
</svg>`;
  }

  /** Call when the screen is taken down. */
  dispose(): void {
    this.watch.disconnect();
  }
}
