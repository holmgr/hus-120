import { revealOption } from './room-section.mjs';
// Run against an unseeded, public standalone build. No account or network.
import { launchBrowser } from './launch.mjs';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const touch = process.argv.includes('--touch'),
  webkitMode = process.argv.includes('--webkit'),
  flat = process.argv.includes('--flat');
const root = new URL('../../dist/index.html', import.meta.url);
const out = await mkdtemp(join(tmpdir(), 'hus-cycling-'));
console.log('Cycling fixtures', out);
const browser = await launchBrowser();
try {
  const page = await browser.newPage({
    viewport: touch ? { width: 390, height: 844 } : { width: 1400, height: 890 },
    isMobile: touch,
    hasTouch: touch,
    deviceScaleFactor: 1,
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.route(/^https?:/, (r) => {
    errors.push('External request');
    return r.abort();
  });
  page.setDefaultTimeout(7500);
  if (flat)
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (k, ...args) {
        return k === 'webgl2' ? null : original.call(this, k, ...args);
      };
    });
  const click = async (selector) => {
    if (selector.startsWith('[data-opt')) await revealOption(page, selector);
    const loc = page.locator(selector).first();
    if (touch) await loc.tap();
    else await loc.click();
  };
  const act = (a) => click('[data-act="' + a + '"]');
  const opt = (key, v) => click('[data-opt="' + key + '"][data-val="' + v + '"]');
  const snap = async (name) => {
    await page.waitForTimeout(425);
    await page.screenshot({ path: join(out, name + '.png') });
  };
  const current = () => page.evaluate(() => JSON.parse(localStorage.getItem('hus120.demo.planner.v1.main')));
  const expand = async () => {
    if (touch && !(await page.locator('body').evaluate((n) => n.classList.contains('expanded'))))
      await act('mobile');
  };
  const checkWide = async () => {
    const overflow = await page.locator('#panel .scroll').evaluate((n) => n.scrollWidth - n.clientWidth);
    assert.ok(overflow <= 1, 'Panel is too wide by ' + overflow);
  };
  const open = async (hash) => {
    await page.goto(new URL('#' + hash, root).href);
    await page.waitForSelector('body[data-ready=true]', { state: 'attached', timeout: 45000 });
    await page.waitForTimeout(300);
  };
  await open('cycling');
  assert.equal(
    await page.locator('[data-opt="cycleRoom"][data-val="2"]').getAttribute('aria-pressed'),
    'true',
  );
  assert.match(await page.locator('#panel .roomTitle').innerText(), /Cycling room/);
  await snap('cycling');
  await expand();
  await checkWide();
  await snap('setup');
  if (!flat) {
    await act('saddle');
    await snap('riding');
    assert.equal((await current()).view.seat, 'ride.saddle');
    assert.match(await page.locator('#seatBadge').innerText(), /iPad/);
    await expand();
    await opt('ridePad', 0);
    await page.waitForSelector('#seatBadge [data-act="faceScreen"]', { state: 'detached' });
    await opt('ridePad', 1);
    await opt('cycleRoom', 1);
    assert.equal((await current()).room, 'study');
    assert.equal((await current()).view.seat, 'ride.saddle');
    await act('rise');
    await page.waitForTimeout(340);
    assert.ok((await current()).view.body.x < 2.401);
    await snap('small-room');
    await expand();
  } else {
    await opt('cycleRoom', 1);
    await expand();
  }
  await opt('rideLayout', 0);
  await opt('bikeStorage', 0);
  await opt('rideFan', 0);
  await opt('rideFan', 1);
  await act('ridePlan');
  await snap('floor');
  await page.waitForSelector('#drawing [data-zone="ride"]');
  assert.equal(await page.locator('#resizeForm').count(), 0);
  const vw = await page.locator('#floor').evaluate((n) => n.viewBox.baseVal.width);
  assert.ok(vw < 11, 'The floor view should focus the room');
  await expand();
  await checkWide();
  await act('finishPiece');
  if (!flat) await click('#top [data-mode=walk]');
  await expand();
  await click('#panel [data-room="guest"]');
  await expand();
  assert.match(await page.locator('#panel .roomTitle').innerText(), /Office/);
  await opt('bikeOffice', 2);
  await snap('office');
  const d = (await current()).d;
  assert.equal(d.pieces.find((v) => v.id === 'mainDesk').k, 'desk');
  await opt('cycleRoom', 0);
  await expand();
  assert.ok((await current()).d.pieces.some((v) => v.id === 'daybed'));
  await open('rider');
  await page.waitForSelector('#dialog.personal-dialog');
  assert.equal((await current()).d.cfg.cycleRoom, 0);
  await act('tryPersonal');
  await page.waitForTimeout(380);
  assert.equal((await current()).d.cfg.cycleRoom, 2);
  if (!flat) assert.equal((await current()).view.seat, 'ride.saddle');
  await open('furnishings');
  await snap('living');
  await expand();
  await checkWide();
  await opt('shelfWidth', 0);
  await opt('shelfFinish', 2);
  await opt('readingLight', 1);
  await snap('single');
  await opt('shelving', 1);
  await open('furnishings');
  await page.waitForSelector('.personal-dialog');
  await act('close');
  assert.equal((await current()).d.cfg.shelving, 1);
  await open('furnishings');
  await act('tryPersonal');
  let cfg = (await current()).d.cfg;
  assert.equal(cfg.shelving, 0);
  assert.equal(cfg.readingLight, 0);
  await act('undo');
  cfg = (await current()).d.cfg;
  assert.equal(cfg.shelving, 1);
  assert.equal(cfg.readingLight, 1);
  await act('redo');
  await page.reload();
  await page.waitForSelector('body[data-ready=true]', { state: 'attached', timeout: 45000 });
  cfg = (await current()).d.cfg;
  assert.equal(cfg.shelving, 0);
  assert.equal(cfg.shelfWidth, 2);
  assert.equal(cfg.shelfFinish, 2);
  assert.equal(cfg.readingLight, 0);
  assert.equal(cfg.cycleRoom, 2);
  assert.deepEqual(errors, []);
  console.log(
    'Room swapping, storage, saddle, working space, old layouts, shelf options and persistence passed.',
  );
} finally {
  await browser.close();
}
