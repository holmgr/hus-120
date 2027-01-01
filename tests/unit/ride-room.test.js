import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  changeOption,
  fresh,
  rideFit,
  roomVersion,
  resetRoom,
  validDesign,
  conflict,
  designChanges,
  sameDesign,
  rideDefaults,
} from '../../src/planner/design.js';
import { roomAt, rooms, translate, dist } from '../../src/house/site.js';
import { roomName, cyclingRoom, officeRoom } from '../../src/planner/ride-room.js';
import { withDesignDefaults, importCopy, cleanScene } from '../../src/planner/storage.js';
import { navMesh } from '../../src/viewer/walk.js';
import { resolveSeat } from '../../src/planner/seats.js';
import { linework } from '../../src/planner/drawing.js';
import { applyExample, examples } from '../../src/sofas/sofa-examples.js';
import { pickable } from '../../src/planner/editor.js';
const get = (d, id) => d.pieces.find((v) => v.id === id);
const withOptions = (d, options) => Object.entries(options).reduce((d, kv) => changeOption(d, ...kv), d);
const check = (d) => {
  assert.ok(validDesign(d));
  assert.equal(new Set(d.pieces.map((p) => p.id)).size, d.pieces.length);
  for (const p of d.pieces) assert.equal(conflict(p, d), '', p.id + ' ' + p.k);
};
test('Both office assignments and all bike layouts fit, including a path from the hall to the saddle', () => {
  for (const cycleRoom of [1, 2])
    for (const rideLayout of [0, 1])
      for (const bikeOffice of [0, 1, 2])
        for (const bikeStorage of [0, 1])
          for (const rideFan of [0, 1]) {
            const d = withOptions(fresh(), { cycleRoom, rideLayout, bikeOffice, bikeStorage, rideFan });
            check(d);
            const ride = get(d, 'ride'),
              road = get(d, 'road'),
              desk = get(d, 'mainDesk');
            assert.equal(ride.r, cyclingRoom(d.cfg));
            assert.equal(road.r, ride.r);
            assert.equal(desk.r, officeRoom(d.cfg));
            assert.equal(roomName(ride.r, d.cfg), 'Cycling room');
            assert.equal(roomName(desk.r, d.cfg), 'Office');
            assert.equal(road.k, bikeStorage ? 'bikeRack' : 'aeroad');
            assert.equal(desk.k, bikeOffice === 2 ? 'desk' : 'pair');
            assert.equal(!!get(d, 'fan'), !!rideFan);
            assert.equal(rideFit(ride, d), '');
            assert.equal(d.pieces.filter((p) => ['desk', 'pair'].includes(p.k)).length, 1);
            assert.ok(!get(d, 'daybed') && !get(d, 'guestSofa'));
            const nav = navMesh(d),
              hall = nav.station('hall');
            for (const r of [ride.r, desk.r])
              for (const i of rooms[r].views.keys()) {
                const end = nav.station(r, i);
                assert.equal(roomAt(end.x, end.z), r);
                assert.ok(nav.open(end.x, end.z) && nav.route(hall, end).length, r + ' ' + i);
              }
            const sides = [-0.545, 0.545].map((x) => translate(ride, x, -0.15));
            assert.ok(sides.some((pt) => nav.open(pt.x, pt.z) && nav.route(hall, pt).length));
            for (const p of [ride, road]) assert.equal(pickable(p), false);
          }
});
test('The tablet faces the rider and the saved viewpoint follows the bike', () => {
  for (const cycleRoom of [1, 2])
    for (const rideLayout of [0, 1]) {
      let d = withOptions(fresh(), { cycleRoom, rideLayout }),
        a = resolveSeat(d, 'ride.saddle');
      assert.equal(a.room, cyclingRoom(d.cfg));
      assert.equal(a.screen.label, 'iPad');
      assert.ok(a.screen.distance > 0.61 && a.screen.distance < 0.72);
      assert.ok(a.screen.degrees > 18 && a.screen.degrees < 26);
      assert.ok(Math.abs(a.screen.turn) < 0.01 && Math.abs(a.pitch - a.screen.pitch) < 0.05);
      const spot = {
        room: a.room,
        mode: 'walk',
        time: 1,
        view: {
          seat: a.id,
          eye: a.eye,
          standingEye: 1.42,
          body: a,
          fov: 66,
          orbit: { x: 4, y: 0, z: 6, heading: 1, tilt: 0.5, scale: 1 },
        },
      };
      const scene = cleanScene({ d, spot });
      assert.equal(scene.spot.view.seat, a.id);
      assert.deepEqual(scene.d, d);
      assert.equal(cleanScene({ d, spot: { ...spot, room: officeRoom(d.cfg) } }), null);
      d = changeOption(d, 'ridePad', 0);
      assert.equal(resolveSeat(d, a.id).screen, undefined);
      assert.equal(get(d, 'ride').x, get(scene.d, 'ride').x);
    }
});
test('The riding envelope is distinct from the chassis and follows edits, including the fan', () => {
  const d = changeOption(fresh(), 'cycleRoom', 1);
  const p = get(d, 'ride');
  assert.match(linework(d, { labels: true }), /data-zone="ride"/);
  assert.match(linework(d, { labels: true }), />Office</);
  assert.doesNotMatch(linework(d, { mini: true }), /data-zone/);
  const moved = { ...p, x: 0.44, edited: true };
  assert.equal(conflict(moved, d), '');
  assert.ok(rideFit(moved, d));
  const next = changeOption(d, 'rideFan', 0);
  next.pieces = next.pieces.map((v) => (v.id === p.id ? moved : v));
  const fan = get(changeOption(next, 'rideFan', 1), 'fan');
  assert.ok(dist(fan, translate(moved, 0, 0.898)) < 0.001);
  assert.deepEqual(get(changeOption(next, 'bikeStorage', 0), 'ride'), moved);
  assert.deepEqual(get(resetRoom(next, 'study'), 'ride'), p);
});
test('One room comparison carries the pair of small rooms without changing the living room', () => {
  const a = withOptions(fresh(2), { shelving: 1, readingLight: 1, guestUse: 3, guestPull: 4 });
  const b = withOptions(fresh(3), { cycleRoom: 1, rideLayout: 0, bikeStorage: 0, bikeOffice: 2 });
  const merged = roomVersion(a, b, 'guest');
  check(merged);
  assert.deepEqual(get(merged, 'ride'), get(b, 'ride'));
  assert.deepEqual(get(merged, 'books'), get(a, 'books'));
  assert.ok(designChanges(a, merged).some((g) => g.changes.some((v) => v[0] === 'Cycling room')));
  const back = withOptions(a, { cycleRoom: 2 });
  assert.equal(get(back, 'guestSofa'), undefined);
  assert.ok(sameDesign(a, changeOption(back, 'cycleRoom', 0)));
  const ex = examples.find((v) => v.room === 'guest' && v.pull === 4);
  const guest = applyExample(ex, b);
  assert.equal(guest.cfg.cycleRoom, 0);
  assert.equal(get(guest, 'guestSofa').pull, 4);
  assert.ok(!get(guest, 'ride'));
  check(guest);
});
test('Shelf bays and the tripod base work beside every size and pull-out sofa', () => {
  for (const ex of examples.filter((v) => v.room === 'living')) {
    for (const shelfWidth of [0, 1, 2]) {
      const d = withOptions(applyExample(ex), { shelfWidth });
      check(d);
      const lamp = get(d, 'lamp'),
        books = get(d, 'books');
      assert.equal(lamp.k, 'sinnerlig');
      assert.equal(lamp.w, 0.52);
      assert.equal(lamp.d, 0.52);
      assert.equal(books.k, 'stringshelf');
      assert.equal(books.w, [0.61, 0.81, 1.2][shelfWidth]);
      assert.equal(books.d, 0.3);
      assert.ok(!pickable(books) && !pickable(lamp));
      const pale = changeOption(d, 'shelfFinish', 3);
      assert.deepEqual(pale.pieces, d.pieces);
      const bare = withOptions(d, { shelving: 2, readingLight: 2 });
      assert.ok(!get(bare, 'books') && !get(bare, 'lamp'));
      assert.deepEqual(get(bare, 'sofa'), get(d, 'sofa'));
    }
  }
});
test('Earlier shared and local copies retain the bookcase, fabric lamp and guest room', () => {
  const d = withOptions(fresh(), { shelving: 1, readingLight: 1, shelfWidth: 1 });
  const old = structuredClone(d);
  for (const k of [...Object.keys(rideDefaults), 'shelving', 'readingLight', 'shelfWidth', 'shelfFinish'])
    delete old.cfg[k];
  assert.deepEqual(withDesignDefaults(old), d);
  assert.deepEqual(cleanScene({ d: old }).d, d);
  assert.equal(old.cfg.shelving, undefined);
  const [copy] = importCopy(
    '<script type="application/json" id="seed">' + JSON.stringify({ d: old, versions: [] }) + '</script>',
  );
  assert.ok(get(copy.d, 'daybed'));
  assert.equal(get(copy.d, 'books').k, 'bookcase');
  assert.equal(get(copy.d, 'lamp').k, 'floorlamp');
  const current = withOptions(copy.d, { shelving: 0, readingLight: 0, cycleRoom: 2 });
  assert.equal(get(current, 'books').k, 'stringshelf');
  assert.ok(get(current, 'ride'));
  assert.equal(get(copy.d, 'books').k, 'bookcase');
  assert.equal(current.cfg.shelfWidth, 1);
});
