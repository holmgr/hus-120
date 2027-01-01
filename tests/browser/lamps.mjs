// Browser checks run only against a local, unseeded release.
import { launchBrowser } from './launch.mjs';
import assert from 'node:assert/strict';

const touch = process.argv.includes('--touch'),
  safari = process.argv.includes('--webkit');
const browser = await launchBrowser();
try {
  const p = await browser.newPage({
    viewport: touch ? { width: 390, height: 844 } : { width: 1400, height: 910 },
    hasTouch: touch,
    isMobile: touch,
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
  });
  const errors = [];
  p.on('console', (m) => {
    if (m.type() === 'error' || /GL_INVALID_|INVALID_OPERATION|WebGL: too many errors/.test(m.text()))
      errors.push(m.text().slice(-700));
  });
  p.on('pageerror', (err) => errors.push(err.message));
  await p.route(/^https?:/, (r) => r.abort());
  p.setDefaultTimeout(22000);
  const base = process.env.HUS_TEST_URL || new URL('../../dist/index.html', import.meta.url).href;
  const click = (q) => p.locator(q).first().click(),
    act = (k) => click('[data-act="' + k + '"]');
  const current = () => p.evaluate(() => JSON.parse(localStorage.getItem('hus120.demo.planner.v1.main')));
  async function panel() {
    if (touch && !(await p.locator('body').evaluate((n) => n.classList.contains('expanded'))))
      await act('mobile');
    assert.ok(await p.locator('#panel .scroll').evaluate((n) => n.scrollWidth <= n.clientWidth + 1));
  }
  async function frame() {
    await p.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))),
        ),
    );
    await p.waitForFunction(
      () => document.querySelector('#quality')?.style.getPropertyValue('--ready') === '100%',
      null,
      { timeout: 85000 },
    );
    assert.deepEqual(errors, []);
    const { pix, gl } = await p.evaluate(() => {
      const view = document.querySelector('#scene'),
        c = document.createElement('canvas');
      c.width = 120;
      c.height = 100;
      const ctx = c.getContext('2d');
      ctx.drawImage(view, 0, 0, 120, 100);
      return {
        pix: Array.from(ctx.getImageData(0, 0, 120, 100).data),
        gl: view.getContext('webgl2').getError(),
      };
    });
    assert.equal(gl, 0);
    assert.ok(pix.some((v, i) => i % 4 !== 3 && v > 108) && pix.some((v, i) => i % 4 !== 3 && v < 86));
    return pix;
  }
  const diff = (a, b) => a.reduce((s, n, i) => s + (Math.abs(b[i] - n) > 8), 0);
  await p.goto(base + '#lamps');
  await p.waitForSelector('body[data-ready=true]', { state: 'attached', timeout: 85000 });
  assert.equal(await p.locator('#panel').getAttribute('data-page'), 'lamps');
  await panel();
  const bright = await frame();
  assert.equal((await current()).time, 3);
  const marker = '[data-lamp-marker="reader"]';
  assert.ok(await p.locator(marker).isVisible());
  if (touch) await act('mobile');
  await click(marker);
  const dark = await frame();
  assert.ok(diff(bright, dark) > 600);
  assert.equal((await current()).d.cfg.lighting.reader[2], false);
  await panel();
  await click('[data-lamp-k="4000"]');
  const cool = await frame();
  assert.ok(diff(bright, cool) > 600);
  await panel();
  const range = p.locator('[data-dimmer="reader"]');
  await range.focus();
  await range.press('Home');
  await range.press('ArrowRight');
  const value = (await current()).d.cfg.lighting.reader;
  assert.ok(value[0] > 0 && value[0] <= 10);
  assert.equal(value[1], 4000);
  await act('undo');
  assert.equal((await current()).d.cfg.lighting.reader[0], 0);
  await act('redo');
  await panel();
  await click('[data-lamp-scene="off"]');
  const alloff = await frame();
  for (const a of Object.values((await current()).d.cfg.lighting)) assert.equal(a[2], false);
  await panel();
  await click('[data-lamp-scene="cosy"]');
  assert.ok(diff(alloff, await frame()) > 1500);
  await panel();
  await p.selectOption('[data-light-room]', 'bed');
  const destination = await p.locator('[data-light-room] option:checked').innerText();
  assert.ok(
    (await p.innerText('.light-panel')).includes('Controlling ' + destination + ' lights from Living room'),
  );
  assert.ok((await p.getAttribute('[data-lamp-toggle=headL]', 'aria-label')).includes(destination));
  await click('[data-act="visitLightRoom"]');
  await panel();
  await click('[data-lamp-toggle="headL"]');
  const q = (await current()).d.cfg.lighting;
  assert.equal(q.headL[2], false);
  assert.equal(q.headR[2], true);
  await frame();
  await p.reload();
  await p.waitForSelector('body[data-ready=true]', { state: 'attached', timeout: 85000 });
  assert.deepEqual((await current()).d.cfg.lighting, q);
  await panel();
  await act('time');
  await act('lamps');
  await panel();
  await click('[data-lamp-scene="auto"]');
  assert.equal((await current()).d.cfg.lighting, undefined);
  await panel();
  await act('save');
  await p.fill('#versionForm [name=name]', 'Follow daylight');
  await click('#versionForm [type=submit]');
  await panel();
  await click('[data-lamp-scene="cosy"]');
  await panel();
  await p.selectOption('[data-saved-alternative]', 'v0');
  await click('[data-view-diff=saved]');
  await act('useCompare');
  assert.equal((await current()).d.cfg.lighting, undefined);
  assert.equal(await p.locator('#panel').getAttribute('data-page'), 'lamps');
  await panel();
  await act('lampDone');
  assert.equal(await p.locator('#panel').getAttribute('data-page'), 'room');
  assert.deepEqual(errors, []);
  console.log(
    'Lamp colours, dimmer, switches, scenes, markers and reload passed',
    safari ? 'WebKit' : 'Chromium',
    touch ? 'mobile' : 'desktop',
  );
} finally {
  await browser.close();
}
