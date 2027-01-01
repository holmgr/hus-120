import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { examples } from '../src/sofas/sofa-examples.js';

const debug = process.env.STUDIO_DEBUG;
const text = (path) => readFileSync(path, 'utf8');
const base64 = (path) => readFileSync(path, 'base64');
const licenses =
  text('LICENSE') +
  '\n\n' +
  ['three', 'manrope', 'surfaces'].map((name) => text('assets/' + name + '-LICENSE.txt')).join('\n\n');
async function page(entry, template, styles, destination, views) {
  const { outputFiles } = await build({
    entryPoints: [entry],
    bundle: true,
    write: false,
    format: 'iife',
    charset: 'utf8',
    target: ['safari16', 'chrome106', 'firefox109'],
    minify: !debug,
    legalComments: 'none',
    loader: { '.png': 'dataurl', '.jpg': 'dataurl', '.webp': 'dataurl' },
    define: { STUDIO_DEBUG: String(Boolean(debug)) },
  });
  const css = styles
    .map((name) => text('src/styles/' + name + '.css'))
    .join('\n')
    .replaceAll('MANROPE_DATA', base64('assets/manrope.woff2'));
  const html = text(template)
    .replace('/*STYLES*/', () => css)
    .replace('/*APP*/', () => outputFiles[0].text.replace(/<\/script/gi, '<\\/script'))
    .replace('/*LICENSES*/', () => licenses)
    .replace('/*VIEWS*/', () => JSON.stringify(views));
  writeFileSync(destination, html);
  console.log(destination, (Buffer.byteLength(html) / 1024 / 1024).toFixed(2) + ' MiB');
}
mkdirSync('dist', { recursive: true });
await page('src/main.js', 'src/shell.html', ['style', 'shop'], debug || 'dist/index.html');
if (!debug) {
  const views = Object.fromEntries(
    examples.map(({ image }) => [
      image,
      'data:image/webp;base64,' + base64('assets/sofas/' + image + '.webp'),
    ]),
  );
  await page('src/sofas/sofas.js', 'src/sofas/sofas.html', ['sofas'], 'dist/sofas.html', views);
  if (process.argv.includes('--serve')) await import('./serve.mjs');
}
