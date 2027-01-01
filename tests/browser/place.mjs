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
  p.setDefaultTimeout(15000);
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
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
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
  await p.goto(base + '#neighbourhood');
  await p.waitForSelector('body[data-ready=true]', { state: 'attached', timeout: 85000 });
  assert.deepEqual(errors, []);
  assert.equal(await p.locator('#panel').getAttribute('data-page'), 'place');
  await panel();
  const bird = await frame();
  assert.ok(await p.isVisible('[data-compass]'));
  assert.ok((await p.locator('.overview svg').textContent()).includes('Later phase'));
  await click('[data-place="approach"]');
  assert.match(await p.locator('.outlook-bar').textContent(), /Approach/);
  assert.ok(diff(bird, await frame()) > 2000);
  await panel();
  await click('[data-place="avenue"]');
  const road = await frame();
  assert.ok(diff(bird, road) > 2200);
  await click('.on-street [data-place="nextStop"]');
  assert.match(await p.locator('.on-street').textContent(), /red pair/);
  await click('.on-street [data-place="prevStop"]');
  assert.match(await p.locator('.on-street').textContent(), /Along our street/);
  await panel();
  await click('[data-map-stop="lot"]');
  assert.match(await p.locator('.on-street').textContent(), /South bays/);
  await p.keyboard.press('ArrowRight');
  assert.match(await p.locator('.on-street').textContent(), /At the driveway/);
  await p.keyboard.press('ArrowRight');
  assert.match(await p.locator('.on-street').textContent(), /Along our street/);
  await p.keyboard.press('ArrowLeft');
  assert.match(await p.locator('.on-street').textContent(), /At the driveway/);
  await panel();
  await click('[data-place="parking"]');
  const low = await frame();
  assert.ok(diff(bird, low) > 1000);
  const marker = p.locator('[data-sight-marker]'),
    toggle = p.locator('[data-act=sightMarker]');
  assert.equal(await marker.count(), 1);
  assert.ok(await marker.isVisible());
  assert.match(await toggle.innerText(), /Open sightline/);
  const dotOffset = () =>
    marker.evaluate((m) => {
      const dot = m.getBoundingClientRect(),
        box = document.getElementById('scene').getBoundingClientRect();
      return dot.left + dot.width / 2 - box.left - box.width / 2;
    });
  assert.ok(Math.abs(await dotOffset()) < 2);
  if (!touch) {
    const b = await p.locator('#scene').boundingBox();
    await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await p.mouse.down();
    await p.mouse.move(b.x + b.width / 2 + 68, b.y + b.height / 2, { steps: 5 });
    await p.mouse.up();
    await p.waitForFunction(
      () => Math.abs(parseFloat(document.querySelector('[data-sight-marker]').style.left) - 50) > 1,
    );
    assert.ok(Math.abs(await dotOffset()) > 22);
    await click('[data-place=reset]');
    await frame();
    assert.ok(Math.abs(await dotOffset()) < 2);
  }
  await toggle.click();
  assert.equal(await marker.isVisible(), false);
  await toggle.click();
  assert.ok(await marker.isVisible());
  await panel();
  await click('[data-privacy-chart="section"]');
  assert.ok(await p.isVisible('[data-sight-profile]'));
  const target = p.locator('[data-privacy-target]');
  assert.equal(await target.count(), 1);
  assert.equal(await target.inputValue(), '');
  await target.selectOption('sofa.right');
  await panel();
  assert.match(await p.locator('[data-sight-result]').textContent(), /Exterior wall/);
  assert.ok(await p.isVisible('[data-sight-profile] [data-obstacle="Exterior wall"]'));
  await target.selectOption('sofa.left');
  await panel();
  assert.match(await p.locator('[data-sight-result]').textContent(), /Open sightline/);
  assert.match(await p.locator('[data-sight-profile]').textContent(), /1.07|1.08/);
  await target.selectOption('');
  await panel();
  assert.equal(await p.locator('[data-room-lights="auto"]').getAttribute('aria-pressed'), 'true');
  await click('#panel [data-time="3"]');
  await panel();
  await click('[data-room-lights="off"]');
  await panel();
  const closed = await frame();
  assert.equal((await current()).time, 3);
  assert.equal(await p.locator('[data-room-lights="off"]').getAttribute('aria-pressed'), 'true');
  const before = await current();
  await click('[data-view-diff="lights"]');
  await p.waitForSelector('#compareLayer[data-quality="photo"]', { timeout: 90000 });
  assert.match(await p.locator('.compare-names').textContent(), /Lights on/);
  const input = p.locator('#compareLayer input');
  await input.press('End');
  assert.equal(await p.locator('#compareLayer').evaluate((n) => n.style.getPropertyValue('--split')), '100%');
  assert.equal(await p.locator('#compareLayer img').evaluateAll((a) => a[0].src === a[1].src), false);
  await act('changes');
  assert.equal(await p.locator('[data-review]').count(), 0);
  await act('close');
  await act('closeCompare');
  assert.deepEqual((await current()).d, before.d);
  await panel();
  await click('[data-view-diff="lights"]');
  await act('useCompare');
  assert.ok(diff(closed, await frame()) > 12);
  assert.equal(await p.locator('#panel').getAttribute('data-page'), 'place');
  assert.equal((await current()).d.cfg.lighting.reader[2], true);
  await act('undo');
  assert.deepEqual((await current()).d, before.d);
  await panel();
  await click('[data-room-lights="on"]');
  await panel();
  await click('[data-room-lights="auto"]');
  await panel();
  await click('#panel [data-time="0"]');
  await panel();
  await click('[data-opt="southHedge"][data-val="3"]');
  const high = await frame();
  assert.ok(diff(low, high) > 900);
  assert.match(await p.locator('[data-sight-result]').textContent(), /Hedge/);
  assert.match(await toggle.innerText(), /Hedge/);
  assert.equal(await marker.getAttribute('data-blocked'), 'true');
  assert.ok(await p.isVisible('[data-sight-profile] [data-obstacle="Hedge"]'));
  await panel();
  await click('[data-privacy-chart="plan"]');
  assert.ok(await p.isVisible('[data-sight-plan]'));
  await act('undo');
  assert.equal((await current()).d.cfg.southHedge, 0);
  await panel();
  await click('[data-opt="livingBlind"][data-val="2"]');
  const down = await frame();
  assert.ok(diff(low, down) > 12);
  assert.match(await p.locator('[data-sight-result]').textContent(), /Blind/);
  await panel();
  await target.selectOption('sofa.centre');
  await panel();
  await click('[data-place="reverse"]');
  assert.ok(diff(down, await frame()) > 2000);
  // A saved version can restore the sightline and zoom without moving the
  // walker. Import validates the same saved spot.
  if (touch) await act('sceneMenu');
  await act('zoomIn');
  await panel();
  await act('save');
  await p.fill('#versionForm [name=name]', 'Looking out');
  await click('#versionForm [type=submit]');
  const saved = (await current()).versions[0].spot.place;
  assert.equal(saved.id, 'parking');
  assert.equal(saved.reverse, true);
  assert.ok(saved.fov < 52);
  assert.equal(saved.seat, 'sofa.centre');
  await act('placeDone');
  await act('designs');
  await panel();
  await click('[data-revisit="v0"]');
  await frame();
  assert.equal(await p.locator('#panel').getAttribute('data-page'), 'place');
  assert.equal(await p.locator('[data-place="inside"]').getAttribute('aria-pressed'), 'true');
  assert.equal(await target.inputValue(), 'sofa.centre');
  await panel();
  await act('save');
  await click('#versionForm [type=submit]');
  assert.deepEqual((await current()).versions[0].spot.place, saved);
  await panel();
  await click('[data-view-diff="blind"]');
  await act('useCompare');
  assert.equal((await current()).d.cfg.livingBlind, 0);
  await panel();
  await p.selectOption('[data-saved-alternative]', 'v0');
  await click('[data-view-diff="saved"]');
  await act('useCompare');
  assert.equal((await current()).d.cfg.livingBlind, 2);
  assert.equal(await p.locator('[data-place=inside]').getAttribute('aria-pressed'), 'true');
  await panel();
  await act('save');
  await click('#versionForm [type=submit]');
  assert.deepEqual((await current()).versions[0].spot.place, saved);
  for (const id of ['terrace', 'garden', 'upstairs', 'drive', 'street', 'table']) {
    await panel();
    await click('[data-place="' + id + '"]');
    assert.equal(await target.inputValue(), '');
    if (id === 'terrace') {
      await panel();
      await click('[data-place=stand]');
      await panel();
      await click('[data-place=lower]');
      assert.match(await toggle.innerText(), /Between slats/);
      assert.match(await p.locator('[data-sight-result]').textContent(), /small change/i);
      await panel();
      await click('[data-place=taller]');
      assert.match(await toggle.innerText(), /Slatted screen/);
    }
    await frame();
  }
  await panel();
  await act('placeDone');
  assert.equal(await p.locator('#panel').getAttribute('data-page'), 'room');
  assert.equal(await marker.count(), 0);
  assert.equal((await current()).d.cfg.livingBlind, 2);
  await act('seats');
  await click('[data-seat="mainDesk.desk0"]');
  await act('seats');
  await act('seatPrivacy');
  assert.equal(await target.inputValue(), 'mainDesk.desk0');
  assert.equal(await p.locator('[data-place="inside"]').getAttribute('aria-pressed'), 'true');
  await panel();
  await click('[data-place="upstairs"]');
  assert.equal(await target.inputValue(), 'mainDesk.desk0');
  await act('placeDone');
  await p.waitForSelector('#seatBadge:not([hidden])');
  assert.match(await p.locator('#seatBadge').innerText(), /Desk 1/);
  await p.goto(base + '#sofa-privacy');
  await p.waitForSelector('[data-privacy-target]', { state: 'attached' });
  assert.equal(await target.inputValue(), 'sofa.centre');
  // In the swapped office the line to the laptop grazes the curtain,
  // through the opening. The same chair is clear without that fabric.
  await act('placeDone');
  await p.goto(base + '#cycling');
  await panel();
  await click('[data-opt="cycleRoom"][data-val="1"]');
  await panel();
  await act('place');
  await panel();
  await click('[data-place=drive]');
  await panel();
  await target.selectOption('mainDesk.desk1');
  await panel();
  assert.match(await toggle.innerText(), /Curtain/);
  await click('[data-opt=guestCurtain][data-val="3"]');
  await panel();
  assert.match(await toggle.innerText(), /Open sightline/);
  await act('undo');
  await panel();
  assert.match(await toggle.innerText(), /Curtain/);
  assert.deepEqual(errors, []);
  console.log(
    'Neighbourhood, reciprocal views, hedge, blinds and undo passed',
    safari ? 'WebKit' : 'Chromium',
    touch ? 'mobile' : 'desktop',
  );
} finally {
  await browser.close();
}
