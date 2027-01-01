import test from 'node:test';
import assert from 'node:assert/strict';
import { profile, roofRuns, roofHeight, casing } from '../../src/ui/profile.js';
import { W, D, H, rooms, windows } from '../../src/house/site.js';
import { rails, transmissionAt, panelWidth } from '../../src/house/drapes.js';
import {
  framing,
  cameraAngles,
  lensFraming,
  photographicLens,
  cameraNamesFor,
} from '../../src/rendering/lens.js';
import { fresh, changeOption } from '../../src/planner/design.js';
import { navMesh } from '../../src/viewer/walk.js';
import { validSpot } from '../../src/planner/storage.js';
import { gardenSeason, studyLight } from '../../src/rendering/solar.js';
import { photoPlan } from '../../src/rendering/film.js';

test('The roof has a continuous ridge and the garden eave is higher than the entrance', () => {
  const [garden, street] = roofRuns;
  assert.ok(garden.height > street.height + 0.5 && street.height > H);
  assert.ok(profile.garden < -0.334 && profile.street > D + 0.331 && profile.right > W + 0.33);
  for (const end of roofRuns) {
    assert.ok(Math.abs(profile.top - end.height - Math.abs(Math.sin(end.tilt) * end.depth)) < 1e-8);
    assert.ok(Math.abs(profile.ridge + Math.cos(end.tilt) * end.depth * end.sign - end.eave) < 1e-8);
  }
  assert.equal(roofHeight(profile.ridge), profile.top);
  assert.ok(casing.head < profile.wallTop && casing.sill < casing.head);
  assert.deepEqual([W, D, H], [8.294, 10.901, 2.7]);
});

test('Five window rails drive the fabric filters, leaving the terrace door clear', () => {
  const order = [0, 1, 3, 5, 4],
    d = fresh();
  assert.equal(rails.filter(Boolean).length, windows.length);
  for (const [j, w] of windows.entries()) {
    const i = order[j],
      [x, z, , width, key] = rails[i];
    assert.ok(Math.abs((w.start + w.end) / 2 - (i === 3 ? z : x)) < 0.044);
    assert.ok(width > 0 && panelWidth(width) < width / 2);
    const variants = Array.from({ length: 4 }, (_, n) => transmissionAt(i, { ...d.cfg, [key]: n }));
    const red = variants.map((rgb) => rgb[0]).sort((a, b) => a - b);
    assert.deepEqual(red, [0.042, 0.217, 0.395, 1]);
  }
  assert.deepEqual(transmissionAt(2, d.cfg), [1, 1, 1, 0]);
  assert.equal(transmissionAt(0, { ...d.cfg, bedWall: 1 })[3], 1);
  assert.equal(transmissionAt(0, { ...d.cfg, bedWall: 0 })[3], 0);
});

test('Seasonal planting and shadows follow the date independently of the clock', () => {
  const at = (d) => gardenSeason('2026-' + d);
  assert.equal(at('03-20').bare, true);
  assert.equal(at('05-13').blossom, true);
  assert.equal(at('06-21').leafStage, 6);
  assert.equal(at('06-21').harvest, false);
  assert.ok(at('09-22').amber > 0.4 && at('09-22').harvest);
  assert.ok(at('10-15').carpet && at('10-15').amber > 0.96);
  assert.ok(at('12-21').bare && !at('12-21').carpet);
  assert.deepEqual(at('12-31'), at('01-01'));
  for (let m = 1; m <= 12; m++)
    for (let d = 1; d <= new Date(Date.UTC(2028, m, 0)).getUTCDate(); d++) {
      const date = new Date(Date.UTC(2028, m - 1, d)).toISOString().slice(0, 10),
        state = gardenSeason(date);
      assert.ok(Number.isInteger(state.leafStage) && state.leafStage >= 0 && state.leafStage <= 6);
      assert.ok(!state.carpet || state.fallen);
      assert.ok(!(state.harvest && state.blossom));
      const morning = studyLight({ date, minute: 420 }),
        evening = studyLight({ date, minute: 1199 });
      for (const [key, value] of Object.entries(state)) {
        assert.deepEqual(morning[key], value);
        assert.deepEqual(evening[key], value);
      }
    }
});

test('All thirteen lists of named camera angles match the plan and the small bedrooms can swap uses', () => {
  let total = 0;
  for (const [key, room] of Object.entries(rooms)) {
    const names = cameraNamesFor(key, false, false);
    assert.equal(names.length, room.views.length);
    assert.equal(new Set(names).size, names.length);
    assert.ok(names.every((n) => n.length > 1));
    total += names.length;
  }
  assert.ok(total > 38);
  for (const key of ['study', 'guest']) {
    const names = cameraNamesFor(key, true, false);
    assert.equal(names.length, rooms[key].views.length);
    assert.equal(names[1], 'Zwift Ride');
  }
  assert.equal(cameraNamesFor('guest', false, true)[2], 'Sofa view');
  assert.equal(cameraNamesFor('garden')[3], 'Tree view');
  assert.equal(cameraNamesFor('front')[4], 'Street view');
});

test('The extra camera angles remain walkable and valid in a saved design', () => {
  const checks = [
    ['front', 4],
    ['front', 5],
    ['garden', 3],
  ];
  const design = fresh();
  for (const d of [
    design,
    changeOption(design, 'park', 0),
    changeOption(design, 'southHedge', 2),
    changeOption(design, 'growth', 1),
  ]) {
    const nav = navMesh(d);
    for (const [room, index] of checks) {
      const body = nav.station(room, index),
        [x, z] = rooms[room].views[index];
      assert.ok(nav.open(body.x, body.z));
      assert.ok(Math.hypot(body.x - x, body.z - z) < 0.15);
      const fov = framing(room, index),
        orbit = { x: 5, z: 5, y: 0.03, heading: 1.2, tilt: 0.82, scale: 1 };
      assert.ok(
        validSpot({
          room,
          mode: 'walk',
          time: { date: '2026-10-15', minute: 730 },
          view: { body, eye: body.eye, fov, orbit, vantage: index },
        }),
      );
      const { horizontal, vertical } = cameraAngles(fov, 1.37);
      assert.ok(horizontal < 110 && vertical >= 50);
    }
  }
  assert.ok(Math.abs(navMesh(design).station('front', 4).yaw + 0.588) < 0.005);
});

test('Phone-photo and wide lenses retain their diagonal framing when saved on a different screen', () => {
  for (const a of [0.7, 0.92, 1.3, 1.37, 1.56, 2, 2.4]) {
    for (const mm of [16, 24]) {
      assert.ok(photographicLens(mm));
      const { vertical, horizontal } = cameraAngles(lensFraming(mm, a), a);
      const ratio = Math.hypot(Math.tan((Math.PI * vertical) / 360), Math.tan((Math.PI * horizontal) / 360));
      assert.ok(Math.abs(Math.hypot(36, 24) / (2 * mm) - ratio) < 0.00001);
    }
    assert.ok(lensFraming(16, a) > lensFraming(24, a));
  }
  for (const unsupported of [-1, 0, 9, '24', null, Infinity])
    assert.equal(photographicLens(unsupported), false);
});

test('Ultra retains the lens framing and pixel budget on small and large displays', () => {
  for (const [w, h] of [
    [1523, 1138],
    [284, 811],
    [2680, 1210],
    [1440, 900],
    [391, 361],
  ])
    for (const compact of [false, true]) {
      const a = photoPlan(w, h, compact, 8192),
        b = photoPlan(w, h, compact, 8192, true);
      assert.deepEqual({ ...a, passes: a.passes * 2, ultra: true }, b);
      assert.equal(a.passes, compact ? 40 : 80);
      assert.ok(Math.max(a.width, a.height) <= (compact ? 1920 : 2880));
      assert.ok(a.width * a.height < (compact ? 2083000 : 4853000));
      assert.ok(Math.abs(a.width / a.height - w / h) < 0.003);
      const small = photoPlan(w, h, compact, 1024, true);
      assert.ok(Math.max(small.width, small.height) <= 1024);
    }
});
