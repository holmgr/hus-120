import test from 'node:test';
import assert from 'node:assert/strict';
import { D, mid, walls, doors, roomAt, roomRects, parking } from '../../src/house/site.js';
import { surveyKey, validSurvey, measurements, planFor, endpoints } from '../../src/house/survey.js';
import {
  fresh,
  conflict,
  withMeasurements,
  validDesign,
  sameDesign,
  designChanges,
  roomVersion,
  presets,
} from '../../src/planner/design.js';
import { navMesh, lineOfSight } from '../../src/viewer/walk.js';
import { clearanceMap } from '../../src/planner/clearance.js';
import { motionRig, doorMount, openingReport, doorParts } from '../../src/planner/movement.js';
import { accessRig, parkingReport } from '../../src/planner/car-path.js';
import { linework } from '../../src/planner/drawing.js';
import { cleanScene } from '../../src/planner/storage.js';

const samples = {
  bed: 3750,
  study: 2340,
  guest: 2230,
  hall: 1208,
  ceiling: 2600,
  bayWidth: 2950,
  bayLength: 5240,
  bedDoor: 841,
  guestDoor: 775,
  studyDoor: 770,
  bathDoor: 730,
  wcDoor: 670,
  frontDoor: 837,
  closetDoor: 655,
  terraceDoor: 965,
};
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.00001, a + ' differs from ' + b);
test('The original drawing stays immutable while editing multiple designs', () => {
  const base = fresh(3),
    other = withMeasurements(base, samples),
    a = planFor(other.cfg);
  assert.equal(measurements.length, 15);
  assert.notEqual(a, planFor(base.cfg));
  assert.equal(planFor(other.cfg), a);
  assert.equal(planFor(base.cfg).walls, walls);
  assert.equal(planFor(base.cfg).doors, doors);
  assert.equal(planFor(base.cfg).roomRects, roomRects);
  assert.equal(planFor(base.cfg).parking, parking);
  assert.equal(surveyKey({ survey: {} }), '');
  assert.equal(
    surveyKey({ survey: { hall: 1208, study: 2340 } }),
    surveyKey({ survey: { study: 2340, hall: 1208 } }),
  );
  assert.equal(roomAt(2.42, 8.48), 'study');
  assert.equal(roomAt(2.42, 8.48, a.roomRects), 'hall');
  assert.equal(roomAt(6.08, 8.642), 'living');
  assert.equal(roomAt(6.08, 8.642, a.roomRects), 'guest');
  near(a.H, 2.6);
  near(a.fixed[1].x - 2.498, 1.208);
  near(a.roomRects.guest.z, 8.671);
  near(a.roomRects.living.Z, 8.578);
  near(a.apron.Z, a.parking.z);
  near(a.frontPath.X, a.parking.x);
  near(a.fixed[0].x, 3.75);
  assert.notEqual(linework(base), linework(other));
  assert.deepEqual(withMeasurements(other, {}), base);
  assert.equal(sameDesign(base, other), false);
  assert.equal(sameDesign(base, withMeasurements(base, { hall: 1295 })), false);
  assert.ok(
    designChanges(base, other).some((g) =>
      g.changes.some((v) => v[0] === 'Hall width' && v[1].includes('120.8 cm')),
    ),
  );
  assert.deepEqual(roomVersion(other, base, 'guest').cfg.survey, samples);
  assert.deepEqual(roomVersion(base, other, 'guest'), {
    ...base,
    pieces: roomVersion(base, base, 'guest').pieces,
  });
});
test('Dimensions meet finished faces and every door joins its wall across the supported range', () => {
  for (const field of measurements)
    for (const n of [field.min, field.max, field.base]) {
      const survey = { [field.key]: n },
        c = { survey },
        plan = planFor(c);
      assert.ok(validSurvey(survey));
      const ends = endpoints(c, field.key);
      if (ends) near(Math.hypot(ends[2] - ends[0], ends[3] - ends[1]) * 1000, n);
      for (const a of plan.walls) assert.ok(a.x < a.X && a.z < a.Z);
      for (const door of plan.doors) {
        const [a, b, t] = door.horiz ? ['x', 'X', 'z'] : ['z', 'Z', 'x'];
        near(door[b] - door[a], door.width);
        for (const [p, q] of [
          [a, b],
          [b, a],
        ])
          assert.ok(
            plan.walls.some((run) => run[t] === door[t] && run[q] === door[p]),
            field.key + '=' + n + ' ' + door.id + ' ' + p,
          );
        near(doorMount(door).w, door.width - 0.091);
      }
      for (let i = 0; i < presets.length; i++) {
        const d = withMeasurements(fresh(i), survey);
        assert.deepEqual(d, fresh(i, survey));
        for (const p of d.pieces)
          assert.equal(conflict(p, d), '', field.key + '=' + n + ' preset ' + i + ' ' + p.id);
      }
    }
  for (const kind of ['min', 'max']) {
    const survey = Object.fromEntries(measurements.map((f) => [f.key, f[kind]])),
      plan = planFor({ survey });
    near(plan.roomRects.guest.z + survey.guest / 1000, D);
    for (const { key } of measurements) {
      const ends = endpoints({ survey }, key);
      if (ends) near(Math.hypot(ends[2] - ends[0], ends[3] - ends[1]) * 1000, survey[key]);
    }
  }
});
test('Door leaves, route widths, collisions, line of sight and parking use the measured geometry', () => {
  const base = fresh(0),
    d = withMeasurements(base, {
      hall: 1180,
      frontDoor: 780,
      studyDoor: 695,
      bayWidth: 2850,
      bayLength: 4880,
    });
  const m = mid(doors.find((o) => o.id === 'front'));
  const nose = clearanceMap(base).width(m.x, m.z);
  assert.ok(nose > clearanceMap(d).width(m.x, m.z) + 6);
  assert.ok(navMesh(base).open(3.55, 5.75));
  assert.equal(navMesh(d).open(3.55, 5.75), false);
  const a = { x: 2.22, z: 8.51 },
    b = { x: 2.86, z: 8.51 };
  assert.ok(lineOfSight(a, b));
  assert.ok(!lineOfSight(a, b, d.cfg));
  const spec = doorParts(d.cfg).find((p) => p.id === 'front');
  near(spec.pose(0)[0].w, 0.773);
  const report = (design) => {
    const rig = motionRig('doors', design);
    rig.get('front').target = 1;
    return openingReport(rig, 'front').detail;
  };
  assert.notEqual(report(d), report(base));
  assert.notDeepEqual(parkingReport(accessRig(d), 'passenger'), parkingReport(accessRig(base), 'passenger'));
  const edited = structuredClone(base),
    p = edited.pieces.find((v) => v.id === 'daybed');
  p.edited = true;
  const changed = withMeasurements(edited, { guest: 2250 });
  assert.equal(changed.pieces.find((v) => v.id === p.id).z, p.z);
  assert.notEqual(withMeasurements(base, { guest: 2250 }).pieces.find((v) => v.id === p.id).z, p.z);
});
test('A version can round-trip measurements and weather, never private camera album data', () => {
  const d = withMeasurements(fresh(3), samples),
    spot = { mode: 'plan', room: 'hall', time: 0, weather: 3, plot: false };
  assert.ok(validDesign(d));
  assert.deepEqual(cleanScene({ d, spot: { ...spot, frames: [] }, images: [3] }), {
    d: JSON.parse(JSON.stringify(d)),
    spot,
  });
  assert.equal(cleanScene({ d, spot: { ...spot, weather: 4 } }), null);
  for (const survey of [
    null,
    1,
    false,
    [],
    { note: 'hidden' },
    { constructor: 12 },
    { hall: 1200.1 },
    { hall: 1179 },
    { ceiling: 2910 },
    { frontDoor: '825' },
  ]) {
    const bad = { ...d, cfg: { ...d.cfg, survey } };
    assert.equal(validDesign(bad), false);
    assert.equal(cleanScene({ d: bad }), null);
  }
});
