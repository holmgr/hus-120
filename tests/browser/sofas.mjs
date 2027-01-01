// End to end against only the local static preview. All requests away
// from this isolated test server are blocked.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { launchBrowser } from './launch.mjs';
import assert from 'node:assert/strict';
import { examples } from '../../src/sofas/sofa-examples.js';
import { updateLine, spending } from '../../src/planner/budget.js';
import { changeOption, fresh } from '../../src/planner/design.js';

const safari = process.argv.includes('--webkit'),
  mobile = process.argv.includes('--touch'),
  flat = process.argv.includes('--flat');
const server = spawn(process.execPath, ['scripts/serve.mjs'], {
  cwd: new URL('../../', import.meta.url),
  stdio: ['ignore', 'pipe', 'inherit'],
  env: { ...process.env, PORT: '0' },
});
let browser;
try {
  const base = (await once(server.stdout, 'data'))[0].toString().trim().slice('Preview: '.length);
  assert.match(base, /^http:\/\/127\.0\.0\.1:[0-9]+\/$/);
  browser = await launchBrowser();
  const errors = [],
    requested = [];
  async function tab(compact) {
    const c = await browser.newContext({
      viewport: compact ? { width: 390, height: 844 } : { width: 1400, height: 875 },
      isMobile: compact,
      hasTouch: compact,
      deviceScaleFactor: 1,
    });
    if (!safari) await c.grantPermissions(['clipboard-write', 'clipboard-read'], { origin: base });
    if (flat)
      await c.addInitScript(() => {
        const old = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (k, ...a) {
          return k === 'webgl2' ? null : old.call(this, k, ...a);
        };
      });
    const page = await c.newPage();
    page.setDefaultTimeout(15000);
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error' || /GL_INVALID_|INVALID_OPERATION|WebGL: too many errors/.test(m.text()))
        errors.push(m.text().slice(0, 200));
    });
    await page.route(/^https?:/, (route) => {
      const url = route.request().url();
      if (!url.startsWith(base)) {
        errors.push('Unexpected request');
        return route.abort();
      }
      requested.push(url.slice(base.length));
      return route.continue();
    });
    return page;
  }
  const done = (page) =>
    page.waitForFunction(
      () =>
        document.querySelector('#scene')?.getAttribute('aria-busy') === 'false' &&
        document.querySelectorAll('.layer img,.layer svg').length === 2,
    );
  const design = (page) =>
    page.evaluate(() => JSON.parse(localStorage.getItem('hus120.demo.planner.v1.main')));
  const p = await tab(mobile);
  const click = (s) => (mobile ? p.locator(s).first().tap() : p.locator(s).first().click());
  await p.goto(base + 'sofas.html');
  await done(p);
  assert.equal(await p.innerText('#referenceLayout'), 'Reference layout · By window');
  assert.equal(new URL(p.url()).hash, '#window/245-closed/245-both');
  assert.equal(requested.filter((r) => r.endsWith('.webp')).length, 0);
  assert.ok(requested.every((x) => x.startsWith('sofas')));
  assert.equal(await design(p), null);
  const fitText = () => p.locator('#summary').innerText();
  assert.match(await fitText(), /95 cm/);
  assert.match(await fitText(), /50 cm/);
  await p.locator('#divider').focus();
  await p.keyboard.press('ArrowRight');
  assert.equal(await p.locator('#divider').inputValue(), '50.5');
  for (const pos of [0, 100, 50]) {
    await click('[data-pos="' + pos + '"]');
    assert.equal(await p.locator('#divider').inputValue(), String(pos));
  }
  await click('#large');
  assert.ok(await p.locator('body.enlarged').count());
  await p.keyboard.press('Escape');
  assert.equal(await p.locator('body.enlarged').count(), 0);
  await p.locator('[data-model="0"]').selectOption('220');
  await click('[data-seat="0"][data-id="220-both"]');
  await p.locator('[data-model="1"]').selectOption('277');
  await click('[data-seat="1"][data-id="277-bed"]');
  await done(p);
  assert.match(await fitText(), /65 cm/);
  assert.match(await fitText(), /45 cm/);
  await click('[data-place=across]');
  await done(p);
  assert.equal(new URL(p.url()).hash, '#across/220-both/277-bed');
  await click('[data-place=conversation]');
  await done(p);
  assert.equal(new URL(p.url()).hash, '#conversation/220-both/277-bed');
  await click('#plan');
  await done(p);
  assert.equal(await p.locator('.layer svg').count(), 2);
  await click('#swap');
  const expected = base + 'sofas.html#conversation/277-bed/220-both/plan';
  assert.equal(p.url(), expected);
  assert.equal(await design(p), null);
  if (!safari) {
    await click('#copy');
    await p.waitForSelector('#message:not([hidden]), #share[open]');
    const link = await p.evaluate(() =>
      document.querySelector('#share').open
        ? document.querySelector('#url').value
        : navigator.clipboard.readText(),
    );
    assert.equal(link, expected);
    if (await p.locator('#share[open]').count()) await click('#share button');
  }
  const other = await tab(!mobile);
  await other.goto(expected);
  await done(other);
  assert.equal(await other.locator('.layer svg').count(), 2);
  assert.equal(await other.locator('[data-model="0"]').inputValue(), '277');
  assert.equal(await other.locator('[data-seat="1"][aria-pressed=true]').innerText(), 'Both');
  assert.equal(await design(other), null);
  await other.close();
  await click('[data-place=guest]');
  assert.match(await fitText(), /108 cm/);
  assert.match(await fitText(), /63 cm/);
  await click('#plan');
  await done(p);
  await click('[data-place=window]');
  await done(p);
  await p.locator('[data-model="1"]').selectOption('254');
  await done(p);
  assert.equal(new URL(p.url()).hash, '#window/277-bed/254-lounge');
  assert.match(await fitText(), /41 cm/);
  assert.match(await fitText(), /estimate/);
  assert.ok(requested.every((x) => x.startsWith('sofas')));
  console.log('Room and plan links open independently with correct sizes and no library requests');
  const action = async (i) => {
    await click('.side-' + i + ' a.try');
    await p.waitForSelector('#dialog.sofa-dialog[open]', { timeout: 45000 });
    assert.equal(await p.locator('body[data-ready=true]').count(), 1);
    assert.ok(new URL(p.url()).hash === '#sweef' || new URL(p.url()).hash === '#guest');
  };
  await action(1);
  // A first visit in the 2D fallback has no camera to persist. Before
  // any edit the planner can leave storage empty, including on cancel.
  const stored = await design(p);
  assert.ok(stored || flat);
  const original = stored ?? { d: fresh(3), mode: 'plan', versions: [] };
  if (flat) assert.equal(await p.locator('body').getAttribute('data-view'), 'plan');
  assert.equal(original.d.cfg.sofaModel, 0);
  assert.equal(original.mode, flat ? 'plan' : 'walk');
  await click('#dialog [data-act="close"]');
  assert.deepEqual((await design(p))?.d, stored?.d);
  await p.goto(base + 'sofas.html#window/220-both/254-lounge');
  await done(p);
  await action(1);
  await click('[data-act=tryExample]');
  const changed = await design(p);
  assert.equal(changed.d.cfg.sofaModel, 2);
  assert.equal(changed.d.cfg.bjornPull, 1);
  assert.equal(changed.d.pieces.find((v) => v.id === 'sofa').k, 'bjornen');
  assert.deepEqual(changed.versions, original.versions);
  if (!mobile) {
    await click('[data-act="undo"]');
    assert.deepEqual((await design(p)).d, original.d);
    await click('[data-act="redo"]');
    assert.deepEqual((await design(p)).d, changed.d);
  }
  await p.goto(base + 'sofas.html#guest/220-closed/220-bed');
  await done(p);
  await action(1);
  await click('[data-act=tryExample]');
  const withGuest = await design(p);
  assert.equal(withGuest.d.cfg.guestUse, 3);
  assert.equal(withGuest.d.cfg.guestPull, 4);
  assert.equal(withGuest.d.cfg.sofaModel, 2);
  assert.equal(withGuest.d.cfg.bjornPull, 1);
  console.log('Try, cancel, current layout, undo and guest-room settings passed');
  await p.goto(base + 'sofas.html#window/220-both/254-closed');
  await done(p);
  const quoted = updateLine(changeOption(changed.d, 'upholstery', 1), 'p:sofa', {
    state: 'buy',
    unit: 13500,
  });
  await p.evaluate((data) => localStorage.setItem('hus120.demo.planner.v1.main', JSON.stringify(data)), {
    ...changed,
    d: quoted,
  });
  await action(1);
  assert.match(await p.innerText('#dialog'), /13\D?500 kr · Want to buy/);
  await click('#dialog .dialog-actions [data-act=close]');
  assert.deepEqual((await design(p)).d, quoted);
  await p.goto(base + 'sofas.html#window/220-both/254-closed');
  await done(p);
  await action(1);
  await click('[data-act=tryExample]');
  assert.equal(spending((await design(p)).d).buy, 0);
  await click('[data-act=undo]');
  assert.deepEqual((await design(p)).d, quoted);
  console.log('Sofa quote warning, cancellation and Undo passed');
  if (!mobile && !safari && !flat) {
    await p.goto(base + 'sofas.html');
    await done(p);
    for (const ex of examples) {
      const route = '#' + ex.scene + '/' + ex.key + '/' + ex.key;
      await p.evaluate((hash) => {
        location.hash = hash;
      }, route);
      await p.waitForFunction(
        (name) =>
          document.getElementById('first').dataset.active === name &&
          document.getElementById('second').dataset.active === name,
        ex.image,
      );
      await done(p);
      assert.equal(await p.locator('#first img').evaluate((img) => img.naturalWidth), 1248);
    }
    assert.equal(await p.locator('#scene .layer img').count(), 2);
    console.log(examples.length + ' public example photos decoded');
  }
  await p.goto(new URL('../../dist/sofas.html', import.meta.url).href + '#window/245-left/254-bed');
  await done(p);
  assert.equal(await p.locator('#scene img').count(), 2);
  assert.ok(
    await p
      .locator('#first img')
      .evaluate((img) => img.naturalWidth === 1248 && img.src.startsWith('data:image/webp;base64,')),
  );
  assert.match(
    await p.locator('.side-0 .try').getAttribute('href'),
    /^file:.*\/index\.html#sweef\/window\/245-left$/,
  );
  assert.deepEqual(errors, []);
  console.log('Standalone comparison and browser errors passed');
} finally {
  await browser?.close();
  server.kill();
}
