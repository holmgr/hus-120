import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  solarPosition,
  studyLight,
  daylightHours,
  swedishNow,
  localMinute,
  validLighting,
  clockText,
  orientation,
} from '../../src/rendering/solar.js';
import { validSpot, cleanScene } from '../../src/planner/storage.js';
import { fresh } from '../../src/planner/design.js';
test('Swedish wall clock and both DST transitions work regardless of browser time zone', () => {
  assert.deepEqual(swedishNow(new Date('2026-03-28T23:15:00Z')), { date: '2026-03-29', minute: 15 });
  assert.deepEqual(swedishNow(new Date('2026-03-29T01:15:00Z')), { date: '2026-03-29', minute: 195 });
  assert.equal(solarPosition({ date: '2026-03-29', minute: 116 }).offset, 60);
  assert.deepEqual(localMinute({ date: '2026-03-29', minute: 151 }), { date: '2026-03-29', minute: 211 });
  assert.equal(solarPosition({ date: '2026-10-25', minute: 174 }).offset, 120);
  assert.equal(solarPosition({ date: '2026-10-25', minute: 187 }).offset, 60);
  assert.equal(clockText(7), '00:07');
});
test('Clear-horizon rise, transit, set and elevation agree with published city-scale solstices', () => {
  // timeanddate.com/sun/sweden/linkoping 2026. A uniform, rounded
  // regional location and geometric elevation have a small tolerance.
  for (const [date, start, transit, end, high] of [
    ['2026-06-21', 230, 779, 1328, 55],
    ['2026-12-21', 525, 715, 905, 8.3],
  ]) {
    const { rise, noon, set } = daylightHours(date);
    assert.ok(Math.abs(rise - start) <= 2 && Math.abs(noon - transit) <= 2 && Math.abs(set - end) <= 2);
    const { bearing, elevation, pos } = solarPosition({ date, minute: noon });
    assert.ok(Math.abs(elevation - high) < 0.25 && Math.abs(bearing - 180) < 0.32);
    assert.ok(pos[0] > 0 && Math.abs((Math.atan2(pos[2], pos[0]) * 180) / Math.PI + orientation) < 0.35);
  }
});
test('Terrace is sunward in the morning, driveway in the afternoon and no direct sunlight at night', () => {
  for (const date of ['2026-03-20', '2026-06-21', '2026-09-22', '2026-12-21']) {
    const { rise, noon, set } = daylightHours(date);
    const at = (minute) => studyLight({ date, minute });
    assert.ok(at(rise + 30).pos[2] < 0 && at(set - 30).pos[2] > 0);
    assert.ok(at(noon).power > 0 && at(noon).lights < at(0).lights);
    assert.equal(at(0).power, 0);
    assert.equal(at(0).dark, true);
    assert.equal(at(noon).bare, date.endsWith('12-21') || date.endsWith('03-20'));
    assert.equal(at(noon).harvest, date.endsWith('09-22'));
    assert.equal(at(noon).bloom, date.endsWith('09-22') || date.endsWith('06-21'));
    for (let i = 0; i < 1440; i += 7) {
      const { pos, sky, tint } = at(i);
      assert.ok(Math.abs(Math.hypot(...pos) - 1) < 1e-10);
      assert.ok(sky >= 0 && sky <= 1.00001 && tint.every((x) => x >= 0 && x <= 1));
    }
  }
});
test('A dated study saves in a version without extra client-supplied fields, alongside legacy lighting', () => {
  const spot = { room: 'living', mode: 'plan', time: { date: '2028-02-29', minute: 0, extraField: true } };
  assert.ok(validSpot(spot));
  assert.deepEqual(cleanScene({ d: fresh(), spot }).spot.time, { date: '2028-02-29', minute: 0 });
  for (const value of [0, 1, 2, 3]) assert.ok(validLighting(value));
  for (const time of [
    null,
    4,
    NaN,
    {},
    'morning',
    { date: '2027-02-29', minute: 90 },
    { date: '2027-04-00', minute: 100 },
    { date: '2027-01-03', minute: 1460 },
    { date: '2027-04-01', minute: -1 },
    { date: '2027-01-03', minute: 2.5 },
  ]) {
    assert.equal(validLighting(time), false);
    assert.equal(cleanScene({ d: fresh(), spot: { ...spot, time } }), null);
  }
});
