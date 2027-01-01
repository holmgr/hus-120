import test from 'node:test';
import assert from 'node:assert/strict';
import {
  fresh,
  changeOption,
  resetRoom,
  roomVersion,
  validDesign,
  sameDesign,
  designChanges,
} from '../../src/planner/design.js';
import { cleanScene } from '../../src/planner/storage.js';
import { sceneSignature } from '../../src/ui/preview-cache.js';
import {
  units,
  settings,
  adjustLamp,
  lightScene,
  lampKey,
  spectrum,
  validLighting,
} from '../../src/planner/lighting.js';

test('The two desk lamps, reading lights, 11 spots and terrace fittings are separate switches', () => {
  const base = fresh(),
    items = units(base);
  assert.equal(items.filter((l) => l.slot < 11).length, 11);
  assert.equal(items.filter((l) => l.id.startsWith('desk.')).length, 2);
  assert.equal(items.length, new Set(items.map((l) => l.slot)).size);
  assert.equal(items.length, new Set(items.map((l) => l.id)).size);
  assert.ok(items.some((l) => l.id === 'reader' && l.name.includes('SINNERLIG')));
  for (const id of [
    'headL',
    'headR',
    'pendant',
    'gardenDoor',
    'shed',
    'porch',
    'kitchen5',
    'bathMirror',
    'wcMirror',
  ])
    assert.ok(
      items.some((l) => l.id === id),
      id,
    );
  const c = changeOption(base, 'readingLight', 2);
  assert.ok(!units(c).some((l) => l.id === 'reader'));
  assert.ok(!units(changeOption(base, 'lights', 0)).some((l) => l.id === 'string'));
  assert.ok(units(changeOption(base, 'lights', 1)).some((l) => l.id === 'string'));
});

test('Individual dimming and warmth follow the design, independent of the clock', () => {
  const a = fresh(),
    lamp = units(a).find((l) => l.id === 'reader');
  assert.ok(settings(a, lamp, 1.17).level > settings(a, lamp, 0.057).level);
  const b = adjustLamp(a, 'reader', [43, 2200, true]);
  const c = adjustLamp(b, 'reader', [43, 2200, false]);
  assert.ok(validDesign(b) && validDesign(c));
  assert.equal(b.pieces, a.pieces);
  assert.deepEqual(settings(b, lamp, 0.057), settings(b, lamp, 1.17));
  assert.equal(settings(c, lamp, 1.17).level, 43);
  assert.equal(settings(c, lamp, 1.17).on, false);
  assert.ok(!sameDesign(a, b) && !sameDesign(b, c));
  assert.notEqual(sceneSignature(a), sceneSignature(b));
  assert.deepEqual(adjustLamp(c, 'reader', null), a);
  const warm = spectrum(2200),
    cool = spectrum(4000);
  assert.ok(warm[0] / warm[2] > cool[0] / cool[2]);
  assert.deepEqual(cleanScene({ d: b }).d.cfg.lighting, b.cfg.lighting);
  assert.ok(designChanges(a, b).some((q) => q.key === 'living' && JSON.stringify(q.changes).includes('43%')));
});

test('Copy, reset, undo inputs and shared validation treat independent lights as room choices', () => {
  const a = fresh(),
    b = adjustLamp(adjustLamp(a, 'headL', [72, 2700, true]), 'reader', [40, 2200, true]);
  const c = adjustLamp(a, 'reader', [86, 3000, true]);
  const d = roomVersion(c, b, 'bed');
  assert.deepEqual(d.cfg.lighting.headL, [72, 2700, true]);
  assert.deepEqual(d.cfg.lighting.reader, c.cfg.lighting.reader);
  assert.equal(resetRoom(d, 'bed').cfg.lighting.headL, undefined);
  assert.deepEqual(resetRoom(d, 'bed').cfg.lighting.reader, c.cfg.lighting.reader);
  const all = lightScene(d, 'off');
  for (const lamp of units(all)) assert.equal(settings(all, lamp, 1.17).on, false);
  assert.equal(lampKey(lightScene(all, 'auto').cfg), lampKey(a.cfg));
  const two = lightScene(a, 'cosy', 'bed');
  assert.ok(two.cfg.lighting.headR && !two.cfg.lighting.reader);
  const m = units(a).find((l) => l.id.startsWith('desk.'));
  const desk = adjustLamp(a, m.id, [67, 4000, true]);
  assert.deepEqual(cleanScene({ d: desk }).d.cfg.lighting, desk.cfg.lighting);
  for (const lighting of [
    null,
    [],
    { unknown: [10, 2700, true] },
    { reader: [101, 2700, true] },
    { porch: [33, 2200, 42] },
    { headL: [5, 'auto', true] },
    { kitchen3: [0, 2700, true, 'metadata'] },
    { 'desk.': [] },
    JSON.parse('{"__proto__":[1,2200,true]}'),
  ]) {
    assert.equal(validLighting(lighting), false);
    assert.equal(cleanScene({ d: { ...a, cfg: { ...a.cfg, lighting } } }), null);
  }
  assert.ok(validDesign(a));
});

test('Room buttons distinguish manual, mixed and automatic lights, including movable lamps', async () => {
  const { roomLampMode } = await import('../../src/planner/lighting.js');
  const a = fresh();
  assert.equal(roomLampMode(a, 'bed'), 'auto');
  assert.equal(roomLampMode(lightScene(a, 'on', 'bed'), 'bed'), 'on');
  assert.equal(roomLampMode(lightScene(a, 'off', 'bed'), 'bed'), 'off');
  assert.equal(roomLampMode(lightScene(a, 'cosy', 'bed'), 'bed'), null);
  assert.equal(roomLampMode(adjustLamp(a, 'headL', [56, 2700, true]), 'bed'), null);
  assert.equal(roomLampMode(lightScene(a, 'auto', 'bed'), 'bed'), 'auto');
});
