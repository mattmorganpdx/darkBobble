import { describe, expect, it } from 'vitest';
import { AREAS } from '../data/areas';
import { CHARMS } from '../data/charms';
import { RITES } from '../data/rites';
import { SLINGS } from '../data/slings';
import { WANDERERS } from '../data/wanderers';
import { hasChamber } from '../world/area';
import { loadoutOf, newCharacter } from '../world/character';
import { GOODS, type Found, type Item } from '../world/types';
import { itemArt } from './gear-art';
import { describe as told, effectsOf, foundLines, kitOf, nameOf, ownName, perkWords, sellable, slingFigures } from './gear-words';
import { forgetVisits, visit } from './storage';
import { talkOf } from './trade';
import { compare } from './words';

const everything: Item[] = [
  ...Object.keys(SLINGS).map((id): Item => ({ kind: 'sling', id })),
  ...Object.keys(RITES).map((id): Item => ({ kind: 'rite', id })),
  ...Object.keys(CHARMS).map((id): Item => ({ kind: 'charm', id })),
  ...GOODS.map((kind): Item => ({ kind, count: 1 })),
];

describe('words for gear', () => {
  it.each(everything.map((item) => [nameOf(item), item] as const))('%s has a description, an effect and a picture of its own', (_, item) => {
    expect(told(item).length).toBeGreaterThan(10);
    for (const line of effectsOf(item)) expect(line).toMatch(/^[+−A-Z].*\.$/);
    expect(effectsOf(item).join()).not.toMatch(/undefined|NaN/);
    if ('id' in item) expect(itemArt(item)).not.toBe(itemArt({ kind: item.kind, id: 'unheard-of' }));
  });

  it('says perks plainly', () => {
    expect(perkWords({ kind: 'stat', stat: 'maxHealth', times: 1.25 })).toBe('+25% health.');
    expect(perkWords({ kind: 'stat', stat: 'critChance', add: 0.2 })).toBe('+20% chance to crit.');
    expect(perkWords({ kind: 'curseResist', factor: 0.6 })).toBe('You take 40% less curse.');
    expect(perkWords({ kind: 'missLimit', by: 1 })).toBe('The Press waits for 1 more miss.');
    // The sim hurts whoever set it off, or everyone.
    expect(perkWords({ kind: 'trigger', when: { on: 'parry' }, gift: { give: 'hurt', power: 2 } })).toBe('On a parry, it takes 200% of your freeing harm.');
    expect(perkWords({ kind: 'trigger', when: { on: 'phial' }, gift: { give: 'hurt', power: 0.5 } })).toBe('When you drink a phial, the Gloam take 50% of your freeing harm.');
  });

  it('counts goods and names a reinforced sling', () => {
    expect(nameOf({ kind: 'shards', count: 3 })).toBe('3 glass shards');
    const character = { ...newCharacter('lampwright'), slings: [{ id: 'bell-hammer', plus: 4 }] };
    expect(ownName(character, { kind: 'sling', id: 'bell-hammer' })).toBe('Bell-hammer +4');
  });

  it('gives a sling its numbers in these hands, whichever is held', () => {
    const character = newCharacter('lampwright');
    expect(slingFigures(character, { id: 'censer-sling', plus: 0 })).toEqual([
      { label: 'Freeing harm', value: '10', grows: 'Might C' },
      { label: 'Strike harm', value: '6', grows: 'Finesse C' },
      { label: 'Crit', value: '5%', grows: '' },
    ]);
    expect(slingFigures(character, { id: 'shroud-needle', plus: 0 })[2].value).toBe('25%');
  });

  it('compares two loadouts, and marks what is worse', () => {
    const character = newCharacter('lampwright');
    const hooded = { ...character, equippedCharms: ['mourners-hood'] };
    expect(compare(loadoutOf(character), loadoutOf(hooded))).toEqual([
      { label: 'Health', from: '100', to: '125' },
      { label: 'Phial', from: '40', to: '50' },
      { label: 'Guide', from: '7.5', to: '5', worse: true },
    ]);
    const hammer = { ...character, sling: { id: 'bell-hammer', plus: 0 } };
    expect(compare(loadoutOf(character), loadoutOf(hammer))).toContainEqual({ label: 'A miss counts', from: '1', to: '2', worse: true });
  });

  it('lists an origin’s kit, and only what a merchant would take', () => {
    expect(kitOf('gleaner').map(nameOf)).toEqual(['Censer-sling', "Beggar's Cup"]);
    expect(sellable(newCharacter('gleaner'))).toEqual([]);
    const character = { ...newCharacter('gleaner'), slings: [{ id: 'bell-hammer', plus: 0 }], equippedCharms: [] };
    expect(sellable({ ...character, inventory: { ...character.inventory, keys: 2 } })).toEqual([{ kind: 'sling', id: 'bell-hammer' }, { kind: 'charm', id: 'beggars-cup' }, { kind: 'keys', count: 1 }]);
  });
});

describe('what was found', () => {
  it('names each thing and where it was, and puts the same goods together', () => {
    const shard: Found = { source: 'slain', enemy: 'guttering', item: { kind: 'shards', count: 1 } };
    const lines = foundLines([shard, { source: 'slain', enemy: 'sexton', item: { kind: 'shards', count: 2 } }, shard, { source: 'chest', item: { kind: 'sling', id: 'bell-hammer' }, instead: { kind: 'shards', count: 3 } }]);
    expect(lines.map(({ name, from, instead }) => [name, from, instead])).toEqual([
      ['2 glass shards', 'Left by a Guttering', undefined],
      ['2 glass shards', 'Left by the Sexton', undefined],
      ['Bell-hammer', 'In the chest', '3 glass shards'],
    ]);
    expect(shard.item).toEqual({ kind: 'shards', count: 1 });
  });
});

describe('wanderers', () => {
  it('has words for everyone on the map', () => {
    for (const node of Object.values(AREAS).flatMap((area) => area.nodes)) {
      if (hasChamber(node) || !('who' in node)) continue;
      expect(WANDERERS[node.who], node.who).toBeDefined();
      expect(node.who.startsWith(WANDERERS[node.who].short)).toBe(true);
    }
  });

  it('say something else each time, and something else again once the boss is dead', () => {
    for (const words of Object.values(WANDERERS)) {
      expect(talkOf(words, 1, true)).toBe(words.first);
      expect(talkOf(words, 2, false)).toBe(words.again[0]);
      expect(talkOf(words, 2 + words.again.length, false)).toBe(words.again[0]);
      expect(talkOf(words, 3, true)).toBe(words.after[1]);
    }
  });

  it('remember visits within one Vigil, whatever is in storage', () => {
    let kept: string | null = 'not json';
    const storage = { getItem: () => kept, setItem: (_: string, value: string) => void (kept = value) };
    expect(visit('Osk', 1, storage)).toBe(1);
    kept = null;
    expect([visit('Osk', 1, storage), visit('Osk', 1, storage), visit('Marl', 1, storage)]).toEqual([1, 2, 1]);
    expect(visit('Osk', 2, storage)).toBe(1);
    expect(visit('Osk', 2, storage)).toBe(2);
    forgetVisits(storage);
    expect(visit('Osk', 2, storage)).toBe(1);
  });
});
