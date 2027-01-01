import * as T from 'three';
import { mesh, curve } from '../rendering/geometry.js';
import { clamp } from '../house/site.js';
import { material } from '../rendering/materials.js';

// A loose cover has a little slack between the piping and the foam.
// All arguments are fractions of the original piece. Distances below
// are in metres so creases keep the same size on a wider seat.
export function foam(w, h, d, seed) {
  const front = h > d;
  const length = front ? h : d;
  const offset = Math.sin(seed * 1.73),
    phase = Math.cos(seed * 0.803);
  return (u, v, t, b, normal) => {
    const a = front ? v : t;
    const edge = Math.min((1 - Math.abs(u)) * w, (1 - Math.abs(a)) * length) * 0.5;
    const support = clamp(edge * 13, 0, 1);
    const across = (u + 0.06 * offset) * w,
      along = (a + 0.088 * phase) * length;
    const surface = front ? normal.z : normal.y;
    const border = Math.exp(-((edge - 0.016) ** 2) * 2560);
    const trough = Math.exp(-(across * across * 3.1 + (along + 0.067) ** 2 * 4.48));
    const gap = Math.min(1, Math.max(0, edge * 35));
    const roll =
      0.0077 * Math.sin(6.7 * along + phase + 0.84 * Math.cos(4.44 * across)) +
      0.0063 * Math.sin(7.6 * across + offset + 2.7 * along) +
      0.0035 * Math.sin(13.45 * across - 1.6 * phase);
    const seams = 0.0031 * Math.cos(18 * across - 2 * along + phase) * Math.cos(22 * along + u);
    const dimple = Math.exp(-((u - 0.23 * offset + 0.095 * a) ** 2) * 15 - (a + 0.18 * phase) ** 2 * 5);
    const compression = (front ? 0.008 : 0.015) * trough + (front ? 0.0045 : 0.005) * dimple;
    const pleat = front
      ? 0.0068 * Math.exp(-((a + 0.721) ** 2) * 43) * Math.sin(17 * across + 2.6 * a + offset)
      : 0.0043 * Math.exp(-((a - 0.834) ** 2) * 77) * Math.cos(31 * across - 3 * a + phase);
    const slack = 0.0059 * Math.exp(-((edge - 0.054) ** 2) * 444) * Math.sin(11 * across + 7 * along + phase);
    if (surface > 0) {
      const shape = (roll + pleat + slack) * support + seams * border + 0.003 * border - compression * gap;
      const s = surface * (front ? 1.04 : 0.895);
      if (front) b.z += shape * s;
      else b.y += shape * s;
    }
    const crown = front ? normal.y : normal.z;
    if (crown > 0.08) {
      const drift = 0.0046 * Math.sin(across * 5 + phase) + 0.0018 * Math.cos(across * 16 + offset);
      if (front) b.y += drift * crown * 2.7;
      else b.z += drift * crown;
    }
    return (
      1 -
      0.09 * border +
      0.033 * Math.sin(along * 6.86 + across + phase) +
      0.025 * Math.cos(across * 8.21 + offset)
    );
  };
}

// A single indexed mesh for a row of short raised lockstitches. The
// face normal and edge tangent orient each thread on the actual cover.
export function stitches(g, m, points, normal, step = 0.0068, size = 0.00063) {
  const pos = [],
    idx = [],
    tangent = new T.Vector3(),
    out = new T.Vector3(...normal);
  const a = new T.Vector3(),
    b = new T.Vector3(),
    cross = new T.Vector3(),
    tip = new T.Vector3();
  const point = (u, s) => {
    tip
      .lerpVectors(a, b, u)
      .addScaledVector(cross, s * size)
      .addScaledVector(out, size * 0.7);
    pos.push(tip.x, tip.y, tip.z);
  };
  let start = 0;
  for (let j = 1; j < points.length; j++) {
    a.fromArray(points[j - 1]);
    b.fromArray(points[j]);
    tangent.subVectors(b, a);
    const length = tangent.length();
    if (length < 0.0003) continue;
    cross.crossVectors(tangent, out).normalize();
    for (let d = start; d < length; d += step) {
      const u = d / length,
        t = (d + step * 0.67) / length,
        k = pos.length / 3;
      point(u, -1);
      point(u, 1);
      point(t, -1);
      point(t, 1);
      idx.push(k, k + 1, k + 3, k + 3, k + 2, k);
    }
    start = (start + Math.ceil((length - start) / step) * step - length) % step;
  }
  if (!pos.length) return;
  const geom = new T.BufferGeometry();
  geom.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geom.setIndex(idx);
  geom.computeVertexNormals();
  const tint = m.color.clone().lerp(new T.Color('#ded1bf'), 0.212);
  mesh(
    g,
    geom,
    material('thread' + tint.getHexString(), { color: tint, roughness: 0.844, side: T.DoubleSide }),
  ).castShadow = false;
}

export function padEdge(o, m, shape, w, h, d) {
  const back = h > d,
    len = back ? h : d;
  // Sweep over the shoulder of the rounded face with a small turn at
  // each corner. The two sides of the piping tuck into the same seam.
  const path = (inset, face) => {
    const ring = [];
    for (let i = 0; i < 4; i++) {
      const n = Math.max(16, Math.ceil((i % 2 ? len : w) / 0.017));
      const q = 1 - (inset * 2) / w,
        k = 1 - (inset * 2) / len;
      for (let j = 0; j < n; j++) {
        const s = (j / n) * 2 - 1;
        const [u, a] = [
          [-s * q, k],
          [-q, -s * k],
          [s * q, -k],
          [q, s * k],
        ][i];
        const radius = 0.033;
        const dx = (q - Math.abs(u)) * w * 0.5,
          dy = (k - Math.abs(a)) * len * 0.5;
        const bend = dx < radius && dy < radius ? (radius - dx - dy) ** 2 / (radius * 4) : 0;
        const x = u - (Math.sign(u) * 2 * bend) / w,
          z = a - (Math.sign(a) * 2 * bend) / len;
        const p = shape(x, back ? z : face, back ? face : z);
        ring.push([p.x, p.y + (back ? 0 : 0.00086), p.z + (back ? 0.00086 : 0)]);
      }
    }
    ring.push(ring[0]);
    return ring;
  };
  const welt = path(0.0035, 1);
  curve(o, m, welt.slice(0, -1), 0.00257, welt.length, 7, true);
  const edge = path(0.012, 1);
  stitches(o, m, edge, back ? [0, 0, 1] : [0, 1, 0]);
}
