import assert from 'node:assert/strict';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { launchBrowser } from './launch.mjs';

const browser = await launchBrowser();
const dir = await mkdtemp(join(tmpdir(), 'hus-backup-'));
try {
  const base = new URL('../../dist/index.html', import.meta.url).href;
  const open = async (url, blocked = false) => {
    const p = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    await p.addInitScript((blocked) => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (k, ...args) {
        return k === 'webgl2' ? null : get.call(this, k, ...args);
      };
      if (blocked)
        Storage.prototype.setItem = () => {
          throw new Error('Storage unavailable');
        };
    }, blocked);
    await p.goto(url);
    await p.waitForSelector('body[data-ready=true]');
    return p;
  };
  const act = (p, key) =>
    p
      .locator('[data-act=' + key + ']:visible')
      .first()
      .tap();
  const download = async (p, key) => {
    const [file] = await Promise.all([p.waitForEvent('download'), act(p, key)]);
    const path = join(dir, file.suggestedFilename());
    await file.saveAs(path);
    const html = await readFile(path, 'utf8');
    return { path, html, data: JSON.parse(html.match(/id="seed">([\s\S]*?)<\/script>/)[1]) };
  };
  const p = await open(base);
  for (const i of [1, 2]) {
    await act(p, 'save');
    await p.fill('#versionForm [name=name]', 'Private design ' + i);
    await p.fill('#versionForm [name=note]', 'Confidential choice ' + i);
    await p.tap('#versionForm button[type=submit]');
    await p.tap('[data-opt=seating][data-val="' + i + '"]');
  }
  await act(p, 'designs');
  await act(p, 'export');
  const shared = await download(p, 'doExport');
  assert.equal(shared.data.d.cfg.seating, 2);
  assert.deepEqual(shared.data.versions, []);
  assert.doesNotMatch(shared.html, /Private design|Confidential choice/);
  await act(p, 'export');
  await p.tap('.export-options summary');
  assert.equal(await p.locator('.export-options li').count(), 2);
  const backup = await download(p, 'backup');
  const other = await open(pathToFileURL(backup.path).href);
  await act(other, 'designs');
  assert.deepEqual(
    await other
      .locator('.version-body small')
      .allTextContents()
      .then((x) => x.slice(0, 2)),
    ['Confidential choice 2', 'Confidential choice 1'],
  );
  await act(other, 'export');
  const reshare = await download(other, 'doExport');
  assert.doesNotMatch(reshare.html, /Private design|Confidential choice/);
  assert.deepEqual(reshare.data.d, shared.data.d);
  await act(p, 'toRoom');
  await act(p, 'rooms');
  await p.tap('#popup [data-room=study]');
  await act(p, 'designs');
  await p.tap('[data-apply=room]');
  await p.locator('.version-body[data-compare^=p]:enabled').first().tap();
  await p.waitForSelector('.compare-controls .compare-actions');
  assert.match(await p.locator('.compare-controls p').textContent(), /Bedrooms 2 & 3/);
  assert.equal(await p.locator('[data-act=useCompare]').textContent(), 'Apply room layout');
  await act(p, 'closeCompare');
  const blocked = await open(base, true);
  await blocked.tap('[data-opt=seating][data-val="1"]');
  await blocked.waitForSelector('.save-warning');
  await act(blocked, 'designs');
  assert.ok(await blocked.isVisible('.save-warning'));
  assert.ok(!(await blocked.isVisible('[data-autosave]')));
  console.log('Private versions, backup in a fresh browser, re-sharing and storage failure passed');
} finally {
  await browser.close();
  await rm(dir, { recursive: true, force: true });
}
