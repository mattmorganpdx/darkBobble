# Making an area

Everything about one area lives in files under its own id, and each registry lists it in one line. All of it is one chunk, loaded when the player is about to need it (§2). Two areas can be built at the same time without touching the same files. The Sunken Chapel (`chapel`) is the worked example of all of it: read it beside this.

The ids are settled, because stories already point at them: `catacombs` (depth 2), `archive` (3), `gardens` (4), `foundry` (5), `throne` (6).

## 1. The files

| File | Holds |
|---|---|
| `src/data/areas/<id>/area.ts` | The `AreaDef`: nodes, edges, shortcuts, `depth`, `theme`, `style`. Merchants' stock is named here and written in `gear.ts` |
| `src/data/areas/<id>/enemies.ts` | Its `EnemyDef`s, in the Chapel's numbers (§3) |
| `src/data/areas/<id>/gear.ts` | Loot tables and merchants' stock |
| `src/data/areas/<id>/words.ts` | Node names, keepers' talk, scratched messages, the boss's door, epitaph and descent, the arrival |
| `src/data/areas/<id>/index.ts` | The four put together as an `AreaPack` |
| `src/render/areas/<id>/portraits.ts` | One painter for each enemy |
| `src/render/areas/<id>/backdrop.ts` | `scene`: what is behind the field. `ground`: what is behind the map |
| `src/render/areas/<id>/figures.ts` | Portraits of the people met there, as SVG |
| `src/render/areas/<id>/index.ts` | The `AreaTheme`: those three, the accents, and if wanted, map icons and how its traits look |
| `src/audio/areas/<id>.ts` | The `AreaSound`: its music, its boss's, and any sounds its enemies have of their own |
| `src/sim/traits/<name>.ts` and `<name>.test.ts` | A rule that belongs to its boss, if there is one (§5) |
| `src/areas/<id>.ts` | All of the above in one `parcel`: the pack, the theme, the sound and the traits (§2) |
| `src/data/wanderers/<id>.ts` | Someone new, if they are first met here (§7) |

An area that exists before its folder does may have its gear waiting in `src/data/areas/<id>-gear.ts` or `src/data/areas/<id>/gear.ts`. Move it into the folder with `git mv` and use it.

All five below the Chapel do: `<id>-gear.ts` has a chest table, the slain, a merchant's stock, and `PRIZES`, one thing each for the elite and the boss to leave. Every sling, rite and charm there is belongs to one area, and `src/world/gear.test.ts` fails if one goes missing or is placed twice, so carry its import along when you move the file. What the orders give (`src/data/oaths.ts`) belongs to them, and to no area.

## 2. The registries

Each has a numbered comment for each area. Put your line under your own comment and touch no other, and git merges two areas without a conflict.

| Registry | Line |
|---|---|
| `src/areas/index.ts` | `catacombs: () => import('./catacombs'),` |
| `src/areas/every.ts` | An `import`, and its place in the list |
| `src/sim/traits/registry.ts` | `export { toll } from './toll';` for each trait |
| `src/data/wanderers/registry.ts` | `export { someone } from './someone';` for each wanderer |

Then `pnpm test -u`, which writes `src/data/areas/sketches.json`. Do it again whenever a place in the area is added, moved in the list or renamed: a test fails until you do.

The parcel puts the area's looks and music under its `theme`. Leave `theme` and `sound` out of it until they exist: the area looks and sounds like the Chapel, and an enemy without a portrait is soot with too many eyes, so the data can be played first and painted after.

### What is loaded when

The Chapel is in the main chunk. Every other area is a chunk of its own, and until it is loaded the game has only its **sketch**: id, name, depth, theme, and the id, kind and name of each place. That is enough to read a save, name the area and find the way to it.

| | Loaded areas | Every area |
|---|---|---|
| Ask | `AREAS[id]`, `WORDS[id]`, `ENEMIES[def]`; `areaOf(id)` throws if it is not there | `sketchOf(id)`, `areasInOrder()`, `areaBelow(id)`, `litLanterns(state)` |

- `src/sim` and `src/world` never load anything. They read those tables, and it is for the shell to have filled them.
- **Before** changing the state to one that needs an area, `src/main.ts` asks `await canReach([id, ...])`. It loads what is missing, tells the player if it takes long or fails, and gives back `false` if they are to stay where they are. Then nothing may be changed, so that a save is never in an area that could not be had. A mode that mixes areas asks for all of them.
- The Deepwell is no area, but its flow, screens and generator are a chunk that is asked for in the same way, by the id `WELL`. It draws on every area there is, a stretch of five floors at a time: `areasBelow(state)` in `src/world/draws.ts` says which.
- The options and the backup are a chunk, `src/ui/options.ts`, asked for as `OPTIONS`. Nothing in the first chunk may import it: what must hold from the start is in `src/ui/apply.ts`.
- The field a chamber is played on, `src/ui/chamber.ts` with the renderer and the input, is a chunk too, by the id `FIELD`. The title does not wait for it: it is fetched while the title is up, and whoever goes into a chamber asks for it first.
- `areasOf(state)` in `src/areas/index.ts` is what a saved state needs before it can go on. Whatever else comes to need more says so there.
- The gear of the far end of the game, and the screen for lees, are a chunk, `src/areas/far.ts`, asked for as `FAR` by anybody past the first cycle, in the Deepwell, or who owns any of it. `src/data/far.ts` is always there, with the ids of all of it, so that a save can be read.
- What is said and shown of oaths is a chunk too, `src/areas/oaths.ts`, and is asked for in the same way, as `OATH_BOOK`. Its rules are not: the world always has those.
- `expectAreas([id])` loads what will soon be wanted, and says nothing if it cannot.
- Without a screen, `await loadAreas([id, ...])` rejects if one cannot be had, and may be called again.
- In Node every area is loaded: `src/areas/every.ts` does it for the tests and the scripts. The game must not import it.
- Nothing outside an area's own files may import from them, or they are in the main chunk again. `pnpm size` prints what is in which, and `pnpm check` fails if what loads before the title is over the budget in GDD §8.

## 3. Numbers

Write every enemy, and every cache of motes, **as if the area were the Chapel**, met by the character who enters it. `src/data/tuning-world.ts` multiplies them by the area's `depth`:

| Depth | Levels | Sling | Health | Harm | Guard | Motes | Shards |
|---:|---|---:|---:|---:|---:|---:|---:|
| 1 | 1 to 8 | +0 | 1 | 1 | 1 | 1 | 1 |
| 2 | 8 to 15 | +3 | 1.5 | 1.25 | 1.4 | 3 | 1 |
| 3 | 15 to 22 | +6 | 2.5 | 1.65 | 2.3 | 5.6 | 2 |
| 4 | 22 to 29 | +8 | 4.2 | 2.4 | 3.7 | 9 | 2 |
| 5 | 29 to 36 | +9 | 5.8 | 3.05 | 5.4 | 13 | 3 |
| 6 | 36 to 43 | +9 | 6.9 | 3.75 | 6.9 | 18 | 3 |

- **Health** also multiplies what `mend` gives back and what `explodes` does. **Harm** is strikes. **Guard** is poise and armour. **Motes** are for orbs, the slain and caches, and merchants' prices go up by the same (GDD §5.6). **Shards** multiply each lot found.
- The first three follow what the character who enters has grown to, with the level and the sling in the table (GDD §5.1). So an enemy written for one area can be met in another. Keep it so. If health runs ahead of what a character does, an enemy that can be dropped hides it, and a **rooted** one becomes a wall. If guard runs ahead of what an orb does, by however little, a parry takes four orbs in place of three: `src/world/scale.test.ts` fails if it does.
- What is counted in cells, rows or turns is never scaled.
- Each cycle after the first adds `CYCLE_STEP` to harm, guard and motes, and `healthAgain` to health, which is by depth. Past the third, `CYCLE_TAPER` has each add less.
- **What is rooted** is worn down, not dropped: on most turns by the strike and about half an orb's worth beside it. Strikes grow with Finesse and levels alone. They are worth 0.6 of an orb to a new character and 0.25 to one at level 36, so health that keeps up with what an orb does runs ahead of what wears a rooted enemy down, and the Sexton was a wall in the second cycle. `healthAgain` follows the wear, for whoever comes to that area, and `src/world/scale.test.ts` holds it to that.
- From the fourth area on, health and harm are a few parts in a hundred over what levels alone would have them, for the third charm and the phials that somebody has by then (below, *What is given once*).
- **Harm** otherwise stays a hair under what health has grown by. At a hair over, the fourth blow of two Gutterings killed somebody who would have stood it in the first cycle.
- **How a clot hangs** matters more than any of this: the same Gloam at the same scale may be won once in ten times or nine. The first cycle's clots were looked at. Those of the next six are chosen by `pnpm balance --deals`, which prints `FAIR_DEALS` for `src/data/cycle-changes.ts`. Run it again when the numbers of an area, or a cycle's rules, have moved.
- An area whose chambers give 4500 to 5200 motes in its own numbers when each is won once is worth about seven levels, with something over for merchants. `pnpm balance --area <id>` ends by saying what yours is worth.

Aim for the Chapel's win rates: the first chamber gentle, ordinary ones 75 to 90% for the greedy bot, an elite 50 to 65%, the boss 20 to 35% at the level of entry and 60 to 75% five levels on.

What came out for the greedy bot, 200 games a chamber (`pnpm balance --all`: no charms, and the phials found by then), and for a Lampwright on 50 whole games who buys, mends and wears what is found (`pnpm balance --whole`, medians):

| Area | Ordinary | Elite | Boss | Five levels on | Level on entry | At the kill | Deaths |
|---|---|---:|---:|---:|---:|---:|---:|
| Chapel | 68 to 84% | 60% | 28% | 71% | 1 | 3 | 2 |
| Catacombs | 72 to 95% | 53% | 37% | 83% | 6 | 15 | 4 |
| Archive | 70 to 88% | 56% | 19% | 65% | 16 | 19 | 1 |
| Gardens | 56 to 90% | 59% | 35% | 68% | 20 | 25 | 3 |
| Foundry | 60 to 88% | 45% | 34% | 68% | 27 | 31 | 2 |
| Throne | 71 to 96% | 59% | 23% | 52% | 32 | 39 | 4 |
| Chapel, cycle 2 | | | | | 43 | 45 | 0 |

With `--bare`, levels and nothing else, the Chapel costs four deaths and the Chandler falls at level 6. A whole game is kinder than the chambers one by one because of charms and rites, which `DEPTHS` hardly counts.

The bots know what a player knows. What fog hides is hidden from them, curse frightens them more the more of it there is, and a shot strays by as much more as the aim guide shows less of its way. So fog, `shears` and `snuff` cost them something, and a low miss limit costs more beside either.

If a whole area is off by the same amount, change its line in `DEPTHS` rather than bend every enemy.

## 4. What an enemy can be

Patterns of actions and phases as in GDD §4. Besides those, each of these is one field of `EnemyDef`, and an enemy may have several:

| Field | Does |
|---|---|
| `armour: 8` | Comes off the harm of all orbs freed beside it in one turn, down to 1. Orbs of its weakness, strikes, flasks, bolts and the drop ignore it |
| `shield: 'moss'` | Nothing but the drop harms it until a Moss orb is freed beside it. That turn only breaks the shield |
| `hides: 1` | Cannot be harmed while its countdown is above this, but for the drop |
| `moves: 2` | Every second turn, changes places with an orb it touches. One cell, not rooted |
| `explodes: 30` | Slain where it hangs, frees every orb touching it and does this much to other Gloam there. Not when dropped |
| `aura: { reach: 2.5, harm: 1.5, armour: 6 }` | Every other Gloam within reach strikes harder, or is armoured |
| `poses: 'motes'` | On screen it is that relic, with no intent shown, until its first phase. `belowHealth: 0.99` ends it at the first blow |
| `shears: 3.4` | While it lives the aim guide is no longer than this, and shows no bounce |

An area's chambers may use the Chapel's enemies by id, since the Chapel is always loaded. Those of other areas may not be there. The scale is that of where they are met.

Give a new enemy one idea. Say in a comment above it what the player is to learn from it.

## 5. Traits

A rule only one boss has goes in `src/sim/traits/<name>.ts`, and its name in `EnemyDef.traits`. `shed` is the Chandler's. A `Trait` may have any of these:

| Hook | When |
|---|---|
| `stagger(turn, enemy)` | It has been parried. It has already chosen what it does next |
| `phase(turn, enemy)` | It has just entered `enemy.phase` |
| `act(turn, enemy, action)` | It has just acted. For an action all its own, give the pattern one with an `amount` of 0, and do the rest here |
| `hurt(turn, enemy, hits)` | It is about to be hurt. Return the hits that count, `[]` for none. A parry is judged on what is returned. The drop does not ask |
| `harmed(turn, enemy)` | It has just been hurt, and any parry or phase that came of it is settled. At 0 health it is about to be slain. The drop does not tell |
| `turnStart(turn, enemy)` | The Gloam have acted and the Press has moved: the player is about to aim. Not before the first turn |
| `popped(turn, enemy, freed)` | These went free beside it, and any harm they did is done |
| `cast(turn, enemy, effect)` | The player has cast a rite, and it has done what it does |

Rules for writing one:

1. **Tell the screen.** The renderer sees only events. `work(turn, enemy, id, cells)` in `traits/kit.ts` changes cells and says so. `free`, `harm`, `wound`, `pressDown`, `addCurse` and `raiseShield` send their own. Never write to `state.rows` directly.
2. **Leave enemies' cells alone** in `work`, unless it is to move one of many cells: change `enemy.cells`, and list all of them, as `twinned` does. What it leaves hanging from nothing falls by itself before the next shot.
3. **Remember in `enemy.memory`**, through `recall` and `remember`: numbers only, so that a battle can be saved.
4. **Take chance from `rngOf(state)`**, so that a battle can be played again.
5. **Test it** in `<name>.test.ts` beside it, with `begin`, `foe` and `shoot` from `src/sim/test-kit.ts`: what it does, and that it does not when it should not. `shed.test.ts` is a short example, and `traits.test.ts` uses every hook.

It is shown as a violet light to each cell it changes. For something of its own, give the theme `traits: { <id>: (event, stage) => seconds }`, in the manner of `src/render/acts.ts`.

To have an enemy change its mind, use `intend(turn, enemy, action)` in `traits/intend.ts`: the new intent is shown at once, and can be parried like any other.

Several bosses in one chamber are allowed: all must die. The wide bar is for the first that lives.

## 6. Chambers

`AreaDef.style` is what the area's chambers look like, and each may say otherwise in its `ChamberParams`. An enemy of many cells hangs in the middle, or against a wall with `place: 'left'` or `'right'`.

| `outline` | Rows | Hangs as |
|---|---|---|
| `masses` | 10 to 40 | One mass of the `shapes` below another, from narrow necks. The Chapel's |
| `islands` | 10 to 40 | Small masses, down the middle and in pairs by turns, hung by single orbs |
| `pillar` | 10 to 40 | A column down the middle, with ledges |
| `lowCeiling` | 6 to 12 | The whole width, thick at the walls |
| `shaft` | 20 to 40 | Narrow and long, with a waist every few rows |

| `features`, each with a `share` of the clot, 0 to 0.5 | |
|---|---|
| `veins` | Slanting lines of stone |
| `chains` | Whole rows of chained orbs |
| `fog` | Banks of fogged orbs, two or three rows deep |
| `curse` | Pockets of cursed orbs |
| `embers` | Slanting lines of ember orbs |

`sunk: 1`, up to 3, begins a chamber already pressed that many rows nearer the vigil line. A large clear takes them back.

`stone` still scatters single stones. A chamber with an enemy that has a `weakness` or a `shield` needs that humour, or its test fails.

### What is given once

A phial more, or room for a charm more, is had once by a character and kept for good (`src/world/gains.ts`). An area says where on the node itself, outside its `chamber`:

| Field | On | Does |
|---|---|---|
| `phial: 0.8` | An elite's or a treasure's chamber | Until it has been cut loose, a phial hangs this far down, in place of one orb. The rest of the clot is as it is without it |
| `slot: { hint: '...' }` | The boss's door | Room for a charm, the first time it is slain. The hint is what the equipment screen says of the slot while it is shut: where to look, and not who for |

| Depth | Gives | From |
|---:|---|---|
| 2 | A phial | The elite |
| 3 | The third charm slot | The boss |
| 4 | A phial | The elite |
| 6 | The fourth charm slot | The boss |

A third phial is left by the first warden beaten at floor 25 of the Deepwell or deeper (`PHIAL_FROM` in `src/data/tuning-spoils.ts`). That is all there may be (`PHIALS_TO_FIND` and `MAX_CHARM_SLOTS` in `src/data/tuning-gear.ts`), and `src/world/gains.test.ts` fails if there are more or fewer.

- Hang a phial under a rooted enemy, so that it comes down with it if it was not cut loose before.
- Its chamber must be on the only way to the boss and to the lever. A save from before there were phials is given those it is past, and that is how it is known.
- Both are written into `sketches.json`, since the hints and old saves need them before the area is loaded.

### In the Deepwell

An area's chambers, enemies, elite and boss are all drawn on by the Deepwell, with nothing to register (`src/world/floors.ts`). Its shapes and Gloam are mixed with other areas', so an enemy must hold up away from home. Give the area two or three lines in `WALLS` in `src/data/deepwell.ts`. `src/world/floors.test.ts` builds 500 floors of four wells, and `pnpm balance --deepwell` says how each area, each warden and each turn of the well fares.

## 7. People and messages

**Keepers** (merchants, smiths, and Averil, who hears oaths in the Chapel at the one node of kind `oaths`) stay where they are: `words.ts` has them by name.

**Wanderers** are met again further down. A `WandererDef` is a list of stages, each at a node of kind `wanderer`, with what is said there, what is given, asked for or sold, and what must be so before they go on. They never go while the player is standing there. A stage in an area that does not exist is passed over, and told once it does.

These places are waiting. The area must have a node of kind `wanderer` with this id and `who`, or `src/world/areas.test.ts` fails:

| Area | Node id | `who` |
|---|---|---|
| `catacombs` | `ibbot` | `ibbot` |
| `archive` | `ibbot` | `ibbot` |

Ibbot's words are written. The node's name and its place on the map are yours. If you add a wanderer, add their later places to this table.

**Scratched messages** are the area's `messages`: none, one or two to a chamber, on the walls beside the field. About one in three should be a `lie`. Keep them under 60 characters. Ids are kept in the save, so do not change one that has shipped.

## 8. How it looks and sounds

- `portraits`: units are orb diameters, the origin is the middle of its cells, `reach` is half its width and height. The kit is `src/render/portrait-kit.ts`. Dark body on `body`, what glows on `lit`. Told apart by outline at 40 pixels, before colour.
- `scene` and `ground`: the kit is `src/render/backdrop-kit.ts`. Keep the middle of the wall dark and quiet, since the glass hangs in front of it. Ids inside `ground` must begin with the area's id.
- `accents`: the vigil line, the map's paths and places, the boss's door. Leave text and buttons as they are.
- Music is data for two players, `ExploreScore` and `BossScore` in `src/audio/types.ts`. Pitches must be in `MODE` (`src/audio/pitch.ts`). `hall` near 0 is a small dry room, and `toll.then` makes a phrase of the toll. Change the tempo, the voices, the chords and the noises, not only the notes. An `ExploreScore` may have a `tune`, sung line by line over chords of its own. `scraps` has pieces of a melody drift by, and `tunes` puts one over a boss's phrases. The title's is in `src/audio/motif.ts`.

## 9. Tone

Quiet, mournful, dry. GDD §2 has the vocabulary.

- **Places** are named for what they were, then for what is wrong with them: the Font Without a Floor, the Listing Nave. Never an adjective for how frightening it is.
- **Enemies** are a trade, a habit or a thing: the Sexton, Pew Mourner, Guttering. No proper names, no "dark", "blood", "doom".
- **People** speak plainly, about small things, and past the point. They never explain the world. Two short lines, then stop. A joke may be there, but nobody is telling it.
- **The epitaph** says what is left, not what was won.
- **Messages** are what someone would have had time to scratch: `The neck first. Then stand back.` A lie should be one that a tired person could believe.
- Everything is original. If a name or a line reminds you of a game, change it.

### The last area

The `throne` is marked `last` in its `AreaDef`, and has `ending` in its words. When its boss is dead, the card that follows ends the tale and offers the next cycle, and so does the boss's door on the map from then on. `turnVigil` in `src/world/cycle.ts` begins it: back to the first Lantern, `cycle` one higher, and `progress`, `met` and `lockedChests` empty. Whatever else a new cycle should change goes there. No other area may be `last`.

## 10. Before a PR

| Run | It checks, for every registered area by itself |
|---|---|
| `pnpm check` | Types, the build and its size. `src/areas/areas.test.ts`: that the area has all it needs with only the Chapel beside it. `src/world/areas.test.ts`: the map, the words, the loot, the wanderers' places, and 250 clots of every chamber. `src/sim/gloam.test.ts`: random battles leave the board whole. `src/render/renderer.test.ts` and `foes.test.ts`: the screen keeps up with the sim from its events. `src/render/areas/areas.test.ts`: a portrait for every enemy in every phase, the walls and the map at three sizes. `src/audio/score.test.ts`: the music |
| `pnpm balance --area <id>` | Win rates at the level and with the sling it is made for, and what a pass is worth. `--all` has a line for every area |
| `pnpm balance --whole` | Whole games, with levels, gear and merchants: levels on entry and deaths by area. Say how to go down a new area in `scripts/balance/ways.mjs` |
| `pnpm balance --whole --cycle 3` | The same from a later cycle, for somebody who has finished the one before, with how often each chamber was won. None should be under 15% |
| `pnpm audio-check` | Every track, and every sound of an enemy's own, for loudness |
| `pnpm shot --area <id> --all` | A picture of the map, every chamber, every person and the ending, in `shots/<id>`. Look at them |
| `pnpm e2e` and `pnpm check:offline` | That the game still plays |

`src/testing/proving.ts` is an area that is not in `src/areas`, with one of everything. `VITE_PROVING=1 pnpm dev` puts it under the Chapel, and `pnpm shot --proving --area proving --all` takes its picture.
