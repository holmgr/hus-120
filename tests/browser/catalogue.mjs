// Run against the unseeded standalone release. Exercise the same
// controls that are exposed to visitors, including a real downloaded PNG.
import { launchBrowser } from './launch.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const args = new Set(process.argv.slice(2)),
  compact = args.has('--touch'),
  safari = args.has('--webkit');
const flat = args.has('--flat'),
  large = args.has('--studio');
const base = process.env.HUS_TEST_URL || new URL('../../dist/index.html', import.meta.url).href;
const browser = await launchBrowser();
try {
  const p = await browser.newPage({
    viewport: compact ? { width: 390, height: 844 } : { width: 1468, height: 921 },
    hasTouch: compact,
    isMobile: compact,
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
    acceptDownloads: true,
  });
  p.setDefaultTimeout(14000);
  const errors = [];
  p.on('console', (m) => {
    if (m.type() === 'error' || /GL_INVALID_|INVALID_OPERATION|WebGL: too many errors/.test(m.text()))
      errors.push(m.text().slice(0, 410));
  });
  p.on('pageerror', (err) => errors.push(err.message));
  await p.route(/^https?:/, (route) => {
    errors.push('Unexpected request');
    return route.abort();
  });
  const click = (s) => (compact ? p.locator(s).first().tap() : p.locator(s).first().click()),
    action = (a) => click('[data-act="' + a + '"]');
  const current = () => p.evaluate(() => JSON.parse(localStorage.getItem('hus120.demo.planner.v1.main')));
  async function ready() {
    await p.waitForSelector('body[data-ready=true]', { state: 'attached', timeout: 85000 });
    assert.equal(await p.locator('#vehicle').textContent(), '""');
    assert.equal(await p.locator('#seed').textContent(), 'null');
    assert.deepEqual(errors, []);
  }

  if (flat)
    await p.addInitScript(() => {
      const real = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (name, ...args) {
        return name === 'webgl2' ? null : real.call(this, name, ...args);
      };
    });

  await p.goto(base + '#catalogue');
  await ready();
  const press = (name) => click('[data-shop="' + name + '"]');
  const assertFit = async () =>
    assert.ok(
      await p.evaluate(() =>
        [
          document.querySelector('#dialog'),
          ...document.querySelectorAll('.shop-page,.shop-detail,.shop-list,.shop-page section'),
        ]
          .filter((el) => el.clientWidth)
          .every((n) => n.scrollWidth <= n.clientWidth + 2),
      ),
    );
  await p.waitForSelector('#dialog[open] [data-product]', { timeout: 5000 });
  assert.ok((await p.locator('[data-product]').count()) >= 20);
  assert.ok(
    await p
      .locator('[data-product] img')
      .evaluateAll((nodes) => nodes.length >= 20 && nodes.every((i) => i.naturalWidth >= 320)),
  );
  await assertFit();
  await p.fill('[data-shop-search]', 'björnen');
  assert.equal(await p.locator('[data-product]').count(), 1);
  await click('[data-product=bjornen]');
  await assertFit();
  assert.ok((await p.locator('.shop-detail a').first().getAttribute('href')).startsWith('https://sweef.se/'));
  await click('[data-variant="1"]');
  await press('place');
  let s = await current();
  assert.equal(s.d.pieces.find((v) => v.id === 'sofa').k, 'bjornen');
  assert.equal(s.d.cfg.upholstery, 2);
  await action('catalogue');
  await press('budget');
  await assertFit();
  await click('[data-line="p:sofa"] [data-status="buy"]');
  assert.equal(await p.locator('[data-planned]').first().getAttribute('data-planned'), '13750');
  await click('[data-price="p:sofa"]');
  await p.fill('[name="unit"]', '13500');
  await press('apply');
  await press('limit');
  await p.fill('[name="limit"]', '14000');
  await press('apply');
  await press('custom');
  await p.fill('[name="label"]', 'Oak & "tea" <tray>');
  await p.fill('[name="qty"]', '2');
  await p.fill('[name="unit"]', '449');
  await press('apply');
  await assertFit();
  assert.equal(await p.locator('[data-planned]').first().getAttribute('data-planned'), '14398');
  assert.equal(await p.locator('.shop-page tray').count(), 0);
  assert.ok((await p.locator('.shop-page').innerText()).includes('398 kr over'));
  const download = p.waitForEvent('download');
  await press('csv');
  const csv = await readFile(await (await download).path(), 'utf8');
  assert.ok(csv.includes('13500') && csv.includes('Oak & ""tea"" <tray>'));
  await press('compare');
  await assertFit();
  const total = () => p.locator('.comparison-total b').first().textContent();
  const planned = await total();
  assert.equal(planned.replace(/[^0-9]/g, ''), '14398');
  await click('[data-shop=possibilities]');
  assert.ok(+(await total()).replace(/[^0-9]/g, '') > 14398);
  await click('[data-shop=planned]');
  assert.equal(await total(), planned);
  assert.ok((await p.locator('[data-cost-comparison]').innerText()).includes('Living room'));
  await action('close');
  await action('undo');
  assert.equal((await current()).d.cfg.budget.rows.length, 1);
  await action('redo');
  await p.reload();
  await ready();
  s = await current();
  assert.equal(s.d.cfg.budget.limit, 14000);
  assert.equal(s.d.cfg.budget.rows.length, 2);
  if (!(await p.locator('#dialog[open] [data-product]').count())) await action('catalogue');
  await click('[data-product="palDining"]');
  await press('place');
  s = await current();
  assert.equal(s.d.pieces.find((v) => v.id === 'outTable').sku, 'palDining');
  await action('catalogue');
  await click('[data-product="restore"]');
  assert.equal(await p.locator('[data-shop="place"]').count(), 0);
  await press('list');
  await p.fill('[name=qty]', '4');
  await press('apply');
  s = await current();
  assert.equal(s.d.cfg.budget.rows.find((r) => r.sku === 'restore').qty, 4);
  await press('browse');
  assert.match(await p.locator('[data-product="restore"]').innerText(), /On list/);
  assert.match(await p.locator('[data-product="palDining"]').innerText(), /In design/);
  await action('close');
  if (!flat) assert.equal(await p.locator('#scene').isVisible(), true);
  assert.deepEqual(errors, []);
  console.log('catalogue passed', { compact, safari, flat });
} finally {
  await browser.close();
}
