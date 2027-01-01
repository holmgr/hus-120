// Run from the site's root with Playwright and its Chromium available.
import { chromium } from 'playwright';
import { build } from 'esbuild';
import { mkdir, writeFile } from 'node:fs/promises';
import { products } from '../src/furniture/products.js';

const source = (
  await build({
    entryPoints: ['scripts/product-scenes.js'],
    bundle: true,
    format: 'iife',
    loader: { '.jpg': 'dataurl', '.webp': 'dataurl', '.png': 'dataurl' },
    write: false,
  })
).outputFiles[0].text;
const b = await chromium.launch({
  args: process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : [],
});
try {
  const p = await b.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await p.route(/^https?:/, (r) => r.abort());
  await p.addScriptTag({ content: source });
  await p.evaluate(() => window.ready);
  const dir = new URL('../assets/products/', import.meta.url);
  await mkdir(dir, { recursive: true });
  for (const [sku, product] of Object.entries(products)) {
    if (process.argv.length > 2 && !process.argv.slice(2).includes(sku)) continue;
    for (const [i] of product.finishes.entries()) {
      const uri = await p.evaluate(([k, n]) => window.productShot(k, n), [sku, i]);
      if (errors.length || !uri.startsWith('data:image/webp;base64,'))
        throw Error('Product render failed ' + sku + ' ' + errors.join(' '));
      const data = Buffer.from(uri.split(',')[1], 'base64');
      await writeFile(new URL(sku + '-' + i + '.webp', dir), data);
      console.log(sku, i, data.length);
    }
  }
} finally {
  await b.close();
}
