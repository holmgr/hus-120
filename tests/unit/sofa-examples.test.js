import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import {
  examples,
  exampleFit,
  applyExample,
  offerHash,
  linkedExample,
  readPair,
  pairHash,
  matchesFor,
  firstPair,
  optionsAt,
  findExample,
  settings,
  nearExample,
} from '../../src/sofas/sofa-examples.js';
import { validDesign, conflict, fresh, sameDesign } from '../../src/planner/design.js';
import { navMesh } from '../../src/viewer/walk.js';

test('Each comparison has an exact asset, viewpoint and editable counterpart', async () => {
  const base = new URL('../../assets/sofas/', import.meta.url);
  assert.equal(examples.length, 3 * 19 + 5);
  assert.deepEqual((await readdir(base)).sort(), examples.map((ex) => ex.image + '.webp').sort());
  for (const ex of examples) {
    const pic = await readFile(new URL(ex.image + '.webp', base));
    assert.equal(pic.toString('ascii', 8, 12), 'WEBP');
    assert.equal(pic.toString('ascii', 12, 16), 'VP8 ');
    assert.equal(pic.readUInt16LE(26) & 16383, 1248);
    assert.equal(pic.readUInt16LE(28) & 16383, 782);
    const d = applyExample(ex);
    assert.ok(validDesign(d) && !d.pieces.some((p) => conflict(p, d)), ex.image);
    assert.equal(linkedExample(offerHash(ex)), ex);
    assert.ok(sameDesign(d, applyExample(ex, d)));
    const offered = d.pieces.find((p) => p.id === (ex.room === 'guest' ? 'guestSofa' : 'sofa'));
    assert.equal(offered.k, ex.k);
    assert.equal(offered.pull ?? 0, ex.pull);
    const nav = navMesh(d),
      here = nav.station(ex.room, ex.room === 'guest' ? 2 : 3);
    assert.ok(nav.open(here.x, here.z));
  }
});
test('Every same-room pairing restores both sides and the selected viewing mode', () => {
  let total = 0;
  for (const scene of Object.keys(settings)) {
    for (const a of optionsAt(scene))
      for (const b of optionsAt(scene)) {
        for (const plan of [false, true]) {
          const hash = pairHash([a, b], plan);
          assert.deepEqual(readPair(hash), { pair: [a, b], plan });
          assert.match(hash, /^#[a-z]+\/[a-z0-9-]+\/[a-z0-9-]+(?:\/plan)?$/);
          total++;
        }
      }
  }
  assert.equal(total, 2216);
  for (const hash of [
    '#guest/245-bed/220-closed',
    '#window/245-left/254-right',
    '#window/245-left/254-lounge/bad',
    '#window/245-closed/245-bed/plan/extra',
    '#toString/foo/bar',
    '#window/ours/245%20both',
    '#join=1234',
  ]) {
    assert.deepEqual(readPair(hash), { pair: firstPair('window'), plan: false });
    assert.equal(Boolean(linkedExample(hash)), false);
  }
  for (const hash of [
    '#sweef/window/245-left&join=1234',
    '#sweef/across/254-right',
    '#sweef/guest/277-left',
    '#sweef/window/ours/../',
  ]) {
    assert.equal(Boolean(linkedExample(hash)), false);
  }
});
test('Moving from any example to another keeps the rest of the house and the old design intact', () => {
  for (const ex of examples) {
    for (const d of [
      fresh(0),
      fresh(1),
      fresh(2),
      applyExample(firstPair('guest')[1]),
      applyExample(findExample('conversation', '277-right')),
    ]) {
      const old = structuredClone(d);
      const next = applyExample(ex, d);
      assert.deepEqual(old, d);
      assert.ok(validDesign(next) && !next.pieces.some((p) => conflict(p, next)), ex.image);
      const other = (x) => x.pieces.filter((p) => p.r !== ex.room);
      assert.deepEqual(other(next), other(d));
      assert.equal(next.cfg.park, d.cfg.park);
      assert.equal(next.cfg.headlamps, d.cfg.headlamps);
      const picks = matchesFor(next.cfg, ex.room === 'guest');
      assert.ok(picks.includes(ex), ex.image);
    }
  }
  assert.equal(nearExample('window', '254', 'Left').state, 'Lounge');
  assert.equal(nearExample('across', '245', 'Lounge').state, 'Both');
});
test('Gap labels follow the model even for a single pulled seat', () => {
  for (const [size, closed, opened] of [
    ['220', 110, 65],
    ['245', 95, 50],
    ['277', 90, 45],
    ['254', 86, 41],
  ]) {
    for (const ex of optionsAt('window', size)) {
      const f = exampleFit(ex);
      assert.equal(f.beyond, ex.pull ? opened : closed);
      assert.equal(f.gap, 35);
      assert.equal(f.approximate, !!ex.pull && size === '254');
    }
  }
  for (const ex of optionsAt('guest')) assert.equal(exampleFit(ex).windowGap, ex.pull ? 63 : 108);
  assert.equal(exampleFit(findExample('conversation', 'ours')).depth, 94);
});
