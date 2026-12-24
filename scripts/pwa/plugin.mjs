import { resolve } from 'node:path';
import { iconSvg, renderIcon } from './icon.mjs';
import { encodePng } from './png.mjs';
import { writeWorker } from './precache.mjs';

const png = (size, options) => encodePng(size, size, renderIcon(size, options));

/** Generated files by served path. `public/manifest.webmanifest` and `index.html` refer to these names. */
const ICONS = {
  'favicon.svg': { type: 'image/svg+xml', render: iconSvg },
  'icons/icon-192.png': { type: 'image/png', render: () => png(192, { rounded: true }) },
  'icons/icon-512.png': { type: 'image/png', render: () => png(512, { rounded: true }) },
  // Launchers may crop a maskable icon to the central circle 80% wide, so the art shrinks to fit it.
  'icons/maskable-512.png': { type: 'image/png', render: () => png(512, { scale: 0.84 }) },
  // iOS rounds the corners itself and paints transparency black.
  'icons/apple-touch-icon.png': { type: 'image/png', render: () => png(180, { scale: 1.04 }) },
};

/**
 * Draws the app icons and, in a build, writes the offline service worker.
 * @returns {import('vite').Plugin}
 */
export function pwa() {
  let outDir = '';
  return {
    name: 'ashen-vigil-pwa',

    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },

    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const icon = ICONS[(req.url ?? '').split('?')[0].slice(1)];
        if (!icon) return next();
        res.setHeader('Content-Type', icon.type);
        res.end(icon.render());
      });
    },

    generateBundle() {
      for (const [fileName, icon] of Object.entries(ICONS)) {
        this.emitFile({ type: 'asset', fileName, source: icon.render() });
      }
    },

    // Reads the finished folder rather than the bundle, because files from public/ are only in the former.
    writeBundle: {
      order: 'post',
      sequential: true,
      handler() {
        writeWorker(outDir);
      },
    },
  };
}
