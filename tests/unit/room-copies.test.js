import test from 'node:test';
import assert from 'node:assert/strict';
import {
  fresh,
  changeOption,
  withMeasurements,
  sameDesign,
  validDesign,
  makePiece,
} from '../../src/planner/design.js';
import { captureRoom, restoreRoom, roomRecords } from '../../src/planner/room-copies.js';
import { setLimit, addLine, updateLine, spending } from '../../src/planner/budget.js';
import { placeProduct } from '../../src/planner/placement.js';

test('A living room copy keeps the sofa pose, the shelf finish and the budget without taking unrelated notes or prices', () => {
  let source = placeProduct(fresh(3), 'gorillan', 1, 'living', 'sofa').d;
  source = changeOption(changeOption(source, 'sofaPull', 3), 'shelfFinish', 1);
  source = updateLine(source, 'p:sofa', { state: 'buy', unit: 23400 });
  source = addLine(source, {
    id: 'm:wall',
    room: 'bed',
    label: 'Private bedroom quote',
    unit: 4401,
    state: 'buy',
  });
  const copy = captureRoom(source, 'living', '  Room for visitors  ');
  assert.equal(copy.name, 'Room for visitors');
  assert.equal(JSON.stringify(copy).includes('Private bedroom'), false);
  assert.ok(copy.pieces.every((p) => p.r === 'living'));
  const dest = setLimit(changeOption(fresh(3), 'floorTone', 1), 40000);
  const a = restoreRoom(dest, copy);
  assert.equal(a.cfg.floorTone, 1);
  assert.equal(a.pieces.find((v) => v.id === 'sofa').pull, 3);
  assert.equal(a.cfg.shelfFinish, 1);
  assert.equal(spending(a).buy, 23400);
  assert.equal(spending(a).left, 16600);
  assert.equal(spending(dest).buy, 0);
  assert.equal(restoreRoom(dest, copy).cfg.sofaModel, 1);
});
test('Both desk and bike arrangements travel together without overwriting a third bedroom', () => {
  const source = changeOption(fresh(3), 'cycleRoom', 1);
  const d = withMeasurements(fresh(3), { study: 2360, guest: 2220 });
  const copy = captureRoom(source, 'guest', 'Other office');
  const moved = restoreRoom(d, copy);
  assert.equal(moved.cfg.cycleRoom, 1);
  assert.deepEqual(moved.cfg.survey, d.cfg.survey);
  assert.equal(moved.pieces.find((p) => p.id === 'mainDesk').r, 'guest');
  assert.equal(moved.pieces.find((p) => p.id === 'ride').r, 'study');
  assert.deepEqual(
    moved.pieces.find((p) => p.id === 'mainBed'),
    d.pieces.find((p) => p.id === 'mainBed'),
  );
  assert.ok(validDesign(moved));
});
test('Room copies reject unknown furniture and refuse to overwrite a layout when the fit changed', () => {
  const d = fresh(3),
    copy = captureRoom(d, 'living', 'First');
  assert.equal(roomRecords('garbage').length, 0);
  assert.equal(
    roomRecords(
      JSON.stringify([
        copy,
        null,
        { ...copy, room: 'constructor' },
        { ...copy, pieces: [{ id: 'a', k: 'invalid' }] },
      ]),
    ).length,
    1,
  );
  const other = changeOption(d, 'seating', 1);
  const blocker = makePiece('pouf', 'extraK', 7.605, 6.83, 0, 0.42, 0.42, { r: 'kitchen', added: true });
  const next = { ...other, pieces: other.pieces.concat(blocker) };
  assert.throws(() => restoreRoom(next, copy), /overlap|space|fit/);
  assert.ok(sameDesign(restoreRoom(d, copy), d));
});

test('Named copies include only that room’s lights and still read copies made before blinds existed', async () => {
  const { adjustLamp } = await import('../../src/planner/lighting.js');
  const a = fresh(3);
  const b = adjustLamp(
    adjustLamp(changeOption(a, 'livingBlind', 2), 'reader', [52, 2200, true]),
    'bedCeiling',
    [27, 3000, true],
  );
  const copy = captureRoom(b, 'living', 'Reading');
  assert.deepEqual(copy.cfg.lighting, { reader: [52, 2200, true] });
  const restored = restoreRoom(a, copy);
  assert.deepEqual(restored.cfg.lighting, copy.cfg.lighting);
  assert.equal(restored.cfg.livingBlind, 2);
  const legacy = captureRoom(a, 'living', 'Old favourite');
  delete legacy.cfg.livingBlind;
  assert.equal(roomRecords(JSON.stringify([legacy])).length, 1);
  assert.equal(restoreRoom(b, legacy).cfg.livingBlind, 0);
  assert.equal(restoreRoom(b, legacy).cfg.lighting.reader, undefined);
  assert.deepEqual(restoreRoom(b, legacy).cfg.lighting.bedCeiling, b.cfg.lighting.bedCeiling);
  const invalid = structuredClone(copy);
  invalid.cfg.lighting = { porch: [19, 2200, true] };
  assert.equal(roomRecords(JSON.stringify([invalid])).length, 0);
});
