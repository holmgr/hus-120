import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh, changeOption, withMeasurements } from '../../src/planner/design.js';
import { addLine, setLimit } from '../../src/planner/budget.js';
import { studies, interiorStudies } from '../../src/viewer/frames.js';
import { sceneSignature, proofSignature, nextAngle, trimCache } from '../../src/ui/preview-cache.js';

test('Budget edits and field order do not invalidate renders or leak private shopping data', () => {
  const d = fresh(3),
    scene = sceneSignature(d);
  const a = addLine(setLimit(d, 30000), {
    id: 'm:one',
    room: 'living',
    label: 'Private quote',
    unit: 1329,
    state: 'buy',
  });
  assert.equal(sceneSignature(a), scene);
  assert.equal(sceneSignature({ ...d, cfg: Object.fromEntries(Object.entries(d.cfg).reverse()) }), scene);
  assert.equal(sceneSignature(a).includes('Private'), false);
  for (const other of [
    changeOption(d, 'floorTone', 2),
    withMeasurements(d, { hall: 1190 }),
    changeOption(d, 'shelfFinish', 2),
    { ...d, pieces: d.pieces.map((p, i) => (i ? p : { ...p, a: p.a + 1 })) },
    { ...d, pieces: d.pieces.map((p, i) => (i ? p : { ...p, sku: 'mittzon' })) },
  ])
    assert.notEqual(sceneSignature(other), scene);
});
test('Proof keys follow weather, lighting, aspect, crop and finish, independent of title', () => {
  const f = studies[0],
    key = proofSignature(f, false);
  assert.equal(
    key,
    proofSignature({ ...f, title: 'Rename', time: { minute: f.time.minute, date: f.time.date } }, false),
  );
  assert.notEqual(key, proofSignature(f, true));
  for (const prop of [
    { weather: 3 },
    { grade: [0.25, 0] },
    { x: f.x + 0.02 },
    { time: 2 },
    { shift: -0.01 },
    { ratio: 2 },
    { reference: false },
    { mode: 'doll' },
  ])
    assert.notEqual(key, proofSignature({ ...f, ...prop }, false));
});
test('Visible room frames take precedence, followed by the current room and remaining frames', () => {
  const rows = interiorStudies(fresh(3));
  assert.equal(nextAngle(rows, new Set([3, 4, 5]), 'study'), rows[4]);
  assert.equal(nextAngle(rows, new Set([3, 4, 5]), 'living'), rows[3]);
  assert.equal(
    nextAngle(rows, new Set([3, 4, 5]), 'living', (f) => rows.indexOf(f) < 5),
    rows[5],
  );
  assert.equal(nextAngle(rows, new Set(), 'bath'), rows[7]);
  assert.equal(
    nextAngle(rows, new Set(), 'bath', () => true),
    undefined,
  );
});
test('Cache replacement keeps the most recently viewed previews within both limits', () => {
  const index = [
    { id: 'a', at: 10, size: 130 },
    { id: 'b', at: 5, size: 220 },
    { id: 'c', at: 12, size: 131 },
    { id: 'd', at: 9, size: 3 },
  ];
  assert.deepEqual(trimCache(index, 2, 500), ['d', 'b']);
  assert.deepEqual(trimCache(index, 4, 264), ['b']);
  assert.deepEqual(trimCache(index, 4, 500), []);
});
