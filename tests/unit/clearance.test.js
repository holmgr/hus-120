import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clearanceMap, silhouettes } from '../../src/planner/clearance.js';
import { fresh, changeOption } from '../../src/planner/design.js';
import { mid, doors, dist, translate, onPlot } from '../../src/house/site.js';
import { cleanScene } from '../../src/planner/storage.js';

test('Route starts at the entrance and is traversable at its reported width', () => {
  const d = fresh(),
    map = clearanceMap(d);
  assert.equal(map, clearanceMap(d));
  const entry = mid(doors.find((o) => o.id === 'front'));
  for (const [x, z, lo, hi] of [
    [3.3, 6.1, 83, 92],
    [1.84, 8.17, 78, 87],
    [2, 4.15, 61, 72],
    [1.5, 6.3, 78, 87],
    [6.68, 6.5, 51, 59],
    [6.92, -2, 83, 92],
  ]) {
    const target = { x, z },
      route = map.route(target);
    assert.ok(route.width >= lo && route.width <= hi, JSON.stringify({ target, width: route.width }));
    assert.ok(dist(route.goal, target) < 0.274);
    assert.ok(dist(route.path.at(-1), entry) < 0.02);
    assert.equal(route.width, map.width(route.limit.x, route.limit.z));
    for (let i = 1; i < route.path.length; i++) {
      const a = route.path[i - 1],
        b = route.path[i],
        n = Math.ceil(dist(a, b) / 0.011);
      for (let j = 0; j <= n; j++) {
        const f = j / n;
        assert.ok(map.width(a.x + (b.x - a.x) * f, a.z + (b.z - a.z) * f) >= route.width - 4);
      }
    }
  }
});

test('Plot, fixed objects, parked car and closed-off floor', () => {
  const d = fresh(),
    map = clearanceMap(d);
  assert.equal(map.band(3.2, 6.4), 3);
  assert.equal(map.band(2, 4.15), 2);
  assert.equal(map.band(0.16, 1.22), 0);
  assert.equal(map.width(6, 14), 0);
  assert.ok(map.route({ x: 9.55, z: 9.55 }).reason);
  assert.ok(map.route({ x: 9.55, z: 9.55 }, true).width > 0);
  assert.equal(map.width(11, 16), 0);
  assert.equal(onPlot(11, 16), false);
  assert.ok(map.route({ x: 11, z: 16 }, true).reason);
  assert.ok(map.route({ x: 8.2, z: 2 }).reason);
  const closed = {
    ...d,
    pieces: [...d.pieces, { id: 'wall', k: 'sideboard', x: 2.25, z: 8.14, a: 90, w: 0.993, d: 0.29 }],
  };
  const result = clearanceMap(closed).route({ x: 1.75, z: 8.17 });
  assert.match(result.reason, /No continuous route/);
});

test('Rotated furniture, rugs, actual chairs and independent Sweef pull-outs affect usable space', () => {
  const d = fresh(),
    find = (k) => d.pieces.find((p) => p.k === k);
  assert.equal(silhouettes(find('rug')).length, 0);
  assert.equal(silhouettes(find('round')).length, 5);
  assert.equal(silhouettes(find('pair')).length, 3);
  assert.equal(silhouettes(find('sofa')).length, 2);
  const gor = changeOption(d, 'sofaModel', 1),
    check = { x: 6.7, z: 7.88 };
  const before = clearanceMap(gor).route(check).width;
  for (let i = 1; i <= 4; i++) {
    const after = changeOption(gor, 'sofaPull', i),
      map = clearanceMap(after);
    const p = after.pieces.find((p) => p.id === 'sofa');
    assert.equal(map.width(6.68, 5.97) === 0, i !== 2);
    assert.equal(map.width(6.68, 7.06) === 0, i !== 1);
    if (i > 1) assert.ok(map.route(check).width < before - 10);
    for (const angle of [0, 37, 90, 178, 270]) {
      const moved = { ...p, a: angle };
      const [, part] = silhouettes(moved);
      const expected = translate(moved, i === 1 ? -0.5225 : i === 2 ? 0.5225 : 0, 0.825);
      assert.ok(dist(part, expected) < 1e-6 && part.a === angle);
    }
  }
});
test('Saved clearance view keeps only the plot scope and point, recalculating the route against the design', () => {
  const d = fresh(),
    spot = {
      mode: 'plan',
      room: 'deck',
      plot: true,
      clearance: true,
      probe: { x: 6.92, z: -2, extra: true },
      time: 0,
    };
  const cleaned = cleanScene({ d, spot });
  assert.deepEqual(cleaned.spot, { ...spot, probe: { x: 6.92, z: -2 } });
  assert.equal(cleanScene({ d, spot: { ...spot, probe: { x: 11, z: 16 } } }), null);
  assert.equal(cleanScene({ d, spot: { ...spot, probe: { x: NaN, z: 1 } } }), null);
  assert.equal(cleanScene({ d, spot: { ...spot, clearance: false } }).spot.probe, undefined);
});
