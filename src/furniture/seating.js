import { foam, stitches, padEdge } from './tailoring.js';
import { creases, gathers, stitched, tuftRelief } from './textiles.js';
import { pad, parasol, setTable } from '../house/terrace.js';
import { diningLayout } from '../planner/seats.js';
import * as T from 'three';
import { mirror } from '../rendering/reflections.js';
import { M, cloth, boucle, material, glow, wood, rng } from '../rendering/materials.js';
import {
  group,
  mesh,
  memo,
  box,
  disc,
  rod,
  ring,
  curve,
  ball,
  shade,
  turn,
  patch,
  seam,
  legs,
  V,
} from '../rendering/geometry.js';
import { PI, clamp } from '../house/site.js';
import { color } from '../planner/design.js';
import { plant, bouquet, votive, vase, fruit, books } from '../house/decor.js';

// Rounded upholstery with a soft crown on each face. Cushions compress and
// crease around their edges rather than reading as separate wooden blocks.
export function softbox(g, m, x, y, z, w, h, d, r = 0.075, loft = 0.012, tuft = false, pad = 0) {
  const cord = !!m?.userData?.cord;
  const key = 'soft' + [w, h, d, r, loft, tuft, cord, pad];
  const geo = memo(key, () => {
    const n = tuft ? 202 : Math.max(29, Math.ceil(w * (pad ? 56 : 38))),
      v = tuft ? 126 : Math.max(14, Math.ceil(h * (pad ? 61 : 44)));
    const seed = (w * 5409 + h * 899 + d * 6407 + pad * 1523) | 0;
    const frontInset = gathers(w, 0.158, seed),
      sideInset = gathers(d, 0.175, seed + 21),
      topInset = gathers(w, 0.115, seed + 54);
    const relax = creases(w, Math.max(d, h), seed + 16, [
      [9, 0.21, 0.057, 0.006],
      [12, 0.132, 0.029, 0.004],
    ]);
    const inflate = pad ? foam(w, h, d, seed) : null;
    const geo = new T.BoxGeometry(w, h, d, n, v, Math.max(19, Math.ceil((pad ? 54 : 36) * d)));
    const p = geo.attributes.position,
      uv = geo.attributes.uv;
    const shade = tuft || pad ? new T.BufferAttribute(new Float32Array(p.count * 3).fill(1), 3) : null;
    const a = V(),
      b = V();
    r = Math.min(w * 0.49, h * 0.49, d * 0.49, r);
    const round = (t) => Math.sin(t * 1.47) / 0.994924;
    const surface = (u, v, t, i = -1) => {
      a.set(u * w * 0.5, v * h * 0.5, t * d * 0.5);
      b.set(
        clamp(a.x, r - w / 2, w / 2 - r),
        clamp(a.y, r - h / 2, h / 2 - r),
        clamp(a.z, r - d / 2, d / 2 - r),
      );
      const delta = a.sub(b).normalize();
      const U = u * 0.5 + 0.5,
        Z = t * 0.5 + 0.5,
        Y = v * 0.5 + 0.5;
      const pinch =
        Math.pow(Math.abs(u), 7) * Math.sin(31 * t + 7 * v) +
        Math.pow(Math.abs(t), 7) * Math.sin(27 * u + v * 5);
      const seat = delta.y > 0 && d > h,
        back = delta.z > 0 && h > d;
      let crimp = 0;
      if (!tuft) {
        if (seat)
          crimp +=
            delta.y * (frontInset(U, (1 - Z) * d) + sideInset(Z, Math.min(U, 1 - U) * w) + relax(U, Z));
        if (back) crimp += delta.z * (topInset(U, (1 - Y) * h) + frontInset(1 - U, Y * h) + relax(U, Y));
      }
      const bulge =
        loft * (1.95 - 0.64 * (u * u + v * v + t * t)) +
        0.0015 * pinch +
        clamp(crimp, -0.011, 0.011) * (pad ? 0.65 : 0.83);
      b.addScaledVector(delta, r + bulge);
      if (tuft && t > 0.985) {
        const { offset, light } = tuftRelief(u, v);
        b.z += offset;
        if (i >= 0) shade.setXYZ(i, light, light, light);
      }
      if (inflate) {
        const correction = inflate(u, v, t, b, delta);
        if (i >= 0) shade.setXYZ(i, correction, correction, correction);
      }
      if (i < 0) return b;
      p.setXYZ(i, b.x, b.y, b.z);
      const ax = Math.abs(delta.x),
        ay = Math.abs(delta.y);
      if (cord) {
        // Use the original box face through the rounded edge so a single
        // cord turns down the front of the seat without a rotated patch.
        const nx = Math.abs(geo.attributes.normal.getX(i)),
          ny = Math.abs(geo.attributes.normal.getY(i));
        const s = ((nx > 0.5 ? t * d : u * w) * 0.5) / 0.48,
          along = ((ny > 0.5 ? -t * d : v * h) * 0.5) / 0.48;
        uv.setXY(i, s + 0.0028 * Math.sin(13 * along + 7 * s) + 0.0036 * pinch + 0.002 * pad, along);
      } else uv.setXY(i, (ax > 0.66 ? t * d : u * w) / 0.65, (ay > 0.66 ? t * d : v * h) / 0.65);
    };
    if (pad) geo.userData.surface = surface;
    for (let i = 0; i < p.count; i++) {
      a.fromBufferAttribute(p, i);
      surface(round((a.x * 2) / w), round((a.y * 2) / h), round((a.z * 2) / d), i);
    }
    if (shade) geo.setAttribute('color', shade);
    geo.computeVertexNormals();
    return geo;
  });
  const o = mesh(g, geo, m, x, y, z);
  if (pad) padEdge(o, cord ? cloth('#' + m.color.getHexString()) : m, geo.userData.surface, w, h, d);
  return o;
}
export function pillow(g, x, y, z, w, h, tint, lean = -0.18, roll = 0, rough = false, depth = 0.138) {
  const p = group(g, x, y - (Math.abs(lean) < 0.8 ? 0.016 : 0), z);
  p.rotation.order = 'ZXY';
  p.rotation.x = lean;
  p.rotation.z = roll;
  const flecked = !!tint?.userData?.boucle,
    linen = tint?.isMaterial && !flecked;
  const m = tint?.isMaterial ? tint : cloth(tint, rough);
  const seed = Math.floor(2123 * x + 707 * z + 1137 * w + 412 * h + 918 * y + g.position.x * 414);
  const casual = Math.abs(lean) < 0.8,
    slouch = casual ? 1 : 0.22;
  const gather = (v, x, width) => Math.exp(-(((v - x) / width) ** 2));
  const darts = [
    gathers(w, 0.169, seed + 14),
    gathers(w, 0.103, seed + 111),
    gathers(h, 0.114, seed + 104),
    gathers(h, 0.111, seed + 121),
  ];
  const crumple = creases(w, h, seed + 105, [
    [7, 0.163, 0.024, 0.009],
    [11, 0.103, 0.015, 0.006],
  ]);
  const bias = Math.sin(seed * 1.17);
  const front = (u, v, k) => {
    const a = 2 * u - 1,
      b = 2 * v - 1,
      ew = (0.5 - Math.abs(a) * 0.5) * w,
      eh = (0.5 - Math.abs(b) * 0.5) * h;
    const flange = linen ? 0.021 : 0.008;
    const inside = (d, e) => clamp((d - flange * 0.7) / (0.5 * e - flange * 0.7), 0, 1);
    const A = 1 - inside(ew, w),
      B = 1 - inside(eh, h);
    const puff = Math.pow(Math.max(0, (1 - A * A) * (1 - B * B)), linen ? 0.515 : 0.466);
    const folds =
      darts[0](u, h * v) + darts[1](u, h * (1 - v)) + darts[2](v, w * u) + darts[3](v, w * (1 - u));
    const q = 0.42 * bias,
      kink =
        gather(a, q - 0.11 * b * bias, 0.208 + 0.034 * bias) *
        gather(b, 0.925, 0.363) *
        (0.72 + 0.28 * Math.sin(seed));
    const pinch =
      0.024 * gather(a + 0.19 * b, 0.13 * bias, 0.29) * gather(b, 0.76, 0.35) +
      0.021 * gather(a, -0.52, 0.203) * gather(b, -0.62, 0.212);
    const settle = gather(b, -0.43, 0.523),
      hollow = gather(a, q + 0.16 * b, 0.277) * gather(b, 0.685, 0.507);
    const shape =
      depth +
      0.014 * Math.cos(a * 4.3 + bias + b * 0.6) -
      pinch -
      slouch * (0.019 * kink + 0.022 * hollow) +
      0.012 * settle;
    const corner = Math.max(0, (Math.abs(a) - 0.74) * 3.846) * Math.max(0, (Math.abs(b) - 0.72) * 3.571);
    const crush = slouch * gather(b, -0.73, 0.201);
    const rolls =
      0.014 *
      (gather(b, -0.6 + 0.162 * a + 0.061 * Math.cos(8 * a), 0.094) -
        0.56 * gather(b, -0.714 + 0.11 * a, 0.073));
    const ripples =
      (linen ? 1.06 : 0.84) * (folds + crumple(u, v)) +
      0.0036 * Math.sin((7 + bias) * a - 5.67 * b + 2 * bias) +
      slouch * rolls * 0.73;
    const seam =
      0.022 * a * a + 0.014 * Math.cos(a * 2 + b + bias) + 0.02 * a * b * bias + folds * 0.24 + 0.015 * crush;
    return [
      a * w * 0.5 * (0.936 + 0.06 * b * b + 0.021 * crush - 0.044 * corner) +
        0.012 * b * bias +
        folds * 0.137,
      b * h * 0.5 * (0.938 + 0.066 * a * a - 0.052 * corner) -
        (0.023 + 0.008 * bias) * (1 - a * a) * Math.max(0, b) -
        0.037 * slouch * kink +
        0.012 * slouch * gather(b, -1, 0.19) +
        folds * 0.182,
      k * (0.0018 + puff * shape + Math.sqrt(puff) * ripples) + seam,
    ];
  };
  const scale = linen ? 0.48 : flecked ? 0.332 : 0.29;
  const n = linen ? 96 : 62,
    r = linen ? 61 : 49;
  for (const k of [-1, 1]) {
    const { geometry } = patch(p, m, n, r, (u, v) => front(u, v, k), [w / scale, h / scale], k < 0);
    stitched(geometry, n, r, (u, v) => {
      const edge = Math.min(Math.min(u, 1 - u) * w, Math.min(v, 1 - v) * h);
      return (
        (1 - 0.245 * (1 - v) ** 6) * (1 - 0.18 * Math.exp(-((edge - (linen ? 0.018 : 0.007)) ** 2) * 9500))
      );
    });
  }
  const thread = flecked || (linen && m.userData.cord) ? cloth('#' + m.color.getHexString()) : m;
  const outline = (k, distance) => {
    const points = [];
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 42; j++) {
        const s = j / 42,
          a = distance / w,
          b = distance / h;
        const [u, v] = [
          [s, 0],
          [1, s],
          [1 - s, 1],
          [0, 1 - s],
        ][i];
        points.push(front(a + u * (1 - 2 * a), b + v * (1 - 2 * b), k));
      }
    return points;
  };
  const welt = outline(1, 0);
  curve(p, thread, welt, linen ? 0.0032 : 0.0037, 165, 5, true);
  const join = outline(1, linen ? 0.015 : 0.006);
  stitches(p, m, [...join, join[0]], [0, 0, 1], 0.0059, 0.00065);
  return p;
}
export function blanket(g, x, y, z, w, length, drop, tint, angle = 0) {
  const mat = cloth(tint, true);
  const m = material('throw' + tint, { color: tint, map: mat.map, roughness: 0.963, side: T.DoubleSide });
  const p = group(g, x, y, z, angle);
  const random = rng(1905),
    total = length + drop;
  const wrinkle = creases(w, total, 460, [
    [14, 0.213, 0.053, 0.021, 1.22],
    [17, 0.139, 0.029, 0.009],
  ]);
  const flute = (u, k, r) => Math.exp(-((u - k) ** 2) / (r * r));
  const pos = (u, v) => {
    const a = 2 * u - 1;
    const drift = 0.016 * Math.cos(u * 11) + 0.046 * a + 0.012 * Math.sin(16 * u + 1);
    const l = v * total + drift * v ** 3 - 0.022 * (1 - v) ** 3 * Math.sin(u * 11);
    const pinch = u + 0.033 * Math.sin(v * 7 + u * 5) + 0.058 * (v - 0.5) * a;
    const bank =
      0.055 * flute(pinch, 0.178, 0.073) -
      0.014 * flute(pinch, 0.25, 0.034) +
      0.036 * flute(pinch, 0.301, 0.045) +
      0.032 * flute(pinch, 0.692, 0.051) +
      0.049 * flute(pinch, 0.823, 0.096) +
      0.019 * flute(pinch, 0.925, 0.039);
    const wave =
      bank +
      0.008 * Math.sin(32 * u + v * 5 + Math.cos(6 * u)) +
      0.005 * Math.cos(53 * u - v * 2) +
      wrinkle(u, v);
    const kick = 0.016 * flute(v, 0.19 + u * 0.14, 0.12) - 0.007 * flute(v, 0.32 + u * 0.2, 0.069);
    const radius = 0.066,
      over = Math.max(0, l - length + radius),
      angle = Math.min(PI / 2, over / radius);
    const hang = Math.max(0, over - (radius * PI) / 2),
      fall = clamp(hang / drop, 0, 1);
    const lift = 0.012 + Math.max(-0.005, wave + kick);
    const Z =
      Math.min(l, length - radius) +
      Math.sin(angle) * (radius + lift) +
      hang * (0.074 + 0.094 * a * a) +
      0.009 * a * a;
    return [
      ((a * w) / 2) * (1 - 0.109 * Math.sin(v * 5.2)) +
        0.021 * Math.sin(v * 5.37) -
        0.019 * a * a * v +
        0.026 * v,
      Math.cos(angle) * (radius + lift) - radius - hang - 0.01 * fall * a,
      Z,
    ];
  };
  const n = 89,
    r = 92;
  const { geometry } = patch(p, m, n, r, pos, [w / 0.35, total / 0.35], true);
  stitched(geometry, n, r, (u, v) => {
    const hem = Math.min(v, 1 - v) * total;
    return (
      (1 - 0.11 * Math.cos(137 * u) ** 16) *
      (1 - 0.19 * Math.exp(-13300 * (hem - 0.023) ** 2) - 0.14 * Math.exp(-18900 * (hem - 0.036) ** 2))
    );
  });
  const seam = (pts) => curve(p, mat, pts, 0.0033, 89, 5);
  for (const s of [0.003, 0.997]) {
    seam(Array.from({ length: 87 }, (_, i) => pos(s, i / 86)));
    seam(Array.from({ length: 87 }, (_, i) => pos(i / 86, s)));
    const along = s < 0.5 ? 0.012 : 0.988;
    stitches(
      p,
      m,
      Array.from({ length: 87 }, (_, i) => pos(along, i / 86)),
      [0, 0.62, 0.75],
      0.0078,
      0.001,
    );
  }
  for (let i = 0; i < 55; i++) {
    const u = (i + 0.52) / 55;
    const a = pos(u, 1),
      b = [a[0] + (random() - 0.5) * 0.009, a[1] - 0.011, a[2] + 0.005];
    rod(p, mat, a, b, 0.0028, 0.0031, 5);
    const hang = 0.042 + random() * 0.021,
      tilt = (random() - 0.5) * 0.018;
    for (let k = -1; k <= 1; k++) {
      const c = [b[0] + tilt * 0.73 + k * 0.0023, b[1] - hang * 0.52, b[2] - 0.003 + random() * 0.006];
      const d = [b[0] + tilt + k * 0.004, b[1] - hang - 0.011 * random(), b[2] - 0.007 + random() * 0.016];
      rod(p, mat, b, c, 0.0014, 0.0016, 4);
      rod(p, mat, c, d, 0.0016, 0.00088, 4);
    }
  }
  return p;
}
export function sofa(g, p, c, outside = false, chair = false) {
  const { w, d, ch = 0 } = p;
  const tint = outside
    ? color(c, 'deckCloth')
    : p.r === 'guest'
      ? color(c, 'guestLinen')
      : color(c, 'upholstery');
  const mat = cloth(tint),
    accent = outside ? '#bc735c' : color(c, 'accents');
  const oak = outside ? M.teak : M.ash,
    frame = outside ? M.teak : mat;
  const depth = ch ? d * 1.675 : d;
  const base = 0.206,
    h = 0.48;
  const arm = chair ? 0.096 : 0.116;
  const count = chair ? 1 : w < 2.1 ? 2 : 3,
    cw = (w - 2 * arm - 0.024) / count;
  // The actual splayed feet and matching chaise runners cast the close
  // shadow. Only a faint broad penumbra is needed under the frame.
  shade(g, 0, 0, w * 1.24, d * 1.52, 0.022, 0.236);
  legs(g, oak, w - 0.245, d - 0.203, 0.002, 0.211, 0.03, 0.046);
  if (outside) {
    box(g, oak, 0, 0.235, 0, w, 0.122, d, 0.021);
    for (let i = 0; i < 12; i++)
      box(g, oak, (i / 11 - 0.5) * (w - 0.082), 0.499, -d / 2 + 0.065, 0.072, 0.558, 0.034, 0.006);
    for (const s of [-1, 1]) {
      box(g, oak, s * (w / 2 - arm * 0.48), 0.538, 0, arm * 0.91, 0.06, d, 0.014);
      for (const q of [-1, 1])
        box(g, oak, s * (w / 2 - arm * 0.48), 0.411, q * (d / 2 - 0.078), 0.051, 0.28, 0.05, 0.004);
    }
    box(g, oak, 0, 0.745, -d / 2 + 0.047, w, 0.116, 0.061, 0.012);
  } else {
    box(g, mat, 0, 0.265, 0, w - 0.032, 0.162, d - 0.013, 0.054, 3);
    box(g, mat, 0, 0.543, -d / 2 + 0.081, w, 0.57, 0.165, 0.058, 3);
    for (const s of [-1, 1]) {
      const ax = s * (w / 2 - arm / 2);
      box(g, mat, ax, 0.468, 0.026, arm, 0.552, d - 0.024, 0.042, 3);
      seam(g, mat, ax, 0.711, 0.024, arm - 0.021, d - 0.046, 0.036, 0.0021);
      box(g, mat, ax, 0.427, d / 2 - 0.014, arm - 0.013, 0.4, 0.049, 0.024, 2);
    }
  }
  for (let i = 0; i < count; i++) {
    const x = (i + 0.5 - count / 2) * cw;
    const extended = ch && ((i === 0 && ch < 0) || (i === count - 1 && ch > 0));
    const extra = extended ? depth - d : 0,
      dx = extended ? x + ch * arm * 0.36 : x,
      ww = cw - 0.008 + (extended ? arm * 0.72 : 0);
    if (extended) {
      box(g, mat, dx, 0.255, d / 2 + extra * 0.45, ww - 0.028, 0.166, extra + 0.052, 0.042, 2);
      shade(g, dx, d / 2 + 0.18, ww * 1.54, extra * 2.56, 0.022, 0.29);
      for (const j of [-1, 1])
        rod(
          g,
          oak,
          [dx + j * (ww * 0.425), 0, d / 2 + extra - 0.113],
          [dx + j * (ww * 0.402), 0.212, d / 2 + extra - 0.13],
          0.017,
          0.029,
        );
    }
    const length = d - 0.137 + extra,
      off = 0.104 + extra / 2;
    softbox(g, mat, dx, 0.408, off, ww, 0.161, length, 0.059, 0.011, false, i + 1);
    const s = softbox(g, mat, x, 0.686, -d / 2 + 0.222, cw - 0.003, 0.493, 0.224, 0.091, 0.022, false, i + 8);
    s.rotation.x = -0.195 - (i % 2) * 0.034;
    s.rotation.y = 0.025 * Math.sin(i + 3);
    s.rotation.z = 0.014 * Math.cos(4 * i + 0.93);
  }
  if (ch) {
    const x = ch * cw;
    blanket(g, x, 0.506, 0.445, cw * 0.84, d * 0.772, 0.354, accent, ch * 2.5);
  }
  if (chair) {
    const pil = pillow(g, 0.048, 0.665, 0.006, w * 0.54, 0.39, accent, -0.28, -0.16, true, 0.102);
    pil.rotation.y = 0.12;
  } else {
    for (const s of [-1, 1]) {
      const a = s * (w / 2 - 0.378);
      const wool = outside ? accent : boucle(s < 0 ? '#947968' : '#a48a74');
      const q = pillow(g, a, 0.687, -0.053, 0.449, 0.453, wool, -0.277, s * 0.128, false, 0.112);
      q.rotation.y = -s * 0.217;
      const front = pillow(
        g,
        s * (w / 2 - 0.568),
        0.666,
        0.126,
        0.408,
        0.404,
        outside ? '#d8c29d' : s < 0 ? '#57423d' : '#483937',
        -0.394,
        -s * 0.145,
        false,
        0.117,
      );
      front.rotation.y = -s * 0.431;
    }
  }
}
export function coffee(g, p, outside = false) {
  const { w, d } = p;
  const t = outside ? M.teak : M.pale;
  const h = outside ? 0.4 : 0.433;
  if (outside) {
    for (let i = 0; i < 6; i++) box(g, t, 0, h, ((i - 2.5) * d) / 6, w, 0.056, d / 6 - 0.009, 0.005);
    legs(g, t, w - 0.16, d - 0.124, 0, h - 0.021, 0.029, 0, true);
  } else {
    const top = turn(
      g,
      t,
      0,
      h,
      0,
      [
        [0, -0.019],
        [0.47, -0.019],
        [0.496, -0.011],
        [0.5, 0.001],
        [0.497, 0.013],
        [0.49, 0.018],
        [0, 0.018],
      ],
      64,
    );
    top.scale.set(w, 1, d);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * PI * 2,
        bx = w * 0.365 * Math.cos(a),
        bz = d * 0.411 * Math.sin(a);
      rod(g, t, [bx, 0.012, bz], [bx * 0.82, h - 0.022, bz * 0.78], 0.017, 0.031, 16);
    }
  }
  shade(g, 0, 0, w * 1.18, d * 1.53, 0.022, 0.126);
  const y = h + (outside ? 0.0284 : 0.01845);
  votive(g, w * 0.165, y, -0.031, 1.05);
  votive(g, w * 0.232, y, 0.062, 0.82);
  if (!outside) fruit(g, -w * 0.156, y - 0.00235, -0.018, 0.78);
  else plant(g, -w * 0.22, y, 0, 0.28, 'terra', 'palm');
}
export function media(g, p) {
  const { w, d } = p;
  const h = 0.483;
  box(g, M.ash, 0, 0.298, 0, w, 0.369, d, 0.009);
  for (let i = 0; i < 3; i++) {
    const x = (w * (i - 1)) / 3;
    box(g, M.trim, x, 0.296, 0.006, w / 3 - 0.013, 0.348, d + 0.014, 0.008);
  }
  box(g, M.pale, 0, h, 0, w + 0.006, 0.021, d + 0.02, 0.003);
  for (const s of [-1, 1]) box(g, M.ash, s * (w / 2 - 0.008), 0.297, 0, 0.02, 0.366, d + 0.016, 0.003);
  legs(g, M.base, w - 0.096, d - 0.078, 0.0, 0.13, 0.021, 0.005);
  shade(g, 0, 0, w * 1.21, d * 1.99, 0.013, 0.43);
  const z = -d / 2 + 0.037;
  box(g, '#242528', 0, 1.244, z, w * 0.729, 0.8, 0.052, 0.016, 2);
  box(g, M.tv, 0, 1.245, z + 0.027, w * 0.716, 0.777, 0.013, 0.006);
  mirror(g, 0, 1.245, z + 0.035, w * 0.712, 0.774, 'tv');
  box(g, M.black, 0, 0.836, z, 0.14, 0.012, 0.024);
  box(g, M.base, 0, 0.835, z + 0.016, 0.009, 0.006, 0.003);
  rod(g, M.base, [0, 0.818, z], [0, 0.492, z], 0.007);
  for (const i of [-1, 1]) {
    const x = w * 0.394 + i * 0.06;
    disc(g, M.brass, x, 0.506, 0.055, 0.036, 0.02);
    disc(g, M.brass, x, 0.59 + i * 0.015, 0.055, 0.008, 0.163 + i * 0.034);
    disc(g, M.trim, x, 0.736 + i * 0.036, 0.055, 0.012, 0.142 + i * 0.021);
  }
  plant(g, -w * 0.392, 0.503, 0, 0.324, 'pale', 'ficus', 64);
  box(g, M.black, 0, 0.512, 0.083, 0.696, 0.043, 0.104, 0.016);
}
export function bookshelf(g, p) {
  const { w, d } = p,
    a = M.ash,
    h = p.id === 'guestBooks' ? 1.06 : 1.524;
  const n = h < 1.1 ? 3 : 4;
  for (const s of [-1, 1]) box(g, a, s * (w / 2 - 0.012), h / 2, 0, 0.025, h, d, 0.004);
  box(g, M.pale, 0, h * 0.5, -d / 2 + 0.012, w - 0.04, h, 0.015);
  for (let i = 0; i <= n; i++) {
    const y = 0.051 + ((h - 0.062) * i) / n;
    box(g, a, 0, y, 0, w, 0.024, d, 0.003);
    if (i > 0 && i < n) books(g, -w * 0.39, y + 0.012, 0.018, w * (i % 2 ? 0.58 : 0.76), 0.265, 555 * i);
  }
  box(g, M.base, 0, 0.245, d / 2 - 0.012, w - 0.034, 0.36, 0.024, 0.004);
  vase(g, -0.117, h + 0.003, -0.012, 0.85, '#44403a');
  bouquet(g, 0.106, h, 0.03, 0.343, false);
  shade(g, 0, 0, w * 1.28, d * 1.32);
}
export function standingLamp(g) {
  disc(g, M.blackMetal, 0, 0.018, 0, 0.167, 0.034);
  shade(g, 0, 0, 0.42, 0.42, 0.025);
  disc(g, M.brass, 0, 0.054, 0, 0.038, 0.045);
  disc(g, M.blackMetal, 0, 0.805, 0, 0.012, 1.51);
  const h = 1.583;
  disc(g, M.brass, 0, h - 0.068, 0, 0.052, 0.148);
  const m = glow('#f7e7c7', 0.36);
  turn(
    g,
    m,
    0,
    h,
    0,
    [
      [0.207, -0.138],
      [0.226, -0.107],
      [0.159, 0.115],
      [0.15, 0.135],
      [0.143, 0.133],
      [0.189, -0.126],
    ],
    42,
  );
  ball(g, M.bulb, 0, h - 0.016, 0, 0.067, 0.085, 0.067);
  ring(g, M.brass, 0, h + 0.131, 0, 0.149, 0.004);
}
export function chair(g, x, y, z, a, tint = '#232220', outdoor = false, cushion = null) {
  const p = group(g, x, y, z, a),
    m = outdoor ? M.teak : wood(tint);
  const seat = turn(
    p,
    m,
    0,
    0.451,
    0,
    [
      [0, -0.024],
      [0.166, -0.024],
      [0.185, -0.022],
      [0.202, -0.015],
      [0.208, -0.008],
      [0.21, 0.003],
      [0.208, 0.013],
      [0.203, 0.018],
      [0.19, 0.021],
      [0.171, 0.021],
      [0.132, 0.016],
      [0.071, 0.011],
      [0, 0.009],
    ],
    40,
  );
  seat.scale.z = 0.97;
  if (cushion) pad(p, cushion);
  for (const s of [-1, 1])
    for (const q of [-1, 1]) {
      const x = s * 0.127,
        z = q * 0.121;
      const foot = [x * 1.41, 0.006, z * 1.46];
      rod(p, m, foot, [x, 0.445, z], 0.0116, 0.0186, 14);
      disc(p, M.black, foot[0], 0.003, foot[2], 0.011, 0.006, 12);
      rod(p, m, [x * 1.032, 0.408, z * 1.032], [x, 0.434, z], 0.0188, 0.0224, 14);
      if (q > 0) rod(p, m, [x * 1.27, 0.163, -0.154], [x * 1.27, 0.163, 0.154], 0.0096, 0.0096, 10);
    }
  rod(p, m, [-0.159, 0.163, 0], [0.159, 0.163, 0], 0.0091, 0.0091, 12);
  // A single steam-bent rail. Its high, wide centre supports the back,
  // tapering in height towards the ends where fingers wrap around it.
  const profile = (t) => {
    const a = (t - 0.5) * 3.78,
      bend = Math.cos(a);
    return [0.232 * Math.sin(a), 0.745 + 0.068 * bend, -0.212 * bend - 0.011, a];
  };
  const arc = (t, r) => {
    const [x, y, z, a] = profile(t);
    const tip = 0.754 + 0.246 * Math.min(1, Math.min(t, 1 - t) * 80) ** 0.42;
    const b = r * PI * 2,
      side = 0.0157 * Math.sin(b) * tip;
    const lift = (0.019 + 0.0139 * Math.cos(a)) * Math.cos(b) * tip;
    return [x + Math.sin(a) * side, y + lift, z - Math.cos(a) * side - lift * 0.16];
  };
  patch(p, m, 56, 12, arc, [0.846, 0.145]);
  for (const t of [0, 1]) {
    const [x, y, z, a] = profile(t);
    ball(p, m, x, y, z, 0.012, 0.013, 0.012, 12);
  }
  for (const t of [0.014, 0.165, 0.288, 0.395, 0.5, 0.605, 0.712, 0.835, 0.986]) {
    const [x, y, z] = profile(t);
    const bottom = [x * (t > 0.08 && t < 0.92 ? 0.707 : 0.814), 0.449, z * 0.765];
    const end = [x, y - 0.006, z];
    const v = V(...end).sub(V(...bottom)),
      len = v.length();
    const pin = turn(
      p,
      m,
      ...bottom,
      [
        [0.009, 0],
        [0.011, 0.028],
        [0.009, len * 0.27],
        [0.0076, len * 0.72],
        [0.0086, len - 0.016],
        [0.0096, len],
      ],
      10,
    );
    pin.quaternion.setFromUnitVectors(V(0, 1, 0), v.normalize());
  }
  shade(p, 0, 0.021, 0.58, 0.61, 0.013, 0.18);
}
export function dinner(g, p, c) {
  const { w, d, k } = p,
    h = 0.748;
  const { W, D, sx, sz, seats, round, bench, outdoor: outside } = diningLayout(p);
  const m = outside ? M.teak : wood(color(c, 'table')),
    t = outside ? '#a77b54' : color(c, 'chairs');
  if (k === 'bistro') g.scale.set(sx, 1, sz);
  if (round) {
    turn(
      g,
      m,
      0,
      h,
      0,
      [
        [0, -0.021],
        [W * 0.476, -0.021],
        [W * 0.498, -0.009],
        [W * 0.5, 0.014],
        [W * 0.497, 0.021],
        [0, 0.021],
      ],
      54,
    );
    const mat = M.blackMetal;
    if (!outside) {
      for (const a of [-1, 1])
        for (const b of [-1, 1]) {
          const x = a * W * 0.174,
            z = b * W * 0.17;
          rod(g, mat, [x * 1.085, 0.024, z * 1.085], [x * 0.5, h - 0.02, z * 0.5], 0.018, 0.022);
          rod(g, mat, [x * 1.085, 0.029, z * 1.085], [-x * 1.085, 0.029, -z * 1.085], 0.0145);
        }
    } else {
      disc(g, mat, 0, 0.022, 0, 0.219, 0.034);
      disc(g, mat, 0, h / 2, 0, 0.034, h - 0.05);
    }
    for (const seat of seats) chair(g, seat.x, 0, seat.z, seat.a, t, outside);
  } else {
    if (outside) {
      const boards = ['#b2855d', '#ab825f', '#a07853', '#a88159', '#b58962', '#a87953', '#a57852', '#b48a63'];
      for (let i = 0; i < 8; i++)
        box(g, wood(boards[i], false, 'teak'), 0, h, ((i - 3.5) * D) / 8, W, 0.05, D / 8 - 0.006, 0.005);
      for (const s of [-1, 1]) {
        box(g, m, 0, h - 0.061, s * (D * 0.5 - 0.101), W - 0.173, 0.081, 0.036, 0.004);
        box(g, m, s * (W * 0.5 - 0.094), h - 0.059, 0, 0.043, 0.075, D - 0.067, 0.005);
        for (const z of [-1, 1])
          disc(
            g,
            M.brushed,
            s * (W * 0.5 - 0.093),
            0.696,
            z * (D * 0.5 - 0.081),
            0.007,
            0.014,
            9,
          ).rotation.x = PI / 2;
      }
    } else box(g, m, 0, h, 0, W, 0.046, D, 0.022, 3);
    legs(g, m, W - 0.194, D - 0.173, 0.006, h - 0.023, 0.036, 0.037);
    for (const seat of seats)
      if (!seat.bench)
        chair(g, seat.x, 0, seat.z, seat.a, t, outside, outside ? color(c, 'deckCloth') : null);
    if (bench) {
      box(g, M.oak, 0, 0.235, -0.664, W, 0.46, 0.398, 0.018, 2);
      softbox(g, cloth('#aea18d'), 0, 0.504, -0.664, W, 0.086, 0.402, 0.035, 0.01);
      box(g, M.pale, 0, 0.646, -0.834, W, 0.383, 0.064, 0.029);
    }
  }
  shade(g, 0, 0, W * 1.35, D * 1.62, 0.015, 0.29);
  if (c.still && !outside) {
    const y = h + (round ? 0.0214 : 0.0234);
    bouquet(g, 0.045, y, 0, 0.425);
    votive(g, -0.177, y, -0.062, 0.83);
  }
  if (outside) {
    if (k === 'alfresco') {
      if (!c.pergola && c.shade !== 2) parasol(g, c.shade === 1);
      setTable(g, W, D, h - 0.002, seats, c.patioSetting);
    } else votive(g, 0, h + 0.023, 0.04);
  }
}
