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
  assert.ok(compact);
  await p.goto(base);
  await ready();
  const swipe = async (dy) => {
    const { x, y, width, height } = await p.locator('#panel .room-head').boundingBox();
    const cx = Math.round(x + width * 0.52),
      cy = Math.round(y + height * 0.48);
    if (!safari) {
      const session = await p.context().newCDPSession(p);
      const event = (type, offset = 0) =>
        session.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: type === 'touchEnd' ? [] : [{ x: cx, y: cy + offset }],
        });
      await event('touchStart');
      for (const k of [0.1, 0.45, 0.75, 1]) await event('touchMove', Math.round(dy * k));
      await event('touchEnd');
      await session.detach();
    } else {
      await p.mouse.move(cx, cy);
      await p.mouse.down();
      await p.mouse.move(cx, cy + dy, { steps: 10 });
      await p.mouse.up();
    }
  };
  const topClear = async () => {
    assert.ok(
      await p.evaluate(() => {
        const buttons = [
          ...document.querySelectorAll(
            '#sceneTools :is(.camera-angles,.seat-trigger,.quality,.compact-menu,.scope),#planTools:not([hidden])',
          ),
        ].filter((n) => n.getClientRects().length);
        const bounds = buttons.map((n) => n.getBoundingClientRect());
        return bounds.every(
          (a, i) =>
            a.left >= 0 &&
            a.right <= innerWidth + 0.1 &&
            bounds.every(
              (b, j) =>
                i === j || a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top,
            ),
        );
      }),
      'No tap targets should overlap',
    );
  };
  assert.equal(await p.locator('[data-act=sceneMenu]:visible').count(), 1);
  assert.equal(await p.locator('#mapBox:visible').count(), 0);
  assert.equal(await p.locator('[data-act=photo]:visible').count(), 0);
  await swipe(-105);
  await p.waitForSelector('body.expanded');
  await swipe(104);
  await p.waitForSelector('body:not(.expanded)');
  await action('sceneMenu');
  await action('showMap');
  assert.ok(await p.isVisible('#mapBox'));
  await action('hideMap');
  await action('sceneMenu');
  await action('help');
  await p.waitForSelector('#dialog[open]');
  await action('close');
  await action('sceneMenu');
  await action('hidePanel');
  await action('openPanel');
  await action('mobile');
  for (const [width, height] of [
    [320, 667],
    [360, 800],
    [390, 844],
    [428, 918],
    [680, 896],
  ]) {
    await p.setViewportSize({ width, height });
    for (const mode of ['walk', 'doll', 'plan']) {
      await click('#top [data-mode=' + mode + ']');
      await p.waitForTimeout(140);
      await topClear();
    }
  }
  await click('#top [data-mode=walk]');
  await action('edit3d');
  assert.equal(await p.locator('[data-act=sceneMenu]:visible').count(), 0);
  await action('finishEdit');
  await action('photoMenu');
  await action('cameraSettings');
  assert.ok(await p.isVisible('[data-act=quality]:focus'));
  await p.keyboard.press('Space');
  assert.equal(await p.getAttribute('#quality', 'data-refining'), 'false');
  await action('photoMenu');
  const [png] = await Promise.all([p.waitForEvent('download'), action('photo')]);
  assert.match(png.suggestedFilename(), /[.]png$/);
  await action('photoMenu');
  await action('album');
  await p.waitForSelector('.album');
  await action('close');
  assert.deepEqual(errors, []);
  console.log('compact passed', { compact, safari, flat });
} finally {
  await browser.close();
}
