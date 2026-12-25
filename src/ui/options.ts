// The options and the backup of the save, as sheets over any screen. A chunk of its own: src/areas loads it.
import { TURN_SPEED, type Motion, type Options, type Quality } from '../core/options';
import type { AudioApi } from '../audio';
import { orbSprite } from '../render/sprites';
import { HUMOURS } from '../sim/types';
import type { StorageLike } from '../world/save';
import type { GameState } from '../world/types';
import { backupSheet } from './backup';
import { button, el } from './dom';
import { hasKeys, keysList } from './keys';
import { heading } from './pieces';
import type { Shell } from './shell';
import './options.css';

/** What the sheets need of the game's flow. */
export interface OptionsHost {
  shell: Shell;
  audio: AudioApi;
  storage: StorageLike;
  /** Changed in place. Call `changed` after. */
  options: Options;
  /** Makes the options so. */
  apply(): void;
  /** Keeps them. */
  keep(): void;
  game(): GameState | null;
  /** `'again'` turns them on, from the first. */
  hints(how: 'off' | 'again'): void;
  /** Goes on from a save that is in storage already. */
  adopt(state: GameState): void;
}

type Switches = { [K in keyof Options]: Options[K] extends boolean ? K : never }[keyof Options];

const ORB = 44;

export function optionsSheet(host: OptionsHost, back: () => void = () => {}): void {
  const { shell, options, audio } = host;
  let then = back;
  const changed = (): void => {
    host.apply();
    host.keep();
  };

  const slider = (id: string, name: string, [least, most, step]: number[], value: number, change: (value: number) => void): HTMLElement => {
    const shown = el('output', {}, String(value));
    const input = el('input', { type: 'range', min: String(least), max: String(most), step: String(step), value: String(value), 'data-id': id });
    const fill = (): void => input.style.setProperty('--at', `${((Number(input.value) - least) / (most - least)) * 100}%`);
    fill();
    input.addEventListener('input', () => {
      shown.textContent = input.value;
      fill();
      change(Number(input.value));
      host.apply();
    });
    input.addEventListener('change', () => {
      host.keep();
      audio.ui('tap');
    });
    return el('label', {}, el('span', {}, name), shown, input);
  };
  const level = (key: keyof Options['levels'], name: string): HTMLElement =>
    slider(key, name, [0, 100, 5], Math.round(options.levels[key] * 100), (value) => (options.levels = { ...options.levels, [key]: value / 100 }));

  const toggle = (id: string, name: string, about: string, isOn: () => boolean, set: (on: boolean) => void): HTMLElement => {
    const state = el('span', { class: 'state', 'aria-hidden': 'true' });
    const node = button([el('span', { class: 'name' }, name), state, el('small', {}, about)], () => (set(!isOn()), tell()), { id });
    const tell = (): void => {
      node.setAttribute('aria-checked', String(isOn()));
      state.textContent = isOn() ? 'On' : 'Off';
    };
    node.className = 'switch';
    node.setAttribute('role', 'switch');
    tell();
    return node;
  };
  const option = (key: Switches, name: string, about: string): HTMLElement =>
    toggle(key, name, about, () => options[key], (on) => {
      options[key] = on;
      changed();
      paintOrbs();
    });

  const motions: Array<[Motion, string]> = [['auto', 'As the device'], ['less', 'Less'], ['all', 'All']];
  const qualities: Array<[Quality, string]> = [['auto', 'By itself'], ['high', 'Fine'], ['low', 'Light']];
  /** One of a few, side by side. */
  const choice = <K extends 'motion' | 'quality'>(key: K, label: string, all: Array<[Options[K], string]>): HTMLElement => {
    const buttons = all.map(([value, name]) => button(name, () => (options[key] = value, changed(), tell()), { id: `${key}-${value}` }));
    const tell = (): void => all.forEach(([value], i) => buttons[i].setAttribute('aria-pressed', String(options[key] === value)));
    tell();
    return el('div', { class: 'choice', role: 'group', 'aria-label': label }, ...buttons);
  };

  const orbs = el('canvas', { class: 'orbs', role: 'img', 'aria-label': 'The six humours, as they look now' });
  const paintOrbs = (): void => {
    const dpr = Math.min(devicePixelRatio || 1, 3);
    const size = Math.round(ORB * dpr);
    orbs.width = size * HUMOURS.length;
    orbs.height = size;
    HUMOURS.forEach((humour, i) => orbs.getContext('2d')!.drawImage(orbSprite(size, humour), i * size, 0));
  };
  paintOrbs();

  const hints = (): HTMLElement[] => {
    if (!host.game()) return [];
    const isOn = (): boolean => host.game()!.hints.on;
    const again = button('Tell me everything again', () => (host.hints('again'), shell.say('The hints begin again from the first.'), (again.hidden = true)), { cue: 'confirm', id: 'hints-again' });
    again.hidden = !isOn() || host.game()!.hints.seen.length === 0;
    return [toggle('hints', 'Hints', 'A word the first time something matters. Turned back on, they begin again', isOn, (on) => (host.hints(on ? 'again' : 'off'), (again.hidden = true))), again];
  };

  const close = shell.sheet(
    'Options',
    [
      el('h2', {}, 'Options'),
      el(
        'div',
        { class: 'options scrolls' },
        heading('Sound'),
        el('div', { class: 'sliders' }, level('master', 'All sound'), level('sfx', 'Glass and Gloam'), level('music', 'Music')),
        'vibrate' in navigator && option('vibration', 'Vibration', 'A short buzz on pops, drops and hits'),
        heading('Motion'),
        choice('motion', 'Movement', motions),
        el('p', { class: 'about' }, 'Less: the screen does not shake, flashes are short, and banners fade.'),
        option('quick', 'Quick playback', 'What a shot does is shown faster. It does the same'),
        choice('quality', 'How finely the field is drawn', qualities),
        el('p', { class: 'about' }, 'How finely the field is drawn. Light runs smoother on an old phone, and is easier on the battery.'),
        heading('Aim'),
        option('fineAim', 'Fine aim', 'Drag from anywhere, and the sling turns with your finger. Slowly for a little, quickly for a lot. Lift it at the top of the screen to think again'),
        el('div', { class: 'sliders' }, slider('turnSpeed', hasKeys() ? 'How fast fine aim and the keys turn' : 'How fast fine aim turns', [TURN_SPEED.least * 100, TURN_SPEED.most * 100, 10], Math.round(options.turnSpeed * 100), (value) => (options.turnSpeed = value / 100))),
        option('confirmFire', 'Tap to fire', 'Letting go keeps the aim. Drag to change it, tap to fire'),
        option('leftHanded', 'Left-handed', 'Rites to the left of the sling, items and the next orb to the right'),
        heading('Sight'),
        orbs,
        option('boldOrbs', 'High-contrast orbs', 'A thick rim, and a pattern in the glass for each humour'),
        option('bigSigils', 'Larger sigils', 'The marks on the orbs fill the glass'),
        option('largeText', 'Larger text', 'On every screen but the chamber'),
        heading('Help'),
        ...hints(),
        'wakeLock' in navigator && option('keepAwake', 'Keep the screen on', 'While you are in a chamber'),
        hasKeys() && keysList(),
        heading('Your save'),
        button([el('span', {}, 'Back up or bring back'), el('small', {}, 'As a file, or as text to copy')], () => {
          then = () => {};
          backupSheet(host, () => optionsSheet(host, back));
        }, { id: 'backup' }),
      ),
      el('div', { class: 'buttons' }, button('Done', () => close(), { cue: 'back', look: 'main', id: 'close' })),
    ],
    () => then(),
  );
}
