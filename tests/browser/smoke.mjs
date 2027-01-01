import assert from 'node:assert/strict';
import { launchBrowser } from './launch.mjs';
const browser = await launchBrowser();
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const url = 'https://example.test/hus-120/';
  await page.route('**/*', (route) => {
    if (route.request().url() === url)
      return route.fulfill({ path: 'dist/index.html', contentType: 'text/html' });
    errors.push(route.request().url());
    return route.abort();
  });
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === 'webgl2' ? null : original.call(this, type, ...args);
    };
  });
  await page.goto(url);
  await page.locator('body[data-ready=true]').waitFor();
  assert.deepEqual(errors, []);
  const rooms = page.locator('.roomTitle');
  await rooms.press('Enter');
  await page.locator('#popup [data-room]:focus').waitFor();
  await page.keyboard.press('Escape');
  assert.ok(await rooms.evaluate((button) => button === document.activeElement), 'Return to room picker');
  await rooms.press('Enter');
  await page.keyboard.press('Enter');
  assert.ok(
    await rooms.evaluate((button) => button === document.activeElement),
    'Focus after choosing a room',
  );

  const section = (name) => page.locator('[data-section="' + name + '"]');
  assert.deepEqual(
    await page.locator('[data-section][open]').evaluateAll((nodes) => nodes.map((n) => n.dataset.section)),
    ['layout'],
  );
  await section('furniture').locator('summary').press('Enter');
  await page.locator('[data-opt=shelving][data-val="1"]').click();
  assert.equal(await page.locator('[data-opt=shelfWidth]').count(), 0);
  await page.locator('[data-opt=shelving][data-val="0"]').click();
  await page.locator('[data-opt=shelfWidth]').first().waitFor();
  await page.locator('#roomPiece').selectOption('sofa');
  await page.locator('[data-act=inspectPiece]').focus();
  const scroll = () => page.locator('#panel .scroll').evaluate((el) => el.scrollTop);
  const positionInRoom = await scroll();
  await page.locator('[data-act=inspectPiece]').press('Enter');
  await page.locator('#panel[data-page=item]').waitFor();
  const selectedSofa = page.locator('#floor [data-piece=sofa]');
  const start = await selectedSofa.getAttribute('transform');
  await page.locator('[data-nudge="0"]').press('Enter');
  assert.notEqual(await selectedSofa.getAttribute('transform'), start);
  await page.keyboard.press('Control+z');
  assert.equal(await selectedSofa.getAttribute('transform'), start);
  await page.locator('[data-act=finishPiece]').press('Enter');
  assert.ok(await page.locator('#roomPiece:focus').count());
  assert.equal(await scroll(), positionInRoom);
  assert.equal(await page.locator('#roomPiece').inputValue(), 'sofa');
  const sofa = page.locator('#floor [data-piece=sofa]');
  await sofa.press('Enter');
  await page.locator('#panel[data-page=item]').waitFor();
  const sofaFocused = () => sofa.evaluate((piece) => piece === document.activeElement);
  const position = await sofa.getAttribute('transform');
  assert.ok(await sofaFocused(), 'Keep focus after selection');
  await page.keyboard.press('ArrowLeft');
  assert.notEqual(await sofa.getAttribute('transform'), position);
  assert.ok(await sofaFocused(), 'Keep focus after a nudge');
  await page.keyboard.press('Control+z');
  assert.equal(await sofa.getAttribute('transform'), position);
  assert.ok(await sofaFocused(), 'Keep focus after undo');
  await page.keyboard.press('Escape');
  await page.locator('[data-opt=upholstery][data-val="1"]').first().click();
  await page.locator('[data-act=save]').first().click();
  await page.locator('#versionForm [name=name]').fill('Green sofa');
  await page.locator('#versionForm button[type=submit]').click();
  await page.reload();
  await page.locator('body[data-ready=true]').waitFor();
  await section('furniture').locator('summary').click();
  await page.locator('[data-opt=upholstery][data-val="1"][aria-pressed=true]').first().waitFor();
  await page.locator('[data-act=designs]').first().click();
  await page.getByText('Green sofa', { exact: true }).first().waitFor();
  assert.deepEqual(errors, []);
  console.log('Static planner edits and saves survive reload without network requests.');
} finally {
  await browser.close();
}
