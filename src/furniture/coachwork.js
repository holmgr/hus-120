import * as T from 'three';
import { mesh, batch } from '../rendering/geometry.js';

// Split the packed curved body along the panel lines, preserving shading,
// UVs and vertex colours at every intersection. Build once on opening
// the check, then rotate complete panels rigidly on their own hinges.
function split(poly, test, emit) {
  let a = poly.at(-1),
    v = test(...a);
  const inside = [],
    outside = [];
  for (const b of poly) {
    const w = test(...b);
    if (v < 0 !== w < 0) {
      const t = v / (v - w),
        p = a.map((n, j) => n + (b[j] - n) * t);
      inside.push(p);
      outside.push(p);
    }
    (w >= 0 ? inside : outside).push(b);
    v = w;
    a = b;
  }
  if (outside.length >= 3) emit(outside);
  return inside;
}
export function partition(root, targets, tests, divide = null) {
  batch(root);
  for (const source of root.children) {
    const geo = source.geometry,
      { position, normal, uv, color } = geo.attributes,
      idx = geo.index.array;
    const packs = targets.map(() => ({ position: [], normal: [], uv: [], color: [] }));
    const vertices = new Array(position.count);
    function read(i) {
      return (vertices[i] ??= color
        ? [
            position.getX(i),
            position.getY(i),
            position.getZ(i),
            normal.getX(i),
            normal.getY(i),
            normal.getZ(i),
            uv.getX(i),
            uv.getY(i),
            color.getX(i),
            color.getY(i),
            color.getZ(i),
          ]
        : [
            position.getX(i),
            position.getY(i),
            position.getZ(i),
            normal.getX(i),
            normal.getY(i),
            normal.getZ(i),
            uv.getX(i),
            uv.getY(i),
          ]);
    }
    function emit(k, p) {
      const o = packs[k];
      for (let j = 2; j < p.length; j++)
        for (const a of [p[0], p[j - 1], p[j]]) {
          o.position.push(a[0], a[1], a[2]);
          o.normal.push(a[3], a[4], a[5]);
          o.uv.push(a[6], a[7]);
          if (color) o.color.push(a[8], a[9], a[10]);
        }
    }
    const fixed = (p) => emit(0, p),
      other = (p) => emit(2, p);
    for (let i = 0; i < idx.length; i += 3) {
      let poly = [read(idx[i]), read(idx[i + 1]), read(idx[i + 2])];
      for (const test of tests) {
        poly = split(poly, test, fixed);
        if (poly.length < 3) break;
      }
      if (poly.length < 3) continue;
      if (divide) poly = split(poly, divide, other);
      if (poly.length >= 3) emit(1, poly);
    }
    for (const [j, g] of packs.entries()) {
      if (!g.position.length) continue;
      const out = new T.BufferGeometry();
      for (const [name, arr] of Object.entries(g))
        if (arr.length) out.setAttribute(name, new T.Float32BufferAttribute(arr, name === 'uv' ? 2 : 3));
      out.normalizeNormals();
      const m = mesh(targets[j], out, source.material);
      m.castShadow = source.castShadow;
      m.receiveShadow = source.receiveShadow;
      m.renderOrder = source.renderOrder;
    }
    geo.dispose();
  }
  root.clear();
}
