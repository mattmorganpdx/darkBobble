# Ashen Vigil

Phone-first orb-shooter RPG in the browser. Read `docs/GDD.md` (design) and `docs/ROADMAP.md` (milestones) before changing anything, and `docs/AREAS.md` before making or changing an area.

## Commands

- `pnpm dev` — dev server
- `pnpm check` — typecheck + tests + build. Must pass before a PR.
- `pnpm test` — vitest only
- `pnpm shot [out.png] --screen NAME` — headless phone-sized screenshot of the built game; `--all DIR` takes every screen, `--area ID --all` every place in one area
- `pnpm balance` — bots play every chamber of the Chapel, or of `--area ID` (`--whole` for whole runs, `--deepwell` for the Deepwell, `--build NAME` for other origins, `--whole --cycle N` for whole runs that begin in a later cycle, `--deals` to find a fair clot again for every chamber of the later cycles, which is what `src/data/cycle-changes.ts` holds)
- `pnpm balance:gear` — every sling, charm and rite against the plain kit
- `pnpm perf` — how fast the built game is with the processor held back: heavy moments, start-up, idle screens and memory (`frames`, `start`, `idle`, `heap`; `--against DIR` for a before and after)
- `pnpm e2e` — plays the built game by touch in headless Chrome, from a new game through death and back

## Rules

- All content is original. Never use names, characters, level layouts, music or art from existing games. Use the vocabulary in GDD §2.
- `src/sim` and `src/world` are pure simulation: no DOM, no `window`, no `Date`, no `Math.random`. Randomness comes from `src/core/rng.ts`. They are unit-tested in Node.
- The sim is turn-based. A command goes in, the state is mutated, a list of `BattleEvent`s comes out (`src/sim/types.ts`). `src/render`, `src/ui` and `src/audio` play events back and read state. They never mutate sim state.
- Sim state must be plain JSON (no classes, Maps, Sets or functions) so it can be saved after every turn.
- Cross-module contracts live in each module's `types.ts`. Changing one is allowed when the issue needs it, but call it out in the PR description — other work depends on them.
- Sim units: one orb diameter = 1, x right, y down, row 0 is the ceiling. Angles are radians from straight up, positive to the right.
- Portrait phone is the target: 390×844 CSS px is the reference screen. Touch targets at least 44 px.
- No runtime dependencies. No asset downloads: art is drawn on canvas, audio is synthesized.
- Everything about one area is in folders under its id, and `src/areas/<id>.ts` is the one parcel that gathers them into its own on-demand chunk (see `docs/AREAS.md` §2). Do not name an area anywhere else. The game asks for an area with `canReach` / `loadAreas` before changing state; `src/sim` and `src/world` stay synchronous. `pnpm check` fails if the JS loaded before the title passes 400 kB (`pnpm size` prints the table).
- Tunable numbers live in data tables (`src/sim/tuning.ts`, `src/data/*`), not scattered through logic.

## Workflow

One GitHub issue per branch per PR. Stay inside the module(s) the issue names; if you must touch another, keep it minimal and say so. PR body: what changed, how you verified it, anything you were unsure about, `Closes #N`.
