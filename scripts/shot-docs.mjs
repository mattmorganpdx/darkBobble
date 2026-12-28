// Takes every picture in docs/screens again, with shot.mjs and shot-combat.mjs. Run `vite build` first. It takes long, so:
//   node scripts/shot-docs.mjs [--only map,levelup] [--group area:throne]    some of it, by the name of a file or of a group
//   node scripts/shot-docs.mjs --list    every group, and the files in it
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

const DIR = 'docs/screens';
const SMALL = ['--size', '360x640'];
/** Files named for the screen they show. */
const same = (...names) => Object.fromEntries(names.map((name) => [name, name]));
/** The same, with what they are called for how they were taken. */
const as = (ending, ...names) => Object.fromEntries(names.map((name) => [name + ending, name]));
const small = (...names) => as('-360x640', ...names);

/** For each group: what shot.mjs is to be told, and the screen for each file. */
const GROUPS = {
  start: [[], same('title', 'title-first', 'origin-lampwright', 'origin-votary', 'origin-gleaner', 'origin-wretch', 'lantern-cold', 'kindled', 'lantern', 'lantern-room', 'levelup', 'menu')],
  maps: [[], same('map', 'map-first', 'map-late', 'map-merchant', 'map-chest', 'map-wanderer', 'map-oaths', 'chest', 'wanderer')],
  gear: [[], same('equipment', 'equipment-slots', 'slings', 'charms', 'rites', 'rites-none', 'pack', 'pack-chamber', 'merchant', 'merchant-rites', 'merchant-confirm', 'merchant-sell', 'smith', 'smith-mended')],
  chambers: [[], same('chamber', 'nave', 'door', 'pause', 'abandon', 'humours', 'message-read', 'hint-aim', 'hint-parry', 'pause-oath')],
  outcomes: [[], same('victory', 'victory-chest', 'victory-loot', 'victory-lever', 'victory-boss', 'victory-task', 'victory-rank', 'victory-phial', 'victory-phial-left', 'victory-slot', 'closing', 'death', 'woken')],
  oaths: [[], same('oaths', 'oath', 'oath-change', 'oath-sheet')],
  options: [[], same('options', 'backup', 'backup-ask')],
  well: [[], { ...same('well-spoils', 'well-marks', 'well-phial'), 'deepwell-head': 'well', 'deepwell-lantern': 'well-lantern-new', 'deepwell-map': 'map-well', 'deepwell-records': 'records', 'deepwell-records-full': 'records-full', 'deepwell-turn': 'floor-turn', 'deepwell-warden': 'floor-warden', 'deepwell-boss': 'well-boss', 'deepwell-death': 'well-death', 'deepwell-floor-208': 'well-chamber-deep' }],
  far: [[], same('title-cycle', 'closing-turn', 'closing-turn-late', 'merchant-cycle', 'infuse', 'chamber-hushed', 'floor-long', 'records-marks', 'card', 'card-death')],
  small: [SMALL, { ...small('backup-refused', 'chamber-hushed', 'closing-turn', 'closing-turn-late', 'floor-long', 'infuse', 'map-oaths', 'merchant-cycle', 'oath', 'oaths', 'options-sight', 'pause-oath', 'records-marks', 'title-cycle', 'victory-rank', 'well-marks', 'well-spoils', 'card', 'card-death'), 'deepwell-floor-1998-360x640': 'floor-deep', 'deepwell-pause-360x640': 'well-pause', 'door-small': 'door' }],
  large: [[...SMALL, '--options', '{"largeText":true}'], as('-large-360x640', 'levelup')],
  bold: [['--options', '{"boldOrbs":true}'], { 'humours-bold': 'humours' }],
  ...Object.fromEntries(['deuteranopia', 'protanopia', 'tritanopia'].map((sight) => [sight, [['--options', '{"boldOrbs":true}', '--sight', sight], { [`humours-bold-${sight}`]: 'humours' }]])),
  left: [['--options', '{"bigSigils":true,"leftHanded":true}'], { 'humours-big-left': 'humours' }],
  desk: [['--mouse', '--size', '1280x800'], { 'desk-chamber': 'chamber', 'desk-map': 'map', 'desk-pause': 'options-pause' }],
  'hoard-charms': [['--size', '390x2140'], same('hoard-charms')],
  'hoard-rites': [['--size', '390x1420'], same('hoard-rites')],
  'hoard-slings': [['--size', '390x1500'], same('hoard-slings')],
  below: [['--proving'], { ...same('map-descend', 'travel-areas'), 'closing-below': 'closing' }],
  'area:proving': [['--proving', '--area', 'proving'], { 'proving-ceiling': 'ceiling', 'proving-pillar': 'pillar' }],
  'area:catacombs': [['--area', 'catacombs'], { ...as('', 'map', 'boss-1', 'boss-2', 'boss-3', 'curtained-walk', 'rendering-room', 'shelved-twice'), elite: 'bearers-turning' }],
  'area:archive': [['--area', 'archive'], { ...as('', 'map', 'boss-1', 'boss-3', 'loans', 'locked-case', 'quiet-room', 'stacks'), 'boss-2-shut': 'boss-2', elite: 'card-index' }],
  'area:gardens': [['--area', 'gardens'], { ...as('', 'map', 'boss-1', 'boss-2', 'boss-3', 'glasshouse', 'hatching-shed', 'orchard'), elite: 'hedge' }],
  'area:foundry': [['--area', 'foundry'], { ...as('', 'map', 'boss-1', 'boss-2', 'boss-3', 'quench'), bellows: 'bellows-loft', slag: 'slag-walk', elite: 'founders-floor' }],
  'area:throne': [['--area', 'throne'], { ...as('', 'map', 'map-over', 'landing', 'announcements', 'petitions', 'anteroom', 'guide-out', 'ending'), 'seat-1': 'boss-1', 'seat-2': 'boss-2', 'seat-3': 'boss-3' }],
  'area:throne, small': [['--area', 'throne', ...SMALL], { 'ending-360': 'ending' }],
};
// An area's own files begin with its name.
for (const [name, group] of Object.entries(GROUPS)) {
  const area = /^area:(\w+)/.exec(name)?.[1];
  if (area && area !== 'proving') group[1] = Object.fromEntries(Object.entries(group[1]).map(([file, screen]) => [`${area}-${file}`, screen]));
}

/** What shot-combat.mjs takes, each so many seconds in. The rest it takes by `--gear`. */
const SCENES = ['parry', 'boss', 'boss-strike@0.45', 'hollow@0.6', 'phase@0.35', 'stagger@0.2', 'cast', 'aim-driven', 'aim-ember'];
const SMALL_SCENES = ['choose-humour@0.3', 'gear-full'];

const { values } = parseArgs({ args: process.argv.slice(2).filter((a) => a !== '--'), options: { only: { type: 'string' }, group: { type: 'string' }, list: { type: 'boolean', default: false } } });
const only = values.only?.split(',');
const groups = values.group?.split(',');
const failed = [];
const run = (script, args, what) => spawnSync(process.execPath, [`scripts/${script}`, ...args], { stdio: 'inherit' }).status === 0 || void failed.push(what);

for (const [name, [args, files]] of Object.entries(GROUPS)) {
  const wanted = Object.entries(files).filter(([file]) => !only || only.includes(file));
  if (wanted.length === 0 || (groups && !groups.includes(name))) continue;
  if (values.list) {
    console.log(`${name}: ${wanted.map(([file]) => file).join(', ')}`);
    continue;
  }
  const dir = mkdtempSync(join(tmpdir(), 'ashen-vigil-docs-'));
  run('shot.mjs', [...args, '--all', dir, '--only', [...new Set(wanted.map(([, screen]) => screen))].join(',')], name);
  const taken = readdirSync(dir);
  for (const [file, screen] of wanted) if (taken.includes(`${screen}.jpg`)) copyFileSync(join(dir, `${screen}.jpg`), join(DIR, `${file}.jpg`));
  rmSync(dir, { recursive: true });
}
const isCombat = !only && (!groups || groups.includes('combat'));
if (values.list) console.log('combat: everything named combat-');
else if (isCombat) {
  run('shot-combat.mjs', [DIR, ...SCENES, '--gear'], 'combat');
  run('shot-combat.mjs', [DIR, ...SMALL_SCENES, ...SMALL], 'combat, small');
}
if (failed.length > 0) {
  console.error(`Not all of these could be taken: ${failed.join(', ')}`);
  process.exit(1);
}
