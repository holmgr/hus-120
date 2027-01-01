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
  const blocked = args.has('--blocked');
  if (blocked)
    await p.addInitScript(() =>
      Object.defineProperty(window, 'indexedDB', {
        get() {
          throw Error('Storage disabled');
        },
      }),
    );
  const finished = () => p.waitForSelector('[data-series=export]:enabled', { timeout: 150000 });
  const stamp = () => p.locator('[data-camera="0"] canvas').evaluate((n) => n.toDataURL('image/jpeg', 0.65));
  const cache = () => p.locator('[data-camera][data-origin=cache]').count();
  const origin = () => p.locator('[data-camera="0"]').getAttribute('data-origin');
  await p.goto(base + '#interiors');
  await ready();
  await finished();
  assert.equal(await origin(), 'rendered');
  const before = await stamp();
  await action('close');
  await action('catalogue');
  await click('[data-shop=budget]');
  await click('[data-shop=limit]');
  await p.fill('[name=limit]', '10000');
  await click('[data-shop=apply]');
  await action('close');
  await p.keyboard.press('p');
  await finished();
  assert.equal(await origin(), 'rendered');
  assert.equal(await stamp(), before);
  await action('close');
  if (!blocked) {
    await p.reload();
    await ready();
    await p.keyboard.press('p');
    await finished();
    assert.equal(await cache(), 9);
    assert.equal(await stamp(), before);
    await action('close');
  }
  await click('[data-opt="seating"][data-val="1"]');
  await p.keyboard.press('p');
  await p.waitForSelector('[data-camera="0"] canvas', { timeout: 30000 });
  assert.equal(await origin(), 'rendered');
  assert.notEqual(await stamp(), before);
  await click('[data-series="refresh"]');
  await p.waitForTimeout(500);
  assert.match(await p.locator('[data-frames-status]').textContent(), /paused/);
  await action('close');
  await action('undo');
  await p.keyboard.press('p');
  await finished();
  assert.equal(await stamp(), before);
  assert.ok((await cache()) >= 1);
  await action('close');
  assert.deepEqual(errors, []);
  console.log('previews passed', { compact, safari, flat });
} finally {
  await browser.close();
}
