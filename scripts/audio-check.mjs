// Renders the game's sound in headless Chrome and measures it: `pnpm audio-check [wavDir] [--only text]`
// Every cue and a stretch of every track is rendered at the default levels, as a player hears it, and again with every
// level at full and the ceiling taken off, to see how close it comes to clipping. Fails on silence, on clipping, on
// anything a phone's speaker would not play, on music that crowds the effects, and if the live API misbehaves.
// With `wavDir`, each one is also written there to listen to.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const args = process.argv.slice(2);
const onlyAt = args.indexOf('--only');
const only = onlyAt < 0 ? '' : args.splice(onlyAt, 2)[1];
const wavDir = args[0];

/** dBFS. `loud` is the RMS of the loudest 0.4 s; `phone` is the same without what a small speaker cannot play. */
const LIMITS = {
  /** With everything at full and no ceiling. The ceiling leaves alone what is under -3.1. */
  rawPeak: -1,
  /** A cue at the default levels. */
  loud: [-46, -14],
  phone: -52,
  /** A track at the default levels, over the whole stretch. */
  music: [-48, -30],
  /** How far the loudest moment of any track stays below an ordinary pop. */
  musicUnderPop: 7,
};
const MUSIC_SECONDS = 48;
/** Rendered side by side. */
const AT_ONCE = 6;

const server = await createServer({ server: { port: 0, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] });
const errors = [];
const failures = [];

try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.route('**/favicon.ico', (r) => r.fulfill({ status: 204 }));
  // Any page of the server will do: the modules are imported below. The game itself is not started.
  await page.route('**/blank', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>audio</title>' }));
  await page.goto(`${server.resolvedUrls.local[0]}blank`);

  await page.evaluate(
    async ({ MUSIC_SECONDS }) => {
      await import('/src/areas/every.ts');
      const { Rig } = await import('/src/audio/rig.ts');
      const { CuePlayer } = await import('/src/audio/cue-player.ts');
      const { MusicPlayer } = await import('/src/audio/music-player.ts');
      const { battleCue } = await import('/src/audio/battle-cues.ts');
      const { BattleEar } = await import('/src/audio/battle-ear.ts');
      const { uiCue } = await import('/src/audio/ui-cues.ts');
      const { heartbeat } = await import('/src/audio/heartbeat.ts');
      const { DEFAULT_LEVELS } = await import('/src/audio/tuning.ts');
      const { UI_CUES } = await import('/src/audio/types.ts');
      const { FOE_CUES, TRACKS } = await import('/src/audio/tracks.ts');
      const { ITEM_KINDS, SHOT_KINDS } = await import('/src/sim/types.ts');
      const { RITE_RULES } = await import('/src/sim/rites.ts');

      const cells = (n) => Array.from({ length: n }, (_, i) => ({ row: 5 - Math.floor(i / 7), col: i % 7 }));
      const orb = { kind: 'orb', humour: 'tide' };
      const at = { row: 5, col: 3 };
      const pop = (n, humour) => ({ kind: 'pop', cells: cells(n), humour });
      const fall = (n) => ({ kind: 'fall', cells: cells(n).map((at) => ({ at, cell: orb })) });
      const hurt = (more) => ({ kind: 'hurt', enemy: 0, amount: 6, source: 'free', crit: false, weak: false, health: 20, ...more });
      const act = (kind) => ({ kind: 'act', enemy: 0, action: { kind, amount: 1, windup: 2 }, cells: [] });
      const bank = { points: [{ x: 4, y: 11 }, { x: 7.5, y: 7 }, { x: 0.5, y: 2 }, { x: 2, y: 1 }], lands: at };
      const rite = (effect) => ({ kind: 'rite', slot: 0, id: effect, effect, cells: [], enemies: [] });
      const boon = (name, left) => ({ kind: 'boon', boon: name, left });
      const events = {
        shot: { kind: 'shot', shot: orb, trace: bank },
        attach: { kind: 'attach', at, cell: orb },
        'attach stone': { kind: 'attach', at, cell: { kind: 'stone' } },
        reveal: { kind: 'reveal', at, cell: orb },
        'pop 3': pop(3, 'tide'),
        'pop 5 bone': pop(5, 'bone'),
        'pop 20 bone': pop(20, 'bone'),
        'fall 1': fall(1),
        'fall 6': fall(6),
        'fall 25': fall(25),
        ...Object.fromEntries(['motes', 'chest', 'key', 'lever', 'phial', 'remnant'].map((relic) => [`collect ${relic}`, { kind: 'collect', relic, value: 80, from: at }])),
        hurt: hurt({}),
        'hurt crit': hurt({ crit: true }),
        'hurt weak': hurt({ weak: true }),
        stagger: { kind: 'stagger', enemy: 0 },
        phase: { kind: 'phase', enemy: 0, phase: 1 },
        slain: { kind: 'slain', enemy: 0, cells: [at], motes: 40 },
        'shield up': { kind: 'shield', enemy: 0, up: true },
        'shield broken': { kind: 'shield', enemy: 0, up: false },
        'blocked by a shield': { kind: 'blocked', enemy: 0, by: 'shield' },
        'blocked by hiding': { kind: 'blocked', enemy: 0, by: 'hiding' },
        move: { kind: 'move', enemy: 0, from: at, to: at, cell: orb },
        blast: { kind: 'blast', enemy: 0, cells: [at] },
        trait: { kind: 'trait', enemy: 0, trait: 'shed', cells: [] },
        'intent (parry)': { kind: 'intent', enemy: 0, intent: act('strike').action, countdown: 1 },
        ...Object.fromEntries(['strike', 'press', 'petrify', 'shroud', 'taint', 'grow', 'mend', 'summon', 'snatch', 'recolour'].map((kind) => [`act ${kind}`, act(kind)])),
        wound: { kind: 'wound', amount: 20, health: 60, from: 0 },
        curse: { kind: 'curse', amount: 10, curse: 50, hollowed: false },
        hollowed: { kind: 'curse', amount: 10, curse: 100, hollowed: true },
        heal: { kind: 'heal', amount: 40, health: 90, phials: 2, source: 'phial' },
        motes: { kind: 'motes', amount: 60, total: 200 },
        miss: { kind: 'miss', misses: 3, limit: 5 },
        press: { kind: 'scroll', by: 1, scroll: 4, reason: 'press' },
        pushback: { kind: 'scroll', by: -1, scroll: 4, reason: 'pushback' },
        won: { kind: 'end', phase: 'won', cause: 'goal' },
        'won boss': [{ kind: 'end', phase: 'won', cause: 'goal' }, { boss: true }],
        lost: { kind: 'end', phase: 'lost', cause: 'vigil' },
        retreated: { kind: 'end', phase: 'retreated', cause: 'retreat' },
        ...Object.fromEntries(SHOT_KINDS.filter((sling) => sling !== 'plain').map((sling) => [`shot ${sling}`, [{ kind: 'shot', shot: orb, trace: bank }, { sling }]])),
        shatter: [pop(1, 'tide'), { after: 'shot' }],
        'shatter chain': [{ kind: 'reveal', at, cell: orb }, { after: 'shot' }],
        ...Object.fromEntries(Object.keys(RITE_RULES).map((effect) => [`rite ${effect}`, rite(effect)])),
        charge: [{ kind: 'charge', amount: 5, charge: 18, max: 60 }, { riteCosts: [16, 24, 48] }],
        perk: { kind: 'perk', index: 0, from: 'tithe-bell' },
        'ward up': boon('ward', 1),
        'ward broken': boon('ward', 0),
        'mend tick': boon('mend', 2),
        'still ends': boon('still', 0),
        'pitch bursts': boon('pitch', 0),
        ...Object.fromEntries(ITEM_KINDS.map((item) => [`item ${item}`, { kind: 'item', item, left: 0 }])),
        'loot chest': { kind: 'loot', loot: { source: 'chest', roll: 1 }, at },
        ...Object.fromEntries(['burst', 'rite', 'perk'].map((source) => [`hurt ${source}`, hurt({ source })])),
        'curse lifted': { kind: 'curse', amount: -30, curse: 0, hollowed: false },
        'heal perk': { kind: 'heal', amount: 15, health: 90, phials: 2, source: 'perk' },
      };
      // Whatever enemies have of their own, in every area.
      for (const [def, foe] of Object.entries(FOE_CUES)) {
        for (const [action] of Object.entries(foe.acts ?? {})) events[`${def} ${action}`] = [act(action), { foe }];
        for (const kind of ['hurt', 'stagger', 'phase', 'slain', 'trait']) if (foe[kind]) events[`${def} ${kind}`] = [events[kind], { foe }];
      }
      /** One turn in which everything happens at once, with a boss's music under it. */
      const mayhem = [
        [0, events.shot], [0.3, events.attach], [0.32, pop(20, 'bone')], [0.33, hurt({ crit: true, weak: true })], [0.34, hurt({})],
        [0.4, pop(9, 'ember')], [0.5, fall(25)], [0.55, events['collect remnant']], [0.6, events.stagger], [0.7, events.slain], [0.75, events.motes],
        [1, act('strike')], [1.05, { kind: 'wound', amount: 90, health: 1, from: 0 }], [1.1, act('summon')], [1.3, events.press], [1.6, events.lost],
      ];

      const shot = { kind: 'shot', shot: orb, trace: bank };
      const wound = { kind: 'wound', amount: 20, health: 60, from: 0 };
      /** Short runs of events as a battle sends them, at about the pace they are shown. */
      const runs = {
        'twin, both': ['twin', [[0, shot], [0, shot], [0.5, events.attach], [0.57, events.attach], [0.6, pop(4, 'moss')]]],
        'hammer blow': ['shatter', [[0, shot], [0.5, pop(1, 'tide')], [0.64, events.attach], [0.71, pop(4, 'moss')]]],
        'warded blow': ['plain', [[0, act('strike')], [0.25, boon('ward', 0)], [0.25, wound]]],
        'all at once': [
          'twin',
          [
            [0, rite('unbind')], [0.02, pop(20, 'tide')], [0.5, fall(25)], [0.6, hurt({ source: 'rite' })], [0.6, boon('pitch', 0)], [0.62, hurt({ source: 'burst', crit: true })],
            [0.7, events.perk], [0.75, events.stagger], [0.8, events.perk], [0.8, events['heal perk']], [0.9, events.slain], [1, events['loot chest']], [1.1, boon('ward', 0)],
            [1.1, wound], [1.2, events['curse lifted']], [1.3, rite('still')], [1.4, rite('bolt')],
          ],
        ],
      };
      const heard = ([sling, run]) => {
        const ear = new BattleEar();
        ear.sling = sling;
        return run.map(([t, e]) => [0.05 + t, ear.hear(e, { shotSpeed: 27, boss: false })]).filter(([, cue]) => cue);
      };

      window.scenarios = {
        ...Object.fromEntries(
          Object.entries(events).map(([name, e]) => {
            const cue = Array.isArray(e) ? battleCue(...e) : battleCue(e);
            return [name, { kind: 'cue', cues: [[0.05, cue]] }];
          }),
        ),
        ...Object.fromEntries(UI_CUES.map((name) => [`ui ${name}`, { kind: 'cue', cues: [[0.05, uiCue(name)]] }])),
        ...Object.fromEntries([5, 10].map((plus) => [`ui reinforce +${plus}`, { kind: 'cue', cues: [[0.05, uiCue('reinforce', plus)]] }])),
        ...Object.fromEntries(Object.entries(runs).map(([name, run]) => [name, { kind: 'mix', cues: heard(run) }])),
        heartbeat: { kind: 'cue', cues: [0, 1, 2].map((i) => [0.05 + 0.5 * i, heartbeat(1).cue]) },
        aim: { kind: 'aim', seconds: 3 },
        ...Object.fromEntries(TRACKS.map((track) => [`music ${track}`, { kind: 'music', track, seconds: MUSIC_SECONDS }])),
        mayhem: { kind: 'mix', track: 'chapel-boss', seconds: 14, cues: mayhem.map(([t, e]) => [6 + t, battleCue(e)]) },
      };

      window.renderScenario = async (name, raw) => {
        const { cues = [], track, kind, seconds } = window.scenarios[name];
        const length = seconds ?? Math.max(...cues.flatMap(([t, cue]) => cue.notes.map((n) => t + n.at + n.length))) + 1;
        const ctx = new OfflineAudioContext(2, Math.ceil(length * 48000), 48000);
        const rig = new Rig(ctx, raw ? { master: 1, sfx: 1, music: 1 } : DEFAULT_LEVELS, { ceiling: !raw });
        const player = new CuePlayer(rig);
        if (track) {
          const music = new MusicPlayer(rig, () => 20260);
          music.play(track, 0);
          // A little at a time, as in the game.
          music.pump(0, 0.6);
          for (let t = 0.5; t < length - 0.1; t += 0.5) {
            void ctx.suspend(t).then(() => {
              music.pump(t, 0.6);
              return ctx.resume();
            });
          }
        }
        for (const [t, cue] of cues) player.play(cue, t);
        if (kind === 'aim') {
          const tone = rig.aimTone(0.05);
          for (let i = 0; i < 20; i++) tone.set(i / 20, 0.05 + i * 0.1);
          tone.stop(2.2);
        }
        return ctx.startRendering();
      };

      const db = (x) => (x > 0 ? 20 * Math.log10(x) : -200);
      /** RMS of the whole and of the loudest 0.4 s, over both channels. */
      const rms = (buffer) => {
        const size = Math.round(0.05 * buffer.sampleRate);
        const blocks = [];
        for (let from = 0; from < buffer.length; from += size) {
          let sum = 0;
          for (let ch = 0; ch < 2; ch++) for (const v of buffer.getChannelData(ch).subarray(from, from + size)) sum += v * v;
          blocks.push(sum / (2 * size));
        }
        let loudest = 0;
        for (let i = 0; i < blocks.length; i++) loudest = Math.max(loudest, blocks.slice(i, i + 8).reduce((a, b) => a + b, 0) / 8);
        return { rms: db(Math.sqrt(blocks.reduce((a, b) => a + b, 0) / blocks.length)), loud: db(Math.sqrt(loudest)) };
      };
      const through = async (buffer, type, hz) => {
        const ctx = new OfflineAudioContext(2, buffer.length, buffer.sampleRate);
        const source = new AudioBufferSourceNode(ctx, { buffer });
        let node = source;
        for (const Q of [0.54, 1.31]) node = node.connect(new BiquadFilterNode(ctx, { type, frequency: hz, Q: db(Q) }));
        node.connect(ctx.destination);
        source.start();
        return rms(await ctx.startRendering());
      };
      window.measure = async (name, raw) => {
        const buffer = await window.renderScenario(name, raw);
        let peak = 0;
        let bad = 0;
        for (let ch = 0; ch < 2; ch++) {
          for (const v of buffer.getChannelData(ch)) {
            if (!Number.isFinite(v)) bad++;
            else if (Math.abs(v) > peak) peak = Math.abs(v);
          }
        }
        if (raw) return { peak: db(peak), bad };
        return { peak: db(peak), bad, ...rms(buffer), phone: (await through(buffer, 'highpass', 350)).loud, bright: (await through(buffer, 'highpass', 3000)).loud };
      };
      window.pcm = async (name) => {
        const buffer = await window.renderScenario(name, false);
        const out = new Int16Array(buffer.length * 2);
        for (let ch = 0; ch < 2; ch++) buffer.getChannelData(ch).forEach((v, i) => (out[i * 2 + ch] = Math.max(-1, Math.min(1, v)) * 32767));
        let text = '';
        const bytes = new Uint8Array(out.buffer);
        for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
        return btoa(text);
      };
    },
    { MUSIC_SECONDS },
  );

  const scenarios = (await page.evaluate(() => Object.entries(window.scenarios).map(([name, { kind }]) => ({ name, kind })))).filter(({ name }) => name.includes(only));
  const col = (v) => (v <= -199 ? 'silent' : v.toFixed(1)).padStart(8);
  console.log(`${'dBFS'.padEnd(20)}${['peak', 'raw peak', 'rms', 'loud', 'phone', '>3kHz'].map((h) => h.padStart(9)).join('')}`);
  const results = new Map();
  const measured = [];
  const queue = scenarios.map((s, i) => ({ ...s, i }));
  const work = async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const measure = (raw) => page.evaluate(([n, raw]) => window.measure(n, raw), [next.name, raw]);
      measured[next.i] = { ...next, heard: await measure(false), raw: await measure(true) };
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, work));
  for (const { name, kind, heard, raw } of measured) {
    results.set(name, { kind, ...heard });
    console.log(`${name.padEnd(20)}${[heard.peak, raw.peak, heard.rms, heard.loud, heard.phone, heard.bright].map((v) => ` ${col(v)}`).join('')}`);
    const fail = (why) => failures.push(`${name}: ${why}`);
    if (heard.bad || raw.bad) fail(`${heard.bad + raw.bad} samples that are not numbers`);
    if (raw.peak > LIMITS.rawPeak) fail(`comes to ${raw.peak.toFixed(1)} at full levels without the ceiling`);
    if (heard.peak >= 0) fail('clips');
    if (kind === 'cue') {
      if (heard.loud < LIMITS.loud[0]) fail('all but silent');
      if (heard.loud > LIMITS.loud[1]) fail('too loud');
      if (heard.phone < LIMITS.phone) fail('all but silent on a phone');
    }
    if (kind === 'music') {
      if (heard.rms < LIMITS.music[0]) fail('all but silent');
      if (heard.rms > LIMITS.music[1]) fail('too loud');
      if (heard.phone < LIMITS.phone) fail('all but silent on a phone');
    }
    if (wavDir) {
      const data = Buffer.from(await page.evaluate((n) => window.pcm(n), name), 'base64');
      const head = Buffer.alloc(44);
      head.write('RIFF', 0);
      head.writeUInt32LE(36 + data.length, 4);
      head.write('WAVEfmt ', 8);
      head.writeUInt32LE(16, 16);
      head.writeUInt16LE(1, 20);
      head.writeUInt16LE(2, 22);
      head.writeUInt32LE(48000, 24);
      head.writeUInt32LE(48000 * 4, 28);
      head.writeUInt16LE(4, 32);
      head.writeUInt16LE(16, 34);
      head.write('data', 36);
      head.writeUInt32LE(data.length, 40);
      mkdirSync(wavDir, { recursive: true });
      writeFileSync(join(wavDir, `${name.replace(/\W+/g, '-')}.wav`), Buffer.concat([head, data]));
    }
  }
  const small = results.get('pop 3');
  for (const [name, { kind, loud }] of results) {
    if (small && kind === 'music' && loud > small.loud - LIMITS.musicUnderPop) failures.push(`${name}: only ${(small.loud - loud).toFixed(1)} dB under a pop of three`);
  }

  // The live API: silent and harmless before a gesture, running after one, stopped while hidden.
  if (!only) {
    const states = await page.evaluate(async () => {
      const contexts = [];
      const Real = window.AudioContext;
      window.AudioContext = class extends Real {
        constructor(...a) {
          super(...a);
          contexts.push(this);
        }
      };
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const { createAudio } = await import('/src/audio/index.ts');
      const audio = createAudio();
      const use = () => {
        audio.battle({ kind: 'stagger', enemy: 0 });
        audio.battle({ kind: 'end', phase: 'won', cause: 'goal' });
        for (const cue of ['tap', 'lantern', 'reclaim']) audio.ui(cue);
        audio.ui('reinforce', 10);
        audio.setSling('twin');
        audio.setRites([16, 24]);
        audio.setFoes(['guttering']);
        audio.battle({ kind: 'charge', amount: 20, charge: 20, max: 60 });
        audio.battle({ kind: 'rite', slot: 0, id: 'kindle', effect: 'load', cells: [], enemies: [] });
        audio.danger(0.9);
        audio.aim(0.5);
        audio.aim(null);
      };
      audio.music('title');
      use();
      audio.resume();
      const before = contexts.length;
      window.go = document.createElement('button');
      window.go.textContent = 'go';
      document.body.append(window.go);
      const clicked = new Promise((r) => (window.go.onclick = () => r(audio.unlock())));
      window.finish = async () => {
        await clicked;
        use();
        await wait(300);
        const states = { before, made: contexts.length, unlocked: contexts[0]?.state };
        for (const track of [['chapel'], ['chapel', 'boss'], ['chapel-boss'], ['nowhere', 'explore'], ['lantern'], ['merchant'], ['smith'], [null], ['death'], ['victory']]) {
          audio.music(...track);
          await wait(60);
        }
        audio.suspend();
        await wait(200);
        states.hidden = contexts[0].state;
        use();
        audio.resume();
        audio.unlock();
        await wait(300);
        use();
        audio.setLevels({ master: 0, sfx: NaN, music: 2 });
        await wait(300);
        states.shown = contexts[0].state;
        states.after = contexts.length;
        audio.suspend();
        await contexts[0].close();
        return states;
      };
    }).then(() => page.click('button')).then(() => page.evaluate(() => window.finish()));
    console.log('live API:', JSON.stringify(states));
    const expected = { before: 0, made: 1, unlocked: 'running', hidden: 'suspended', shown: 'running', after: 1 };
    if (JSON.stringify(states) !== JSON.stringify(expected)) failures.push(`live API: expected ${JSON.stringify(expected)}`);
  }
} finally {
  await browser.close();
  await server.close();
}

for (const line of [...failures, ...errors]) console.error(`FAIL ${line}`);
if (failures.length + errors.length > 0) process.exit(1);
console.log('audio ok');
