import { launchBrowser } from './launch.mjs';
import assert from 'node:assert/strict';

const touch = process.argv.includes('--touch');
const browser = await launchBrowser();
try {
  const page = await browser.newPage({
    viewport: touch ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    hasTouch: touch,
    isMobile: touch,
    reducedMotion: 'reduce',
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const el = (selector) => page.locator(selector);
  const click = (selector) => (touch ? el(selector).tap() : el(selector).click());
  const mode = (name) => click('#top [data-mode=' + name + ']');
  const action = (name) => click('[data-act=' + name + ']:visible');
  // Capture the same camera snapshot the app would restore after leaving the page.
  const orbit = () =>
    page.evaluate(() => {
      window.dispatchEvent(new Event('pagehide'));
      return JSON.parse(localStorage.getItem('hus120.demo.planner.v1.main')).view.orbit;
    });
  await page.goto(new URL('../../dist/index.html', import.meta.url).href);
  await el('body[data-ready=true]').waitFor({ timeout: 85000 });
  assert.deepEqual(await el('.modes button').allTextContents(), ['Walk', 'Overview', 'Floor plan']);
  await mode('plan');
  async function checkFabric() {
    const fabric = el('#panel [data-opt=upholstery][data-val="2"]');
    await click('#panel [data-opt=upholstery][data-val="2"]');
    assert.equal(await fabric.getAttribute('aria-pressed'), 'true');
    await action('undo');
    assert.equal(await fabric.getAttribute('aria-pressed'), 'false');
  }
  for (const id of ['sofa', 'outSeat']) {
    const piece = el('#floor [data-piece=' + id + ']');
    await piece.press('Enter');
    const before = await piece.getAttribute('transform');
    if (id === 'sofa') await page.keyboard.press('ArrowLeft');
    const moved = await piece.getAttribute('transform');
    if (id === 'sofa') assert.notEqual(moved, before);
    if (id === 'sofa') await checkFabric();
    const initialBox = await el('#floor').getAttribute('viewBox');
    await page.mouse.move(165, 300);
    await page.mouse.wheel(0, -95);
    await page.waitForTimeout(300);
    const box = await el('#floor').getAttribute('viewBox');
    assert.notEqual(box, initialBox);
    const heading = await el('#panel h2').first().textContent();
    await mode('walk');
    await action('nextAngle');
    assert.equal(await el('#panel h2').first().textContent(), heading);
    assert.equal(await el('#viewer').getAttribute('data-editing'), 'false');
    const angle = await el('#angleLabel').textContent();
    await action('edit3d');
    assert.equal(await el('.edit-strip').getAttribute('data-active-piece'), id);
    if (id === 'sofa') await checkFabric();
    await mode('doll');
    assert.equal(await el('#viewer').getAttribute('data-editing'), 'false');
    const initialOrbit = await orbit();
    await page.mouse.move(165, 300);
    await page.mouse.wheel(0, -95);
    await page.waitForTimeout(300);
    const zoomed = await orbit();
    assert.notEqual(zoomed.scale, initialOrbit.scale);
    await mode('walk');
    await mode('doll');
    assert.deepEqual(await orbit(), zoomed);
    await click('.scope [data-mode=exterior]');
    await mode('walk');
    await mode('doll');
    assert.equal(await el('.scope [aria-pressed=true]').textContent(), 'Exterior');
    await action('cutaway');
    await mode('walk');
    assert.equal(await el('#angleLabel').textContent(), angle);
    await action('arrange');
    await page.waitForTimeout(350);
    assert.equal(await el('#floor').getAttribute('viewBox'), box);
    assert.equal(await el('#panel h2').first().textContent(), heading);
    assert.equal(await piece.getAttribute('transform'), moved);
    if (id === 'sofa') {
      await action('undo');
      assert.equal(await piece.getAttribute('transform'), before);
    }
    await page.keyboard.press('Escape');
    await action('fit');
  }
  // The same room-list workflow should work without picking a small target in the scene.
  await action('rooms');
  await click('#popup [data-room=living]');
  if (touch) await action('mobile');
  await click('[data-section=furniture] summary');
  const picker = el('#roomPiece');
  await picker.selectOption('coffee');
  const controls = () => el('#panel .piece-actions button').allTextContents();
  for (const view of ['plan', 'walk']) {
    await action('inspectPiece');
    if (view === 'walk') {
      await action('edit3d');
      if (touch) await action('mobile');
    }
    assert.deepEqual(await controls(), ['Rotate 90°', 'Duplicate', 'Remove']);
    const angle = el('.angle-tools span');
    const before = await angle.textContent();
    await click('#panel [data-act=rotate]');
    assert.notEqual(await angle.textContent(), before);
    await action('undo');
    assert.equal(await angle.textContent(), before);
    await action('finishPiece');
    assert.equal(await picker.inputValue(), 'coffee');
    assert.ok(await picker.isVisible());
    if (view === 'plan') {
      await mode('walk');
      if (touch) await action('mobile');
    }
  }
  await action('finishEdit');
  assert.deepEqual(errors, []);
  console.log('Navigation passed', { touch });
} finally {
  await browser.close();
}
