// End-to-end tests operate on the unseeded release, never a shared design.
import { launchBrowser } from './launch.mjs';
import assert from 'node:assert/strict';

const flags = new Set(process.argv.slice(2)),
  touch = flags.has('--touch'),
  safari = flags.has('--webkit'),
  motion = flags.has('--animate');
const base = new URL('../../dist/index.html', import.meta.url);
const browser = await launchBrowser();
try {
  const p = await browser.newPage({
    viewport: touch ? { width: 390, height: 844 } : { width: 1400, height: 890 },
    isMobile: touch,
    hasTouch: touch,
    deviceScaleFactor: 1,
    reducedMotion: motion ? 'no-preference' : 'reduce',
  });
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e.message)));
  p.on('console', (m) => {
    if (
      m.type() === 'error' ||
      /GL_INVALID_|INVALID_OPERATION|WebGL: too many errors|VALIDATE_STATUS/.test(m.text())
    )
      errors.push(m.text());
  });
  await p.route(/^https?:/, (r) => {
    errors.push('Unexpected request');
    return r.abort();
  });
  p.setDefaultTimeout(23000);
  const el = (s) => p.locator(s).first();
  const click = (s) => (touch ? el(s).tap() : el(s).click());
  const text = (s) => el(s).innerText();
  const action = (k) => click('[data-act="' + k + '"]');
  const current = () => p.evaluate(() => JSON.parse(localStorage.getItem('hus120.demo.planner.v1.main')));
  const pressed = async (s, value) =>
    assert.equal(await el(s).getAttribute('aria-pressed'), String(value), s);
  const part = (k) => '[data-part="' + k + '"]';
  const open = (id) => click(part(id));
  const select = (key) => p.selectOption('[data-experiment]', key);
  const tick = () =>
    p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const adjust = (q, value) =>
    el(q).evaluate((n, v) => {
      n.value = v;
      n.dispatchEvent(new Event('input', { bubbles: true }));
    }, value);
  const check = async (k) => {
    await p.waitForFunction((k) => document.querySelector('[data-experiment]')?.value === k, k);
    assert.deepEqual(errors, []);
    const check = await p.evaluate(() => {
      const body = document.querySelector('[data-page="trial"] .scroll');
      const outside = Array.from(body.querySelectorAll('button'))
        .filter((b) => {
          const a = b.getBoundingClientRect(),
            box = body.getBoundingClientRect();
          return a.left < box.left - 1 || a.right > box.right + 1 || b.scrollWidth > b.clientWidth + 4;
        })
        .map((n) => n.innerText);
      const canvas = document.getElementById('scene');
      return {
        outside,
        width: body.scrollWidth - body.clientWidth,
        gl: canvas.getContext('webgl2').getError(),
        height: canvas.clientHeight,
      };
    });
    assert.equal(check.gl, 0);
    assert.ok(check.height >= 130 && check.width < 3, 'Viewport too small ' + JSON.stringify(check));
    assert.deepEqual(check.outside, []);
  };
  const frame = async () => {
    await tick();
    await p.waitForFunction(
      () => document.getElementById('quality').style.getPropertyValue('--ready') === '100%',
      null,
      { timeout: 85000 },
    );
    assert.deepEqual(errors, []);
    return p.evaluate(() => {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 100;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(document.getElementById('scene'), 0, 0, c.width, c.height);
      return Array.from(ctx.getImageData(0, 0, 128, 100).data);
    });
  };
  const diff = (a, b) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length;
  const entry = async (name) => {
    await p.evaluate((name) => (location.hash = 'try-' + name), name);
    await check(name);
  };
  await p.goto(base.href + '?test=everyday#try-kitchen', { timeout: 44000 });
  await p.waitForSelector('body[data-ready=true]', { state: 'attached', timeout: 85000 });
  await check('kitchen');
  assert.equal(JSON.parse(await el('#vehicle').textContent()), '');
  assert.equal(JSON.parse(await el('#seed').textContent()), null);
  assert.equal(await p.evaluate(() => location.hash), '');
  const original = await current();
  assert.equal(original.room, 'kitchen');
  const a = await frame();
  await click('[data-toggle-part]');
  assert.match(await text('[data-readout] output'), /4[67] cm/);
  const b = await frame();
  assert.ok(diff(a, b) > 0.08, 'Drawer did not extend');
  if (!touch) {
    await click('[data-reset-check]');
    await frame();
    const box = await el('#scene').boundingBox();
    await p.mouse.click(box.x + box.width * 0.464, box.y + box.height * 0.501);
    await pressed(part('drawer22'), true);
  }
  await adjust('[data-travel]', 500);
  assert.match(await text('[data-readout]'), /23 cm/);
  await click('[data-category="Cupboards"]');
  await open('shelf1');
  await open('shelf2');
  assert.match(await text('[data-detail]'), /Stops at Cups/);
  await click('[data-reset-check]');
  await pressed(part('shelf1'), false);
  await click('[data-category="Appliances"]');
  for (const name of ['dish', 'oven', 'fridge', 'micro', 'freezer']) {
    await open(name);
    await pressed(part(name), true);
  }
  await check('kitchen');
  console.log('Drawers, cupboards, appliances, scrub and visible movement passed');
  await select('wardrobes');
  await check('wardrobes');
  await click('[data-category="Bedroom"]');
  await open('bedBay0');
  await open('bedBay1');
  await pressed(part('bedBay0'), false);
  await pressed(part('bedBay1'), true);
  await open('bedBay3');
  await pressed(part('bedBay3'), true);
  await click('[data-category="Hall"]');
  await open('hallBay1');
  await frame();
  await select('doors');
  await check('doors');
  for (const id of ['bed', 'study', 'guest', 'wc', 'bath', 'front', 'terrace', 'closet']) {
    await open(id);
    await pressed(part(id), true);
  }
  await click('[data-reset-check]');
  await adjust('[data-travel]', 500);
  assert.match(await text('[data-readout]'), /45°/);
  await select('sofa');
  await check('sofa');
  assert.match(await text('[data-detail]'), /85 cm/);
  await click('[data-extension="1"]');
  assert.match(await text('[data-detail]'), /40 cm/);
  assert.equal(await text('[data-walk-test]'), 'Walk to gap');
  await click('[data-walk-test]');
  await p.waitForFunction(() => document.querySelector('[data-walk-test]').innerText === 'Walk to gap');
  await click('[data-table="1"]');
  assert.match(await text('[data-detail]'), /130 cm/);
  await adjust('[data-width-test]', 85);
  assert.equal(await text('[data-readout] output'), '85 cm');
  await click('[data-walk-test]');
  await p.waitForFunction(() => document.querySelector('[data-walk-test]').innerText === 'Walk through');
  assert.equal(Number(await el('[data-location]').getAttribute('cy')), 8.05);
  await click('[data-model="1"]');
  await click('[data-extension="2"]');
  await check('sofa');
  await frame();
  console.log('Wardrobes, room doors, two sofa sizes, partial and complete routes passed');
  await select('bike');
  await check('bike');
  assert.match(await text('[data-readout]'), /Upright rack/);
  await click('[data-play-bike]');
  if (motion) {
    await p.waitForFunction(() => +document.querySelector('[data-progress]').value > 40);
    await click('[data-play-bike]');
    const value = +(await el('[data-progress]').inputValue());
    assert.ok(value > 0 && value < 1000);
    await tick();
    assert.equal(value, +(await el('[data-progress]').inputValue()));
    await click('[data-play-bike]');
  }
  await p.waitForFunction(() => document.querySelector('[data-play-bike]').innerText === 'Put back', null, {
    timeout: 52000,
  });
  assert.match(await text('[data-readout]'), /At the entrance/);
  await click('[data-play-bike]');
  await p.waitForFunction(() => document.querySelector('[data-play-bike]').innerText === 'Take out', null, {
    timeout: 52000,
  });
  await click('[data-tight-bike]');
  assert.ok(+(await el('[data-progress]').inputValue()) > 0);
  await click('[data-bike-test="cycleRoom"][data-index="1"]');
  await click('[data-bike-test="bikeStorage"][data-index="0"]');
  await click('[data-bike-test="rideLayout"][data-index="0"]');
  await adjust('[data-progress]', 400);
  assert.equal(await text('[data-readout] output'), '40%');
  await frame();
  await click('[data-follow-bike]');
  await pressed('[data-follow-bike]', false);
  console.log('Aeroad take-out, return, scrubbing, following, alternative bedroom and rack passed');
  await select('car');
  await check('car');
  await open('driver');
  await open('rearLeft');
  await open('boot');
  assert.match(await text('[data-detail]'), /potted tree/i);
  await click('[data-planter]');
  await pressed(part('boot'), true);
  await pressed(part('driver'), true);
  assert.match(await text('[data-detail]'), /196 cm/);
  await frame();
  await click('[data-parking="2"]');
  assert.match(await text('[data-detail]'), /street/);
  assert.match(await text('[data-envelope]'), /31 cm/);
  await open('passenger');
  await open('rearRight');
  await pressed(part('rearRight'), true);
  await click('[data-focus-part]');
  await frame();
  await click('[data-reset-check]');
  await pressed(part('driver'), false);
  assert.deepEqual(await current(), original, 'An experiment has altered local storage');
  await action('endCheck');
  await p.waitForSelector('[data-page="room"]');
  assert.deepEqual((await current()).d, original.d);
  assert.equal((await current()).room, 'kitchen');
  console.log('Car planting obstruction, parking directions, all doors and unchanged design passed');
  await action('checks');
  assert.equal(await p.locator('#popup [data-check]').count(), 6);
  assert.equal(await el('#popup [data-check]').getAttribute('data-check'), 'kitchen');
  assert.ok(await p.isVisible('[data-act=checkPrivacy]'));
  await click('[data-check=kitchen]');
  await check('kitchen');
  await p.keyboard.press('Escape');
  await p.waitForSelector('[data-page="room"]');
  for (const k of ['doors', 'wardrobes', 'sofa', 'car', 'bike']) {
    await entry(k);
    await action('endCheck');
    await p.waitForSelector('[data-page="room"]');
    assert.deepEqual((await current()).d, original.d);
  }
  for (const [kind, selector, field, value] of [
    ['sofa', '[data-extension="1"]', 'bjornPull', 1],
    ['bike', '[data-bike-test="cycleRoom"][data-index="1"]', 'cycleRoom', 1],
    ['car', '[data-parking="2"]', 'park', 2],
  ]) {
    await entry(kind);
    await click(selector);
    if (kind === 'sofa') await click('[data-table="1"]');
    if (kind === 'car') await click('[data-planter]');
    await action('reviewCheck');
    await p.waitForSelector('dialog[open] [data-act="keepCheck"]');
    if (kind === 'sofa') assert.match(await text('#dialog'), /Removed/);
    await click('#dialog .dialog-actions [data-act="close"]');
    await check(kind);
    assert.deepEqual((await current()).d, original.d);
    await action('reviewCheck');
    await action('keepCheck');
    await p.waitForSelector('[data-page="room"]');
    const changed = (await current()).d;
    assert.equal(changed.cfg[field], value);
    if (kind === 'sofa') assert.ok(!changed.pieces.some((p) => p.id === 'coffee'));
    if (kind === 'car') assert.equal(changed.pieces.find((p) => p.id === 'frontBay').x, 6.893);
    await action('undo');
    assert.deepEqual((await current()).d, original.d);
  }
  console.log('Optional layout review, cancel, apply and single-action Undo passed');
  await click('#top [data-mode=plan]');
  await action('checks');
  await click('[data-check=sofa]');
  await check('sofa');
  await click('[data-extension="1"]');
  await action('endCheck');
  await p.waitForSelector('#viewer[data-mode=plan]');
  assert.deepEqual((await current()).d, original.d);
  await click('#top [data-mode=walk]');
  await entry('sofa');
  await click('[data-extension="2"]');
  await click('#top [data-mode="plan"]');
  await p.waitForSelector('[data-mode="plan"] #floor');
  await click('#top [data-mode="walk"]');
  await p.waitForSelector('[data-page="room"]');
  assert.equal(await p.locator('[data-experiment]').count(), 0);
  assert.deepEqual((await current()).d, original.d);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForSelector('body[data-ready=true]', { state: 'attached', timeout: 85000 });
  await p.waitForSelector('[data-page="room"]');
  assert.deepEqual((await current()).d, original.d);
  assert.deepEqual(errors, []);
  console.log('All six links, mode change, reload and reset passed', process.argv.slice(2));
  await action('rooms');
  await click('#popup [data-room=front]');
  await action('project');
  await click('#dialog [data-act=measurements]');
  await p.fill('[name=bayWidth]', '335,5');
  await p.fill('[name=bayLength]', '512');
  await click('#surveyForm [type=submit]');
  assert.match(await text('.material-info'), /335\.5 × 512 cm · Measured/);
  await action('everyday');
  await check('car');
  assert.match(await text('.sweep figcaption'), /335\.5 × 512 cm/);
  await action('endCheck');
  await action('undo');
  await action('everyday');
  assert.match(await text('.sweep figcaption'), /325 × 507 cm · Plan/);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
