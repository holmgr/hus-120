import { revealOption } from './room-section.mjs';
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
  p.setDefaultTimeout(40000);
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

  if (flat)
    await p.addInitScript(() => {
      const real = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (name, ...args) {
        return name === 'webgl2' ? null : real.call(this, name, ...args);
      };
    });
  const state = () =>
    p.evaluate(() => JSON.parse(localStorage.getItem('hus120.demo.planner.v1.main.cameras')));
  const verifySize = async () => {
    assert.ok(await p.locator('#dialog').evaluate((n) => n.clientWidth >= n.scrollWidth - 1));
  };
  const measure = (k, v) => p.fill('#surveyForm [name="' + k + '"]', v);
  const apply = () => click('#surveyForm [type=submit]');
  const gallery = () => p.waitForSelector('[data-series=export]:enabled', { timeout: 125000 });
  await p.goto(base.href + '#measurements');
  await ready();
  await p.waitForSelector('#surveyForm');
  await verifySize();
  await measure('hall', '121,5');
  await measure('study', '236.5');
  await measure('guest', '221');
  await measure('ceiling', '263');
  await click('[data-category="1"]');
  await measure('frontDoor', '122');
  assert.ok(await p.locator('#surveyForm [type=submit]').isDisabled());
  await measure('frontDoor', '84');
  await measure('bathDoor', '79');
  await click('[data-category="2"]');
  await measure('bayWidth', '307');
  await measure('bayLength', '513');
  assert.match(await p.locator('#surveySketch svg').getAttribute('aria-label'), /513 cm/);
  const expected = {
    hall: 1215,
    study: 2365,
    guest: 2210,
    ceiling: 2630,
    frontDoor: 840,
    bathDoor: 790,
    bayWidth: 3070,
    bayLength: 5130,
  };
  await verifySize();
  await apply();
  assert.deepEqual((await current()).d.cfg.survey, expected);
  await action('undo');
  assert.equal((await current()).d.cfg.survey, undefined);
  await action('redo');
  assert.deepEqual((await current()).d.cfg.survey, expected);
  await p.reload();
  await ready();
  assert.deepEqual((await current()).d.cfg.survey, expected);
  await action('project');
  await click('.project [data-act="measurements"]');
  await click('[data-clear-measures]');
  await apply();
  assert.equal((await current()).d.cfg.survey, undefined);
  console.log('Measurements, validation, undo, reload and reset passed');
  if (!flat) {
    await p.goto(base.href + '?walk=1#living', { timeout: 85000 });
    await ready();
    await p.waitForSelector('#scene:visible', { timeout: 40000 });
    await action('time');
    await click('[data-weather="2"]');
    assert.equal((await current()).weather, 2);
    await action('photoMenu');
    await action('render');
    await click('[data-quality=studio]');
    await click('.print-panel summary');
    await p.selectOption('#photo-format', '0.8');
    await p.fill('#photo-ev', '0.5');
    await p.fill('#photo-heat', '25');
    await click('[data-lens=detail]');
    await verifySize();
    await click('[data-print=pin]');
    await p.fill('#frame-title', 'Sofa <study>');
    await click('.save-angle button[type=submit]');
    await gallery();
    const [angle] = (await state()).frames;
    assert.equal(angle.ratio, 0.8);
    assert.deepEqual(angle.grade, [0.5, 0.25]);
    assert.equal(angle.weather, 2);
    assert.ok(angle.target[0] > 0.35);
    assert.deepEqual(angle.target.slice(1), [0.5, 0.5]);
    assert.equal(angle.room, 'living');
    assert.ok(!angle.d);
    const stamp = () =>
      p.locator('[data-camera="0"] canvas').evaluate((n) => n.toDataURL('image/jpeg', 0.65));
    const a = await stamp();
    assert.ok(a.length > 6000);
    await p.selectOption('[data-collection-light]', '3');
    await gallery();
    assert.match(await p.locator('.frame-description small').first().textContent(), /Snow/);
    assert.notEqual(await stamp(), a);
    assert.deepEqual((await state()).frames[0], angle);
    assert.equal((await current()).weather, 2);
    await p.selectOption('[data-collection-light]', 'original');
    await gallery();
    assert.equal(await stamp(), a);
    await click('[data-series=interior]');
    await gallery();
    await verifySize();
    assert.equal(await p.locator('[data-camera] canvas').count(), 9);
    assert.equal(await p.locator('.frame-description strong').nth(5).textContent(), 'Cycling room');
    await click('[data-series=reference]');
    await gallery();
    await verifySize();
    assert.equal(await p.locator('[data-camera] canvas').count(), 7);
    await click('[data-camera="3"]');
    await p.waitForSelector('.print-panel');
    await click('[data-quality=studio]');
    await click('[data-print=make]');
    await p.waitForSelector('[data-print=cancel]:visible');
    await click('[data-print=cancel]');
    await p.waitForSelector('[data-print=make]:visible');
    await click('[data-print=album]');
    await click('[data-series=personal]');
    await gallery();
    await click('[data-camera="0"]');
    await p.waitForSelector('.print-panel');
    assert.equal(await p.locator('[data-lens=detail]').getAttribute('aria-pressed'), 'true');
    assert.equal(await p.locator('#photo-ev').inputValue(), '0.5');
    assert.equal(await p.locator('#photo-heat').inputValue(), '25');
    if (large) {
      await click('[data-quality=studio]');
      const target = (await p.locator('.print-meta').textContent())
        .match(/(\d+) × (\d+) px/)
        .slice(1)
        .map(Number);
      assert.ok(Math.abs(target[0] / target[1] - 0.8) < 0.001);
      assert.ok(target[1] >= (compact ? 1900 : 3130));
      await click('[data-print=make]');
      await p.waitForSelector('[data-print=save]:visible', { timeout: 300000 });
      const [file] = await Promise.all([p.waitForEvent('download'), click('[data-print=save]')]);
      const png = await readFile(await file.path());
      assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], target);
      assert.ok(png.length > 190000);
      console.log('Studio saved PNG', ...target);
    }
    await action('close');
    assert.equal((await current()).weather, 2);
    if (compact && !(await p.locator('body').evaluate((n) => n.classList.contains('expanded'))))
      await action('mobile');
    await revealOption(p, '[data-opt=upholstery]');
    await click('[data-opt="upholstery"][data-val="2"]');
    await p.waitForTimeout(3600);
    await p.keyboard.press('p');
    await gallery();
    const b = await stamp();
    assert.notEqual(b, a);
    assert.deepEqual((await state()).frames[0], angle);
    const [sheet] = await Promise.all([p.waitForEvent('download'), click('[data-series=export]')]);
    const data = await readFile(await sheet.path());
    assert.equal(data.readUInt16BE(0), 0xffd8);
    assert.ok(data.length > 9000);
    await click('[data-auto]');
    await action('close');
    const mode = (k) => click('#top [data-mode="' + k + '"]');
    await mode('plan');
    await action('album');
    await gallery();
    await verifySize();
    assert.equal(await p.locator('[data-series="current"]:visible').count(), 0);
    await click('[data-camera="0"]');
    await p.waitForSelector('.print-panel');
    await click('[data-print=make]');
    await p.waitForSelector('[data-print=cancel]:visible');
    await click('[data-print=cancel]');
    await p.waitForSelector('[data-print=make]:visible');
    await action('close');
    assert.equal(await p.locator('#top [data-mode=plan]').getAttribute('aria-pressed'), 'true');
    await mode('doll');
    await p.keyboard.press('p');
    await gallery();
    await click('[data-series=current]');
    await p.fill('#frame-title', 'Overview');
    await click('.save-angle button[type=submit]');
    await gallery();
    assert.equal((await state()).frames[0].mode, 'doll');
    await click('[data-rename="0"]');
    await click('.frame-forget');
    await click('.frame-forget');
    await action('close');
    await mode('walk');
    await p.reload();
    await ready();
    assert.equal((await state()).auto, false);
    assert.deepEqual((await state()).frames[0], angle);
    assert.equal((await current()).weather, 2);
    for (const n of [3, 1, 0]) {
      await action('time');
      await click('[data-weather="' + n + '"]');
      assert.equal((await current()).weather, n);
    }
    await p.keyboard.press('p');
    await gallery();
    await click('[data-rename="0"]');
    await click('.frame-forget');
    if (await p.locator('.frame-forget').count()) await click('.frame-forget');
    assert.equal((await state()).frames.length, 0);
    console.log(
      'Weather, framed angles, nine room views, seven exterior studies, independent previews, contact sheet and removal passed',
    );
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
