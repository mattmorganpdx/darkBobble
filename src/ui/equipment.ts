// What the character has on them: to change at a Lantern, one slot at a time, and to read anywhere.
import { GOODS_WORDS } from '../data/goods';
import { RITES } from '../data/rites';
import { RITE_SLOTS_AT } from '../data/tuning-gear';
import { loadoutOf, riteSlots } from '../world/character';
import { shutSlots } from '../world/gains';
import { equipCharm, equipRite, equipSling, removeCharm, removeRite } from '../world/gear';
import { GOODS, type Character, type Equipped, type GameState, type Inventory, type Item, type OwnedSling } from '../world/types';
import { art, button, el } from './dom';
import { itemArt, slotArt } from './gear-art';
import { describe, effectsOf, infusionWords, nameOf, riteCost, slingFigures, slingName } from './gear-words';
import { changeLine, heading, plate, row, type RowPress } from './pieces';
import type { Screen } from './shell';
import { compare, figuresOf } from './words';

/** A place gear goes. */
export type Slot = { kind: 'sling' } | { kind: 'charm' | 'rite'; slot: number };
const slotId = (slot: Slot): string => (slot.kind === 'sling' ? 'sling' : `${slot.kind}-${slot.slot}`);

const figures = (character: Character, sling: OwnedSling): HTMLElement =>
  el(
    'span',
    { class: 'figures' },
    ...slingFigures(character, sling).map(({ label, value, grows }) => el('span', {}, `${label} `, el('b', {}, value), !!grows && el('i', {}, grows))),
  );

export const slingRow = (character: Character, sling: OwnedSling, on?: RowPress, tag?: string): HTMLElement => {
  const item: Item = { kind: 'sling', id: sling.id };
  return row({ icon: itemArt(item), name: slingName(sling), tag, lines: [[...effectsOf(item), infusionWords(sling.infused)].join(' ').trim(), figures(character, sling)] }, on);
};

const gearRow = (item: Extract<Item, { id: string }>, on?: RowPress, tag?: string): HTMLElement =>
  row({ icon: itemArt(item), name: nameOf(item), tag, lines: [effectsOf(item).join(' '), item.kind === 'rite' && riteCost(item.id)] }, on);

const empty = (name: string, on?: RowPress): HTMLElement => {
  const node = row({ icon: slotArt(false), name }, on);
  node.classList.add('empty');
  return node;
};

/** Every slot and what is in it. `on` makes each one a way to change it. */
function slots(character: Character, on?: (slot: Slot) => RowPress): HTMLElement[] {
  const { sling, equippedCharms, charmSlots, equippedRites, rites } = character;
  const open = riteSlots(character);
  const locked = RITE_SLOTS_AT.slice(open);
  const fill = (kind: 'charm' | 'rite', worn: string[], count: number): HTMLElement[] =>
    Array.from({ length: count }, (_, slot) => (worn[slot] ? gearRow({ kind, id: worn[slot] }, on?.({ kind, slot })) : empty(kind === 'charm' ? 'No charm' : 'No rite', on?.({ kind, slot }))));
  const shut = shutSlots(character);
  return [
    heading('Sling'),
    slingRow(character, sling, on?.({ kind: 'sling' })),
    heading('Charms', `${equippedCharms.length} of ${charmSlots} worn`),
    ...fill('charm', equippedCharms, charmSlots),
    ...(shut.length > 0
      ? [el('ul', { class: 'locked told' }, ...shut.map((hint, i) => el('li', { 'aria-label': `Slot ${charmSlots + i + 1} is shut. ${hint}` }, art(slotArt(true)), `Shut. ${hint}`)))]
      : []),
    heading('Rites', open > 0 ? `${equippedRites.length} of ${open} held` : rites.length > 0 ? 'No slots yet' : ''),
    ...fill('rite', equippedRites, open),
    ...(locked.length > 0
      ? [el('ul', { class: 'locked' }, ...locked.map((needed, i) => el('li', { 'aria-label': `Slot ${open + i + 1} needs Attunement ${needed}` }, art(slotArt(true)), `Attunement ${needed}`)))]
      : []),
  ];
}

const goodsRows = (inventory: Inventory, all: boolean): HTMLElement[] =>
  GOODS.filter((kind) => (all && kind !== 'lees') || inventory[kind] > 0).map((kind) => {
    const node = row({ icon: itemArt({ kind, count: 1 }), name: GOODS_WORDS[kind].one, lines: [GOODS_WORDS[kind].does], side: String(inventory[kind]) });
    if (inventory[kind] === 0) node.classList.add('none');
    return node;
  });

const standing = (character: Character): HTMLElement =>
  el('dl', { class: 'standing' }, ...figuresOf(loadoutOf(character)).map(({ label, value }) => el('div', {}, el('dt', {}, label), el('dd', {}, value))));

/** All of it, for reading: the sheet from the map and from a paused chamber. */
export function packList(character: Character): HTMLElement {
  const goods = goodsRows(character.inventory, false);
  return el(
    'div',
    { class: 'pack scrolls' },
    ...slots(character),
    heading('Carried'),
    ...(goods.length > 0 ? goods : [el('p', { class: 'nothing' }, 'Nothing but the lamp oil.')]),
    heading('As you stand'),
    standing(character),
  );
}

export interface EquipmentActions {
  open(slot: Slot): void;
  back(): void;
}

/** `fresh` is the slot just changed. */
export function equipmentScreen({ character }: GameState, fresh: Slot | null, on: EquipmentActions): Screen {
  const press = (slot: Slot): RowPress => ({ id: slotId(slot), press: () => on.open(slot), fresh: !!fresh && slotId(fresh) === slotId(slot) });
  return {
    name: 'equipment',
    cloth: true,
    el: el(
      'div',
      { class: 'screen gear' },
      plate('Equipment'),
      el('div', { class: 'list scrolls' }, ...slots(character, press), heading('Carried'), ...goodsRows(character.inventory, true), heading('As you stand'), standing(character)),
      el('section', { class: 'card' }, button('Back', on.back, { cue: 'back', id: 'back' })),
    ),
  };
}

export interface PickActions {
  choose(id: string): void;
  /** `off` when it takes something off. */
  confirm(next: Equipped, off: boolean): void;
  back(): void;
}

interface Choice {
  id: string;
  row(on: RowPress): HTMLElement;
}

const NONE = {
  sling: '',
  charm: 'You own no charms. Chests hold them, and some down here will sell you one.',
  rite: 'You know no rites. Chests hold them, and some down here will sell you one.',
};

function choicesFor({ character }: GameState, slot: Slot): Choice[] {
  if (slot.kind === 'sling') {
    return [character.sling, ...character.slings].map((sling, i) => ({ id: sling.id, row: (on) => slingRow(character, sling, on, i === 0 ? 'In hand' : undefined) }));
  }
  const { kind } = slot;
  const [owned, worn] = kind === 'charm' ? [character.charms, character.equippedCharms] : [character.rites, character.equippedRites];
  return owned.map((id) => {
    const at = worn.indexOf(id);
    const tag = at === slot.slot ? (kind === 'charm' ? 'Worn here' : 'Held here') : at >= 0 ? `In slot ${at + 1}` : undefined;
    return { id, row: (on) => gearRow({ kind, id }, on, tag) };
  });
}

/** What pressing the button would do, what to call it, and why it cannot be pressed if it cannot. */
function moveFor(game: GameState, slot: Slot, id: string): { label: string; next: Equipped | null; off?: true } {
  if (slot.kind === 'sling') return game.character.sling.id === id ? { label: 'In hand', next: null } : { label: 'Take in hand', next: equipSling(game, id) };
  if (slot.kind === 'charm') {
    if (game.character.equippedCharms[slot.slot] === id) return { label: 'Take off', next: removeCharm(game, id), off: true };
    const next = equipCharm(game, id, slot.slot);
    return { label: next ? 'Wear' : 'Worn already', next };
  }
  if (game.character.equippedRites[slot.slot] === id) return { label: 'Put aside', next: removeRite(game, id), off: true };
  const { attunement } = RITES[id];
  if (game.character.stats.attunement < attunement) return { label: `Needs Attunement ${attunement}`, next: null };
  const next = equipRite(game, id, slot.slot);
  return { label: next ? 'Take up' : 'Held already', next };
}

/** Everything that would go in one slot, and what each would change. */
export function pickScreen(game: GameState, slot: Slot, asked: string | null, on: PickActions): Screen {
  const { character } = game;
  const choices = choicesFor(game, slot);
  const worn = slot.kind === 'sling' ? character.sling.id : (slot.kind === 'charm' ? character.equippedCharms : character.equippedRites)[slot.slot];
  const others = slot.kind === 'charm' ? character.equippedCharms : slot.kind === 'rite' ? character.equippedRites : [];
  const chosen = asked ?? worn ?? choices.find((c) => !others.includes(c.id))?.id ?? choices[0]?.id;
  const move = chosen === undefined ? null : moveFor(game, slot, chosen);
  const leaving = move?.next && worn && worn !== chosen ? nameOf({ kind: slot.kind, id: worn }) : null;
  const changes = move?.next ? compare(loadoutOf(character), loadoutOf(move.next.state.character)) : [];
  const nothing = !move?.next ? '' : slot.kind === 'rite' ? riteCost(chosen!) : 'No number changes';
  const title = slot.kind === 'sling' ? 'Slings' : `${slot.kind === 'charm' ? 'Charm' : 'Rite'}, slot ${slot.slot + 1}`;
  return {
    name: 'pick',
    cloth: true,
    el: el(
      'div',
      { class: 'screen gear' },
      plate(title),
      el(
        'div',
        { class: 'list scrolls middle' },
        ...choices.map((c) => c.row({ id: c.id, press: () => on.choose(c.id), chosen: c.id === chosen })),
        choices.length === 0 && el('p', { class: 'nothing' }, NONE[slot.kind]),
        slot.kind === 'sling' && el('p', { class: 'note' }, 'A letter is how much a stat adds to the harm: E least, then D, C, B, A, and S most.'),
      ),
      el(
        'section',
        { class: 'card' },
        chosen !== undefined && el('p', { class: 'voice' }, describe({ kind: slot.kind, id: chosen })),
        chosen !== undefined && changeLine(changes, nothing),
        leaving && el('p', { class: 'swap' }, `In place of ${leaving}`),
        el(
          'div',
          { class: move ? 'pair' : '' },
          button('Back', on.back, { cue: 'back', id: 'back' }),
          move && button(move.label, () => move.next && on.confirm(move.next, !!move.off), { look: 'main', cue: 'none', off: !move.next, id: 'confirm' }),
        ),
      ),
    ),
  };
}
