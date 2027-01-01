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

  await p.goto(base + '#edit');
  await ready();
  if (flat) {
    assert.equal(await p.locator('#viewer[data-editing=true]').count(), 0);
    assert.ok(await p.locator('#plan').isVisible());
  } else {
    await p.waitForSelector('#viewer[data-editing=true]', { timeout: 4300 });
    const canvas = p.locator('#scene'),
      point = async (x, y) => {
        const b = await canvas.boundingBox();
        return { x: b.x + x * b.width, y: b.y + y * b.height };
      };
    const tap = async (x, y) => {
      const pt = await point(x, y);
      if (compact) await p.touchscreen.tap(pt.x, pt.y);
      else await p.mouse.click(pt.x, pt.y);
    };
    const piece = async (id = 'coffee') => (await current()).d.pieces.find((v) => v.id === id);
    const selected = () => p.locator('[data-active-piece]').getAttribute('data-active-piece');
    const before = await piece();
    const coffeePoint = compact ? [0.575, 0.6] : [0.504, 0.634];
    await tap(...coffeePoint);
    assert.equal(await selected(), 'coffee');
    await click('#editTools [data-act="shopPiece"]');
    assert.equal(await p.locator('[data-product]').count(), 1);
    await click('[data-product=stockholm]');
    assert.equal(await p.inputValue('[name=target]'), 'coffee');
    await click('[data-shop=place]');
    assert.equal((await piece()).sku, 'stockholm');
    await action('undo');
    assert.deepEqual(await piece(), before);
    await click('#editTools [data-act="rotate"]');
    assert.notEqual((await piece()).a, before.a);
    await action('undo');
    assert.deepEqual(await piece(), before);
    await click('#editTools [data-act="snap"]');
    assert.equal(await p.locator('#editTools [data-act=snap]').getAttribute('aria-pressed'), 'false');
    const start = await point(...coffeePoint);
    if (compact && !safari) {
      const session = await p.context().newCDPSession(p);
      const event = (type, dx) =>
        session.send('Input.dispatchTouchEvent', {
          type,
          touchPoints:
            type === 'touchEnd' ? [] : [{ x: Math.round(start.x + dx), y: Math.round(start.y - dx / 10) }],
        });
      await event('touchStart', 0);
      for (const delta of [4, 8, 12, 16, 20]) await event('touchMove', delta);
      await event('touchEnd', 20);
      await session.detach();
    } else {
      await p.mouse.move(start.x, start.y);
      await p.mouse.down();
      await p.mouse.move(start.x + 20, start.y - 2, { steps: 5 });
      await p.mouse.up();
    }
    assert.notDeepEqual(await piece(), before);
    await action('undo');
    assert.deepEqual(await piece(), before);
    await p.mouse.move(start.x, start.y);
    await p.mouse.down();
    await p.mouse.move(start.x + 35, start.y + 8, { steps: 4 });
    await p.keyboard.press('Escape');
    await p.mouse.up();
    assert.deepEqual(await piece(), before);
    if (!compact) {
      const handle = await p.locator('#turnHandle').boundingBox();
      assert.ok(handle);
      const x = handle.x + handle.width / 2,
        y = handle.y + handle.height / 2;
      await p.mouse.move(x, y);
      await p.mouse.down();
      await p.mouse.move(x + 18, y - 19, { steps: 5 });
      await p.mouse.up();
      assert.notEqual((await piece()).a, before.a);
      await action('undo');
      assert.deepEqual(await piece(), before);
    }
    await tap(0.306, 0.592);
    assert.equal(await selected(), 'sofa');
    await click('#editTools [data-act=shopPiece]');
    assert.equal(await p.locator('[data-product]').count(), 4);
    await click('[data-product=gorillan]');
    assert.equal(await p.inputValue('[name=target]'), 'sofa');
    await click('.shop-detail .shop-back');
    await click('[data-shop=all]');
    assert.ok((await p.locator('[data-product]').count()) > 20);
    await action('close');
    await click('#panel [data-opt="upholstery"][data-val="2"]');
    assert.equal((await current()).d.cfg.upholstery, 2);
    await action('undo');
    await tap(0.889, 0.239);
    assert.ok(await p.locator('#panel [data-opt="tv"]').first().isVisible());
    await click('#panel [data-act=shopWall]');
    assert.equal(await p.locator('[data-product]').count(), 3);
    await click('[data-product=wallOak]');
    assert.equal(await p.inputValue('[name=destination]'), 'living');
    await action('close');
    await click('#panel [data-opt="tv"][data-val="2"]');
    assert.equal((await current()).d.cfg.tv, 2);
    await action('undo');
    await action('finishEdit');
    assert.equal(await p.locator('#viewer[data-editing=true]').count(), 0);
    await click('#top [data-mode=doll]');
    await action('edit3d');
    await p.waitForSelector('#viewer[data-editing=true]');
    await action('finishEdit');
    await click('#top [data-mode=plan]');
    assert.equal(await p.locator('#viewer[data-editing=true]').count(), 0);
    assert.deepEqual(await piece(), before);
  }
  assert.deepEqual(errors, []);
  console.log('arrange passed', { compact, safari, flat });
} finally {
  await browser.close();
}
