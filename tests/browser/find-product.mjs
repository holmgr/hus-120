import { revealOption } from './room-section.mjs';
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
  await p.goto(base + '#catalogue');
  await ready();
  const sp = (k) => click('[data-shop="' + k + '"]');
  await click('[data-product="nammaro"]');
  await sp('place');
  const model = await current();
  const chair = model.d.pieces.find((v) => v.sku === 'nammaro');
  const checkAim = async () => {
    const s = await current(),
      v = s.view.body;
    assert.equal(s.room, 'deck');
    assert.ok(Math.abs(v.yaw - Math.atan2(chair.x - v.x, v.z - chair.z)) < 0.001, 'Facing the new sunbed');
  };
  await checkAim();
  const backToRoom = async () => {
    assert.equal(await p.locator('#panel [data-act=pricePiece]').count(), 1);
    await action('toRoom');
  };
  await backToRoom();
  await action('rooms');
  await click('[data-room=bed]');
  await action('catalogue');
  await sp('budget');
  await click('[data-price="p:' + chair.id + '"]');
  await sp('locate');
  await checkAim();
  await action('catalogue');
  await click('[data-product=palDining]');
  await sp('place');
  const frame = async () => {
    await p.waitForFunction(
      () => document.querySelector('#quality')?.style.getPropertyValue('--ready') === '100%',
      null,
      { timeout: 85000 },
    );
    return p.locator('#scene').evaluate((canvas) => {
      const c = document.createElement('canvas'),
        ctx = c.getContext('2d');
      c.width = 85;
      c.height = 64;
      ctx.drawImage(canvas, 0, 0, 85, 64);
      return Array.from(ctx.getImageData(0, 0, 85, 64).data);
    });
  };
  const top = await frame();
  await backToRoom();
  await revealOption(p, '[data-opt=shade]');
  await click('[data-opt=shade][data-val="2"]');
  await p.waitForTimeout(300);
  const none = await frame();
  const diff = top.reduce((sum, c, i) => sum + Math.abs(c - none[i]), 0) / top.length;
  assert.ok(diff > 1.3, 'Parasol should be visible after changing dining table' + diff);
  await action('catalogue');
  await click('[data-product=mittzon]');
  await sp('place');
  await backToRoom();
  assert.equal(await p.locator('[data-opt=deskTop]').count(), 0);
  assert.equal(await p.locator('[data-opt=bikeOffice][aria-pressed=true]').count(), 0);
  assert.deepEqual(errors, []);
  console.log('find-product passed', { compact, safari, flat });
} finally {
  await browser.close();
}
