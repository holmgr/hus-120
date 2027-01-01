import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PerspectiveCamera, Vector3 } from 'three';
import { fresh, presets, changeOption, withMeasurements } from '../../src/planner/design.js';
import { navMesh } from '../../src/viewer/walk.js';
import {
  interiorStudies,
  relight,
  studies,
  studyIndex,
  orient,
  shotFromCamera,
  albumData,
  safeFrame,
  cropLens,
  cropFactor,
  maxFrames,
  cleanGrade,
  proofSize,
} from '../../src/viewer/frames.js';
import { weatherLink, weatherValue, atmosphere } from '../../src/rendering/weather.js';
import { studyLight } from '../../src/rendering/solar.js';
import { photoPlan } from '../../src/rendering/film.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 0.00001, a + ' differs from ' + b);
test('The seven built-in cameras are finite, reconstruct their full pose and require no source image', () => {
  const cam = new PerspectiveCamera();
  assert.equal(studies.length, 7);
  for (const [i] of studies.entries()) assert.equal(studyIndex('#showcase-' + (i + 1)), i);
  for (const s of [
    '#showcase',
    '#showcase-0',
    '#showcase-8',
    '#showcase-2.0',
    '#showcase-02',
    '#showcase-2x',
    '#photos',
  ])
    assert.equal(studyIndex(s), -1);
  for (const s of studies) {
    const first = safeFrame(s);
    assert.ok(first);
    orient(cam, first);
    const second = shotFromCamera(cam, s);
    for (const k of ['x', 'y', 'z', 'yaw', 'pitch', 'roll', 'shift', 'ratio', 'fov'])
      near(first[k], second[k]);
    const d = cam.getWorldDirection(new Vector3());
    assert.ok(Math.abs(d.y) < 0.38);
    if (s.room === 'deck') assert.ok(Math.abs(d.x) > 0.8);
    else assert.ok(d.z * s.z <= 0);
    assert.equal(first.ratio, 4 / 3);
  }
  assert.equal(safeFrame(studies[3]).reference, true);
  assert.equal(safeFrame(studies[0]).reference, undefined);
});
test('The nine room studies use walkable positions and track the cycling room when bedrooms swap', () => {
  const base = fresh(3);
  const swap = changeOption(base, 'cycleRoom', 1);
  const moved = withMeasurements(swap, { study: 2320, guest: 2195, hall: 1230, ceiling: 2700 });
  for (const d of [...presets.map((_, i) => fresh(i)), moved]) {
    const nav = navMesh(d),
      poses = interiorStudies(d);
    assert.equal(poses.length, 9);
    assert.equal(new Set(poses.map((v) => v.title)).size, 9);
    for (const pose of poses) {
      assert.ok(safeFrame(pose));
      assert.ok(nav.open(pose.x, pose.z));
      assert.ok(pose.ratio === 4 / 3 && pose.mode === 'walk');
    }
  }
  assert.equal(interiorStudies(base)[5].title, 'Cycling room');
  assert.equal(interiorStudies(moved)[4].title, 'Cycling room');
  assert.equal(interiorStudies(moved)[5].title, 'Office');
});
test('Retain focus and compare weather without rewriting a stored view', () => {
  const pose = safeFrame({ ...studies[2], target: [2.78, 0.53, 0.42] });
  const light = { time: 2, weather: 1 };
  assert.equal(relight(pose, 'original', light), pose);
  assert.deepEqual(relight(pose, 'current', light), { ...pose, ...light });
  assert.deepEqual(relight(pose, '3', light), { ...pose, weather: 3 });
  assert.equal(pose.weather, 0);
  assert.deepEqual(pose.target, [2.78, 0.53, 0.42]);
  assert.equal(safeFrame({ ...pose, target: [0.25, 0.25, 0.5] }).target, undefined);
  assert.equal(safeFrame({ ...pose, target: [2.6, 0.25, 1.5] }).target, undefined);
});
test('Saving a crop preserves the optical centre and projection on other viewports', () => {
  const f = { ...studies[1], shift: 0.088 };
  for (const format of [0.8, 4 / 3, 1.5, 16 / 9]) {
    const crop = cropFactor(f.ratio, format),
      applied = cropLens(f, format);
    const p = new Vector3(6.32, 1, 11.256),
      camera = new PerspectiveCamera();
    orient(camera, f);
    const before = p.clone().project(camera);
    orient(camera, applied);
    const after = p.clone().project(camera);
    near(before.x / crop.width, after.x);
    near(before.y / crop.height, after.y);
    const big = proofSize(format, false, true),
      small = proofSize(format, true);
    assert.ok(big.width > small.width && big.height > small.height && big.passes > small.passes);
    assert.ok(Math.abs(big.width / big.height - format) < 0.002);
  }
});
test('Only camera data survives an album reload, with sensible limits on malformed files', () => {
  const f = { ...studies[0], weather: 2, grade: [0.4, -0.14], gps: 'discard', d: {}, image: 'discard' };
  const data = albumData(JSON.stringify({ frames: Array(23).fill(f), auto: false }));
  assert.equal(data.auto, false);
  assert.equal(data.frames.length, maxFrames);
  assert.deepEqual(data.frames[0].grade, [0.4, -0.14]);
  for (const k of ['gps', 'image', 'd']) assert.equal(data.frames[0][k], undefined);
  for (const bad of [
    { pitch: 6 },
    { fov: 0 },
    { time: 19 },
    { weather: 2.1 },
    { title: ' ' },
    { room: 'unknown' },
    { x: Infinity },
    { ratio: -4 },
  ]) {
    assert.equal(safeFrame({ ...f, ...bad }), null);
  }
  assert.deepEqual(cleanGrade(-5, 300), [-1.5, 1]);
  assert.deepEqual(albumData('{'), { auto: true, frames: [] });
});
test('Rain, cloud and snow preserve sun position and clock and never modify the original study', () => {
  const day = studyLight({ date: '2028-07-14', minute: 825 }),
    before = structuredClone(day);
  assert.equal(atmosphere(day, 0), day);
  for (const [w, id] of ['#overcast', '#rain', '#snow'].entries()) {
    const air = atmosphere(day, weatherLink(id));
    assert.equal(weatherValue(w + 1), w + 1);
    assert.deepEqual(air.pos, day.pos);
    assert.equal(air.minute, day.minute);
    assert.ok(air.power < day.power * 0.15);
    assert.ok(air.sky > 0 && air.density > 0.01 && air.cloud > 0.8);
    if (w === 2) assert.ok(air.leafStage < day.leafStage);
    else assert.equal(air.leafStage, day.leafStage);
  }
  assert.deepEqual(day, before);
  for (const odd of [-1, 4, 0.5, '1', null]) assert.equal(weatherValue(odd), 0);
});
test('Studio caps print area, honours texture size and supports a non-tracing renderer', () => {
  const wide = photoPlan(16, 9, false, 8192, true, true, true);
  assert.deepEqual(wide, { width: 3840, height: 2160, passes: 224, ultra: true, trace: true, studio: true });
  for (const mobile of [false, true])
    for (const limit of [2048, 8192])
      for (const [w, h] of [
        [2, 3],
        [4, 5],
        [1, 1],
        [9, 16],
        [22, 9],
      ]) {
        const p = photoPlan(w, h, mobile, limit, true, false, true);
        assert.ok(Math.max(p.width, p.height) <= Math.min(limit, mobile ? 2400 : 3840));
        assert.ok(Math.abs((p.height * w) / h - p.width) < 2);
        assert.ok(p.width * p.height <= (mobile ? 3200000 : 8294400) + 3840);
        assert.equal(p.passes, mobile ? 112 : 224);
        assert.ok(!p.trace && p.ultra);
      }
});
test('Quantized object meshes preserve all material groups in a shared scale', () => {
  const dir = new URL('../../assets/objects/', import.meta.url);
  const library = JSON.parse(readFileSync(new URL('forms.json', dir)));
  assert.equal(Object.keys(library).length, 9);
  let faces = 0;
  for (const [name, model] of Object.entries(library)) {
    for (const texture of ['color', 'detail', 'finish']) {
      const packed = readFileSync(new URL(name + '-' + texture + '.webp', dir));
      assert.equal(packed.toString('ascii', 8, 12), 'WEBP');
    }
    assert.ok(model.size.every((d) => d > 0 && d < 1.1));
    for (const [part, n, data] of model.pieces) {
      const bytes = Buffer.from(data, 'base64');
      assert.ok(part === name || part === 'fabric');
      assert.equal((bytes.length - 14 * n) % 6, 0);
      faces += (bytes.length - 14 * n) / 6;
      let min = 65535,
        max = 0;
      for (let i = 0; i < n; i++) {
        const x = bytes.readUInt16LE(i * 6);
        min = Math.min(min, x);
        max = Math.max(max, x);
      }
      assert.ok(max - min > 30000, name + ' collapsed part');
      for (let i = 14 * n; i < bytes.length; i += 2) assert.ok(bytes.readUInt16LE(i) < n);
    }
  }
  assert.equal(faces, 66159);
});
