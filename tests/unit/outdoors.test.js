import test from 'node:test';
import assert from 'node:assert/strict';
import { deck } from '../../src/house/site.js';
import {
  changeOption,
  fresh,
  roomVersion,
  conflict,
  showField,
  validDesign,
} from '../../src/planner/design.js';
import { canopyPlan, outdoorDefaults, plantingAt } from '../../src/house/outdoors.js';
import { withDesignDefaults, cleanScene } from '../../src/planner/storage.js';
import { navMesh } from '../../src/viewer/walk.js';
import { resolveSeat } from '../../src/planner/seats.js';

const change = (d, options) => Object.entries(options).reduce((a, [key, i]) => changeOption(a, key, i), d);
test('The previous landscape remains the default in the local and shared libraries', () => {
  const d = fresh(),
    old = structuredClone(d);
  for (const key of Object.keys(outdoorDefaults)) delete old.cfg[key];
  assert.deepEqual(withDesignDefaults(old), d);
  assert.deepEqual(cleanScene({ d: old }).d, d);
  assert.equal(canopyPlan(d.cfg), null);
  assert.equal(plantingAt(d.cfg).tree, 1);
});

test('Both spans and every terrace arrangement leave an exit and a garden route', () => {
  for (const outdoor of [0, 1, 2, 3])
    for (const pergola of [1, 2])
      for (const coverZone of [0, 1])
        for (const cart of [0, 1]) {
          const d = change(fresh(), { outdoor, pergola, coverZone, cart }),
            n = navMesh(d);
          const plan = canopyPlan(d.cfg);
          assert.equal(plan.posts.length, 4);
          for (const a of plan.posts) {
            assert.ok(a.x >= deck.x && a.X <= deck.X && a.z >= deck.z && a.Z <= deck.Z);
            assert.equal(n.open((a.x + a.X) / 2, (a.z + a.Z) / 2), false);
          }
          assert.ok(n.route(n.station('hall'), n.station('garden')).length);
          assert.ok(validDesign(d));
          assert.ok(cleanScene({ d }));
          for (const p of d.pieces) assert.equal(conflict(p, d), '', p.id);
          assert.ok(!showField(d.cfg, 'shade'));
          assert.ok(showField(d.cfg, 'louvres'));
        }
});

test('Reclining, oiling and growing preserve placements and round-trip across a room copy', () => {
  const a = change(fresh(), { outdoor: 3, cart: 1, shade: 1 });
  const old = resolveSeat(a, 'sunbedLeft.head');
  const b = change(a, { pergola: 2, coverZone: 1, louvres: 0, deckFinish: 2, sunrest: 2, maturity: 2 });
  const next = resolveSeat(b, old.id);
  assert.ok(next.eye > old.eye && next.pitch < old.pitch);
  assert.ok(plantingAt(a.cfg).tree < plantingAt(b.cfg).tree);
  assert.deepEqual(a.pieces, b.pieces);
  const c = roomVersion(a, b, 'deck');
  assert.equal(c.cfg.park, a.cfg.park);
  assert.equal(c.cfg.pergola, 2);
  assert.equal(c.cfg.maturity, 1);
  assert.equal(changeOption(c, 'pergola', 0).cfg.shade, 1);
  assert.deepEqual(cleanScene({ d: b }).d, b);
  for (const k of Object.keys(outdoorDefaults)) assert.equal(cleanScene({ d: change(b, { [k]: 37 }) }), null);
});
