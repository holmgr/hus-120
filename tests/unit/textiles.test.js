import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh, changeOption, roomVersion, validDesign } from '../../src/planner/design.js';
import { captureRoom, restoreRoom } from '../../src/planner/room-copies.js';
import { withDesignDefaults, cleanScene } from '../../src/planner/storage.js';
import { coverShape, tuftRelief } from '../../src/furniture/textiles.js';

test('Sateen, relaxed linen and the wool throw change the bedding without moving furniture', () => {
  const base = fresh(3),
    other = changeOption(base, 'bedCover', 2);
  assert.equal(base.cfg.bedCover, 0);
  assert.ok(validDesign(other));
  assert.deepEqual(other.pieces, base.pieces);
  assert.equal(cleanScene({ d: other }).d.cfg.bedCover, 2);
  assert.equal(roomVersion(base, other, 'bed').cfg.bedCover, 2);
  assert.equal(roomVersion(base, other, 'living').cfg.bedCover, 0);
  const old = captureRoom(other, 'bed', 'Sateen');
  delete old.cfg.bedCover;
  assert.equal(restoreRoom(other, old).cfg.bedCover, 0);
  const oldDesign = structuredClone(base);
  delete oldDesign.cfg.bedCover;
  assert.deepEqual(withDesignDefaults(oldDesign), base);
});

test('Quilt folds stay above the mattress, drape at the four sides and follow both sofa bed widths', () => {
  for (const [w, d, tucked] of [
    [1.8, 2.1, false],
    [1.6, 2.12, false],
    [1.44, 2, true],
    [1.56, 2, true],
  ]) {
    for (const relaxed of [false, true]) {
      const { path } = coverShape(w, d, tucked, relaxed);
      for (let j = 0; j <= 32; j++)
        for (let i = 0; i <= 48; i++) {
          const [x, y, z] = path(i / 48, j / 32);
          assert.ok([x, y, z].every(Number.isFinite));
          if (tucked) {
            assert.ok(Math.abs(x) < w * 0.5 + 0.002 && z <= d * 0.5);
            assert.ok(y > 0.558);
          }
          if (Math.abs(x) < w * 0.5 - 0.07 && z < d * 0.5 - 0.09) assert.ok(y > 0.574);
          assert.ok(y > 0.214 && y < 0.786);
        }
      if (!tucked) {
        assert.ok(path(0, 0.52)[1] + 0.065 < path(0.5, 0.52)[1]);
        assert.ok(path(0.48, 1)[1] + 0.034 < path(0.48, 0.62)[1]);
      }
    }
  }
});
test('Diamond folds meet the actual upholstered button centres, including the offset row', () => {
  const at = (x, y) => tuftRelief(x / 4.5, y * 0.528 - 0.172);
  for (const row of [0, 1, 2]) {
    const x = row % 2 ? 0.5 : 0;
    assert.ok(at(x, row).offset < at(x + 0.5, row).offset - 0.021);
    assert.ok(at(x, row).light < at(x + 0.5, row).light);
    if (row < 2) assert.ok(at(x + 0.25, row + 0.5).offset < at(x + 0.58, row + 0.5).offset - 0.002);
  }
});
