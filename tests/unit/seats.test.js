import assert from 'node:assert/strict';
import test from 'node:test';
import { fresh, changeOption } from '../../src/planner/design.js';
import { seatViews, resolveSeat, relativeView } from '../../src/planner/seats.js';
import { translate, dist } from '../../src/house/site.js';
import { cleanScene } from '../../src/planner/storage.js';
test('Eye positions are attached to the chairs, both desks and every sofa cushion', () => {
  const design = fresh(),
    all = seatViews(design);
  assert.equal(new Set(all.map((a) => a.id)).size, all.length);
  assert.equal(all.filter((a) => a.piece === 'sofa').length, 3);
  assert.equal(all.filter((a) => a.piece === 'dinner').length, 4);
  assert.equal(all.filter((a) => a.piece === 'outTable').length, 6);
  assert.equal(all.filter((a) => a.piece === 'mainBed').length, 2);
  const a = resolveSeat(design, 'sofa.centre'),
    tv = a.screen;
  assert.ok(tv.distance > 3.01 && tv.distance < 3.04 && tv.degrees > 25 && tv.degrees < 26);
  assert.ok(Math.abs(Math.cos(a.yaw)) < 0.0001 && Math.sin(a.yaw) < 0);
  assert.equal(resolveSeat(design, 'mainDesk.desk1').screen.label, 'Laptop');
  assert.equal(resolveSeat(design, 'mainDesk.desk0').screen.label, 'Monitor');
  assert.equal(resolveSeat(changeOption(design, 'desks', 2), 'secondDesk.desk0').room, 'guest');
});
test('Changes in rotation, size, pull-outs and layout preserve a relative look, removing a seat invalidates its ID', () => {
  const d = fresh(),
    a = resolveSeat(d, 'sofa.centre'),
    d2 = changeOption(d, 'sofaModel', 1),
    b = resolveSeat(d2, a.id, true);
  assert.equal(resolveSeat(d2, a.id), null);
  assert.equal(b.id, 'sofa.left');
  const pose = resolveSeat(changeOption(d2, 'sofaPull', 1), 'sofa.left');
  assert.ok(pose.eye < b.eye);
  const next = changeOption(d2, 'seating', 1);
  const couch = next.pieces.find((p) => p.id === 'sofa');
  const c = resolveSeat(next, b.id);
  const after = relativeView(a, c, { yaw: a.yaw + 0.1, pitch: -0.4 });
  assert.ok(Math.abs(after.yaw - c.yaw - 0.1) < 1e-8);
  assert.equal(after.pitch, -0.4);
  assert.ok(dist(after, couch) < couch.w / 2);
  next.pieces = next.pieces.filter((p) => p.id !== 'sofa');
  assert.equal(resolveSeat(next, b.id, true), null);
});
test('Seat and date survive shared scene filtering, invented seats and rooms are rejected', () => {
  const d = fresh(),
    a = resolveSeat(d, 'mainBed.left');
  const spot = {
    room: 'bed',
    mode: 'walk',
    time: { date: '2027-01-21', minute: 721 },
    view: {
      body: { ...a },
      orbit: { x: 1, y: 2, z: 5, heading: 1, tilt: 0.5, scale: 1 },
      eye: a.eye,
      standingEye: 1.55,
      seat: a.id,
      fov: 66,
      photo: true,
    },
  };
  const clean = cleanScene({ d, spot });
  assert.equal(clean.spot.view.seat, a.id);
  assert.equal(clean.spot.view.standingEye, 1.55);
  assert.deepEqual(clean.spot.time, spot.time);
  assert.equal(cleanScene({ d, spot: { ...spot, room: 'hall' } }), null);
  assert.equal(cleanScene({ d, spot: { ...spot, view: { ...spot.view, seat: 'fake.left' } } }), null);
});
test('A custom seat places the eye in its own local frame', () => {
  const d = fresh(),
    p = { id: 'extra', r: 'living', k: 'chair', x: 6.12, z: 5.34, a: 217, w: 0.85, d: 0.82, added: true };
  d.pieces.push(p);
  assert.ok(dist(translate(p, 0, -0.014), resolveSeat(d, 'extra.centre')) < 1e-8);
});
