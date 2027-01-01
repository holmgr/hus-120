import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { collectSurfaces, buildTree, rowWidth } from '../../src/rendering/bvh.js';
import { raySupport } from '../../src/rendering/tracing.js';
import { photoPlan } from '../../src/rendering/film.js';

test('Hybrid ray mode preserves the selected lens and respects device limits', () => {
  const ready = { half: true, webgl2: true, maxSize: 8192, units: 16, memory: 4 };
  assert.ok(raySupport(ready));
  for (const lacking of [{ half: false }, { webgl2: false }, { maxSize: 4096 }, { units: 8 }, { memory: 2 }])
    assert.ok(!raySupport({ ...ready, ...lacking }));
  for (const mobile of [false, true]) {
    const a = photoPlan(802, 1310, mobile, 8192, true);
    assert.deepEqual(photoPlan(802, 1310, mobile, 8192, false, true), { ...a, trace: true });
  }
});

test('World-space transforms, coverage and bounded triangle budget follow visible models', () => {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(54, 1, 0.05, 110);
  const p = new T.Group();
  p.position.set(0.1, 0.33, -2);
  scene.add(p);
  const mat = new T.MeshStandardMaterial({ color: '#88ab35' });
  const o = new T.Mesh(new T.BoxGeometry(0.4, 0.6, 0.3), mat);
  p.add(o);
  o.rotation.y = 0.27;
  const glass = o.clone();
  glass.material = mat.clone();
  glass.material.transparent = true;
  scene.add(glass);
  const hidden = o.clone();
  hidden.visible = false;
  p.add(hidden);
  const far = o.clone();
  far.position.set(44, 0, 0);
  scene.add(far);
  const table = collectSurfaces(scene, camera);
  assert.equal(table.length, 12 * 12);
  for (let i = 0; i < table.length; i += 12) {
    assert.ok(table[i + 2] < -1.6 && table[i + 2] > -2.4);
    assert.ok(Math.abs(table[i + 3] - mat.color.r) < 1e-6);
    assert.ok(Math.abs(table[i + 7] - mat.color.g) < 1e-6);
    assert.ok(Math.abs(table[i + 11] - mat.color.b) < 1e-6);
  }
  assert.equal(collectSurfaces(scene, camera, 7).length, 84);
  p.visible = false;
  assert.equal(collectSurfaces(scene, camera).length, 0);
});

test('Threaded hierarchy encloses every primitive exactly once, including identical centroids', () => {
  const a = [];
  for (let k = 0; k < 1175; k++) {
    const x = k < 77 ? 0 : Math.sin(k * 57.179),
      z = k < 77 ? 0 : Math.cos(k * 26.44);
    a.push(x, 0, z, k, x + 0.035, 0.51, z, 1, x, 0.17, z + 0.2, 2);
  }
  const { triangles, nodes, used, count } = buildTree(new Float32Array(a));
  assert.equal(count, a.length / 12);
  assert.equal(triangles.length % (rowWidth * 4), 0);
  assert.equal(nodes.length % (rowWidth * 4), 0);
  const seen = new Set();
  function verify(i, parent = null) {
    const j = i * 8,
      offset = nodes[j + 3],
      n = nodes[j + 7];
    if (parent !== null) {
      for (let d = 0; d < 3; d++) {
        assert.ok(nodes[parent + d] <= nodes[j + d]);
        assert.ok(nodes[parent + 4 + d] >= nodes[j + 4 + d]);
      }
    }
    if (!n) {
      const next = verify(i + 1, j),
        skip = verify(next, j);
      assert.equal(offset, skip);
      return skip;
    }
    assert.ok(n > 0 && n <= 6);
    for (let k = offset; k < offset + n; k++) {
      const p = k * 12,
        key = triangles[p + 3];
      assert.ok(!seen.has(key));
      seen.add(key);
      for (let d = 0; d < 3; d++)
        for (let q = 0; q < 3; q++) {
          const point = triangles[p + d] + (q ? triangles[p + 4 * q + d] : 0);
          assert.ok(point >= nodes[j + d] && point <= nodes[j + 4 + d]);
          assert.ok(Math.abs(point - a[key * 12 + 4 * q + d]) < 1e-6);
        }
    }
    return i + 1;
  }
  assert.equal(verify(0), used);
  assert.equal(seen.size, count);
});
