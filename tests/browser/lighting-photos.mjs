import { launchBrowser } from './launch.mjs';
import assert from 'node:assert/strict';

const args = new Set(process.argv.slice(2)),
  compact = args.has('--touch');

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
  const click = (s) => (compact ? p.locator(s).first().tap() : p.locator(s).first().click()),
    action = (a) => click('[data-act="' + a + '"]');
  const current = () => p.evaluate(() => JSON.parse(localStorage.getItem('hus120.demo.planner.v1.main')));
  async function ready() {
    await p.waitForSelector('body[data-ready=true]', { state: 'attached', timeout: 85000 });
    assert.equal(JSON.parse(await p.locator('#vehicle').textContent()), '');
    assert.equal(JSON.parse(await p.locator('#seed').textContent()), null);
    assert.deepEqual(errors, []);
  }

  const frame = () =>
    p.evaluate(() => JSON.parse(localStorage.getItem('hus120.demo.planner.v1.main.cameras')).frames[0]);
  const expand = async () => {
    if (compact && !(await p.locator('body.expanded').count())) await action('mobile');
  };
  await p.goto(base.href + '?walk=1#living', { timeout: 85000 });
  await ready();
  for (const [room, label, piece] of [
    ['living', 'Living room', 'plant'],
    ['deck', 'Terrace', 'pot'],
  ]) {
    if (room === 'deck') {
      await action('rooms');
      await click('#popup [data-room=deck]');
    }
    await action('time');
    await p.locator('#popup [data-time]').filter({ hasText: 'Evening' }).click();
    await action('time');
    assert.ok((await p.innerText('#popup .open-lamps')).includes(label));
    await click('#popup [data-act=lamps]');
    await expand();
    assert.equal(await p.inputValue('[data-light-room]'), room);
    await click('[data-room-lights=on]');
    await action('lampDone');
    await action('photoMenu');
    await action('saveAngle');
    await p.fill('#frame-title', label);
    await click('.save-angle button[type=submit]');
    await p.waitForSelector('.album');
    const saved = await frame();
    assert.equal(saved.title, label);
    await action('close');
    await expand();
    const before = (await current()).d.pieces.length;
    await action('add');
    await click('[data-add=' + piece + ']');
    assert.equal((await current()).d.pieces.length, before + 1);
    await expand();
    await p.waitForSelector('#panel [data-act=pricePiece]');
    await action('toRoom');
    if (compact) await action('mobile');
    await action('photoMenu');
    await action('album');
    await click('[data-camera="0"]');
    await click('[data-print=make]');
    await p.waitForSelector('[data-print=save]:visible', { timeout: 150000 });
    assert.deepEqual(await frame(), saved);
    await action('close');
    console.log(label, 'saved angle rendered with changed furniture');
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
