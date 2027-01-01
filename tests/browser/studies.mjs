// Browser coverage of the public, unseeded release. No test hooks and no
// network access required.
import { launchBrowser } from './launch.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const flags = new Set(process.argv.slice(2)),
  safari = flags.has('--webkit'),
  mobile = flags.has('--touch'),
  flat = flags.has('--flat');
const base = new URL('../../dist/index.html', import.meta.url);
const browser = await launchBrowser();
try {
  const p = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1450, height: 890 },
    isMobile: mobile,
    hasTouch: mobile,
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
    acceptDownloads: true,
  });
  if (flat)
    await p.addInitScript(() => {
      const real = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (k, ...a) {
        return k === 'webgl2' ? null : real.call(this, k, ...a);
      };
    });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 200));
  });
  p.on('request', (req) => {
    if (/^https?:/.test(req.url())) errors.push('Unexpected request');
  });
  p.setDefaultTimeout(15500);
  const click = (s) => p.locator(s).first().click();
  const act = (name) => click('[data-act="' + name + '"]');
  const current = () => p.evaluate(() => JSON.parse(localStorage.getItem('hus120.demo.planner.v1.main')));
  const ready = async () => {
    await p.waitForSelector('body[data-ready=true]', { state: 'attached', timeout: 45000 });
    assert.equal(JSON.parse(await p.locator('#seed').textContent()), null);
    assert.equal(JSON.parse(await p.locator('#vehicle').textContent()), '');
  };
  const entry = async (name) => {
    await p.goto(new URL('?test=' + name + '#' + name, base).href, { timeout: 45000 });
    await ready();
  };
  const download = async (action) => {
    const [file] = await Promise.all([p.waitForEvent('download'), action()]);
    const bytes = await readFile(await file.path());
    assert.equal(bytes.toString('hex', 0, 8), '89504e470d0a1a0a');
    assert.ok(bytes.length > 20000);
    return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
  };
  if (!flat) {
    await entry('sun');
    await p.waitForSelector('#sunRange');
    assert.equal(await p.inputValue('#sunTime'), '08:00');
    await p.fill('#sunDate', '2026-06-21');
    await click('[data-event=noon]');
    const angle = await p.locator('#sunReadout').innerText();
    assert.match(angle, /55° high/);
    assert.equal(await p.innerText('#sunZone'), 'CEST');
    await click('[data-season="12-21"]');
    await click('[data-event=noon]');
    assert.match(await p.innerText('#sunReadout'), /8° high/);
    assert.equal(await p.innerText('#sunZone'), 'CET');
    await click('[data-clock=play]');
    await p.waitForFunction(() => document.querySelector('#sunTime').value < '09:00');
    await click('[data-clock=play]');
    await p.fill('#sunTime', '13:47');
    await act('dismiss');
    await p.waitForFunction(
      () => JSON.parse(localStorage.getItem('hus120.demo.planner.v1.main')).time?.minute === 827,
    );
    await p.reload();
    await ready();
    assert.deepEqual((await current()).time, { date: '2026-12-21', minute: 827 });
    console.log('Winter/summer, transit, day playback, time zone and refresh passed');

    await entry('seated');
    await p.waitForSelector('#seatBadge:not([hidden])');
    assert.equal((await current()).view.seat, 'sofa.centre');
    assert.match(await p.innerText('#seatBadge'), /TV .*m · \d+°/);
    await act('faceScreen');
    await act('nextAngle');
    await p.waitForFunction(() => document.querySelector('#seatBadge strong')?.innerText.includes('Right'));
    await act('seats');
    await click('[data-seat="mainDesk.desk1"]');
    await p.reload();
    await ready();
    assert.equal((await current()).view.seat, 'mainDesk.desk1');
    assert.match(await p.innerText('#seatBadge'), /Laptop/);
    await p.keyboard.press('Escape');
    await p.waitForSelector('#seatBadge[hidden]', { state: 'attached' });
    await act('seats');
    await click('[data-seat="outSeat.centre"]');
    await p.keyboard.press('w');
    await p.waitForSelector('#seatBadge[hidden]', { state: 'attached' });
    console.log('Seated TV, desk, terrace, standing and refresh passed');

    await entry('render');
    await p.waitForSelector('.focus-target img');
    const size = (await p.innerText('.print-meta'))
      .match(/(\d+) × (\d+) px/)
      .slice(1)
      .map(Number);
    assert.ok(Math.max(...size) <= (mobile ? 1920 : 2880));
    const box = await p.locator('.focus-target img').boundingBox();
    await p.mouse.click(box.x + box.width * 0.36, box.y + box.height * 0.62);
    await p.waitForSelector('.focus-target i:not([hidden])');
    await click('[data-print=make]');
    await click('[data-print=cancel]');
    await p.waitForSelector('[data-print=make]:visible');
    assert.match(await p.innerText('.print-hint'), /stopped/);
    await click('[data-print=make]');
    await p.waitForSelector('[data-print=save]:visible', { timeout: 95000 });
    assert.deepEqual(await download(() => click('[data-print=save]')), size);
    await click('[data-print=reset]');
    await click('[data-lens=room]');
    assert.equal(await p.locator('.focus-target i').isVisible(), false);
    await click('[data-print=cancel]');
    await p.keyboard.press('r');
    await p.waitForSelector('.print-panel');
    await p.evaluate(() => {
      document.querySelector('[data-print=cancel]').click();
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'r', bubbles: true }));
      return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    });
    assert.equal(await p.locator('dialog[open] .print-panel').count(), 1);
    await p.keyboard.press('Escape');
    console.log('Photo focus, cancellation, repeat render and PNG passed', ...size);
  }
  await entry('clearance');
  await p.waitForSelector('#clearanceKey:not([hidden])');
  const point = await p.evaluate(() => {
    const floor = document.querySelector('#floor'),
      box = floor.getBoundingClientRect(),
      vertical = box.width < box.height * 0.96;
    const screen = new DOMPoint(vertical ? 6.7 : -7.9, vertical ? 7.9 : 6.7).matrixTransform(
      floor.getScreenCTM(),
    );
    return [screen.x, screen.y];
  });
  await p.mouse.click(...point);
  await p.waitForSelector('[data-route]');
  const check = await current();
  assert.ok(check.clearance && check.probe && check.mode === 'plan');
  if (mobile) await act('sceneMenu');
  const png = await download(() => act('photo'));
  assert.ok(Math.max(...png) >= 2480 && Math.min(...png) > 1200);
  await p.reload();
  await ready();
  await p.waitForSelector('[data-route]');
  assert.deepEqual((await current()).probe, check.probe);
  await act('clearRoute');
  assert.equal(await p.locator('[data-route]').count(), 0);
  assert.deepEqual(errors, []);
  console.log('Clearance, PNG, route refresh and removal passed', ...png);
} finally {
  await browser.close();
}
