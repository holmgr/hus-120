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
    assert.equal(JSON.parse(await p.locator('#vehicle').textContent()), '');
    assert.equal(JSON.parse(await p.locator('#seed').textContent()), null);
    assert.deepEqual(errors, []);
  }

  if (flat)
    await p.addInitScript(() => {
      const real = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (name, ...args) {
        return name === 'webgl2' ? null : real.call(this, name, ...args);
      };
    });
  await p.goto(base + '#room-copies');
  await ready();
  await p.waitForSelector('#roomForm', { timeout: 4400 });
  await p.fill('[data-copy-name]', 'By the window');
  await click('#roomForm button[type=submit]');
  assert.equal(await p.locator('[data-compare-room]').count(), 1);
  assert.ok(await p.isVisible('.room-choice :focus'), 'Focus the newly saved room copy');
  await action('close');
  await click('[data-opt="seating"][data-val="1"]');
  await action('rooms');
  await click('[data-room="kitchen"]');
  await click('[data-opt="dining"][data-val="1"]');
  assert.equal((await current()).d.cfg.dining, 1);
  await p.reload();
  await ready();
  await action('rooms');
  await click('[data-room="living"]');
  await action('roomCopies');
  assert.equal(await p.locator('[data-compare-room]').count(), 1);
  await click('[data-compare-room]');
  await p.waitForSelector('#compareLayer input[type=range]');
  await action('closeCompare');
  await action('roomCopies');
  await click('[data-compare-room]');
  await action('useCompare');
  assert.equal((await current()).d.cfg.seating, 0);
  assert.equal((await current()).d.cfg.dining, 1);
  await action('undo');
  assert.equal((await current()).d.cfg.seating, 1);
  await action('roomCopies');
  await click('[data-remove-room]');
  assert.ok(await p.isVisible('[data-keep-room]:focus'), 'Focus Cancel before deleting a room copy');
  await p.keyboard.press('Enter');
  assert.ok(await p.isVisible('[data-remove-room]:focus'), 'Cancel returns to the same copy');
  await click('[data-remove-room]');
  await click('[data-confirm-room]');
  assert.equal(await p.locator('[data-compare-room]').count(), 0);
  await action('close');
  assert.deepEqual(errors, []);
  console.log('copies passed', { compact, safari, flat });
} finally {
  await browser.close();
}
