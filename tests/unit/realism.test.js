import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  changeOption,
  fresh,
  roomVersion,
  validDesign,
  designChanges,
  sameDesign,
  showField,
  resetRoom,
} from '../../src/planner/design.js';
import { withDesignDefaults, cleanScene } from '../../src/planner/storage.js';
import { diningLayout } from '../../src/planner/seats.js';

test('An older design gains a clear terrace without replacing its furniture', () => {
  const prior = structuredClone(fresh(1));
  delete prior.cfg.patioSetting;
  const old = structuredClone(prior),
    restored = withDesignDefaults(prior);
  assert.ok(validDesign(restored));
  assert.equal(restored.cfg.patioSetting, 0);
  assert.equal(fresh().cfg.patioSetting, 1);
  assert.equal(fresh(1).cfg.patioSetting, 2);
  assert.deepEqual(restored.pieces, prior.pieces);
  assert.equal(cleanScene({ d: prior }).d.cfg.patioSetting, 0);
  assert.deepEqual(prior, old);
});

test('Setting a terrace table preserves the arrangement, comparison and shared scene', () => {
  for (const [layout, count] of [
    [0, 6],
    [1, 8],
  ]) {
    const base = changeOption(fresh(), 'outdoor', layout);
    const table = base.pieces.find((p) => p.k === 'alfresco');
    assert.equal(diningLayout(table).seats.length, count);
    table.edited = true;
    table.x += 0.018;
    assert.ok(showField(base.cfg, 'patioSetting'));
    const snapshot = structuredClone(base);
    for (const setting of [0, 1, 2]) {
      const next = changeOption(base, 'patioSetting', setting);
      assert.deepEqual(next.pieces, snapshot.pieces);
      assert.equal(sameDesign(next, snapshot), setting === snapshot.cfg.patioSetting);
      const scene = cleanScene({ d: next });
      assert.equal(scene.d.cfg.patioSetting, setting);
      assert.deepEqual(
        scene.d.pieces.find((v) => v.id === table.id),
        table,
      );
      assert.ok(sameDesign(next, roomVersion(snapshot, next, 'deck')));
      assert.equal(resetRoom(next, 'deck').cfg.patioSetting, 1);
    }
    assert.deepEqual(base, snapshot);
    assert.deepEqual(designChanges(base, changeOption(base, 'patioSetting', 2)), [
      { key: 'deck', changes: [['Terrace table', 'Coffee → Dinner']] },
    ]);
  }
});

test('Lounge mode hides the parasol and place settings, and restores them on return', () => {
  const meal = changeOption(fresh(), 'patioSetting', 2);
  const lounge = changeOption(meal, 'outdoor', 2);
  assert.ok(!lounge.pieces.some((p) => p.k === 'alfresco'));
  for (const key of ['shade', 'patioSetting']) assert.equal(showField(lounge.cfg, key), false);
  assert.deepEqual(designChanges(lounge, changeOption(lounge, 'patioSetting', 0)), []);
  assert.equal(changeOption(lounge, 'outdoor', 1).cfg.patioSetting, 2);
  for (const bad of [-1, 3, 0.1, '2', null]) {
    const d = changeOption(meal, 'patioSetting', bad);
    assert.ok(!validDesign(d));
    assert.equal(cleanScene({ d }), null);
  }
});
