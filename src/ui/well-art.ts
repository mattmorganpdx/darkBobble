// The head of the Deepwell, as SVG markup.
import { FLAME } from './art';

/** A notch, two, a lamp, a name begun, a line, and a place polished. */
const CUTS = ['M0 -4 V4', 'M-2 -4 V4 M2 -4 V4', 'M-3 4 H3 L2 -1 H-2 Z M0 -4 V-2', 'M-3 4 V-4 L0 1 L3 -4', 'M-6 0 H6', 'M0 -4 A4 4 0 1 0 .1 -4 Z'];

/** Down the Deepwell from its rim: courses of stone, each smaller and darker, a rope, a light for each of the last few Lanterns lit, and a mark in the rim for each of the milestones passed. */
export function wellArt(lights: number, marks = 0): string {
  const courses = Array.from({ length: 11 }, (_, i) => {
    const near = 0.8 ** i;
    return { y: 92 + 58 * (1 - near), rx: 100 * near, ry: 74 * near, near };
  });
  const ellipse = ({ y, rx, ry }: (typeof courses)[number], more: string, by = 1): string => `<ellipse cx="0" cy="${y.toFixed(1)}" rx="${(rx * by).toFixed(1)}" ry="${(ry * by).toFixed(1)}" ${more}/>`;
  const walls = courses
    .map((c, i) => {
      const light = 21 * c.near ** 1.3;
      // Every other course is laid half a stone along.
      const joints = `stroke-dasharray="${(1.6 * c.near).toFixed(2)} ${(c.rx * 0.31).toFixed(2)}" stroke-dashoffset="${(i % 2 ? c.rx * 0.155 : 0).toFixed(2)}"`;
      return ellipse(c, `fill="hsl(30 13% ${light.toFixed(1)}%)" stroke="#050406" stroke-width="${(2.4 * c.near + 0.3).toFixed(1)}"`) + ellipse(c, `fill="none" stroke="#050406" stroke-width="${(c.rx * 0.17).toFixed(1)}" ${joints}`, 0.9);
    })
    .join('');
  const [rim] = courses;
  const wicks = courses
    .slice(2, 2 + Math.min(6, Math.floor(lights)))
    .map(({ y, rx, ry, near }, i) => {
      const at = 0.5 + i * 2.4;
      return `<g transform="translate(${(rx * 0.86 * Math.cos(at)).toFixed(1)} ${(y + ry * 0.86 * Math.sin(at)).toFixed(1)}) scale(${(0.5 * near).toFixed(2)})"><circle r="60" fill="url(#well-glow)"/><g class="flame"><path d="${FLAME}" fill="#ffb14a"/><path d="${FLAME}" fill="#fff0b8" transform="translate(0 8) scale(.5)"/></g></g>`;
    })
    .join('');
  // Along the near side of the rim, where a hand would rest, from the middle out.
  const cuts = Array.from({ length: marks }, (_, i) => {
    const at = Math.PI / 2 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.24;
    return `<g transform="translate(${(rim.rx * 1.05 * Math.cos(at)).toFixed(1)} ${(rim.y + rim.ry * 1.05 * Math.sin(at)).toFixed(1)}) rotate(${((at * 180) / Math.PI - 90).toFixed(0)})"><path d="${CUTS[i]}" fill="none" stroke="#050406" stroke-width="3.400"/><path d="${CUTS[i]}" fill="none" stroke="#f0d596" stroke-width="1.500"/></g>`;
  }).join('');
  return `
<svg class="wellshaft" viewBox="-112 0 224 178" aria-hidden="true">
  <defs>
    <radialGradient id="well-glow"><stop offset="0" stop-color="#ffa648" stop-opacity=".8"/><stop offset="1" stop-color="#ff7a1c" stop-opacity="0"/></radialGradient>
    <radialGradient id="well-dark" cx=".5" cy=".62" r=".5"><stop offset="0" stop-color="#030204"/><stop offset=".35" stop-color="#030204" stop-opacity=".92"/><stop offset="1" stop-color="#030204" stop-opacity="0"/></radialGradient>
  </defs>
  ${ellipse(rim, 'fill="#3a322a" stroke="#c9a45c" stroke-width="1.6"', 1.1)}${walls}${ellipse(rim, 'fill="url(#well-dark)"')}${wicks}${cuts}
  <path d="M0 -60 C1 0 -1 80 0 141" fill="none" stroke="#0c090a" stroke-width="5"/><path d="M0 -60 C1 0 -1 80 0 141" fill="none" stroke="#a98a55" stroke-width="2.6" stroke-dasharray="5 2"/>
</svg>`;
}
