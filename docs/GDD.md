# Ashen Vigil: game design

A dark-fantasy orb-shooter RPG for the phone. You aim, bank shots off the walls and match three, as in the arcade bubble shooters of the 90s. Around that sits a punishing, patient action-RPG: stats, gear, lanterns to rest at, bosses to learn, and a currency you lose when you die and can win back if you return to where you fell.

Everything here is original: names, places, creatures, art and sound. The genre mechanics are shared with many games; nothing is taken from any one of them.

## 1. Pillars

1. **The shot is the game.** One thumb, one aim, one release. Every system must make the next shot more interesting, never get in its way.
2. **Death teaches.** Chambers are the same each time you return, so you learn them. Dying costs something real and gives you a reason to go back.
3. **Builds matter.** Two players at the same level should be able to play differently: a heavy sling that punches through, a caster who charges rites, a gambler stacking fortune.
4. **No end.** The Vigil turns over into harder cycles, and the Deepwell goes down for as long as you can.
5. **Phone first.** Portrait, one-handed, playable offline, resumes exactly where you left it, fine in 90-second sittings.

## 2. Fiction

The Lanterns that guided the dead have gone out. Souls that cannot pass on harden into **soulglass**: orbs of coloured glass that clot together and sink through the shafts of the **Underkeep**. Three souls of one humour, brought together, remember what they were and go free.

You are the last **Lampwright**. You carry a censer-sling that throws soulglass, a few phials of lamp oil, and the duty to relight the Lanterns on the way down. The things that live in the clot, the **Gloam**, would prefer the dark.

Tone: quiet, mournful, dry. Sparse item descriptions that hint at the story. No jokes in the UI; the occasional bleak one in a description.

Vocabulary (use these, consistently):

| Term | Meaning |
|---|---|
| Soulglass, orb | The coloured spheres |
| Humour | An orb's colour: Ember (red), Tide (blue), Moss (green), Gilt (yellow), Dusk (violet), Bone (white) |
| Clot | The hanging mass of orbs in a chamber |
| Chamber | One battle |
| Lantern | Rest point: checkpoint, level up, refill |
| Motes | Currency and experience. Dropped on death |
| Remnant | Your dropped motes, lodged in the clot where you fell |
| Phial | Healing charge, refilled at a Lantern |
| Rite | A spell, charged by freeing souls |
| Charm | Passive trinket |
| Gloam | Enemies |
| The Press | The clot sinking toward you |
| Cycle | One full pass through the Underkeep (New Game+ is cycle 2, and so on) |

Banner lines: death **THE LIGHT FAILS**, boss kill **VIGIL KEPT**, an ordinary win **CHAMBER STILLED**, lantern lit **LANTERN KINDLED**, remnant recovered **MOTES RECLAIMED**.

## 3. The chamber (core mechanics)

### 3.1 Field

- A hex-packed grid, **8 orbs wide**: even rows hold 8 cells, odd rows 7, offset by half an orb.
- Sim units: one orb diameter = 1. Field width = 8. Row pitch = √3/2.
- Row 0 is the ceiling. A chamber may be far taller than the screen; the view shows the bottom of the clot.
- The **vigil line** sits 12 rows below the top of the view. If any orb rests at or below it after a turn, you die.
- The sling sits bottom centre, below the vigil line.

### 3.2 The shot

- Drag anywhere to aim, release to fire. An aim guide shows the path; its length and how many bounces it shows depend on Insight. Everyone sees one.
- Angle is limited to 80° either side of straight up.
- The orb flies straight, reflects off the side walls, and stops when it touches an orb or the ceiling. It snaps to the nearest empty cell.
- **Three or more touching orbs of one humour** including the new one go free (pop).
- Anything no longer connected to the ceiling **falls**. Falling orbs are worth more than popped ones.
- You see the current orb and the next. You can **swap** them (tap the sling). Higher Insight shows more of the queue.
- The queue only offers humours still present in the clot.

### 3.3 The Press and the view

- The view follows the lowest orb: at chamber start it sits 8 rows down the view. When you clear the bottom, the clot sinks to keep its lowest orb there, revealing more from above.
- **The Press**: each turn that frees nothing adds to a miss count. At the chamber's miss limit (5 by default, shown as pips), the clot sinks one extra row and the count resets. Enemies can also press.
- A large clear (7+ orbs freed in one turn) pushes the clot back one row, if it has been pressed.

### 3.4 Turn order

The sim is turn-based and has no clock. One turn:

1. Player action: fire (or a rite that takes the turn).
2. Attach, pop, fall. Damage to enemies. Deaths, then anything they were holding falls.
3. Relics that fell are collected (motes, chests, your remnant).
4. Gloam phase: each living enemy's intent counts down; at zero it acts.
5. The Press. Check victory, then death.
6. Refill the queue.

Swapping and drinking a phial are free actions.

### 3.5 Special cells

| Cell | Behaviour |
|---|---|
| Stone | No humour. Never pops. Falls when cut loose |
| Fogged orb | Humour hidden until an adjacent orb pops or you hit it |
| Cursed orb | Pops normally, but each one popped adds curse build-up. Dropping it instead is safe |
| Chained orb | Needs to be in two matches: the first breaks the chain |
| Ember orb | When popped, bursts and frees its six neighbours. One thrown from the sling bursts where it lands, matched or not |
| Wild orb | Counts as any humour |
| Relic | A chest, a key, a lever, a phial, a cache of motes or your remnant. Cannot be popped. Cut it loose to collect it |
| Gloam | An enemy. See §4 |

### 3.6 Goals

Each chamber has one: **Free them all** (clear the clot), **Slay** (kill every Gloam), **Reach** (cut loose a specific relic), or **Boss**.

## 4. Combat

### 4.1 You

- **Health.** Enemy strikes reduce it. At zero you die. The vigil line kills outright.
- **Phials.** Tap to drink: restores a share of health. Free action. Three to start (a Lampwright has four), and three more to find, each once for a character. Two hang in the first cycle, one in each half of it, in the chamber of an elite on the way to the boss. A warden of the Deepwell leaves the third: the first beaten at floor 25 or deeper. One that is found is full, and is kept through every cycle.
- **Curse** builds up from cursed orbs and some enemies. When the bar fills you are hollowed: max health halved until you rest or use a cure.

### 4.2 Hurting the Gloam

Enemies live in the clot, in one cell or several.

- **Freeing damage.** Each orb popped next to an enemy hurts it for your Might-scaled power. Popping its weakness humour doubles it.
- **Strike damage.** Landing a shot directly against an enemy does a small Finesse-scaled hit, with a chance to crit.
- **The drop.** Cutting an enemy loose from the ceiling makes it fall. Ordinary Gloam die outright. This is the big play, and chambers are built to offer it.
- **Rooted** enemies (bosses, some elites) hold themselves up and count as attached to the ceiling. They cannot be dropped; orbs hanging from them stay up.
- **Falling orbs** that pass a rooted enemy on the way down do not hurt it. Keep it simple.

### 4.3 Intents and the parry

Every enemy shows what it will do next and in how many turns.

- **Parry.** Hurt an enemy on the turn before it acts (countdown at 1) for at least its poise value in one turn and it **staggers**: the action is cancelled, the countdown resets, and it takes half again as much damage until it recovers next turn.
- This is the timing skill of the game. The guide and the intent icon flash when a parry is on.

### 4.4 What enemies do

Actions are data, shared by every enemy: `strike` (damage you), `press` (sink the clot a row), `petrify` (turn nearby orbs to stone), `shroud` (fog nearby orbs), `taint` (curse nearby orbs), `grow` (add orbs around itself), `mend` (heal itself or another), `summon` (place a lesser Gloam), `snatch` (turn your loaded orb to stone), `recolour` (scramble nearby humours).

Some of the Gloam are more than their actions. **Armour** dulls what orbs do to them, unless the orbs are of their weakness. A **shield** holds until one humour is freed beside it. Some **hide** until they are about to act, some **move** along the clot, some **explode** when slain where they hang, and some have an **aura** that strengthens the others around them. The drop answers all of these.

### 4.5 Bosses

Multi-cell, rooted, with phases at health thresholds. Each has a pattern of intents to learn, a weakness humour, and one mechanic that is its own. A boss chamber is won by killing it; the clot around it regrows through its `grow` action so there is always something to match.

## 5. The character

### 5.1 Stats

Level = the sum of what you have bought. Each level costs more motes than the last.

| Stat | Does |
|---|---|
| **Vigor** | Max health |
| **Might** | Freeing damage |
| **Finesse** | Strike damage, crit chance |
| **Insight** | Aim guide length and bounces; queue depth at thresholds; shows enemy numbers |
| **Attunement** | Rite slots at thresholds; rite charge rate |
| **Fortune** | Motes gained, loot, chance of a wild orb in the queue |

Soft caps: returns fall off after 20 and again after 40, so no stat is ever useless and none is the only answer.

Past level 12, **every level also adds 4% of the whole to health and to harm**, whatever stat it was spent on. The soft caps are there to spread points about, and by themselves they would make a level worth half as much at 30 as at 1. With both, five levels are worth 14 to 33% more health and harm at any depth of the first cycle, and that is about what turns a boss that wins three times in four into one that loses two times in three.

**Levels and gear.** Of what a freed orb's harm grows by between the first Lantern and the Throne, about three quarters comes from levels and one quarter from the sling's reinforcement. Health comes from levels alone. Each area is made for a level and a sling (`docs/AREAS.md` §3): at depth one reinforcement does for harm about what one level does, and nothing for health. So a sling left as it was found is felt from the Archive down, and a sling mended to the last does not carry somebody who has stopped levelling. Charms and rites are not counted in this. They are the player's margin.

### 5.2 Origins

Chosen at the start; only a starting spread and kit. All can become anything.

- **Lampwright**: even stats, the plain sling, one extra phial.
- **Bellfounder**: Vigor and Might, a heavy sling.
- **Glasscutter**: Finesse and Insight, a light sling, long guide.
- **Votary**: Attunement, a staff that charges rites and one rite from the start, low health.
- **Gleaner**: Fortune, few stats, a sling that pays and a charm.
- **Wretch**: all stats at the floor, nothing but the sling. For those who want it.

### 5.3 Slings (weapons)

A sling changes how a shot behaves, not just a number. Each scales with one or two stats (grades E to S) and can be reinforced +1 to +10 with glass shards.

Examples: **Censer-sling** (plain, balanced). **Bell-hammer** (the shot shatters the first orb it touches and lodges behind it; the Press counts double). **Needle** (weak, fast; a crit pierces, or bites deeper where there is no room behind). **Votive Staff** (rites charge faster; weak strike). **Twin Thurible** (fires the current and next orb together in a narrow V). **Long Ladle** (throws over the front row).

**Lees.** A sling at +10 takes no more shards. A smith can then work lees into it, which only wardens deep in the Deepwell leave: one of six small things to a sling (a little more harm, a longer guide, some health as a chamber begins), and another in its place whenever there are lees for it. What was there before is lost.

Nine in all, and every stat has one that grows with it. The Deepwell has two more (§6.4). The full lists of slings, rites and charms are `src/data/{slings,rites,charms}.ts`; where each is found is in `src/data/areas/*-gear.ts`.

### 5.4 Rites (spells)

Charged by freeing orbs; each has a cost in charge. Equipped at a Lantern, as many as your Attunement gives slots.

Examples: **Kindle** (load an ember orb). **Accord** (load a wild orb). **Unbind** (free every orb of the humour you tap). **Stillness** (the Gloam skip their next phase). **Lamplight** (clear fog, show the whole queue for the chamber). **Reprieve** (push the Press back two rows).

Twelve in all: cheap ones to use as a habit, dear ones to save for a moment. An order gives one more (§6.5), and the Deepwell three (§6.4).

### 5.5 Charms

Passive. Two slots to start, and two more to be won for good: the boss of the third area leaves the third and the last boss the fourth, each the first time it is slain, so that the second cycle is played with four. The equipment screen shows those still shut, and hints where to look. Examples: more health but a shorter guide; motes on parry; a phial sip on every 10-orb clear; the first death in a chamber leaves you at 1 health instead. Twenty-four in all, several with a cost as well as a gift, and eleven more that only the orders give (§6.5), eight that only the Deepwell does, and six that are for sale once the Vigil has turned (§6.4).

### 5.6 Consumables

Prices follow the player down: a merchant anywhere asks what a mote is worth in the deepest area come to this cycle, so a flask always costs about as many chambers as it did in the Chapel. What they pay does not go up. For a sling, they pay for the shards in it as well.

Phials (refilled at Lanterns), pitch flasks (burst on impact), homeward wick (return to the last Lantern with your motes), cure-all.

## 6. The world

### 6.1 Structure

The Underkeep is a chain of **areas**. Each is a small map of nodes: Lanterns, chambers, an elite, a treasure chamber, sometimes a merchant or a wanderer, and a boss behind a sealed door.

- From a Lantern you travel node to node. Health, phials and curse carry between chambers.
- **Resting at a Lantern** refills health and phials, cures curse, and **resets every chamber** in the area (bosses and opened shortcuts stay done).
- A chamber's layout is fixed for the cycle: the same clot every time you return. The queue is not.
- From any lit Lantern you can **travel** to any other, in any area. It is not a rest.
- Behind a slain boss's door is the way down to the next area. What was done in an area stays done, and resting fills only the area you rest in.
- **Shortcuts**: some chambers hold a lever relic. Drop it and a short path from the Lantern to the boss opens for good.

### 6.2 Death

- **THE LIGHT FAILS.** You wake at the last Lantern you rested at. Everything resets as if you had rested.
- Your carried motes stay behind as a **remnant**, a relic lodged in the clot of the chamber where you died. Cut it loose to take them back.
- Die again first and they are gone.

### 6.3 Areas (cycle 1)

1. **The Sunken Chapel**. Tutorial in all but name. Boss: **the Chandler**, a mass of candle wax that grows its own clot.
2. **Tallow Catacombs**. Stone and chains. Boss: **the Ossuary Twins**.
3. **The Drowned Archive**. Fog and recolouring. Boss: **the Reader Beneath**.
4. **Moth Gardens**. Summoners, curse. Boss: **Mother of Moths**.
5. **The Foundry of Bells**. Pressers, armour. Boss: **the Bell That Eats**.
6. **The Lightless Throne**. Everything. Boss: **the First Lampwright**.

Each area has its own humour of trouble, its own shapes of clot, and its own look and sound. Each is worth about seven levels the first time through, and is meant to cost a Lampwright a handful of deaths. How to make one is in `docs/AREAS.md`.

### 6.4 No end

- **The Vigil turns.** Beating the last boss starts the next cycle with your character intact. Enemies scale, and each cycle up to the seventh changes one thing for good and puts one new charm on Osk's shelf, which answers it. After that only numbers climb, and the game says so. The second cycle begins a little past where the first ended. By the bots, an area costs up to three deaths in it, and the Throne about seven; in the seventh they cost up to fifteen, and the Throne twenty.

| Cycle | Changed for good | For sale at the Poor-Box |
|---:|---|---|
| 2 | Every clot has sunk a row | Door-wedge |
| 3 | No countdown is shown until it is at 1 | Twice-shy |
| 4 | The first act of every Gloam comes a turn sooner | Primed Taper |
| 5 | One more Gloam in every ordinary chamber | Passing Bell |
| 6 | A weakness does half as much again, not double | Blank Bead |
| 7 | Bosses begin in their second phase, a fifth of their health gone | Counterweight |

  - The title and the card at the end of a cycle say what the change is. None of it is so in the Deepwell, which goes by level.
  - The clots of cycles 2 to 7 are dealt by the bots, so that none is a wall (`FAIR_DEALS` in `src/data/cycle-changes.ts`). From the eighth they are those of the seventh.
- **The Deepwell.** Opens after the first boss, from a well-head in the Chapel and from the title. An endless descent of generated chambers, called floors, with a Lantern every five.
  - A run begins at the top or at any Lantern already lit. You go in rested, wherever you were, and come out where you were. You may only climb out at a Lantern; a homeward wick goes up to the last one.
  - A floor comes from the well's seed and its number. For the first twenty each five are of one area; after that two areas mix on every floor. The last before a Lantern has a **warden**: an elite, or from floor 25 perhaps a boss.
  - Only a quarter of what a level puts somebody further down counts toward how hard the first floor is, so a stronger character has a longer way to go before the well catches up with them. What the floors pay goes by all of it. From the first floor it gets harder without end, and the deeper it is, the less your level says about it.
  - A **turn of the well** is a standing rule for the five floors to the next Lantern: one from floor 6, two at once from 61, three from 151.
  - **Wardens leave what is found nowhere else**: from floor 10 perhaps a sling, a rite or a charm of the well's own, and never one that is owned. There are five depths of it, at 10, 25, 50, 100 and 200. From floor 25 every warden leaves lees as well (§5.3), and more the deeper they are. The first of them leaves a phial too (§4.1).
  - **The long way down**: each floor won since the run began makes motes from orbs and the slain worth 2% more, up to double, until the run ends. So a run from the top has something that one from a Lantern has not, and it goes past more wardens.
  - Dying ends the run, and the motes carried hang on that floor. Until they are fetched or lost, the next run is down the same well. Otherwise it is a new one each time.
- **Records**: the deepest floor for each origin, and from which Lantern; the deepest in one run from the top; the most turns in one; and motes, deaths and cycles. They outlast a Vigil begun over.
- **Milestones**, at floors 25, 50, 100, 250, 500 and 1000: a title on the records and a mark cut in the rim of the well. They are for show. They go by the deepest floor there has been, so they are records too.
- **The card**: a picture of origin, level, deepest floor, title, lifetime motes, cycle and oath, made from the records or after a death in the well. The phone's own way of sharing sends it, or it is saved. The game sends nothing.
- **Lifetime motes freed** is the game's score. The counter has nine digits and stops at 999,999,999.

### 6.5 Others

- **Wanderers**: a handful of characters met at fixed nodes whose short stories advance when you find them again. Some sell, one reinforces slings, one teaches rites.
- **Scratched messages**: short lines on the walls beside the field, up to two in a chamber. Tap one to read it. Some lie.
- **Oaths**: six orders, each once a trade or a habit, sworn to one at a time at a place in the Chapel. The first oath is free. To change costs half of the next level in motes, and what was done for the old one is kept.
  - Each order has five **ranks**. Three tasks earn one, counted in chambers won while under the oath. The first takes a few chambers, the third most of a cycle's first half, the last a second cycle.
  - Each has a **standing bonus** from the first rank, which every rank makes stronger, and gives something of its own at the third and the fifth. By itself no bonus is worth more than 12 points of win rate over an area, or against its boss.

| Order | Asks for | Bonus |
|---|---|---|
| The Rope-Cutters | Drops | A drop hurts every Gloam, and pays more |
| The Quiet Counters | Parries | A parry gives back health |
| The Wick-Trimmers | Rites | A chamber begins with charge |
| The Well-Sounders | Depth, and chambers without a rest | Each Gloam slain gives back health |
| The Abstainers | No phials | More harm when hurt, less from a phial |
| The Gilders | Gilt | Gilt orbs do more harm |

## 7. Presentation

- **Portrait canvas**, drawn procedurally. Orbs are dark glass with a glow in their humour and a **sigil** per humour, so colour is never the only cue.
- Palette: near-black stone, tarnished gold, bone white, one saturated colour per humour. Serif type, wide letter-spacing for titles.
- Menus are DOM over the canvas: large touch targets, readable at arm's length.
- **Audio** is synthesized in the browser: a low drone per area, bell and choir tones, glass sounds for the orbs, a theme per boss. Silent until the first touch.
- Feedback you can feel: a short vibration on pops, drops and hits where the phone supports it.
- **Options** (`src/core/options.ts`), from the title, the map's menu and the pause panel, kept apart from the save: sound levels, vibration, reduced motion (as the device has it, unless told otherwise), playback 1.6 times as fast, how finely the field is drawn, fine aim, tap to fire, left-handed layout, high-contrast orbs, larger sigils, larger text, hints, keeping the screen on. None of them changes what a shot does.
- **High-contrast orbs** (`src/render/bold.ts`): for each humour a flat glass as light or dark as no other, with a pattern of its own, a thick rim and a white or black sigil. All six must be told apart without colour: look at them with `pnpm shot --screen humours --options '{"boldOrbs":true}' --sight deuteranopia`.
- Text in the style sheets is sized `calc(16px * var(--type))` up to 19 px, so that larger text reaches it. Canvas text is not.
- **Off the phone** the field stays a column in the middle. From 960 px wide a screen's card stands beside what it is about, and from 1200 px the pause and the options stand beside the field. A mouse aims by moving and fires by a click. Keys: left and right aim (with shift, slowly), up or space fires, S swaps, 1 to 4 rites, 5 to 7 items, Q a phial, Escape pauses. A phone on its side is asked to turn.

## 8. Technology

- TypeScript, Vite, Canvas 2D. No runtime dependencies. No downloaded art or audio.
- **The simulation is pure and deterministic**: no DOM, no clock, seeded randomness. A turn goes in as a command and comes out as a list of events. The renderer plays the events back; bots play thousands of chambers in Node for balance.
- **Saves** in `localStorage`, versioned and migrated, written after every turn so a closed tab loses nothing.
- **Backup** (`src/world/backup.ts`): the save as one line of text with a checksum, to a file or copied. It is brought back through the same migrations, and what it replaces is set aside and can be put back. After the first chamber won, the browser is asked to keep what is stored.
- **Installable**: web app manifest and a service worker, playable offline.
- **Areas load on demand**: the Chapel comes with the game, and each other area is a chunk of its own, fetched when it is about to be needed (`src/areas`). The service worker fetches them all in the background on the first visit, so that the whole game is playable offline after it.
- Deployed to GitHub Pages from `main`.
- **Quality**: the field is drawn at up to three device pixels to a CSS pixel, and steps down to two and to one and a half on a phone whose frames run long (`src/render/quality.ts`). The options have it: by itself, fine or light.
- Budgets: under 400 kB of JavaScript, uncompressed, before the title screen (`pnpm check` measures it), 60 fps on a mid-range phone, first paint under a second on a warm cache. `pnpm perf` measures what can be measured without a phone, and `docs/PHONE_CHECK.md` is for the rest.
