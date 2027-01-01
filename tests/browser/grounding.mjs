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
  // Probe the same world coordinates in an isolated debug model. The first
  // coffee-table leg is narrow, angled and just 12 mm above the subfloor.
  // It used to be clipped out of the near mask under the rug.
  assert.ok(process.env.HUS_TEST_URL);
  await p.goto(base + '#living');
  await p.waitForFunction(() => window.studio != null, undefined, { timeout: 85000 });
  const read = () =>
    p.evaluate(() => {
      const { app, viewer, state } = window.studio;
      viewer.draw();
      const t = app.shared.groundContact.value.renderTarget,
        gl = app.renderer.getContext();
      const leg = state.d.pieces.find((p) => p.id === 'coffee');
      const x = 6.3,
        z = 6.87 + 1.1 * 0.365;
      function contact(X, Z) {
        const size = 5,
          texels = new Uint8Array(4 * size * size);
        const old = app.renderer.getRenderTarget();
        app.renderer.setRenderTarget(t);
        gl.readPixels(
          Math.floor((t.width * (X + 1)) / 12) - 2,
          Math.floor((t.height * (Z + 4)) / 16) - 2,
          size,
          size,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          texels,
        );
        app.renderer.setRenderTarget(old);
        const dark = Math.max(...texels.filter((_, i) => !(i % 4)));
        return dark / 255;
      }
      const result = {
        foot: contact(x, z),
        gap: contact(x - 0.128, z),
        edge: contact(x - 0.47, z),
        under: contact(x, 6.87),
        toward: contact(x - 0.058, z),
        away: contact(x + 0.058, z),
        table: leg?.id,
        err: gl.getError(),
      };
      return result;
    });
  const a = await read();
  console.log('Contact with table', a);
  assert.equal(a.err, 0);
  assert.equal(a.table, 'coffee');
  assert.ok(a.foot > a.gap + 0.2 && a.foot > 0.43);
  assert.ok(a.under > a.edge + 0.07);
  assert.ok(a.gap > a.edge);
  await p.evaluate(() => {
    const s = studio;
    const d = s.state.d;
    s.commit({ ...d, pieces: d.pieces.filter((q) => q.id !== 'coffee') });
  });
  const b = await read();
  assert.ok(a.foot > b.foot + 0.28);
  assert.ok(b.foot < 0.09, 'The rug cannot shadow its entire surface.');
  await act('undo');
  const c = await read();
  assert.ok(Math.abs(c.foot - a.foot) < 0.02);
  assert.deepEqual(errors, []);
  console.log('Contact clears and returns with the furniture', touch ? 'mobile' : 'desktop');
} finally {
  await browser.close();
}
