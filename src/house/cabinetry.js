import { planFor } from './survey.js';
import { group, box, disc, ring, turn, rod, curve, ball, shade } from '../rendering/geometry.js';
import { M, cloth, ceramic, material } from '../rendering/materials.js';
import { PI } from './site.js';
import { wardrobes } from '../planner/movement.js';
import { hanging, storageBin, trainers } from './private.js';

export function movingPart(g, rig, id, x, y, z, apply) {
  const pivot = group(g, x, y, z);
  pivot.userData.articulated = true;
  pivot.userData.openId = id;
  rig.attach(id, (t) => apply(pivot, t));
  return group(pivot, -x, -y, -z);
}
export function assembly(parent, rig, id) {
  if (!rig) return parent;
  const { axis, left, y, z, x1, x2, travel, sign } = rig.get(id).spec;
  if (axis === 'down')
    return movingPart(parent, rig, id, 0, y, z - 0.012, (p, t) => (p.rotation.x = t * PI * 0.5));
  if (axis === 'rail')
    return movingPart(parent, rig, id, 0, 0, 0, (p, t) => (p.position.x = t * travel * sign));
  if (axis === 'slide') return movingPart(parent, rig, id, 0, 0, 0, (p, t) => (p.position.z = t * travel));
  return movingPart(
    parent,
    rig,
    id,
    left ? x1 + 0.005 : x2 - 0.005,
    0,
    z,
    (p, t) => (p.rotation.y = (left ? -1 : 1) * t * PI * 0.5),
  );
}
const sides = [-1, 1];
function carcass(g, m, x1, x2, y, top, depth) {
  const x = (x1 + x2) / 2,
    w = x2 - x1;
  box(g, m, x, (y + top) / 2, 0.016, w, top - y, 0.02);
  for (const a of [x1 + 0.006, x2 - 0.006])
    box(g, m, a, (y + top) * 0.5, depth * 0.5, 0.012, top - y, depth, 0.0015);
  for (const a of [y + 0.009, top - 0.009])
    box(g, m, x, a, depth * 0.5, w - 0.02, 0.017, depth - 0.004, 0.0015);
}
function cup(g, x, y, z, tint) {
  const m = ceramic(tint),
    c = group(g, x, y, z, 18);
  turn(
    c,
    m,
    0,
    0,
    0,
    [
      [0, 0],
      [0.029, 0],
      [0.034, 0.006],
      [0.041, 0.018],
      [0.042, 0.087],
      [0.041, 0.091],
      [0.038, 0.091],
      [0.037, 0.018],
      [0.032, 0.011],
      [0, 0.01],
    ],
    22,
  );
  curve(
    c,
    m,
    [
      [0.039, 0.074, 0],
      [0.062, 0.07, 0],
      [0.066, 0.051, 0],
      [0.054, 0.031, 0],
      [0.039, 0.025, 0],
    ],
    0.0048,
    13,
  );
}
function plates(g, x, y, z, w = 1, n = 5, deep = false) {
  const ceramicBody = ceramic(deep ? '#aab8ad' : '#f1ede5');
  for (let i = 0; i < n; i++) {
    const p = group(g, x, y + i * (deep ? 0.019 : 0.016), z);
    p.scale.set(w, deep ? 2 : 1, w);
    turn(
      p,
      ceramicBody,
      0,
      0,
      0,
      [
        [0, 0],
        [0.064, 0],
        [0.065, 0.004],
        [0.088, 0.009],
        [0.117, 0.027],
        [0.12, 0.03],
        [0.119, 0.032],
        [0.114, 0.033],
        [0.09, 0.016],
        [0.071, 0.011],
        [0, 0.011],
      ],
      22,
    );
  }
}
function jars(g, x, y, z, d = 3, h = 0.116) {
  for (let j = 0; j < d; j++) {
    const o = group(g, x + (j - (d - 1) * 0.5) * 0.084, y, z);
    const top = h * (0.86 + 0.069 * ((j + 2) % 3));
    const tint = ['#c09467', '#977a60', '#b7ae8d', '#a69075'][j % 4];
    disc(o, ceramic(tint), 0, top * 0.5, 0, 0.036, top, 19);
    disc(o, M.porcelain, 0, top * 0.54, 0, 0.0365, top * 0.312, 21);
    disc(o, M.walnut, 0, top + 0.006, 0, 0.038, 0.012, 20);
    ring(o, M.brushed, 0, top, 0, 0.036, 0.0018, false, 19);
  }
}
function cutlery(g, w) {
  box(g, M.ash, 0, 0.01, 0, w, 0.018, 0.449, 0.004);
  for (let i = 0; i < 5; i++)
    box(g, M.pale, (i / 4 - 0.5) * (w - 0.006), 0.034, 0.075, 0.007, 0.047, 0.284, 0.002);
  for (const z of [-0.221, -0.067, 0.219]) box(g, M.pale, 0, 0.037, z, w - 0.003, 0.046, 0.008, 0.002);
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 3; j++) {
      const p = group(
        g,
        ((i + 0.5) / 4 - 0.5) * w + 0.015 * (j - 1),
        0.029 + 0.0035 * j,
        0.073,
        j * 1.52 - 2,
      );
      box(p, M.brushed, 0, 0, 0.039, 0.012, 0.003, 0.138, 0.0013);
      if (i === 1) {
        box(p, M.brushed, 0, 0, -0.045, 0.022, 0.003, 0.034, 0.0012);
        for (let n = 0; n < 4; n++) box(p, M.steel, 0.006 * (n - 1.5), 0, -0.081, 0.0027, 0.002, 0.049);
      } else if (i === 2) box(p, M.steel, 0, 0, -0.071, 0.016, 0.002, 0.092, 0.001);
      else ball(p, M.brushed, 0, 0.003, -0.056, 0.017, 0.007, i ? 0.026 : 0.033, 10);
    }
  for (const s of sides)
    rod(g, M.oak, [s * 0.132, 0.031, -0.138], [s * 0.011, 0.031, -0.13], 0.008, 0.007, 8);
}
function saucepan(g, x, y, z, r) {
  const body = material('ceramic nonstick', { color: '#464444', roughness: 0.425, metalness: 0.517 });
  turn(
    g,
    body,
    x,
    y,
    z,
    [
      [0, 0],
      [r * 0.75, 0],
      [r, 0.024],
      [r, 0.084],
      [r * 0.94, 0.084],
      [r * 0.94, 0.029],
      [r * 0.75, 0.009],
      [0, 0.009],
    ],
    28,
  );
  ring(g, M.brushed, x, y + 0.084, z, r * 0.975, 0.0024);
  rod(g, M.steel, [x, y + 0.067, z + r - 0.009], [x, y + 0.077, z + r + 0.043], 0.011, 0.009);
  rod(g, M.blackMetal, [x, y + 0.077, z + r + 0.03], [x, y + 0.091, z + r + 0.145], 0.013, 0.018);
}
export function drawer(g, spec) {
  const { id, x1, x2, y, top, z } = spec,
    x = (x1 + x2) / 2,
    w = x2 - x1 - 0.057;
  const under = id === 'drawer11',
    depth = under ? 0.372 : 0.499;
  const tray = group(g, x, y + 0.041, z - 0.024 - depth * 0.5),
    high = under ? 0.069 : (top - y) * 0.57;
  box(tray, M.base, 0, -0.008, 0, w, 0.016, depth, 0.003);
  for (const s of sides) {
    box(tray, M.brushed, s * (w * 0.5 - 0.006), high * 0.5, 0, 0.014, high, depth, 0.003);
    box(tray, M.steel, s * (w * 0.5 + 0.003), 0.011, 0, 0.009, 0.023, depth - 0.024, 0.003);
    rod(
      tray,
      M.chrome,
      [s * (w * 0.5 - 0.005), high, -depth * 0.5],
      [s * (w * 0.5 - 0.005), high, depth * 0.5],
      0.0042,
      0.0042,
      8,
    );
  }
  box(tray, M.trim, 0, high * 0.5, -depth * 0.5 + 0.009, w - 0.023, high, 0.017, 0.002);
  if (id === 'drawer22') cutlery(tray, w - 0.038);
  else if (id === 'drawer10') {
    for (const s of sides) {
      const size = w * 0.43,
        c = s * w * 0.234;
      box(tray, s > 0 ? '#697565' : '#aaa599', c, 0.143, 0, size, 0.28, 0.414, 0.018, 2);
      box(tray, '#313633', c, 0.284, 0, size - 0.022, 0.003, 0.384, 0.002);
    }
  } else if (id === 'drawer11') {
    for (const s of sides)
      for (let i = 0; i < 3; i++)
        box(
          tray,
          cloth(s > 0 ? '#b9baaa' : '#d7c6ad'),
          s * 0.153,
          0.018 + 0.035 * i,
          0.021,
          0.23,
          0.034,
          0.267,
          0.015,
          2,
        );
  } else if (id === 'drawer21' || id === 'drawer20') {
    plates(tray, 0, 0.004, -0.064, 1.15, 7, id === 'drawer20');
    plates(tray, 0.054, 0.005, 0.146, 0.592, 4, true);
  } else if (id === 'drawer30' || id === 'drawer31')
    saucepan(tray, 0, 0.006, -0.086, id === 'drawer31' ? 0.101 : 0.135);
  else if (id === 'drawer32') {
    for (let i = -2; i <= 2; i++) {
      const m = i < 0 ? M.oak : M.walnut;
      rod(tray, m, [i * 0.059, 0.026, 0.162], [i * 0.054, 0.029, -0.121], 0.008, 0.011);
      ball(tray, m, i * 0.054, 0.032, -0.137, 0.025, 0.01, 0.049, 12);
    }
  } else for (let i = -1; i <= 1; i++) jars(tray, 0, 0.003, i * 0.126, 4, id === 'drawer52' ? 0.082 : 0.156);
}
export function lowerBody(g, x1, x2, slot) {
  carcass(g, M.base, x1, x2, 0.125, slot === 1 ? 0.676 : 0.873, 0.575);
  for (const y of slot === 1 ? [0.155, 0.548] : [0.154, 0.45, 0.731]) {
    for (const x of [x1 + 0.016, x2 - 0.016]) box(g, M.steel, x, y, 0.297, 0.013, 0.024, 0.522, 0.003);
  }
}
export function cupboard(g, spec, i) {
  const { x1, x2, y, top, z } = spec,
    x = (x1 + x2) * 0.5,
    w = x2 - x1,
    depth = z - 0.032;
  const count = i >= 7 ? 1 : i === 0 ? 2 : 3;
  carcass(g, M.base, x1, x2, y, top, depth);
  for (let j = 0; j < count; j++) {
    const h = y + (j * (top - y)) / count;
    if (j) box(g, M.trim, x, h + 0.009, depth * 0.5, w - 0.028, 0.018, depth - 0.009, 0.002);
    const p = group(g, x, h + 0.019, depth - 0.132);
    if (i >= 7) {
      storageBin(p, cloth('#ad9b7f'), 0, 0.129, -0.143, 0.493, 0.244, 0.453, 0);
    } else if (i === 1 || i === 0 || i === 2) {
      const n = i ? 3 : 4;
      for (let s = 0; s < n; s++) {
        const mx = (s - (n - 1) * 0.5) * 0.111;
        const tint = ['#e6e2d3', '#aeb6a7', '#a37d64', '#d3c7b1'][(s + j) % 4];
        if (i === 2)
          turn(
            p,
            ceramic('#a9c2c3'),
            mx,
            0,
            0.017,
            [
              [0, 0],
              [0.026, 0],
              [0.036, 0.123],
              [0.032, 0.123],
              [0.023, 0.008],
              [0, 0.008],
            ],
            18,
          );
        else cup(p, mx, 0, 0.033, tint);
      }
    } else if (i === 6 || (i === 5 && j === 2)) jars(p, 0, 0, 0.027, i === 5 ? 5 : 3, 0.163);
    else if (i === 5) box(p, '#bbbcb6', 0, 0.141, -0.063, 0.284, 0.305, 0.217, 0.024);
    else plates(p, 0, 0, 0, 0.961, 5, j % 2 === 0);
    shade(p, 0, 0, w * 0.883, 0.224, 0.002, 0.48);
  }
  for (const h of [y + 0.083, top - 0.111])
    box(g, M.brushed, spec.left ? x1 + 0.029 : x2 - 0.029, h, depth - 0.04, 0.033, 0.062, 0.07, 0.004);
}

export function dishwasher(g, p) {
  const x = 0.342,
    mat = material('dish interior', { color: '#707570', metalness: 0.61, roughness: 0.48 });
  carcass(g, mat, 0.042, 0.642, 0.125, 0.869, 0.54);
  for (const s of sides) box(g, M.steel, x + 0.284 * s, 0.486, 0.547, 0.022, 0.721, 0.038, 0.002);
  box(p, M.steel, x, 0.493, 0.568, 0.563, 0.697, 0.028, 0.008);
  box(p, M.brushed, x, 0.465, 0.553, 0.49, 0.508, 0.013, 0.008);
  box(p, M.base, 0.223, 0.702, 0.54, 0.201, 0.094, 0.02, 0.006);
  disc(p, '#afb4ae', 0.269, 0.702, 0.528, 0.032, 0.011).rotation.x = PI / 2;
  for (let i = 0; i < 6; i++) box(p, '#8e928a', 0.19, 0.67 + 0.011 * i, 0.53, 0.071, 0.003, 0.004);
  for (const j of [0, 1]) {
    const basket = group(g, x, j ? 0.545 : 0.194, 0.289);
    for (let i = 0; i < 16; i++) {
      const delta = (i - 7.5) * 0.032;
      rod(basket, M.brushed, [delta, 0.002, -0.224], [delta, 0.002, 0.224], 0.0024, 0.0024, 6);
      if (i % 2 === 0) rod(basket, M.brushed, [-0.241, 0, delta], [0.241, 0, delta], 0.0024, 0.0024, 6);
      for (const s of sides)
        rod(basket, M.brushed, [delta, 0, s * 0.224], [delta, 0.113, s * 0.224], 0.0023, 0.0023, 6);
    }
    for (const s of sides)
      for (const h of [0.043, 0.113]) {
        rod(basket, M.brushed, [-0.241, h, 0.224 * s], [0.241, h, 0.224 * s], 0.003, 0.003, 6);
        rod(basket, M.brushed, [0.241 * s, h, -0.224], [0.241 * s, h, 0.224], 0.003, 0.003, 6);
      }
    if (j) {
      for (let k = 0; k < 4; k++) {
        const c = group(basket, (k - 1.5) * 0.113, 0.092, 0.146);
        c.rotation.x = PI;
        cup(c, 0, 0, 0, k % 2 ? '#adc0ab' : '#b27955');
      }
    } else {
      for (let k = 0; k < 7; k++) {
        const c = group(basket, (k - 3) * 0.052, 0.137, 0.071);
        c.rotation.z = 1.44;
        plates(c, 0, 0, 0, 1.08, 1);
      }
    }
  }
}
export function coldStorage(g, door, x, frozen) {
  const liner = material('cool white', { color: '#ecefeb', emissive: '#cce3ef', emissiveIntensity: 0.146 });
  const rim = ceramic('#b2bab7');
  carcass(g, liner, x - 0.299, x + 0.299, 0.111, 2.018, 0.547);
  const p = group(g, x, 0.155, 0.01);
  box(p, M.light, 0, 1.832, 0.269, 0.363, 0.014, 0.143, 0.004);
  for (const s of sides) {
    box(p, M.base, s * 0.267, 0.925, 0.271, 0.039, 1.847, 0.49, 0.017);
    box(p, M.brushed, s * 0.277, 0.925, 0.529, 0.03, 1.847, 0.029, 0.004);
  }
  for (let i = 0; i < 7; i++) {
    const y = 0.011 + i * 0.261;
    const bin = frozen || i < 2;
    box(p, liner, 0, y, 0.248, 0.497, 0.015, 0.418, 0.004);
    box(p, rim, 0, y, 0.461, 0.495, 0.019, 0.016, 0.004);
    if (bin) {
      box(p, ceramic('#cfdcd9'), 0, y + 0.112, 0.257, 0.47, 0.194, 0.414, 0.016);
      box(p, rim, 0, y + 0.191, 0.468, 0.444, 0.025, 0.013, 0.004);
    } else if (i === 2) {
      for (let j = 0; j < 11; j++) {
        const r = (j % 3) * 0.096;
        ball(
          p,
          j % 3 === 0 ? '#ab583d' : '#94a354',
          0.167 - Math.floor(j / 3) * 0.094,
          y + 0.05,
          r + 0.185,
          0.044,
          0.043,
          0.043,
          12,
        );
      }
    } else if (i === 3 || i === 5) jars(p, -0.012, y + 0.008, 0.331, 5, 0.173);
    else if (i === 4) {
      plates(p, 0.087, y + 0.008, 0.261, 0.943, 3, true);
      jars(p, -0.13, y + 0.008, 0.33, 1, 0.131);
    }
  }
  const b = group(door, x, 0.11, 0.552);
  box(b, liner, 0, 0.953, -0.003, 0.517, 1.81, 0.023, 0.011);
  for (const y of [0.209, 0.579, 1.042, 1.411]) {
    box(b, liner, 0, y, -0.066, 0.478, 0.018, 0.101, 0.006);
    box(b, rim, 0, y + 0.044, -0.111, 0.468, 0.071, 0.01, 0.004);
    if (!frozen) jars(b, 0, y + 0.009, -0.062, 4, 0.146);
  }
}
export function ovenInterior(g, oven) {
  const m = material('oven enamel', { color: '#323432', metalness: 0.185, roughness: 0.317 });
  carcass(g, m, oven - 0.298, oven + 0.298, 0.177, 0.76, 0.565);
  for (const [y, h] of [
    [0.155, 0.07],
    [0.813, 0.135],
  ])
    box(g, M.steel, oven, y, 0.589, 0.596, h, 0.057, 0.006);
  const p = group(g, oven, 0.465, 0.017);
  box(p, M.smoked, 0, 0, 0.013, 0.545, 0.493, 0.029, 0.007);
  disc(p, M.steel, 0, 0, 0.033, 0.128, 0.018, 29).rotation.x = PI / 2;
  for (let j = 1; j <= 6; j++) ring(p, M.black, 0, 0, 0.044, 0.017 * j, 0.004, true, 33);
  for (const s of sides) {
    box(p, M.steel, s * 0.28, 0, 0.553, 0.034, 0.548, 0.019, 0.004);
    for (let i = 0; i < 5; i++) {
      const y = (i - 2) * 0.079;
      rod(p, M.brushed, [s * 0.25, y, 0.052], [s * 0.25, y, 0.515], 0.004, 0.004, 9);
    }
    box(p, M.light, s * 0.231, 0.192, 0.432, 0.034, 0.024, 0.067, 0.009);
  }
  for (const y of [-0.068, 0.09]) {
    for (let k = -8; k <= 8; k++)
      rod(p, M.steel, [0.029 * k, y, 0.071], [0.029 * k, y, 0.508], 0.0023, 0.0023, 7);
    for (const z of [0.075, 0.507]) rod(p, M.brushed, [-0.253, y, z], [0.253, y, z], 0.005, 0.005, 10);
  }
  box(p, m, 0, -0.14, 0.258, 0.491, 0.024, 0.415, 0.004);
}
export function microwaveInterior(u) {
  const m = ceramic('#90918b');
  carcass(u, m, 0.053, 0.51, 1.488, 1.862, 0.342);
  box(u, M.steel, 0.566, 1.676, 0.333, 0.132, 0.402, 0.067, 0.002);
  for (const y of [1.493, 1.859]) box(u, M.steel, 0.286, y, 0.335, 0.47, 0.034, 0.055, 0.003);
  disc(u, M.base, 0.281, 1.529, 0.176, 0.144, 0.012, 32);
  ring(u, M.brushed, 0.281, 1.537, 0.176, 0.135, 0.0028);
}

// The high and low panels share a rail and a single driver. Each leaf
// passes only its partner, on a separate track clear of the pull trim.
export function wardrobeUnits(low, high, cap, rig = null, c) {
  const faces = planFor(c).fixed;
  for (const [start, end, room] of wardrobes) {
    const face = faces[room === 'bed' ? 0 : 1].x,
      depth = 4.496 - face;
    const origin = 4.496 - (0.628 * depth) / 0.703;
    const p = group(low, origin, 0, (start + end) / 2, -90),
      h = group(high, origin, 0, (start + end) / 2, -90);
    p.scale.z = h.scale.z = depth / 0.703;
    const w = end - start;
    if (!rig) {
      box(p, M.base, 0, 0.462, -0.315, w, 0.9, 0.623);
      box(h, M.base, 0, 1.805, -0.315, w, 1.79, 0.623);
    } else {
      box(h, M.base, 0, 1.355, -0.614, w, 2.69, 0.019);
      box(h, M.base, 0, 2.631, -0.316, w, 0.136, 0.626);
      box(p, M.base, 0, 0.042, -0.314, w, 0.084, 0.625);
      for (let j = 0; j <= 4; j++) box(h, M.trim, ((j - 2) * w) / 4, 1.319, -0.312, 0.022, 2.48, 0.551);
    }
    box(cap, '#c7c1b4', face + depth / 2, 0.927, (start + end) / 2, depth, 0.027, w);
    for (let i = 0; i < 4; i++) {
      const x = -w / 2 + w / 8 + (i * w) / 4,
        z = i % 2 ? 0.006 : 0.056;
      const id = room + 'Bay' + i,
        edge = x + (i % 2 ? -1 : 1) * (w / 8 - 0.017);
      for (const [root, y, span] of [
        [p, 0.488, 0.87],
        [h, 1.741, 1.64],
      ]) {
        const g = assembly(root, rig, id);
        box(g, M.trim, x, y, z, w / 4 - 0.006, span, 0.032, 0.003);
        for (const j of sides)
          box(g, '#d2d3d0', x + j * (w / 8 - 0.012), y, z + 0.018, 0.018, span, 0.008, 0.002);
        box(g, '#b3b5b2', edge, y, z + 0.024, 0.018, span, 0.008, 0.002);
        box(g, '#70726e', edge, y, z + 0.029, 0.006, span, 0.002);
        box(g, M.brushed, edge - 0.005, y, z + 0.031, 0.003, span, 0.004, 0.001);
      }
      if (!rig) continue;
      const bay = group(h, x, 0, -0.309);
      for (const y of [0.312, 2.107]) box(bay, M.trim, 0, y, 0, w / 4 - 0.023, 0.024, 0.551, 0.002);
      const palette = ['#4a5449', '#9b6b56', '#ede9dc', '#3b3e40', '#bea569', '#c5b8a6', '#a5b6b9'];
      const fabric = cloth(palette[(i + 3) % palette.length]);
      for (const s of sides) storageBin(bay, fabric, w * 0.053 * s, 2.278, 0.021, w * 0.094, 0.303, 0.402, 0);
      if (room === 'hall' ? i !== 2 : i === 0 || i === 2) {
        rod(bay, M.brushed, [-w / 8, 1.921, 0], [w / 8, 1.921, 0], 0.0145, 0.0145, 14);
        for (let j = 0; j < 7; j++) {
          const rail = group(bay, (j - 3) * w * 0.028, 0, 0, 90);
          hanging(
            rail,
            0,
            1.912,
            0,
            palette[(j + 3 * i) % 7],
            room === 'hall' ? 0.921 + 0.061 * (j % 4) : 0.833 + 0.064 * (j % 3),
            0.417,
          );
        }
        if (room === 'hall') for (let j = 0; j < 4; j++) trainers(group(bay, 0, -0.031, 0), j);
        else storageBin(bay, fabric, 0, 0.193, 0, w / 4 - 0.116, 0.192, 0.426, 0);
        storageBin(bay, cloth('#cfc1a6'), 0, 0.481, 0, w / 4 - 0.116, 0.29, 0.439, 0);
      } else {
        for (let j = 0; j < 5; j++) {
          const y = 0.635 + j * 0.304;
          box(bay, M.trim, 0, y, 0, w / 4 - 0.023, 0.024, 0.546, 0.003);
          if (j % 2 === 0)
            for (const s of sides) {
              for (let k = 0; k < 4; k++) {
                const stack = box(
                  bay,
                  cloth(palette[(k + i + (s + 1) * j) % 7], true),
                  s * w * 0.054 + 0.007 * Math.sin(k * 3),
                  y + 0.038 + k * 0.048,
                  0.018,
                  0.242,
                  0.051,
                  0.365,
                  0.022,
                  2,
                );
                stack.rotation.y = 0.048 * Math.cos(k * 10);
              }
            }
          else storageBin(bay, cloth('#d2c8ae'), 0, y + 0.142, 0, w / 4 - 0.165, 0.237, 0.421, 0);
        }
        storageBin(bay, fabric, 0, 0.203, 0, w / 4 - 0.118, 0.192, 0.43, 0);
      }
    }
    box(p, M.brushed, 0, 0.035, 0.021, w, 0.042, 0.098);
    for (const offset of [0.006, 0.056]) box(p, '#5e615a', 0, 0.055, offset, w, 0.005, 0.01);
    box(h, M.trim, 0, 2.602, 0.021, w, 0.055, 0.113);
  }
}
