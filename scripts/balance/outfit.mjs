// What a bot does with its gear on a whole run: what it wears, what it buys, and when it goes to a smith. It is meant to
// be sensible, not clever: it wears what does most for anybody, and puts its shards into the sling in its hand.

/** Best first, for anyone who shoots and is shot at (`pnpm balance:gear --charms`). What is not here is not worn. */
export const CHARMS = ['last-wick', 'cracked-mask', 'ossuary-tooth', 'plumb-weight', 'sextons-prop', 'knotted-cord', 'drowned-bead', 'mourners-hood', 'listening-horn', 'oil-soaked-rag'];
/** The same, for rites (`--rites`). Those that made no difference are left out. */
export const RITES = ['vespers', 'rebuke', 'sentence', 'salve', 'shutter', 'unbind', 'accord', 'kindle', 'stillness'];
/** A sling must do this much more than the one in hand to be worth learning. */
const BETTER = 1.1;
/** Orbs freed beside a Gloam on a good turn, for each shot that touches it. */
const FREED = 3;
/** What it will pay, in levels: for a charm or a rite it would use, for a shard, and for something to throw or drink. */
const PAYS = { gear: 1.5, shards: 0.5, goods: 0.2 };
/** How many it carries of what is used up. */
const CARRIES = { pitch: 2, cure: 1 };

const harmOf = ({ power, strike, critChance }) => power * FREED + strike * (1 + critChance);

/** At a Lantern: takes in hand and wears the best of what it has. */
export function dress(sim, game) {
  let now = game;
  const put = (next) => void (now = next?.state ?? now);
  const worth = (sling) => harmOf(sim.loadoutOf({ ...now.character, sling }));
  const best = now.character.slings.toSorted((a, b) => worth(b) - worth(a))[0];
  if (best && worth(best) > worth(now.character.sling) * BETTER) put(sim.equipSling(now, best.id));
  const { charms, charmSlots, rites, stats } = now.character;
  CHARMS.filter((id) => charms.includes(id)).slice(0, charmSlots).forEach((id, slot) => put(sim.equipCharm(now, id, slot)));
  RITES.filter((id) => rites.includes(id) && stats.attunement >= sim.RITES[id].attunement).slice(0, sim.riteSlots(now.character)).forEach((id, slot) => put(sim.equipRite(now, id, slot)));
  return now;
}

/** Before a merchant: buys what it would use, if that costs little enough beside a level. */
export function shop(sim, game) {
  let now = game;
  const isWanted = ({ item }) => {
    const { character } = now;
    if (item.kind === 'charm') return CHARMS.includes(item.id) && character.charms.filter((id) => CHARMS.indexOf(id) >= 0 && CHARMS.indexOf(id) < CHARMS.indexOf(item.id)).length < character.charmSlots;
    if (item.kind === 'rite') return RITES.includes(item.id) && character.stats.attunement >= sim.RITES[item.id].attunement && !character.rites.some((id) => RITES.includes(id) && RITES.indexOf(id) < RITES.indexOf(item.id));
    if (item.kind === 'shards') return sim.reinforceCost(character.sling) !== null;
    return character.inventory[item.kind] < (CARRIES[item.kind] ?? 0);
  };
  const isCheap = ({ ware: { item }, price }) => price <= sim.levelCost(now.character.level) * (PAYS[item.kind] ?? (item.kind in CARRIES ? PAYS.goods : PAYS.gear));
  for (;;) {
    const offer = sim.offers(now).find((o) => o.buyable && isWanted(o.ware) && isCheap(o));
    if (!offer) return now;
    now = sim.buy(now, offer.ware.id).state;
  }
}

/** Whether a smith could do anything for the sling in hand. */
export function isMendable(sim, { character }) {
  const cost = sim.reinforceCost(character.sling);
  return cost !== null && character.inventory.shards >= cost;
}
