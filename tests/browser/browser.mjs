import { revealOption } from './room-section.mjs';
// Run against the actual, standalone HTML including its file: URL behaviour.
import { launchBrowser } from './launch.mjs';
import { mkdtemp, readFile, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const src = process.env.HUS_TEST_URL || new URL('../../dist/index.html', import.meta.url).href;
const out = await mkdtemp(join(tmpdir(), 'hus-screens-'));
const isSafari = process.argv.includes('--webkit');
const no3d = process.argv.includes('--flat');
const compact = process.argv.includes('--touch');

const browser = await launchBrowser();
console.log(isSafari ? 'webkit' : 'chromium', out);
try {
  const viewport = compact ? { width: 390, height: 844 } : { width: 1400, height: 875 };
  const context = await browser.newContext({
    viewport,
    acceptDownloads: true,
    offline: !isSafari,
    deviceScaleFactor: 1,
    hasTouch: compact,
    isMobile: compact,
  });
  const errors = [],
    requests = [];
  if (isSafari) await context.route(/^https?:/, (route) => route.abort());
  if (no3d)
    await context.addInitScript(() => {
      const fn = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (k, ...a) {
        return k === 'webgl2' ? null : fn.call(this, k, ...a);
      };
    });
  const start = async (url) => {
    const p = await context.newPage();
    p.on('pageerror', (m) => {
      console.log(m.message);
      errors.push(m.message);
    });
    p.on('console', (m) => {
      if (m.type() === 'error' || /GL_INVALID_|INVALID_OPERATION|WebGL: too many errors/.test(m.text())) {
        errors.push(m.text());
        console.log(m.text().slice(0, 200));
      }
    });
    p.on('request', (req) => {
      if (/^https?:/.test(req.url())) requests.push(req.url());
    });
    p.setDefaultTimeout(7500);
    await p.goto(url);
    await p.waitForSelector('body[data-ready=true]', { state: 'attached', timeout: 30000 });
    return p;
  };
  const p = await start(src);
  const el = (s) => p.locator(s).first();
  const click = async (s) => {
    if (s.startsWith('[data-opt') || s.includes('sofaView')) await revealOption(p, s);
    return compact ? el(s).tap() : el(s).click();
  };
  const act = async (a) => {
    if (a === 'measure' && (await p.isVisible('[data-act=planMenu]'))) await click('[data-act=planMenu]');
    else if (a === 'photo' && (await p.isVisible('[data-act=photoMenu]')))
      await click('[data-act=photoMenu]');
    else if (compact && ['help', 'photo', 'hidePanel'].includes(a)) await click('[data-act=sceneMenu]');
    return click('[data-act="' + a + '"]');
  };
  const mode = (k) => click('#top [data-mode="' + k + '"]');
  const change = (k, i) => click('[data-opt="' + k + '"][data-val="' + i + '"]');
  const room = async (k) => {
    await act('rooms');
    await click('[data-room="' + k + '"]');
  };
  const sleep = (ms) => p.waitForTimeout(ms);
  const check = async (selector, name, value) =>
    assert.equal(await el(selector).getAttribute(name), value, selector);
  const pressed = async (k, i) =>
    check('[data-opt="' + k + '"][data-val="' + i + '"]', 'aria-pressed', 'true');
  const snap = async (k) => {
    await sleep(250);
    await p.screenshot({ path: join(out, k + '.png') });
  };
  const saveFile = async (a, n) => {
    const [download] = await Promise.all([
      p.waitForEvent('download', { timeout: a === 'photo' ? 60000 : 7500 }),
      act(a),
    ]);
    const f = join(out, n);
    await download.saveAs(f);
    assert.ok((await stat(f)).size > 5000);
    if (n.endsWith('.png')) assert.deepEqual([...(await readFile(f)).subarray(1, 4)], [80, 78, 71]);
    return f;
  };
  const seed = async () =>
    p.evaluate(() => {
      const id = Object.keys(localStorage).find(
        (x) => x.startsWith('hus120.demo.planner') && x.endsWith('.main'),
      );
      return JSON.parse(localStorage.getItem(id));
    });
  const current = async (id) => (await seed()).d.pieces.find((v) => v.id === id);
  await snap('initial');
  if (!no3d) {
    await check('#viewer', 'data-mode', 'walk');
    const marker = el('#links .shortcut');
    if (await marker.isVisible()) {
      const dest = await marker.getAttribute('data-jump');
      await click('#links .shortcut');
      assert.ok(await el('[data-act="rooms"]').isVisible());
      if (dest === 'guest') await pressed('cycleRoom', 2);
      await room('living');
    }
    await act('project');
    assert.equal(await p.locator('.samples .finish-swatch').count(), 5);
    await act('close');
    await act('help');
    await act('close');
    await act('nextAngle');
    assert.equal(await el('#angleLabel').textContent(), 'Towards the window');
    await act('prevAngle');
    const before = (await seed()).view.body;
    const rect = await el('#scene').boundingBox();
    await p.mouse.move(rect.width * 0.51, rect.y + rect.height * 0.44);
    await p.mouse.down();
    await p.mouse.move(rect.width * 0.57, rect.y + rect.height * 0.5, { steps: 5 });
    await p.mouse.up();
    await p.keyboard.down('w');
    await sleep(220);
    await p.keyboard.up('w');
    await change('upholstery', 1);
    const moved = (await seed()).view.body;
    assert.ok(Math.abs(before.yaw - moved.yaw) > 0.04);
    assert.ok(Math.hypot(moved.x - before.x, moved.z - before.z) > 0.03);
    await mode('plan');
    await mode('walk');
    await change('upholstery', 0);
    const resumed = (await seed()).view.body;
    assert.ok(Math.abs(resumed.yaw - moved.yaw) < 0.01, 'Plan edit changed the viewing angle');
    // Deliver both events in the same JavaScript turn. There is no
    // animation frame available between press and release.
    await p.evaluate(() => {
      const now = performance.now();
      for (const [type, at] of [
        ['keydown', now - 49],
        ['keyup', now],
      ]) {
        const evt = new KeyboardEvent(type, { bubbles: true, key: 's', code: 'KeyS' });
        Object.defineProperty(evt, 'timeStamp', { value: at });
        document.getElementById('scene').dispatchEvent(evt);
      }
    });
    await act('time');
    await click('[data-time="0"]');
    const tapped = (await seed()).view.body;
    const distance = Math.hypot(tapped.x - resumed.x, tapped.z - resumed.z);
    assert.ok(distance > 0.06 && distance < 0.09, 'A short key press should move once between frames');
    await act('eye');
    await act('links');
    await p.locator('#links').waitFor({ state: 'hidden' });
    await act('eye');
    await act('links');
    await act('eye');
    await click('[data-eye="1.11"]');
    await act('time');
    await click('[data-time="1"]');
    assert.equal((await seed()).view.eye, 1.11);
    await room('hall');
    await act('widths');
    await p.locator('#widths text').first().waitFor({ state: 'visible' });
    assert.match(await el('#widths').textContent(), /1\.30 m|2\.00 m/);
    await act('eye');
    assert.equal(await el('#heightRange').inputValue(), '111');
    await el('#heightRange').fill('148');
    await el('#angleRange').fill('73');
    await act('verticals');
    await room('side');
    await act('time');
    await click('[data-time="1"]');
    const custom = (await seed()).view;
    assert.equal(custom.eye, 1.48);
    assert.equal(custom.customFov, 73);
    assert.equal(custom.verticals, false);
    await act('eye');
    await act('resetAngle');
    await snap('side-lawn');
    assert.match(await el('#widths').textContent(), /2\.45 m/);
    await act('widths');
    await change('southHedge', 2);
    await pressed('southHedge', 2);
    await change('southHedge', 0);
    await pressed('southHedge', 0);
    await act('hidePanel');
    assert.ok(await el('#panel').isHidden());
    await act('openPanel');
    await room('study');
    await pressed('cycleRoom', 2);
    await change('cycleRoom', 0);
    await pressed('desks', 0);
    await change('desks', 2);
    await pressed('desks', 2);
    await room('guest');
    await pressed('second', 1);
    await change('guestUse', 2);
    await snap('reading');
    await change('guestUse', 3);
    await act('sofaView');
    await change('guestPull', 4);
    assert.equal((await current('guestSofa')).pull, 4);
    await pressed('second', 1);
    await change('guestUse', 2);
    await room('bed');
    await change('bedWall', 1);
    await change('bedWidth', 0);
    await change('head', 1);
    await change('slatHeight', 1);
    await saveFile('photo', 'bedroom.png');
    await room('deck');
    await change('outdoor', 2);
    await pressed('outdoor', 2);
    await p.goto(src + '#driveway');
    await pressed('park', 1);
    await snap('front');
    await act('nextAngle');
    await change('park', 2);
    await pressed('park', 2);
    await snap('nose-in');
    await change('park', 0);
    await pressed('park', 0);
    await snap('empty');
    await change('park', 1);
    await pressed('park', 1);
    await snap('nose-out');
    await mode('doll');
    await act('cutaway');
    await change('park', 0);
    await check('[data-act=wholePlot]', 'aria-pressed', 'true');
    await sleep(970);
    await snap('departing-plot');
    await change('park', 2);
    await pressed('park', 2);
    await click('.scope [data-mode="exterior"]');
    await check('#viewer', 'data-mode', 'exterior');
    await change('headlamps', 1);
    await pressed('headlamps', 1);
    await change('park', 0);
    await sleep(1240);
    await snap('departing-exterior');
    await change('park', 1);
    await change('headlamps', 0);
    await mode('walk');
    await pressed('park', 1);
    await pressed('headlamps', 0);
    await room('front');
    await act('nextAngle');
    // Walking away from a car detail must release the tight lens.
    await p.keyboard.down('w');
    await sleep(650);
    await p.keyboard.up('w');
    await sleep(650);
    await act('eye');
    assert.ok(+(await el('#angleRange').inputValue()) > 54);
    await act('autoAngle');
    await p.goto(src + '#sweef');
    await pressed('sofaModel', 0);
    assert.equal(await el('#angleLabel').textContent(), 'Sofa view');
    await change('sofaModel', 1);
    await pressed('gorSize', 1);
    const table = await current('coffee');
    await change('sofaPull', 1);
    await change('sofaPull', 2);
    await change('sofaPull', 3);
    await pressed('sofaPull', 3);
    assert.equal((await current('sofa')).pull, 3);
    assert.ok(Math.abs(table.x - (await current('coffee')).x - 0.45) < 0.001);
    await change('gorSize', 2);
    await change('sofaPull', 4);
    await change('sofaWeave', 1);
    await change('upholstery', 4);
    assert.equal((await current('sofa')).w, 2.77);
    await snap('xl-bed');
    await change('sofaModel', 2);
    await change('bjornPull', 1);
    await act('undo');
    await pressed('bjornPull', 0);
    await act('redo');
    await pressed('bjornPull', 1);
    await change('sofaModel', 1);
    await pressed('sofaPull', 4);
    await change('sofaWeave', 0);
    await change('upholstery', 0);
    await change('sofaModel', 0);
    await pressed('chaise', 0);
    await p.goto(src + '#living');
    await pressed('seating', 0);
    await p.goto(src);
    await room('living');
    await change('seating', 1);
    await pressed('seating', 1);
    await act('undo');
    await pressed('seating', 0);
    await act('redo');
    await pressed('seating', 1);
    await mode('doll');
    await snap('doll');
    await act('wholePlot');
    await snap('property');
    await click('.scope [data-mode="exterior"]');
    await check('#viewer', 'data-mode', 'exterior');
    await snap('exterior');
    await mode('walk');
    await room('living');
    await act('time');
    await click('[data-time="0"]');
    await change('seating', 0);
    console.log('Walk, camera, lighting, room variants, history and both 3D overviews passed');
  }
  await mode('plan');
  await check('#viewer', 'data-mode', 'plan');
  await act('plot');
  await click('[data-scope=home]');
  await snap('plan');
  const pos = async (id) =>
    p.evaluate((id) => {
      const n = document.querySelector('#floor [data-piece="' + id + '"]');
      const p = new DOMPoint(0, 0).matrixTransform(n.getScreenCTM());
      return [p.x, p.y];
    }, id);
  const drag = async (a, b) => {
    await p.mouse.move(...a);
    await p.mouse.down();
    await p.mouse.move(...b, { steps: 7 });
    await p.mouse.up();
  };
  if (no3d) {
    await change('upholstery', 1);
    await change('upholstery', 0);
  }
  await change('sofaModel', 1);
  await change('gorSize', 1);
  await change('sofaPull', 0);
  await click('#floor [data-piece="sofa"]');
  await check('#panel', 'data-page', 'item');
  assert.equal(await p.locator('#resizeForm').count(), 0);
  await change('sofaPull', 1);
  await pressed('sofaPull', 1);
  assert.ok((await p.locator('#markers text').count()) > 0);
  await act('finishPiece');
  await change('sofaModel', 0);
  assert.equal((await current('sofa')).w, 2.54);
  console.log('Sofa bed sizes, positions, inspector, gaps and restore passed');
  const first = await current('sofa');
  if (!compact) {
    const from = await pos('sofa');
    await drag(from, [from[0] + 7, from[1]]);
    const now = await current('sofa');
    assert.ok(now.edited && Math.abs(now.z - first.z) > 0.045);
    await drag(await pos('sofa'), [from[0], from[1] + 116]);
    assert.deepEqual(await current('sofa'), now, 'Invalid drop should revert');
    await p.keyboard.press('Shift+ArrowLeft');
    assert.ok(Math.abs((await current('sofa')).z - now.z - 0.01) < 0.0001);
  } else await p.touchscreen.tap(...(await pos('sofa')));
  await check('#panel', 'data-page', 'item');
  assert.ok((await p.locator('#markers text').count()) > 0);
  await act('gaps');
  assert.equal(await p.locator('#markers text').count(), 0);
  await act('gaps');
  await el('#width').fill('240');
  await click('#resizeForm button');
  assert.equal((await current('sofa')).w, 2.4);
  await act('finishPiece');
  await change('chaise', 1);
  assert.equal((await current('sofa')).w, 2.4);
  await act('measure');
  const box = await el('#floor').boundingBox();
  for (const x of [0.32, 0.66]) await p.mouse.click(box.x + box.width * x, box.y + box.height * 0.52);
  assert.match(await el('#markers text').textContent(), /m$/);
  await saveFile('photo', 'ruler.png');
  await act('clearMeasure');
  assert.equal(await p.locator('#markers text').count(), 0);
  await act('measure');
  await act('add');
  await click('[data-add="plant"]');
  await check('#panel', 'data-page', 'item');
  const size = (await seed()).d.pieces.length;
  await act('rotate');
  await act('rotateRight');
  await act('rotateLeft');
  await act('copy');
  assert.equal((await seed()).d.pieces.length, size + 1);
  await act('delete');
  assert.equal((await seed()).d.pieces.length, size);
  await act('undo');
  assert.equal((await seed()).d.pieces.length, size + 1);
  await act('redo');
  await act('plot');
  await click('[data-scope=plot]');
  await snap('plot');
  console.log('Plan edits, sizing, collision guard, measurement and export passed');
  if (!no3d) await mode('walk');
  await room('living');
  const originalLink = await el('.sofa-compare').getAttribute('href');
  assert.ok(originalLink.startsWith('./sofas.html#'));
  const version = 'Ek & linne <test>';
  const note = 'Would the green cushions suit us? </script> — ÅÄÖ';
  if (compact) await act('mobile');
  await act('save');
  await el('#versionForm [name=name]').fill(version);
  await el('#versionForm [name=note]').fill(note);
  await click('#versionForm button[type=submit]');
  await change('upholstery', 2);
  await pressed('upholstery', 2);
  await act('designs');
  await click('[data-apply=room]');
  await check('[data-apply=room]', 'aria-pressed', 'true');
  assert.equal(await el('.version-body strong').textContent(), version);
  await click('.version-tools [data-compare="v0"]');
  const input = el('#compareLayer input');
  await input.waitFor();
  await input.focus();
  await p.keyboard.press('ArrowRight');
  assert.ok(+(await input.inputValue()) > 50);
  if (!no3d) {
    const value = await input.inputValue();
    await p.waitForSelector('#compareLayer[data-quality="photo"]', { timeout: 45000 });
    assert.equal(await input.inputValue(), value, 'Refining either side must preserve the divider');
    assert.equal(await p.locator('#compareLayer .still').count(), 2);
    assert.ok(await input.evaluate((el) => document.activeElement === el), 'Compare slider lost focus');
  }
  for (const [choice, split] of [
    ['current', '100'],
    ['alternative', '0'],
    ['compare', '50'],
  ]) {
    await click('[data-split=' + choice + ']');
    assert.equal(await input.inputValue(), split);
  }
  await snap('compare');
  await act('changes');
  assert.match(await el('#dialog.review').textContent(), /Sofa fabric/);
  assert.equal(await el('#dialog.review blockquote').textContent(), note);
  await snap('changes');
  if (!no3d) {
    await click('[data-review=living]');
    await input.waitFor();
  } else await act('close');
  await act('closeCompare');
  await click('[data-apply=all]');
  if (!no3d) {
    await click('[data-compare="p1"]');
    await input.waitFor();
    await act('changes');
    await click('[data-review=bed]');
    await input.waitFor();
    await snap('elsewhere');
    await act('closeCompare');
    await act('toRoom');
    await pressed('bedWall', 1);
    await room('living');
    await act('designs');
  }
  const reg = JSON.parse(await el('#vehicle').textContent());
  if (process.env.HUS_TEST_PERSONAL) {
    assert.equal(reg.length, 6);
    await act('export');
    assert.equal(await el('#sharePlate').isChecked(), false);
    await el('#sharePlate').check();
    const personal = await saveFile('doExport', 'personal.html');
    assert.equal((await readFile(personal, 'utf8')).split(reg).length, 2);
    await act('export');
    assert.equal(await el('#sharePlate').isChecked(), false);
  } else {
    assert.equal(reg, '', 'Public builds must have an empty registration field');
    await act('export');
    assert.equal(await p.locator('#sharePlate').count(), 0);
  }
  const shared = await saveFile('doExport', 'current.html');
  const sharedText = await readFile(shared, 'utf8');
  const payload = JSON.parse(sharedText.match(/id="seed">([\s\S]*?)<\/script>/)[1]);
  assert.deepEqual(payload.versions, []);
  assert.equal(payload.d.cfg.upholstery, 2);
  assert.ok(!sharedText.includes('Would the green cushions'));
  await act('export');
  const file = await saveFile('backup', 'backup.html');
  const text = await readFile(file, 'utf8');
  assert.match(text, /Permission is hereby granted/);
  assert.ok(!text.includes(note));
  assert.ok(!reg || !text.includes(reg), 'Omit registration from shared files by default');
  const other = await start(pathToFileURL(file).href);
  assert.equal(await other.locator('#viewer').getAttribute('data-mode'), no3d ? 'plan' : 'walk');
  await revealOption(other, '.sofa-compare');
  const sharedLink = other.locator('.sofa-compare');
  assert.equal(
    await sharedLink.getAttribute('href'),
    new URL(originalLink, 'https://holmgr.github.io/hus-120/').href,
  );
  assert.match(await sharedLink.innerText(), /online/i);
  assert.equal(await sharedLink.getAttribute('target'), '_blank');
  await other.locator('[data-act=designs]').click();
  assert.equal(await other.locator('.version-body strong').first().textContent(), version);
  assert.equal(await other.locator('.version-body small').first().textContent(), note);
  await other.locator('.version-body[data-compare=v0]').click();
  await other.locator('#compareLayer input').waitFor();
  assert.equal(await other.locator('[data-act=useCompare]').innerText(), 'Apply whole design');
  await other.locator('[data-act=useCompare]').click();
  assert.equal(
    await other.locator('[data-opt=upholstery][data-val="0"]').getAttribute('aria-pressed'),
    'true',
  );
  await other.locator('[data-act=designs]').click();
  await other.locator('[data-act=export]').click();
  assert.equal(await other.locator('#sharePlate').count(), 0);
  await other.close();
  await p.reload();
  await p.waitForSelector('body[data-ready=true]', { state: 'attached', timeout: 20000 });
  if (!no3d) await pressed('upholstery', 2);
  await act('designs');
  await click('[data-edit="0"]');
  await el('textarea').fill('Updated');
  await click('#versionForm button[type=submit]');
  assert.equal(await el('.version-body small').textContent(), 'Updated');
  await click('[data-trash="0"]');
  await act('confirmDelete');
  assert.equal(await p.locator('[data-compare=v0]').count(), 0);
  await p.locator('#importCopy').setInputFiles(file);
  await p.waitForSelector('[data-compare=v0]');
  assert.equal(await p.locator('.version-body strong').nth(1).textContent(), version);
  await click('[data-revisit="v1"]');
  await act('useCompare');
  await pressed('upholstery', 0);
  assert.equal((await seed()).room, 'living');
  console.log('Room scope, clearance guides, restored view and imported designs passed');
  assert.deepEqual(requests, []);
  assert.deepEqual(errors, []);
  console.log(
    'Independent copy, saved versions, comparison, persistence, offline use and error checks passed',
  );
} finally {
  await browser.close();
}
