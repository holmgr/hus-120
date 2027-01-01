// Regenerate the optional comparison references locally. Always use a new
// browser and the unseeded public build, without any production connection.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { launchBrowser } from './launch.mjs';
import { mkdtemp, readFile, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { examples, applyExample } from '../../src/sofas/sofa-examples.js';
import { conflict, validDesign } from '../../src/planner/design.js';

const scratch = await mkdtemp(join(tmpdir(), 'hus-catalog-'));
const build = join(scratch, 'house.html'),
  dest = join(scratch, 'sofas');
console.log(dest);
await mkdir(dest);
execFileSync(process.execPath, ['scripts/build.mjs'], {
  cwd: new URL('../../', import.meta.url),
  env: { ...process.env, STUDIO_DEBUG: build },
});
const browser = await launchBrowser();
try {
  const p = await browser.newPage({
    viewport: { width: 1828, height: 988 },
    deviceScaleFactor: 1,
    offline: true,
    reducedMotion: 'reduce',
  });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('request', (req) => {
    if (/^https?:/.test(req.url())) errors.push('Unexpected request');
  });
  await p.goto(pathToFileURL(build).href);
  await p.waitForSelector('body[data-ready=true]', { state: 'attached', timeout: 30000 });
  assert.equal(await p.evaluate(() => document.querySelector('#vehicle').textContent), '""');
  assert.equal(await p.evaluate(() => document.querySelector('#seed').textContent), 'null');
  await p.evaluate(() => studio.viewer.quality(true));
  for (const scene of new Set(examples.map((ex) => ex.scene))) {
    const list = examples.filter((ex) => ex.scene === scene);
    const ref = list.find((ex) => ex.key === (scene === 'guest' ? '220-closed' : '245-closed'));
    let reference = null;
    for (const ex of [ref, ...list.filter((v) => v !== ref)]) {
      const design = applyExample(ex);
      assert.ok(validDesign(design) && !design.pieces.some((p) => conflict(p, design)), ex.image);
      const here = await p.evaluate(
        ({ design, room, reference }) => {
          const viewer = studio.viewer;
          viewer.update(design);
          viewer.go(room, room === 'guest' ? 2 : 3, false);
          if (reference) viewer.setView(reference);
          viewer.draw();
          return viewer.view();
        },
        { design, room: ex.room, reference },
      );
      if (!reference) reference = here;
      assert.deepEqual(here.body, reference.body, ex.image + ' camera');
      assert.equal(here.fov, reference.fov);
      await p.waitForFunction(() => studio.viewer.passes === studio.app.samples, null, { timeout: 45000 });
      const raw = await p.evaluate(() => document.querySelector('#scene').toDataURL('image/png'));
      const png = Buffer.from(raw.split(',')[1], 'base64');
      assert.equal(png.readUInt32BE(16), 1468);
      assert.equal(png.readUInt32BE(20), 920);
      const source = join(scratch, ex.image + '.png'),
        target = join(dest, ex.image + '.webp');
      await writeFile(source, png);
      execFileSync('cwebp', [
        '-quiet',
        '-q',
        '83',
        '-m',
        '5',
        '-sharp_yuv',
        '-resize',
        '1248',
        '782',
        '-metadata',
        'none',
        source,
        '-o',
        target,
      ]);
      assert.ok((await readFile(target)).length > 15000);
      assert.deepEqual(errors, []);
    }
    console.log(scene, list.length, 'same-camera renders');
  }
} finally {
  await browser.close();
}
