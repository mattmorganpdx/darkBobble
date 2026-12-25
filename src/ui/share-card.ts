// A picture of how far somebody has got, to keep or to send. It is drawn here and goes nowhere unless the player sends it.
import { passed } from '../data/milestones';
import { OATHS } from '../data/oaths';
import { ORIGINS } from '../data/origins';
import { INK, SERIF } from '../render/palette';
import { deepestOf } from '../world/records';
import type { GameState } from '../world/types';
import { button, el } from './dom';
import type { Shell } from './shell';
import { count, counter } from './words';

const WIDTH = 1080;
const HEIGHT = 1350;

/** All there is on the card, in words. */
export function cardLines({ character, records, cycle }: GameState): { who: string; title: string | null; deepest: string; motes: string; rows: Array<[string, string]> } {
  const { origin, level, lifetimeMotes, oath, oaths } = character;
  const deepest = deepestOf(records)?.floor ?? 0;
  const rank = oath === null ? 0 : oaths[oath].rank;
  return {
    who: `${ORIGINS[origin].name}, level ${count(level)}`,
    title: passed(deepest).at(-1)?.title ?? null,
    deepest: count(deepest),
    motes: counter(lifetimeMotes),
    rows: [
      ['Cycle', count(cycle)],
      ['Sworn to', oath === null ? 'Nobody' : `${OATHS[oath].name.replace(/^The /, 'the ')}${rank > 0 ? `, rank ${rank}` : ''}`],
    ],
  };
}

/** Down the shaft: courses of stone, each smaller and darker, and one light a long way below. */
function shaft(ctx: CanvasRenderingContext2D): void {
  const wall = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  wall.addColorStop(0, '#1a1518');
  wall.addColorStop(1, '#060507');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  for (let i = 0; i < 13; i++) {
    const near = 0.83 ** i;
    ctx.beginPath();
    ctx.ellipse(WIDTH / 2, 560 + 190 * (1 - near), 640 * near, 620 * near, 0, 0, Math.PI * 2);
    ctx.fillStyle = `hsl(28 12% ${(15 * near ** 1.5).toFixed(1)}%)`;
    ctx.fill();
    ctx.lineWidth = 7 * near;
    ctx.strokeStyle = '#050406';
    ctx.stroke();
    // Every other course is laid half a stone along.
    ctx.save();
    ctx.setLineDash([5 * near, 196 * near]);
    ctx.lineDashOffset = i % 2 ? 98 * near : 0;
    ctx.lineWidth = 88 * near;
    ctx.globalAlpha = 0.7;
    ctx.stroke();
    ctx.restore();
  }
  const light = ctx.createRadialGradient(WIDTH / 2, 735, 0, WIDTH / 2, 735, 330);
  light.addColorStop(0, 'rgba(255, 176, 84, 0.75)');
  light.addColorStop(0.18, 'rgba(255, 140, 50, 0.24)');
  light.addColorStop(1, 'rgba(255, 122, 28, 0)');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  // What is written has to be read over it.
  const shade = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  for (const [at, dark] of [[0, 0.62], [0.3, 0.3], [0.52, 0.35], [0.72, 0.86], [1, 0.95]] as const) shade.addColorStop(at, `rgba(6, 4, 7, ${dark})`);
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
}

export function drawCard(state: GameState): HTMLCanvasElement {
  const canvas = el('canvas', { width: String(WIDTH), height: String(HEIGHT) });
  const ctx = canvas.getContext('2d')!;
  const { who, title, deepest, motes, rows } = cardLines(state);
  const middle = WIDTH / 2;
  /** Set as large as asked, or as small as it must be to go in. */
  const write = (text: string, x: number, y: number, size: number, colour: string, { align = 'center', style = '', spacing = 0, most = WIDTH - 180 }: { align?: CanvasTextAlign; style?: string; spacing?: number; most?: number } = {}): void => {
    ctx.textAlign = align;
    ctx.fillStyle = colour;
    ctx.letterSpacing = `${spacing}px`;
    ctx.font = `${style} ${size}px ${SERIF}`;
    const wide = ctx.measureText(text).width;
    if (wide > most) ctx.font = `${style} ${Math.floor((size * most) / wide)}px ${SERIF}`;
    // A line spaced out has a space after its last letter too.
    ctx.fillText(text, align === 'center' ? x + spacing / 2 : x, y);
  };
  shaft(ctx);
  ctx.strokeStyle = INK.gold;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 36, WIDTH - 72, HEIGHT - 72);
  ctx.globalAlpha = 0.25;
  ctx.strokeRect(50, 50, WIDTH - 100, HEIGHT - 100);
  ctx.globalAlpha = 1;

  write('ASHEN VIGIL', middle, 168, 64, INK.goldBright, { spacing: 20 });
  write(who, middle, 238, 40, INK.bone);
  ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
  ctx.shadowBlur = 26;
  write('The deepest floor', middle, 432, 38, '#cbc1b1', { style: 'italic' });
  write(deepest, middle, 664, 250, INK.bone);
  if (title) write(title, middle, 762, 52, INK.goldBright, { style: 'italic' });
  ctx.shadowBlur = 0;

  write('Motes freed', middle, 922, 36, '#a89e90');
  write(motes, middle, 1006, 78, INK.goldBright, { spacing: 8 });
  rows.forEach(([name, value], i) => {
    const y = 1110 + i * 84;
    ctx.fillStyle = 'rgba(201, 164, 92, 0.3)';
    ctx.fillRect(110, y - 54, WIDTH - 220, 2);
    write(name, 116, y, 38, '#a89e90', { align: 'left' });
    write(value, WIDTH - 116, y, 42, INK.bone, { align: 'right', most: 640 });
  });
  write('The lanterns have gone out. Go down.', middle, 1274, 32, '#8f8578', { style: 'italic' });
  return canvas;
}

const toPicture = (canvas: HTMLCanvasElement): Promise<Blob | null> => new Promise((done) => canvas.toBlob(done, 'image/png'));

/** Shows the card, with a way to send it where the browser has one, and to save it where it has not. `then` is what closing it does. */
export async function shareSheet(shell: Shell, state: GameState, then?: () => void): Promise<void> {
  const picture = await toPicture(drawCard(state));
  if (!picture) return void shell.say('This browser would not make the picture.');
  const file = new File([picture], 'ashen-vigil.png', { type: 'image/png' });
  const url = URL.createObjectURL(picture);
  const { who, deepest } = cardLines(state);
  const canSend = typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] }) === true;
  const save = (): void => {
    const link = el('a', { href: url, download: file.name });
    link.click();
    shell.say('Saved.');
  };
  // Refused, or thought better of. The card is still there.
  const send = (): void => void navigator.share({ files: [file] }).catch((why: Error) => why.name !== 'AbortError' && save());
  const close = shell.sheet(
    'Your card',
    [
      el('h2', {}, 'Your card'),
      el('div', { class: 'yields shared' }, el('img', { src: url, alt: `${who}. The deepest floor, ${deepest}.` })),
      el('div', { class: 'buttons' }, button(canSend ? 'Send it' : 'Save it', canSend ? send : save, { look: 'main', cue: 'confirm', id: 'send' }), button('Close', () => close(), { cue: 'back', id: 'close' })),
    ],
    () => {
      URL.revokeObjectURL(url);
      then?.();
    },
  );
}
