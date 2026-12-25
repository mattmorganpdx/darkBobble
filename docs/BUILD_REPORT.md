# Ashen Vigil: build report

What was built, how, what was checked, and what nobody has checked yet. Written when the last roadmap milestone merged, 24 December 2026.

Play it: https://mattmorganpdx.github.io/darkBobble/

## The brief

A deep, long, maybe unlimited game with the mechanics of an orb-shooter and RPG systems and a dark-fantasy mood, for a phone first. Public repository, deployed to GitHub Pages from `main`. Design, briefs and reviews by Claude Fable 5.2; the code by Claude Opus 5.6 workers, up to five at a time, each on one issue in its own git worktree. The playbook was the Rouge Racer build report.

## What exists

| | |
|---|---|
| Areas | Six, each with its own enemies, boss, chamber styles, backdrop, music, wanderers and scratched messages: the Sunken Chapel, Tallow Catacombs, Drowned Archive, Moth Gardens, Foundry of Bells, Lightless Throne |
| Character | Six origins, levels, six humours with weaknesses, phials, death that leaves a remnant to win back |
| Gear | Slings (upgraded and infused at the smith), rites, charms, items, a merchant, locked chests |
| The fight | Enemies hang in the clot and act on a countdown. Drops and matches harm them. A shot placed in time parries |
| No end | After the Throne the Vigil turns: cycles 2 to 7 each change one rule for good and add a charm; from 8 the numbers climb. The Deepwell is an endless descent with records, its own gear and six titles |
| Oaths | Six orders, each a standing bonus, five ranks of tasks |
| Around it | Options (sound, motion, aim, left-handed, high-contrast orbs, larger text), save export and import, desktop mouse and keys, a share card, installable and playable offline |

## How it is made

No engine and no runtime dependencies. TypeScript, Vite, Canvas 2D, Web Audio. All art is drawn in code and all sound is synthesized, so there is nothing to download but the script.

- **The simulation is pure and turn-based** (`src/sim`, `src/world`). A command goes in, the state changes, a list of events comes out. State is plain JSON and is saved after every turn. All randomness comes from one seeded generator.
- **Everything the player sees and hears replays those events** (`src/render`, `src/ui`, `src/audio`) and never changes the state.
- **One area, one parcel.** Everything about an area lives in folders under its id, gathered by `src/areas/<id>.ts` into a chunk fetched when the player can reach it. `docs/AREAS.md` is the guide to making one.
- **Numbers live in tables** (`src/sim/tuning.ts`, `src/data/*`).

Because the simulation is pure, bots can play it in Node. That is what made balance a measurement: `pnpm balance` plays every chamber hundreds of times, whole games from level 1, later cycles, the Deepwell, and any build or oath.

| | |
|---|---|
| Source | 30,700 lines of TypeScript, 7,800 of tests, 5,600 of scripts |
| Tests | 1,615 in 64 files |
| Download before the title | 276 kB (98 kB gzipped) of a 400 kB budget that `pnpm check` enforces |
| Everything | 644 kB (235 kB gzipped) in 14 chunks |
| Save version | 7, with a migration and a fixture for each earlier one |

## How it went

Twenty-six issues, twenty-seven pull requests, about twelve hours from the first commit to the last merge.

| Milestone | Issues | What |
|---|---|---|
| M1 | 1–15 | One chamber, then the Chapel end to end: sim, renderer, audio, offline, enemies, the game around the chamber, first balance |
| M2 | 16–21 | Gear rules, screens, effects, audio, the full roster |
| M3 | 24–29 | The many-areas foundation, then areas 2, 3 and 4 in parallel |
| M4 | 30–31 | Areas 5 and 6, the ending, the next cycle |
| M5 | 39–42 | On-demand area chunks, whole-game balance, the Deepwell, oaths |
| M6 | 48–50 | Options and accessibility, performance, the far end |

Every pull request passed two CI jobs before merge: `check` (types, tests, build, budget) and `browser` (the built game played by touch in headless Chrome from a new game through death and back, and again with the network off).

### What worked

- **Contracts first.** Each milestone began with one foundation issue that fixed the types the others would share. After it, four or five workers could build side by side with few conflicts.
- **A written guide for repeated work.** Areas 2 to 6 were built from `docs/AREAS.md` by five workers at once, and each came back whole.
- **Bots before opinions.** Every balance claim in a pull request came with a table that anyone can produce again.
- **Screenshots in the repository.** `pnpm shot` takes every screen at phone size. Reviewing a picture caught what a diff would not.
- **A budget that fails the build.** The download passed its limit once (527 kB with six areas in one file). Since then the check has failed the build instead of a person noticing.

### What went wrong

- **Merge order mattered.** "The way down leads to the next area that exists", so merging a deep area early would have sent a level 6 character into it. The deep areas waited and were merged in depth order.
- **Levels stopped helping.** A soft cap made the deep bosses unbeatable by levelling. Fixed for all areas at once in #46.
- **Later cycles were never looked at until the end.** Strike harm fell behind enemy health as levels rose, so a rooted enemy in cycle 2 was won 3% of the time. Fixed in #53, with a test that holds the ratio.
- **A shared scratch folder.** Workers overwrote one another's files until each had its own.
- **Local browser runs timed out** when five workers shared one machine. CI was the judge.

## Where the balance stands

Measured by a greedy bot that does not parry well; a person should do better at reading the field and worse at arithmetic.

| | |
|---|---|
| Bosses, five levels over the area's entry level | Won 61–71% of the time |
| Bosses at entry level | 19–30% |
| Whole game, cycle 1, deaths per area | 2, 4, 1, 2, 3, 5 |
| Cycles 2, 3, 5 | 29 or 30 of 30 runs finish |
| Cycle 7 | 22 of 30 finish; 21 median deaths in the Throne |
| Deepwell, median floor of death | 13 at level 8, 19 at level 40 (best run 63) |

Known to be off, and left until a person has played:

- A geared character finds cycle 1 easier than the handful of deaths an area that was aimed at.
- The Deepwell at level 40 ends at floor 19, not the 40 to 60 aimed at.
- Cycle 7's Throne is harder than intended.
- The worst pairing of an oath and a late charm adds about 20 points to a boss win rate; the limit was 15.
- A handful of single chambers sit outside their targets (the Hives, the Bulb Store, Shelved Twice).
- Deepwell records outlive a character, so a new one may find the Well-Sounders' depth tasks already done.

## What nobody has checked

Everything was tested in desktop Chrome pretending to be a phone, drawing in software.

- **No real phone.** Frame rate, heat, battery, the notch, the silent switch, vibration, keeping the screen on, the feel of the thumb. On the test machine a throttled frame takes 80 to 115 ms, most of it software drawing; the game's own work is 5 to 6 ms. `docs/PHONE_CHECK.md` is a fifteen-minute checklist that settles it.
- **Nobody has listened.** `pnpm audio-check` proves that sound is made and does not clip. Whether it is good is unknown.
- **No browser but Chrome.** Safari and Firefox are untried.
- **Sharing** the card from a phone's share sheet. Saving it as an image is tested.
- **Larger text** does not reach text drawn inside the chamber.

## Commands

```
pnpm dev             dev server
pnpm check           types, tests, build, download budget
pnpm e2e             the built game played by touch in headless Chrome
pnpm check:offline   the same with the network off
pnpm shot            screenshots of every screen
pnpm balance         bots play chambers, whole games, cycles, the Deepwell
pnpm balance:gear    every sling, charm and rite against the plain kit
pnpm perf            frame times under a throttled CPU
pnpm size            the download table
```
