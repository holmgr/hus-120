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
  assert.ok(process.env.HUS_TEST_URL);
  await p.goto(base + '#kitchen');
  await p.waitForFunction(() => window.studio != null, undefined, { timeout: 85000 });
  const read = (k, i) =>
    p.evaluate(
      ([name, angle]) => {
        studio.go(name, angle);
        studio.viewer.draw();
        const seen = [];
        studio.app.scene.traverseVisible((o) => {
          const spec = o.userData.reflect;
          if (spec) {
            const tex = o.material.uniforms.image.value;
            seen.push([spec.kind, !!tex?.generateMipmaps, tex?.image?.width || 0]);
          }
        });
        return seen;
      },
      [k, i],
    );
  const all = {};
  for (const [k, n] of [
    ['kitchen', 3],
    ['living', 4],
    ['bath', 3],
    ['hall', 4],
    ['deck', 3],
    ['front', 2],
  ]) {
    const hits = new Set();
    for (let i = 0; i < n; i++) {
      const rows = await read(k, i);
      for (const [kind, mips, resolution] of rows) {
        assert.ok(mips && resolution > 12, kind + ' requires a filtered map');
        hits.add(kind);
      }
    }
    all[k] = [...hits];
  }
  console.log(all);
  assert.ok(all.kitchen.includes('steel') && all.kitchen.includes('appliance'));
  assert.ok(all.living.includes('innerPane') && all.living.includes('tv'));
  assert.ok(all.bath.includes('vanity') && all.bath.includes('laundry'));
  assert.ok(all.front.includes('window') && all.deck.includes('window'));
  assert.ok(all.hall.includes('round'));
  assert.deepEqual(errors, []);
  console.log(
    'Projected glazing, mirrors and appliances passed',
    safari ? 'WebKit' : 'Chromium',
    touch ? 'mobile' : 'desktop',
  );
} finally {
  await browser.close();
}
