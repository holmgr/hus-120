import { revealOption } from './room-section.mjs';
// Run the unseeded release in a disposable browser. No test hooks,
// remote requests, credentials or changes to the hosted library.
import { launchBrowser } from './launch.mjs';
import assert from 'node:assert/strict';
import { roomName } from '../../src/planner/ride-room.js';

const flags = new Set(process.argv.slice(2));
const touch = flags.has('--touch'),
  flat = flags.has('--flat'),
  safari = flags.has('--webkit');
const base = new URL('../../dist/index.html', import.meta.url);
const browser = await launchBrowser();
try {
  const page = await browser.newPage({
    viewport: touch ? { width: 390, height: 844 } : { width: 1400, height: 890 },
    isMobile: touch,
    hasTouch: touch,
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
  });
  const problems = [];
  page.on('pageerror', (err) => problems.push(err.message));
  page.on('console', (m) => {
    if (m.type() === 'error' || /GL_INVALID_|INVALID_OPERATION|WebGL: too many errors/.test(m.text()))
      problems.push(m.text());
  });
  await page.route(/^https?:/, (r) => {
    problems.push('Unexpected request');
    return r.abort();
  });
  page.setDefaultTimeout(12500);
  if (flat)
    await page.addInitScript(() => {
      const real = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (k, ...args) {
        return k === 'webgl2' ? null : real.call(this, k, ...args);
      };
    });
  const click = (selector) =>
    touch ? page.locator(selector).first().tap() : page.locator(selector).first().click();
  const act = (name) => click('[data-act="' + name + '"]');
  const current = () => page.evaluate(() => JSON.parse(localStorage.getItem('hus120.demo.planner.v1.main')));
  async function expand() {
    if (touch && !(await page.locator('body').evaluate((n) => n.classList.contains('expanded'))))
      await act('mobile');
  }
  async function opt(k, i) {
    await expand();
    await revealOption(page, `[data-opt="${k}"]`);
    await click('[data-opt="' + k + '"][data-val="' + i + '"]');
    assert.equal((await current()).d.cfg[k], i);
  }
  async function ready() {
    await page.waitForSelector('body[data-ready=true]', { state: 'attached', timeout: 45000 });
    assert.equal(JSON.parse(await page.locator('#seed').textContent()), null);
    assert.equal(JSON.parse(await page.locator('#vehicle').textContent()), '');
    assert.deepEqual(problems, []);
    assert.equal(await page.locator('#viewer').getAttribute('data-mode'), flat ? 'plan' : 'walk');
  }
  async function frame() {
    assert.deepEqual(problems, []);
    if (flat) return;
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
    );
    await page.waitForFunction(
      () => document.querySelector('#quality').style.getPropertyValue('--ready') === '100%',
      null,
      { timeout: 45000 },
    );
    const v = await page.evaluate(() => {
      const view = document.querySelector('#scene'),
        gl = view.getContext('webgl2');
      const mini = document.createElement('canvas');
      mini.width = 160;
      mini.height = 120;
      const c = mini.getContext('2d', { willReadFrequently: true });
      c.drawImage(view, 0, 0, 160, 120);
      const bytes = c.getImageData(0, 0, 160, 120).data;
      return { gl: gl.getError(), lost: gl.isContextLost(), rgb: Array.from(bytes) };
    });
    assert.equal(v.gl, 0);
    assert.ok(!v.lost);
    assert.deepEqual(problems, []);
    assert.ok(
      v.rgb.some((n, i) => i % 4 !== 3 && n > 112),
      'No visible light',
    );
    assert.ok(
      v.rgb.some((n, i) => i % 4 !== 3 && n < 92),
      'No shadow',
    );
    return v.rgb;
  }
  const difference = (a, b) => a?.reduce((s, c, i) => s + (Math.abs(c - b[i]) > 9 ? 1 : 0), 0);
  await page.goto(new URL('#terrace', base).href, { timeout: 45000 });
  await ready();
  await expand();
  assert.match(await page.locator('#panel .roomTitle').innerText(), /Terrace/);
  assert.equal(
    await page.locator('[data-opt="patioSetting"][data-val="1"]').getAttribute('aria-pressed'),
    'true',
  );
  const coffee = await frame();
  await opt('patioSetting', 0);
  const clear = await frame();
  const oldExpanse = (await current()).d.pieces;
  await opt('patioSetting', 2);
  const meal = await frame();
  if (!flat) {
    assert.ok(difference(coffee, clear) > 5, 'The coffee service must be visible');
    assert.ok(difference(meal, clear) > 16, 'A dinner setting must appear at each seat');
  }
  assert.deepEqual((await current()).d.pieces, oldExpanse);
  await act('undo');
  assert.equal((await current()).d.cfg.patioSetting, 0);
  await act('redo');
  assert.equal((await current()).d.cfg.patioSetting, 2);
  await opt('outdoor', 2);
  await frame();
  assert.equal(await page.locator('[data-opt="patioSetting"]').count(), 0);
  await opt('outdoor', 1);
  await expand();
  await frame();
  assert.equal((await current()).d.cfg.patioSetting, 2);
  await opt('shade', 1);
  await frame();
  await opt('shade', 2);
  await frame();
  await opt('shade', 0);
  await frame();
  const overflow = await page.locator('#panel .scroll').evaluate((n) => n.scrollWidth - n.clientWidth);
  assert.ok(overflow <= 1, 'Terrace controls overflow');
  await page.reload({ timeout: 45000 });
  await ready();
  await frame();
  assert.equal((await current()).d.cfg.patioSetting, 2);
  if (!flat) {
    for (const key of ['bath', 'wc', 'bed', 'study', 'guest', 'kitchen', 'hall']) {
      await act('rooms');
      await click('#popup [data-room="' + key + '"]');
      await frame();
      assert.equal(
        (await page.locator('#panel .roomTitle').innerText()).trim(),
        roomName(key, (await current()).d.cfg),
      );
    }
    await act('time');
    await click('[data-time="3"]');
    await frame();
  }
  assert.deepEqual(problems, []);
  console.log('Terrace settings, history, persistence and room rendering passed', process.argv.slice(2));
} finally {
  await browser.close();
}
