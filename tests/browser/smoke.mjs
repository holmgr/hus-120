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
  await page.locator('[data-opt=upholstery][data-val="1"]').first().click();
  await page.locator('[data-act=save]').first().click();
  await page.locator('#versionForm [name=name]').fill('Green sofa');
  await page.locator('#versionForm button[type=submit]').click();
  await page.reload();
  await page.locator('body[data-ready=true]').waitFor();
  await page.locator('[data-opt=upholstery][data-val="1"][aria-pressed=true]').first().waitFor();
  await page.locator('[data-act=designs]').first().click();
  await page.getByText('Green sofa', { exact: true }).first().waitFor();
  assert.deepEqual(errors, []);
  console.log('Static planner edits and saves survive reload without network requests.');
} finally {
  await browser.close();
}
