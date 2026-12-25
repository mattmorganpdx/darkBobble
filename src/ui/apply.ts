// Makes the options so: for the renderer, the sound and the style sheet.
import type { AudioApi } from '../audio';
import type { Options } from '../core/options';
import { look } from '../render/look';
import { setQuality } from '../render/quality';

/** How much faster events are played back when the player would have it quick. */
const QUICK = 1.6;

const less = matchMedia('(prefers-reduced-motion: reduce)');

export function applyOptions(options: Options, audio: AudioApi): void {
  audio.setLevels(options.levels);
  look.calm = options.motion === 'auto' ? less.matches : options.motion === 'less';
  setQuality(options.quality);
  look.haptics = options.vibration;
  look.pace = options.quick ? QUICK : 1;
  look.bold = options.boldOrbs;
  look.bigSigils = options.bigSigils;
  look.mirrored = options.leftHanded;
  const { classList } = document.documentElement;
  classList.toggle('calm', look.calm);
  classList.toggle('large', options.largeText);
}

/** Calls back when the device changes its mind about motion. */
export const onMotionChange = (then: () => void): void => less.addEventListener('change', then);
