// The area as a map: worn paths between places, and a card at the foot about the place that is chosen.
import { rngOf, seedFrom } from '../core/rng';
import { AREAS, sketchOf, WORDS } from '../data/areas';
import { themeOf, type AreaTheme } from '../render/areas';
import { hasChamber, nodeOf, openEdges } from '../world/area';
import { WELL_HEAD, WELL_NAME } from '../data/well-head';
import { canTurn } from '../world/cycle';
import { isWellOpen, wellRemnant } from '../world/place';
import { isCleared, isKindled, progressIn } from '../world/progress';
import { wayDown } from '../world/travel';
import type { AreaDef, AreaNode, Edge, GameState, Travelled } from '../world/types';
import { leftBehind, wandererAt } from '../world/wanderers';
import { flameArt, iconArt, MENU } from './art';
import { art, button, el } from './dom';
import { routeTo } from './route';
import type { Screen } from './shell';
import { vitals } from './vitals';
import { PACK } from './gear-art';
import { LIGHT_AGAIN } from './outcome';
import { count, goalOf, KINDS, midway, plural } from './words';

export interface MapActions {
  /** Walk to a Lantern or a cleared chamber. */
  travel(steps: Travelled[]): void;
  /** Walk to a chamber and go in. No steps means the one stood at. */
  enter(steps: Travelled[]): void;
  /** Sit down at the Lantern stood at. */
  sit(): void;
  /** Walk to a merchant, a smith or a wanderer and speak with them. No steps means the one stood at. */
  speak(steps: Travelled[]): void;
  /** Walk to a dead boss's door and go down the stair behind it. */
  descend(steps: Travelled[]): void;
  /** Walk to the last boss's door, to end the cycle from it. */
  turn(steps: Travelled[]): void;
  /** Walk to a chamber where a locked chest lies, and use a key on it. */
  unlock(steps: Travelled[]): void;
  /** What is carried. */
  pack(): void;
  /** Walk to the head of the Deepwell and look down it. */
  well(steps: Travelled[]): void;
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

const isDone = isCleared;

/** What to have chosen when the map opens: an unlit Lantern underfoot, then the next chamber on, then here. */
function firstChoice(game: GameState, area: AreaDef): string {
  const here = nodeOf(area, game.at);
  if (here.kind === 'lantern' && !isKindled(game, here)) return here.id;
  if (hasChamber(here) && !isDone(game, here)) return here.id;
  const joined = openEdges(area, progressIn(game).shortcuts).flatMap(([a, b]) => (a === here.id ? [b] : b === here.id ? [a] : []));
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
  if (node.kind === 'lantern') return isKindled(game, node) ? 'Lit. It will hold until you come back.' : 'Cold. Nobody has tended it in years.';
  const { door, keepers } = WORDS[game.area];
  if (isDone(game, node)) return node.kind !== 'boss' ? 'Still, for now. It fills again when you rest.' : wayDown(game, node) ? door.open : door.shut;
  if (!reachable) return 'No way there yet.';
  if (node.kind === 'wanderer') return wandererAt(game, node.id)?.stage.seen ?? leftBehind(game, node.id) ?? 'Nobody is here.';
  if (node.kind === 'well') return isWellOpen(game) ? WELL_HEAD.open : WELL_HEAD.shut;
  if (!hasChamber(node)) return keepers[node.who].seen;
  return { chamber: 'The clot hangs low here.', elite: 'Something in this one has a name.', treasure: 'Off the path. Something was left behind.', boss: door.sealed }[node.kind];
}

export class MapScreen implements Screen {
  readonly name = 'map';
  readonly cloth = true;
  readonly el = el('div', { class: 'screen map' });
  private readonly area: AreaDef;
  private readonly theme: AreaTheme;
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
    this.theme = themeOf(this.area.theme);
    for (const [name, colour] of Object.entries(this.theme.accents)) this.el.style.setProperty(`--${name}`, colour);
    this.chosen = firstChoice(game, this.area);
    const { remnant } = game;
    const elsewhere = remnant && remnant.area !== game.area ? sketchOf(remnant.area) : undefined;
    const lost = wellRemnant(game);
    const afar = lost ? `${midway(WELL_NAME)}: floor ${count(lost.floor)}` : elsewhere && `${midway(elsewhere.name)}: ${elsewhere.nodes.find((n) => n.id === remnant!.node)?.name ?? 'somewhere'}`;
    this.el.append(
      el('header', { class: 'plate' }, el('div', { class: 'bar' }, el('h1', {}, this.area.name), button(art(PACK), on.pack, { id: 'pack' }), button(art(MENU), on.menu, { id: 'menu' })), vitals(game), !!afar && el('p', { class: 'afar' }, `Your remnant hangs in ${afar}.`)),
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
        node.kind === 'lantern' && isKindled(game, node) && 'lit',
        node.kind === 'well' && !isWellOpen(game) && 'shut',
        isDone(game, node) && 'done',
        reachable ? 'near' : 'far',
      ];
      const spot = button(art(iconArt(node.kind, this.theme.icons?.[node.kind])), () => this.choose(node.id), { id: node.id });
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
    const host = node.kind === 'wanderer' ? wandererAt(game, node.id)?.def : 'who' in node ? WORDS[area.id].keepers[node.who] : undefined;
    const here = node.id === game.at;
    const done = isDone(game, node);
    const goal = !hasChamber(node) || done ? '' : goalOf(node.chamber.goal, node.kind === 'boss' ? node.boss : undefined);
    const act = (label: string, run: () => void, cue: 'confirm' | 'none'): HTMLElement => button(label, run, { look: 'main', cue, id: 'go' });
    let action: HTMLElement;
    if (!steps) action = button('No way there yet', () => {}, { off: true, id: 'go' });
    else if (here && node.kind === 'lantern') action = act('Sit by the Lantern', on.sit, 'confirm');
    else if (node.kind === 'boss' && wayDown(game, node)) action = act('Descend', () => on.descend(steps), 'none');
    else if (canTurn(game, node)) action = act(LIGHT_AGAIN, () => on.turn(steps), 'none');
    else if (node.kind === 'well') action = isWellOpen(game) ? act('Look down it', () => on.well(steps), here ? 'confirm' : 'none') : here ? button('Boarded over', () => {}, { off: true, id: 'go' }) : act('Travel', () => on.travel(steps), 'none');
    else if (host) action = act(`Speak with ${host.short}`, () => on.speak(steps), here ? 'confirm' : 'none');
    else if (!here && (done || !hasChamber(node))) action = act('Travel', () => on.travel(steps), 'none');
    else if (here && (done || !hasChamber(node))) action = button('You are here', () => {}, { off: true, id: 'go' });
    else action = act('Enter', () => on.enter(steps), 'none');
    if (steps && hasChest(game, node) && game.character.inventory.keys > 0) {
      const open = button('Unlock the chest', () => on.unlock(steps), { look: 'main', cue: 'none', id: 'unlock' });
      action = here && done ? open : el('div', { class: 'pair' }, open, action);
    }
    const who = node.kind === 'wanderer' ? (wandererAt(game, node.id)?.def.name ?? '') : 'who' in node ? node.who : '';
    this.card.replaceChildren(
      el('p', { class: 'kind' }, [node.kind === 'boss' && wayDown(game, node) ? 'The way down' : KINDS[node.kind], goal, who].filter(Boolean).join(' · ')),
      el('h2', {}, node.name),
      el('p', { class: game.remnant?.area === area.id && game.remnant.node === node.id ? 'pale' : '' }, statusOf(game, node, steps !== null)),
      action,
    );
  }

  /** What the area's theme paints behind the map, and the paths over it. */
  private ground(w: number, h: number): string {
    const { game, area } = this;
    const rng = rngOf({ rng: seedFrom(area.id) });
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
    const lifts = openEdges({ ...area, edges: [] }, progressIn(game).shortcuts).map((e) => path(e, true)).join('');

    const boss = area.nodes.find((n) => n.kind === 'boss');
    const door = boss ? this.place(boss) : { x: w / 2, y: h };
    return `
<svg class="ground" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">
  <defs><radialGradient id="edge" cx=".5" cy=".45" r=".75"><stop offset=".55" stop-color="#050407" stop-opacity="0"/><stop offset="1" stop-color="#050407" stop-opacity=".85"/></radialGradient></defs>
  ${this.theme.ground({ w, h, door, isSealed: !!boss && !isDone(game, boss), rng })}
  <rect width="${w}" height="${h}" fill="url(#edge)"/>
  ${lifts}${paths}
</svg>`;
  }

  /** Call when the screen is taken down. */
  dispose(): void {
    this.watch.disconnect();
  }
}
