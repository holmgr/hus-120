// Run against the unseeded standalone release. Exercise the same
// controls that are exposed to visitors, including a real downloaded PNG.
import { launchBrowser } from './launch.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const args = new Set(process.argv.slice(2)),
  compact = args.has('--touch'),
  safari = args.has('--webkit');
const quality = args.has('--trace') ? 'trace' : 'ultra';
const base = new URL('../../dist/index.html', import.meta.url);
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
  p.setDefaultTimeout(20000);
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
  const click = (s) => p.locator(s).first().click(),
    action = (a) => click('[data-act="' + a + '"]');
  const current = () => p.evaluate(() => JSON.parse(localStorage.getItem('hus120.demo.planner.v1.main')));
  async function ready() {
    await p.waitForSelector('body[data-ready=true]', { state: 'attached', timeout: 85000 });
    assert.equal(JSON.parse(await p.locator('#vehicle').textContent()), '');
    assert.equal(JSON.parse(await p.locator('#seed').textContent()), null);
    assert.deepEqual(errors, []);
  }
  async function frame() {
    await p.evaluate(() => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res))));
    await p.waitForFunction(
      () => document.querySelector('#quality')?.style.getPropertyValue('--ready') === '100%',
      null,
      { timeout: 85000 },
    );
    const { rgba, err } = await p.evaluate(() => {
      const view = document.querySelector('#scene'),
        gl = view.getContext('webgl2');
      const plate = document.createElement('canvas');
      plate.width = 72;
      plate.height = 50;
      const ctx = plate.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(view, 0, 0, 72, 50);
      return { rgba: Array.from(ctx.getImageData(0, 0, 72, 50).data), err: gl.getError() };
    });
    assert.equal(err, 0);
    assert.deepEqual(errors, []);
    const red = rgba.filter((_, i) => !(i % 4));
    assert.ok(Math.max(...red) - Math.min(...red) > 74, 'Expected a rendered view');
    return rgba;
  }
  const difference = (a, b) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length;
  await p.goto(base.href + '?test=photo#facade', { timeout: 55000 });
  await ready();
  await p.waitForFunction(() => document.querySelector('#angleLabel')?.innerText === 'Street view');
  const street = await frame();
  assert.equal((await current()).view.vantage, 4);
  const jump = async (i, label, n) => {
    await action('angles');
    assert.equal(await p.getAttribute('#angleLabel', 'aria-expanded'), 'true');
    assert.equal(await p.locator('.angle-list button').count(), n);
    assert.ok(
      await p.evaluate(() => {
        const a = document.querySelector('.camera-angles').getBoundingClientRect();
        const b = document.querySelector('#quality').getBoundingClientRect();
        const c = document.querySelector('.angle-list').getBoundingClientRect();
        return a.right <= b.left && c.left >= 0 && c.right <= innerWidth + 1;
      }),
    );
    const item = '.angle-list button[data-index="' + i + '"]';
    assert.equal(await p.innerText(item + ' span'), label);
    await click(item);
    assert.equal(await p.getAttribute('#angleLabel', 'aria-expanded'), 'false');
    return frame();
  };
  assert.ok(difference(street, await jump(2, 'Front door', 6)) > 5);
  assert.ok(difference(street, await jump(4, 'Street view', 6)) < 1.6);
  await action('nextAngle');
  assert.match(await p.innerText('#angleLabel'), /Front view/);
  const front = await frame();
  assert.ok(difference(front, street) > 5);
  await action('eye');
  await click('[data-focal="24"]');
  assert.equal((await current()).view.focalLength, 24);
  await action('eye');
  assert.equal(await p.getAttribute('[data-focal="24"]', 'aria-pressed'), 'true');
  await click('[data-focal="16"]');
  assert.equal((await current()).view.focalLength, 16);
  await action('eye');
  await action('autoAngle');
  assert.equal((await current()).view.customFov, null);
  await p.evaluate(() => (location.hash = 'orchard'));
  await p.waitForFunction(() => document.querySelector('#angleLabel')?.innerText === 'Tree view');
  await frame();
  await action('eye');
  await click('[data-focal="24"]');
  await frame();
  await action('time');
  await action('study');
  const date = async (value) => {
    await click('[data-season="' + value + '"]');
    assert.ok((await p.inputValue('#sunDate')).endsWith(value));
    assert.equal(await p.getAttribute('[data-season="' + value + '"]', 'aria-pressed'), 'true');
    return frame();
  };
  await p.fill('#sunDate', '2026-03-20');
  await p.fill('#sunTime', '12:15');
  const spring = await date('05-13'),
    autumn = await date('10-15'),
    winter = await date('12-21');
  assert.ok(difference(spring, autumn) > 3 && difference(autumn, winter) > 3);
  assert.ok(difference(spring, await date('05-13')) < 1.6, 'Planting should be deterministic');
  await action('dismiss');
  const saved = await current();
  assert.equal(saved.room, 'garden');
  assert.equal(saved.view.vantage, 3);
  assert.deepEqual(saved.time, { date: '2026-05-13', minute: 735 });
  await p.reload();
  await ready();
  assert.ok(difference(spring, await frame()) < 1.6);
  assert.equal((await current()).view.focalLength, 24);
  await action('eye');
  await action('autoAngle');
  const gardenDate = async (hash, date) => {
    await p.evaluate((hash) => (location.hash = hash), hash);
    await p.waitForFunction(() => location.hash === '');
    const capture = await frame(),
      data = await current();
    assert.equal(data.room, 'garden');
    assert.equal(data.view.vantage, 3);
    assert.equal(data.time.date.slice(-5), date);
    assert.deepEqual(data.d, saved.d);
    return capture;
  };
  const may = await gardenDate('blossom', '05-13'),
    oct = await gardenDate('leaf-fall', '10-15');
  assert.ok(difference(may, oct) > 4);
  await jump(0, 'From the lawn', 4);
  assert.ok(difference(oct, await jump(3, 'Tree view', 4)) < 1.6);
  console.log('Street and garden angles, dated foliage, winter, shadows and refresh passed');
  await p.evaluate(() => (location.hash = 'living'));
  const before = await frame();
  await action('photoMenu');
  await action('render');
  assert.equal(await p.getAttribute('[data-quality=standard]', 'aria-pressed'), 'true');
  await click('[data-lens=detail]');
  await click('[data-quality=' + quality + ']');
  const checkSelected = async () => {
    assert.equal(await p.getAttribute('[data-quality=' + quality + ']', 'aria-pressed'), 'true');
    assert.equal(await p.getAttribute('[data-lens=detail]', 'aria-pressed'), 'true');
    assert.ok(await p.isVisible('.focus-target i'));
  };
  await checkSelected();
  const expected = (await p.innerText('.print-meta'))
    .match(/(\d+) × (\d+) px/)
    .slice(1)
    .map(Number);
  assert.ok(Math.max(...expected) <= (compact ? 1920 : 2880));
  const contained = await p.evaluate(() => {
    const dialog = document.querySelector('dialog[open]');
    return (
      dialog.scrollWidth <= dialog.clientWidth + 1 && dialog.getBoundingClientRect().right <= innerWidth + 1
    );
  });
  assert.equal(contained, true);
  await click('[data-print=make]');
  await p.waitForFunction(() => document.querySelector('progress').value > 0);
  await click('[data-print=cancel]');
  await p.waitForSelector('[data-print=make]:visible');
  await checkSelected();
  assert.match(await p.innerText('.print-hint'), /stopped/);
  await click('[data-print=make]');
  await p.waitForSelector('[data-print=save]:visible', { timeout: 210000 });
  const [file] = await Promise.all([p.waitForEvent('download'), click('[data-print=save]')]);
  const png = await readFile(await file.path());
  assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], expected);
  assert.ok(png.length > 140000);
  await click('[data-print=reset]');
  await checkSelected();
  await click('[data-quality=standard]');
  await click('[data-lens=room]');
  await click('[data-print=cancel]');
  assert.ok(difference(before, await frame()) < 1.6, quality + ' should restore normal photo view');
  assert.deepEqual((await current()).d, saved.d);
  assert.deepEqual(errors, []);
  console.log(
    quality + ' focus, cancellation, PNG, view restoration and unchanged design passed',
    ...expected,
  );
} finally {
  await browser.close();
}
