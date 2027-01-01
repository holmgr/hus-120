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
    reducedMotion: 'no-preference',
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

  assert.ok(process.env.HUS_TEST_URL);
  await p.goto(base + '#breeze');
  await p.waitForFunction(() => window.studio != null, undefined, { timeout: 85000 });
  assert.equal(await p.evaluate(() => studio.state.room), 'garden');
  const hash = () =>
    p.evaluate(() => {
      const view = document.querySelector('#scene'),
        c = document.createElement('canvas');
      c.width = 356;
      c.height = 272;
      const ctx = c.getContext('2d');
      ctx.drawImage(view, 0, 0, c.width, c.height);
      return Array.from(ctx.getImageData(0, 0, c.width, c.height).data).reduce((a, v, i) => {
        if (i % 4 === 0) a.push(v);
        return a;
      }, []);
    });
  const changing = async (label) => {
    await frame();
    // Two distant samples of the same view. The camera, accumulated
    // lighting and pixels away from the wind remain stationary.
    await p.waitForTimeout(720);
    const a = await hash();
    await p.waitForTimeout(1150);
    const b = await hash(),
      changed = diff(a, b);
    console.log(label, changed, 'changed pixels of', b.length);
    assert.ok(changed > 8 && changed < b.length * 0.345, label);
    assert.deepEqual(errors, []);
  };
  await changing('Orchard');
  await act('time');
  assert.equal(await p.locator('[data-wind="1"]').getAttribute('aria-pressed'), 'true');
  await click('[data-wind="2"]');
  await p.evaluate(() => studio.go('living', 3));
  await changing('Curtains');
  await act('time');
  await click('[data-wind="0"]');
  await frame();
  const calm = await hash();
  await p.waitForTimeout(510);
  assert.deepEqual(await hash(), calm);
  await act('time');
  await click('[data-wind="2"]');
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await frame();
  const still = await hash();
  await p.waitForTimeout(710);
  assert.deepEqual(await hash(), still);
  await act('time');
  assert.ok(await p.locator('[data-wind="2"]').isDisabled());
  assert.equal(await p.locator('[data-wind="0"]').getAttribute('aria-pressed'), 'true');
  assert.deepEqual(errors, []);
  console.log(
    'Breeze and reduced motion passed',
    safari ? 'WebKit' : 'Chromium',
    touch ? 'mobile' : 'desktop',
  );
} finally {
  await browser.close();
}
