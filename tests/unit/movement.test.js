import test from 'node:test';
import assert from 'node:assert/strict';
import { changeOption, fresh, conflict } from '../../src/planner/design.js';
import { navMesh } from '../../src/viewer/walk.js';
import {
  part,
  motionRig,
  openingReport,
  separation,
  touches,
  sweep,
  local,
  doorParts,
} from '../../src/planner/movement.js';
import { translate, dist } from '../../src/house/site.js';
import { previewSofa, passage, walkable } from '../../src/planner/passage.js';
import { bikePreview, bikeParts, bikeRig, rackPose } from '../../src/planner/bike-path.js';
import { bootProfile, carPreview, accessRig, parkingReport } from '../../src/planner/car-path.js';

test('Oriented leaves sweep intermediate angles and respect height', () => {
  const base = part(1, 1, 1, 1),
    arm = (t) => [local({ ...base, a: 90 * t }, 0, 0.53, 0.04, 1.04, 0, 0, 0.81)];
  const post = { ...part(1.63, 1.63, 0.18, 0.18, 0, 0.65, 1.8), name: 'Post' };
  assert.ok(!touches(post, arm(0)[0]) && !touches(post, arm(1)[0]));
  const hit = sweep(arm, [post]);
  assert.ok(hit.limit > 0.3 && hit.limit < 0.5);
  assert.equal(hit.stop, 'Post');
  assert.ok(separation(post, arm(hit.limit)[0]) < 0.014);
  assert.equal(sweep(arm, [{ ...post, lo: 0.82 }]).limit, 1);
  assert.equal(separation(arm(1)[0], { ...post, lo: 0.92 }), Infinity);
});

test('All room doors close the path, and opening them releases the threshold', () => {
  const d = fresh(3),
    m = motionRig('doors', d);
  assert.equal(m.all.length, 8);
  const closed = navMesh(d, m.barriers());
  for (const { spec, limit } of m.all) {
    assert.equal(limit, 1, spec.id);
    assert.ok(!closed.open(spec.midX, spec.midZ), spec.id);
    m.request(spec.id, 1, true);
    const open = navMesh(d, m.barriers());
    assert.ok(open.open(spec.midX, spec.midZ), spec.id);
    assert.ok(!/^0 cm/.test(openingReport(m, spec.id).detail));
    m.reset(true);
  }
  const guest = doorParts().find((a) => a.id === 'guest');
  const moved = guest.pose(0.56)[0],
    p = { ...moved, id: 'stool', k: 'pouf', w: 0.125, d: 0.125, r: 'guest' };
  const blocked = motionRig('doors', { ...d, pieces: [...d.pieces, p] });
  blocked.request('guest', 1, true);
  const leaf = blocked.get('guest');
  assert.ok(leaf.value > 0 && leaf.value < 0.56);
  assert.ok(leaf.stop);
  assert.equal(touches(leaf.spec.pose(leaf.value)[0], p), false);
});

test('Kitchen controls move independently, account for other doors and return to rest', () => {
  const d = fresh(3),
    base = structuredClone(d),
    m = motionRig('kitchen', d);
  assert.equal(m.all.length, 25);
  for (const p of m.all) {
    assert.equal(p.limit, 1, p.spec.title);
    m.request(p.spec.id, 0.5);
    assert.ok(m.tick(0.081));
    assert.ok(p.value > 0 && p.value < 0.5);
    assert.equal(m.barriers().length, p.spec.y >= 1.815 ? 0 : 1, p.spec.title);
    m.settle();
    assert.equal(p.value, 0.5);
    m.request(p.spec.id, 1);
    m.settle();
    assert.equal(p.value, 1);
    m.reset(true);
    assert.equal(p.value, 0);
  }
  assert.deepEqual(d, base);
  const drawer = m.get('drawer22'),
    before = openingReport(m, 'drawer22').gap;
  m.request('drawer22', 1, true);
  assert.ok(Math.abs(before - openingReport(m, 'drawer22').gap - drawer.spec.travel) < 0.01);
  const b = drawer.spec.pose(1)[0],
    f = translate(b, 0, b.d * 0.38);
  assert.ok(navMesh(d).open(f.x, f.z));
  assert.ok(!navMesh(d, m.barriers()).open(f.x, f.z));
  assert.match(openingReport(m, 'shelf2').detail, /Projects 0 cm/);
  m.request('shelf1', 1, true);
  m.request('shelf2', 1, true);
  assert.equal(m.get('shelf2').stop, 'Cups');
  assert.ok(m.get('shelf2').value < 1);
  m.request('shelf1', 0, true);
  m.request('shelf2', 1, true);
  assert.equal(m.get('shelf2').value, 1);
});

test('Wardrobes slide on independent tracks, with one exposed bay per pair', () => {
  const m = motionRig('wardrobes', fresh(3));
  assert.equal(m.all.length, 8);
  for (const id of ['bedBay0', 'bedBay2', 'hallBay1']) m.request(id, 1, true);
  m.request('bedBay1', 0.5, true);
  assert.equal(m.get('bedBay0').value, 0);
  assert.equal(m.get('bedBay1').value, 0.5);
  assert.equal(m.get('hallBay1').value, 1);
  assert.equal(m.get('bedBay2').value, 1);
  assert.deepEqual(m.barriers(), []);
  assert.match(openingReport(m, 'bedBay1').detail, /36 cm/);
});

test('A 60 cm route past Björnen stops short once extended, and recovers without the table', () => {
  const d = fresh(3),
    origin = structuredClone(d);
  const cases = [
    [0, false, 85],
    [1, false, 40],
    [2, false, 40],
    [1, true, 130],
  ];
  for (const [pull, omit, expected] of cases) {
    const trial = previewSofa(d, 2, pull, omit);
    assert.equal(trial.issue, '');
    const r = passage(trial.d),
      n = navMesh(trial.d);
    assert.ok(Math.abs(r.cm - expected) <= 2, r.cm + ' cm');
    const path = walkable(r, 60);
    assert.ok(path.length > 1);
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        b = path[i];
      assert.ok(n.direct(a, b));
      for (let f = 0; f <= 100; f++) {
        assert.ok(r.width(a.x + ((b.x - a.x) * f) / 100, a.z + ((b.z - a.z) * f) / 100) >= 59.99);
      }
    }
    assert.equal(dist(path.at(-1), r.points.at(-1)) < 0.003, r.cm >= 60);
  }
  assert.deepEqual(d, origin);
  const sofa = previewSofa(d, 2, 0, false).d;
  const edited = {
    ...sofa,
    pieces: sofa.pieces.map((p) => (p.id === 'coffee' ? { ...p, edited: true } : p)),
  };
  assert.match(previewSofa(edited, 2, 1, false).issue, /overlaps/i);
  assert.equal(previewSofa(edited, 2, 1, true).issue, '');
});

test('All standard bike setups carry clear of the trainer, fan, walls and open doors', () => {
  const base = fresh(3),
    original = structuredClone(base);
  for (const room of [1, 2])
    for (const layout of [0, 1])
      for (const storage of [0, 1]) {
        const d = bikePreview(base, { cycleRoom: room, rideLayout: layout, bikeStorage: storage }),
          rig = bikeRig(d),
          j = rig.journey;
        const label = [room, layout, storage].join('/');
        assert.equal(j.reason, '', label);
        assert.deepEqual(j.pose(0), rackPose(j.p));
        assert.equal(j.pose(1).tilt, 0);
        assert.ok(j.pose(1).x > 2.69 && j.pose(1).x < 3.41 && j.pose(1).z > 8.94);
        assert.ok(j.margin.min > 0.0001, label);
        assert.equal(j.label(1), 'At the entrance');
        for (let i = 0; i <= 420; i++) {
          const t = i / 420,
            f = j.pose(t);
          const blocks = j.legs.find((l) => l.start + l.length >= t * j.total)?.hit ? j.world : j.obstacles;
          for (const b of bikeParts(f)) {
            assert.ok(b.hi <= 2.055 && b.lo >= -0.00001, label);
            for (const z of blocks)
              if (touches(b, z)) assert.fail(label + ' ' + j.label(t) + ' hit ' + z.name + ' at ' + t);
          }
        }
        rig.request('road', 1);
        rig.tick(1.12);
        const mid = rig.get('road').value;
        rig.request('road', 0);
        rig.tick(0.21);
        assert.ok(rig.get('road').value < mid);
        rig.settle();
        assert.equal(rig.get('road').value, 0);
      }
  assert.deepEqual(base, original);
  assert.equal(bikePreview(fresh()).cfg.cycleRoom, 2);
  const blocked = {
    ...base,
    pieces: base.pieces.concat({
      k: 'wardrobe',
      id: 'extra',
      r: 'guest',
      x: 7.54,
      z: 9.78,
      w: 0.467,
      d: 2.17,
      a: 0,
    }),
  };
  const trial = bikeRig(blocked);
  assert.ok(trial.journey.reason);
  assert.notEqual(trial.journey.label(1), 'At the entrance');
});

test('The car distinguishes actual planting from the bay boundary and the midway boot sweep', () => {
  const base = fresh(3),
    old = structuredClone(base);
  const closed = accessRig(base);
  closed.request('boot', 1, true);
  assert.match(closed.get('boot').stop, /potted tree/i);
  assert.ok(closed.get('boot').limit > 0.25 && closed.get('boot').limit < 0.5);
  for (const park of [1, 2]) {
    const d = carPreview(base, park, true),
      rig = accessRig(d);
    assert.equal(
      conflict(
        d.pieces.find((p) => p.id === 'frontBay'),
        d,
      ),
      '',
    );
    for (const p of rig.all) {
      rig.request(p.spec.id, 1, true);
      assert.equal(p.value, 1, p.spec.title);
    }
    assert.ok(rig.barriers().length >= 4);
    const a = parkingReport(rig, 'driver'),
      b = parkingReport(rig, 'passenger');
    assert.equal(a.line, park === 2 ? 'path' : 'side');
    assert.notEqual(a.line, b.line);
    assert.ok(a.now > 0.24 && a.max >= a.now);
    const boot = parkingReport(rig, 'boot');
    assert.equal(boot.line, park === 2 ? 'street' : 'apron');
    assert.ok(boot.max > boot.now + 0.11 && boot.max > 0.285);
    assert.ok(Math.max(...bootProfile(1).map((p) => p.y)) > 1.856);
    rig.reset(true);
    assert.equal(rig.barriers().length, 0);
    for (const id of ['rearRight', 'passenger', 'rearLeft', 'driver', 'boot']) {
      const p = rig.request(id, 1, true);
      assert.equal(p.value, 1, id + ' should open in either order');
    }
  }
  assert.equal(carPreview(changeOption(base, 'park', 0)).cfg.park, 1);
  assert.deepEqual(base, old);
});
