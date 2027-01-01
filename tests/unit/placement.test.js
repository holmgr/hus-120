import test from 'node:test';
import assert from 'node:assert/strict';
import { productView, navMesh, lineOfSight } from '../../src/viewer/walk.js';
import {
  fresh,
  adjusted,
  shapeParts,
  validDesign,
  conflict,
  changeOption,
  sameDesign,
} from '../../src/planner/design.js';
import { seatViews, diningLayout } from '../../src/planner/seats.js';
import { cleanScene } from '../../src/planner/storage.js';
import { pickable } from '../../src/planner/editor.js';
import { placeProduct, targets } from '../../src/planner/placement.js';
import { lines } from '../../src/planner/budget.js';

const item = (d, id) => d.pieces.find((v) => v.id === id);
const clear = (d) => {
  assert.ok(validDesign(d));
  assert.deepEqual(
    d.pieces.filter((v) => conflict(v, d)).map((p) => p.id),
    [],
  );
  assert.ok(sameDesign(d, cleanScene({ d }).d));
};
test('Swap a living sofa in place and preserve pull-out controls and variant pricing', () => {
  let original = fresh(3);
  assert.equal(targets(original, 'gorillan', 'living')[0].id, 'sofa');
  const { d, id } = placeProduct(original, 'gorillan', 1, 'living', 'sofa');
  assert.equal(item(d, id).k, 'gorillan');
  assert.equal(d.cfg.upholstery, 3);
  assert.equal(lines(d).find((a) => a.id === 'p:sofa').variant, 1);
  const extended = changeOption(d, 'sofaPull', 3);
  assert.equal(item(extended, id).pull, 3);
  assert.equal(item(original, id).k, 'sofa');
  clear(extended);
  const next = placeProduct(d, 'bjornen', 1, 'living', 'sofa').d;
  assert.equal(next.cfg.upholstery, 2);
  assert.equal(lines(next).find((a) => a.id === 'p:sofa').unit, 13750);
  clear(next);
});
test('Panel changes affect just the chosen feature wall, with a working finish switch in every available room', () => {
  for (const [room, key] of Object.entries({
    living: 'tv',
    bed: 'head',
    hall: 'hallPanel',
    study: 'studyWall',
    guest: 'guestPanel',
  })) {
    const a = fresh(3),
      { d } = placeProduct(a, 'wallSmoke', 0, room);
    assert.ok(lines(d).some((r) => r.id === 'w:' + room && r.sku === 'wallSmoke'));
    assert.equal(d.pieces.length, a.pieces.length);
    assert.notEqual(d.cfg[key], a.cfg[key]);
    clear(d);
  }
  assert.throws(() => placeProduct(fresh(3), 'wallOak', 0, 'bath'));
});
test('String footprint, colour, shelf quantity and floor lamp follow active controls', () => {
  const a = fresh(3),
    b = placeProduct(a, 'string78', 1, 'living', 'books').d;
  assert.equal(item(b, 'books').w, 0.81);
  assert.equal(b.cfg.shelfFinish, 1);
  assert.equal(lines(b).find((r) => r.id === 'p:books').unit, 6135);
  const { d, id } = placeProduct(b, 'sinnerlig', 0, 'study', '');
  assert.ok(id !== 'lamp');
  assert.equal(item(d, id).r, 'study');
  assert.equal(lines(d).find((r) => r.id === 'p:' + id).state, 'maybe');
  clear(d);
});
test('Exact branded sizes remain fixed through editing, shared saves and switching back to a measured bed', () => {
  for (const [sku, room, id, w, depth] of [
    ['malm', 'bed', 'mainBed', 1.96, 2.09],
    ['mittzon', 'study', 'mainDesk', 1.4, 1.3],
    ['linnmon', 'study', 'mainDesk', 1, 1.1],
    ['lagkapten', 'study', 'mainDesk', 1.2, 1.1],
    ['palChair', 'deck', 'gardenSeat', 0.63, 0.66],
    ['palDining', 'deck', 'outTable', 1.7, 2.14],
    ['ficus', 'living', 'ficus', 0.4, 0.4],
    ['stockholm', 'living', 'coffee', 0.97, 0.97],
    ['stoense', 'living', 'loungeMat', 3, 2],
  ]) {
    const original = fresh(3);
    const { d } = placeProduct(original, sku, 0, room, id);
    const p = item(d, id);
    assert.equal(p.w, w);
    assert.equal(p.d, depth);
    assert.equal(p.sku, sku);
    assert.equal(pickable(p), false);
    clear(d);
    assert.equal(item(cleanScene({ d }).d, id).sku, sku);
    if (id === 'outTable') {
      assert.equal(diningLayout(p).seats.length, 4);
      assert.equal(seatViews(d).filter((v) => v.piece === id).length, 4);
    }
    if (id === 'mainBed') {
      const small = changeOption(d, 'bedWidth', 0);
      assert.equal(item(small, id).sku, undefined);
      clear(small);
    }
    const invalid = structuredClone(d);
    item(invalid, id).sku = 'malm_lookalike';
    assert.equal(validDesign(invalid), false);
  }
});
test('A placement with no space leaves the existing work and training layout intact', () => {
  const a = fresh(3),
    before = JSON.stringify(a);
  assert.throws(() => placeProduct(a, 'gorXL', 0, 'guest', ''));
  assert.throws(() => placeProduct(a, 'palDining', 0, 'living', 'sofa'));
  assert.throws(() => placeProduct(a, 'restore', 0, 'living', ''));
  assert.equal(JSON.stringify(a), before);
});

test('A replacement branded office desk is a custom layout', () => {
  const { d } = placeProduct(fresh(3), 'mittzon', 0, 'study', 'mainDesk');
  assert.equal(adjusted(d, 'bikeOffice'), true);
  assert.equal(adjusted(changeOption(d, 'bikeOffice', 0), 'bikeOffice'), false);
});
test('Placed furniture gets a sightline from a walkable position, including the terrace sunbed and bench', () => {
  for (const [sku, room, swap] of [
    ['nammaro', 'deck'],
    ['gardenBench', 'deck'],
    ['gardenBench', 'front'],
    ['mittzon', 'study', 'mainDesk'],
    ['stringDouble', 'living', 'books'],
    ['palDining', 'deck', 'outTable'],
    ['malm', 'bed', 'mainBed'],
  ]) {
    const { d, id } = placeProduct(fresh(3), sku, 0, room, swap);
    const p = item(d, id),
      nav = navMesh(d);
    const camera = productView(d, p, nav, 1.42);
    assert.ok(camera && nav.open(camera.x, camera.z), sku + ' point');
    assert.ok(lineOfSight(camera, p, d.cfg), sku + ' visible');
    assert.ok(Math.abs(Math.atan2(p.x - camera.x, camera.z - p.z) - camera.yaw) < 1e-6);
    assert.ok(camera.pitch < 0 && camera.pitch > -1.2);
  }
});

test('The terrace puts new seating in an open bay before squeezing it behind the dining chairs', () => {
  for (const sku of ['nammaro', 'gardenBench', 'palChair']) {
    const { d, id } = placeProduct(fresh(3), sku, 0, 'deck');
    const p = item(d, id),
      [box] = shapeParts(p);
    assert.ok(
      box.x > 6.36 && box.X <= 9.92 && box.z >= -3.33 && box.Z <= -0.334,
      sku + ' in the open part of the deck',
    );
    assert.ok(box.x > 7.72 || box.Z < -1.975, sku + ' clear approach to the terrace door');
    const pos = productView(d, p, navMesh(d), 1.42);
    assert.ok(pos.z < -0.6, sku + ' clear of the wall');
    clear(d);
  }
});
