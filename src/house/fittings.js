import { objectAt } from '../furniture/objects.js';
import { creases, stitched } from '../furniture/textiles.js';
import * as T from 'three';
import { assembly, drawer, lowerBody, cupboard, coldStorage, dishwasher } from './cabinetry.js';
import { lowerBays, upperBays } from '../planner/movement.js';
import { appliances, coffeeCorner, utensils } from './appliances.js';
import { laundryPair } from './laundry.js';
import { mirror } from '../rendering/reflections.js';
import { M, cloth, material, ceramic, picture } from '../rendering/materials.js';
import {
  group,
  mesh,
  memo,
  box,
  block,
  cyl,
  disc,
  rod,
  ring,
  curve,
  ball,
  shade,
  turn,
  patch,
  plane,
} from '../rendering/geometry.js';
import { PI, W } from './site.js';
import { color } from '../planner/design.js';
import { plant, vase, art, rug } from './decor.js';
import { softbox } from '../furniture/seating.js';

function pull(g, x, y, z, vertical = false, span = 0.128, mat = M.chrome) {
  const h = span * 0.5,
    bend = 0.0102;
  const point = (u, d) => (vertical ? [x, y + u, z + d] : [x + u, y, z + d]);
  // Akleja and T1 both have a continuous rounded bend at the post and
  // a slightly wider circular foot at each mounting centre.
  const path = [];
  for (const s of [-1, 1]) {
    const pos = point(h * s, 0.0026);
    disc(g, mat, ...pos, 0.0073, 0.0052, 14).rotation.x = PI / 2;
    const foot = point(h * s, 0.0046);
    disc(g, mat, ...foot, 0.0053, 0.0044, 14).rotation.x = PI / 2;
  }
  path.push(point(-h, 0.003), point(-h, 0.015));
  for (let i = 0; i < 6; i++)
    path.push(point(-h + bend * (1 - Math.cos((PI * i) / 10)), 0.018 + bend * Math.sin((PI * i) / 10)));
  path.push(point(-h * 0.6, 0.0282), point(0, 0.0282), point(h * 0.6, 0.0282));
  for (let i = 5; i >= 0; i--)
    path.push(point(h - bend * (1 - Math.cos((PI * i) / 10)), 0.018 + bend * Math.sin((PI * i) / 10)));
  path.push(point(h, 0.015), point(h, 0.003));
  curve(g, mat, path, 0.0048, 31, 9);
}
function face(g, x1, x2, y1, y2, z, mat = M.dim, a = 'top', span = 0.128) {
  const width = x2 - x1;
  box(g, mat, (x1 + x2) / 2, (y1 + y2) / 2, z - 0.012, width - 0.006, y2 - y1 - 0.005, 0.024, 0.0025, 1);
  if (a === 'top') pull(g, (x1 + x2) / 2, y2 - 0.059, z, false, span);
  if (a === 'left' || a === 'right')
    pull(g, a === 'left' ? x1 + 0.046 : x2 - 0.046, y1 + 0.139, z, true, span);
}
// Sweep a rounded rectangle from the outside edge, over the lip and down
// to the waste. Each ring defines width, depth, corner radius, height and
// an optional shift to leave a ledge behind the bowl for the mixer.
function bowl(g, m, x, z, profile) {
  const count = 9;
  return patch(
    g,
    m,
    4 * count,
    profile.length - 1,
    (u, v) => {
      const i = Math.round(u * 4 * count) % (4 * count),
        corner = Math.floor(i / count);
      const [w, d, r, y, dz = 0] = profile[Math.round(v * (profile.length - 1))];
      const a = PI * 0.5 * (corner + (i % count) / (count - 1));
      const dx = (corner === 0 || corner === 3 ? 1 : -1) * (w * 0.5 - r) + Math.cos(a) * r;
      const depth = (corner < 2 ? 1 : -1) * (d * 0.5 - r) + Math.sin(a) * r;
      return [x + dx, y, z + depth + dz];
    },
    [1, 1],
    true,
  );
}
function strainer(g, x, y, z) {
  disc(g, M.brushed, x, y, z, 0.048, 0.004, 40);
  ring(g, M.chrome, x, y + 0.002, z, 0.0465, 0.0021);
  disc(g, M.black, x, y + 0.002, z, 0.037, 0.002);
  disc(g, M.brushed, x, y + 0.005, z, 0.033, 0.004, 40);
  for (let i = 0; i < 12; i++) {
    const a = (PI * i) / 6;
    box(
      g,
      M.black,
      x + 0.024 * Math.sin(a),
      y + 0.007,
      z + 0.024 * Math.cos(a),
      0.004,
      0.001,
      0.012,
      0.0004,
    ).rotation.y = a;
  }
  disc(g, M.chrome, x, y + 0.009, z, 0.012, 0.004);
}
function spout(g, x, y, z, tall = true) {
  const p = group(g, x, y, z);
  if (tall) {
    disc(p, M.chrome, 0, 0.022, 0, 0.032, 0.044);
    disc(p, M.chrome, 0, 0.099, 0, 0.022, 0.19);
    curve(
      p,
      M.chrome,
      [
        [0, 0.165, 0],
        [0, 0.292, 0],
        [0, 0.358, 0.031],
        [0, 0.378, 0.087],
        [0, 0.369, 0.155],
        [0, 0.325, 0.203],
        [0, 0.269, 0.211],
      ],
      0.013,
      22,
      10,
    );
    disc(p, M.chrome, 0, 0.264, 0.211, 0.018, 0.036);
    rod(p, M.chrome, [0.014, 0.078, 0], [0.056, 0.078, 0], 0.024);
    rod(p, M.chrome, [0.055, 0.084, 0.013], [0.057, 0.154, 0.027], 0.007);
  } else {
    // A close-fitting chrome lever, separate cartridge ring and aerator.
    turn(
      p,
      M.chrome,
      0,
      0,
      0,
      [
        [0.029, 0],
        [0.029, 0.003],
        [0.027, 0.006],
        [0.024, 0.006],
        [0.0225, 0.01],
        [0.021, 0.117],
        [0.021, 0.14],
        [0.019, 0.143],
        [0.016, 0.143],
        [0.016, 0.15],
        [0, 0.15],
      ],
      32,
    );
    ring(p, M.blackMetal, 0, 0.145, 0, 0.018, 0.00135);
    const arm = group(p, 0, 0.122, 0.01);
    arm.rotation.x = -0.042;
    box(arm, M.chrome, 0, 0, 0.054, 0.035, 0.021, 0.129, 0.008, 3);
    disc(arm, M.chrome, 0, -0.013, 0.105, 0.0138, 0.011, 24);
    disc(arm, M.blackMetal, 0, -0.0193, 0.105, 0.0115, 0.0026, 22);
    const lever = group(p, 0, 0.154, 0);
    lever.rotation.x = -0.097;
    disc(lever, M.chrome, 0, 0.001, 0, 0.022, 0.017, 32);
    box(lever, M.chrome, 0, 0.005, 0.041, 0.031, 0.009, 0.101, 0.004, 3);
    for (const i of [-1, 1])
      ball(lever, i > 0 ? '#344d73' : '#b24129', i * 0.005, -0.002, 0.021, 0.0021, 0.0021, 0.001, 10);
  }
}
function soap(g, x, y, z, tint = '#8b582d', scale = 1) {
  const p = group(g, x, y, z);
  p.scale.setScalar(scale);
  cyl(p, ceramic(tint), 0, 0.074, 0, 0.033, 0.035, 0.143, 18);
  cyl(p, ceramic(tint), 0, 0.151, 0, 0.017, 0.033, 0.019, 18);
  const label = picture(
    'soap-paper',
    (g, w, h) => {
      g.fillStyle = '#efe6d2';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#504337';
      g.lineWidth = 2;
      g.strokeRect(-2, 10, w + 4, h - 20);
      g.fillStyle = '#302c25';
      g.textAlign = 'center';
      g.font = '600 29px Georgia, serif';
      g.fillText('T V Å L', w / 2, 58);
      g.font = '14px system-ui, sans-serif';
      g.fillText('BERGAMOTT', w / 2, 87);
      g.fillText('300 ml', w / 2, 130);
      for (let i = 0; i < 5; i++) g.fillRect(110, 44 + 10 * i, i === 4 ? 62 : 87, 2);
    },
    640,
    166,
  );
  cyl(p, label, 0, 0.072, 0, 0.03395, 0.03486, 0.057, 36).rotation.y = PI + 0.18;
  disc(p, M.black, 0, 0.166, 0, 0.018, 0.014, 24);
  disc(p, M.brushed, 0, 0.177, 0, 0.007, 0.014, 16);
  box(p, M.black, 0.013, 0.187, 0, 0.048, 0.009, 0.012, 0.003);
  rod(p, M.black, [0.032, 0.187, 0], [0.038, 0.179, 0], 0.0045, 0.0036, 12);
}
export function kitchen(l, h, c, rig = null) {
  const g = group(l, W - 0.005, 0, 0, -90),
    u = group(h, W - 0.005, 0, 0, -90);
  const base = M.dim;
  // Total 4.564 m between garden wall and return. Local x increases towards
  // the entrance. Refrigerator and freezer occupy the last 1.2 metres.
  box(g, '#686d60', 2.274, 0.064, 0.253, 4.54, 0.12, 0.505);
  if (!rig)
    for (const [a, b, top] of [
      [0.009, 0.702, 0.877],
      [0.702, 1.44, 0.658],
      [1.44, 3.329, 0.877],
    ])
      box(g, '#555b51', (a + b) * 0.5, (top + 0.127) * 0.5, 0.286, b - a, top - 0.127, 0.568);
  for (const x of [0.029, 3.319, 4.531]) box(g, base, x, 0.46, 0.294, 0.028, 0.89, 0.583);
  const lower = lowerBays;
  for (let i = 0; i < lower.length - 1; i++) {
    const a = lower[i],
      b = lower[i + 1];
    if (i === 4) continue;
    if (!rig) box(g, '#41483d', (a + b) * 0.5, 0.498, 0.578, b - a - 0.002, 0.747, 0.008);
    if (i === 0) {
      const door = assembly(g, rig, 'dish');
      face(door, a, b, 0.124, 0.872, 0.607);
      if (rig) dishwasher(g, door);
      continue;
    }
    if (rig) lowerBody(g, a, b, i);
    const ys = i === 1 ? [0.125, 0.525, 0.873] : [0.125, 0.421, 0.703, 0.873];
    for (let j = 1; j < ys.length; j++) {
      const id = 'drawer' + i + (j - 1),
        tray = assembly(g, rig, id);
      face(tray, a, b, ys[j - 1], ys[j], 0.607);
      if (rig) drawer(tray, rig.get(id).spec);
    }
  }
  const oven = 2.563;
  appliances(g, u, oven, rig);
  // 30 mm composite, with a genuine recessed opening for the under-mounted sink.
  for (const [x, z, X, Z] of [
    [0.004, 0.003, 0.708, 0.641],
    [1.435, 0.003, 2.5625, 0.641],
    [2.5635, 0.003, 3.338, 0.641],
    [0.708, 0.003, 1.435, 0.148],
    [0.708, 0.558, 1.435, 0.641],
  ]) {
    const slab = block(g, M.stone, x, z, X, Z, 0.877, 0.907, 0.00062);
    slab.userData.grainOffset = { x: (x + 0.038) / 3.434, y: (0.69 - Z) / 0.734 };
  }
  box(g, '#5f574c', 1.669, 0.909, 0.014, 3.33, 0.004, 0.014, 0.001);
  box(g, M.brushed, 1.071, 0.87, 0.151, 0.748, 0.01, 0.035, 0.004);
  box(g, M.brushed, 1.071, 0.87, 0.553, 0.748, 0.01, 0.035, 0.004);
  for (const [x, w] of [
    [0.854, 0.292],
    [1.217, 0.436],
  ]) {
    bowl(g, M.brushed, x, 0.353, [
      [w, 0.423, 0.004, 0.861],
      [w, 0.423, 0.004, 0.874],
      [w - 0.009, 0.414, 0.008, 0.876],
      [w - 0.027, 0.395, 0.035, 0.876],
      [w - 0.038, 0.384, 0.036, 0.87],
      [w - 0.062, 0.354, 0.058, 0.745],
      [w - 0.071, 0.343, 0.061, 0.731],
      [w - 0.097, 0.324, 0.066, 0.72],
      [w - 0.134, 0.28, 0.072, 0.715],
      [0.096, 0.096, 0.048, 0.704, -0.025],
      [0.001, 0.001, 0.0005, 0.703, -0.025],
    ]);
    strainer(g, x, 0.705, 0.328);
    box(g, M.brushed, x + w * 0.5 - 0.004, 0.871, 0.353, 0.011, 0.011, 0.406, 0.002);
  }
  spout(g, 1.062, 0.908, 0.095);
  soap(g, 1.415, 0.907, 0.092, '#a5733e', 1.01);
  plane(u, M.tile_white, 1.664, 1.186, 0.009, 3.326, 0.571);
  if (!rig) box(u, '#4e594d', 1.66, 1.995, 0.156, 3.307, 1.077, 0.312);
  box(u, base, 1.66, 2.569, 0.171, 3.306, 0.26, 0.342);
  box(u, base, 1.668, 1.454, 0.17, 3.31, 0.026, 0.34);
  box(u, M.light, 1.65, 1.438, 0.277, 3.25, 0.012, 0.028).userData.socket = 20;
  for (const x of [0.03, 3.305]) box(u, base, x, 2.067, 0.167, 0.032, 1.26, 0.339);
  const bays = upperBays;
  for (let i = 0; i < bays.length - 1; i++) {
    const a = bays[i],
      b = bays[i + 1];
    const y0 = i === 0 ? 1.877 : 1.474;
    if (!rig) box(u, '#4e594d', (a + b) * 0.5, (2.437 + y0) * 0.5, 0.33, b - a - 0.001, 2.437 - y0, 0.005);
    const id = 'shelf' + i;
    if (rig) cupboard(u, rig.get(id).spec, i);
    face(assembly(u, rig, id), a, b, y0, 2.437, 0.357, base, i % 2 === 0 ? 'right' : 'left');
  }
  box(u, M.brushed, oven, 1.427, 0.273, 0.59, 0.049, 0.46, 0.007);
  box(u, M.steel, oven, 1.431, 0.501, 0.589, 0.041, 0.048, 0.006);
  for (let i = 0; i < 10; i++) box(u, '#646560', oven, 1.4, 0.136 + i * 0.027, 0.484, 0.006, 0.009);
  for (const sign of [-1, 1])
    disc(u, M.light, oven + sign * 0.204, 1.401, 0.445, 0.023, 0.005).userData.socket = 29;
  box(u, base, 3.939, 2.579, 0.303, 1.222, 0.238, 0.607);
  for (const side of [-1, 1]) {
    const x = 3.934 + side * 0.3;
    const door = assembly(u, rig, side < 0 ? 'fridge' : 'freezer');
    if (rig) coldStorage(u, door, x, side > 0);
    if (!rig)
      for (const [node, y, hh] of [
        [g, 0.501, 0.777],
        [u, 1.453, 1.135],
      ]) {
        box(node, '#656960', x, y, 0.266, 0.598, hh, 0.548);
        if (node === g) box(node, M.brushed, x, y, 0.571, 0.592, hh + 0.001, 0.052);
      }
    box(door, M.steel, x, 1.065, 0.599, 0.592, 1.909, 0.098, 0.013, 2);
    mirror(door, x, 1.065, 0.6486, 0.565, 1.882, 'steel');
    const cap = side < 0 ? 7 : 8;
    if (rig) cupboard(u, rig.get('shelf' + cap).spec, cap);
    face(
      assembly(u, rig, 'shelf' + cap),
      x - 0.3,
      x + 0.3,
      2.051,
      2.457,
      0.626,
      base,
      side === 1 ? 'left' : 'right',
    );
    box(u, M.brushed, x, 2.029, 0.56, 0.597, 0.034, 0.141);
    const hx = x - side * 0.249;
    for (const y of [0.931, 1.34]) rod(door, M.chrome, [hx, y, 0.638], [hx, y, 0.694], 0.012);
    rod(door, M.brushed, [hx, 0.883, 0.693], [hx, 1.381, 0.693], 0.013);
    const logo = picture(
      'steel badge',
      (g, w, h) => {
        g.clearRect(0, 0, w, h);
        g.fillStyle = '#484a47';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = 'bold 53px sans-serif';
        g.fillText('BOSCH', w / 2, h * 0.54);
      },
      232,
      72,
    );
    logo.transparent = true;
    logo.alphaTest = 0.31;
    plane(door, logo, x, 1.833, 0.649, 0.084, 0.025);
  }
  for (const x of [3.328, 4.546]) box(u, base, x, 1.783, 0.303, 0.026, 1.827, 0.62);
  for (const x of [1.681, 3.114]) {
    box(u, M.trim, x, 1.175, 0.029, 0.151, 0.078, 0.031, 0.008);
    for (const a of [-1, 1]) {
      disc(u, '#d7d7d1', x + a * 0.034, 1.176, 0.05, 0.024, 0.008, 20).rotation.x = PI / 2;
      ring(u, M.trim, x + a * 0.034, 1.176, 0.054, 0.0215, 0.0038, true, 17);
      for (const pin of [-1, 1])
        disc(u, M.black, x + a * 0.034 + pin * 0.0095, 1.176, 0.054, 0.0025, 0.0016, 7).rotation.x = PI / 2;
    }
  }
  // Familiar coffee corner and a few of the apartment's countertop objects.
  coffeeCorner(g);
  utensils(g);
  if (c.still) {
    objectAt(g, 'succulent', 3.084, 0.9074, 0.294, 0.301, -103);
    shade(g, 3.084, 0.294, 0.342, 0.342, 0.9085, 0.38);
  }
}
function toilet(p, x, z, a) {
  const q = group(p, x, 0, z, a);
  // A continuous vitreous body touches the floor at a narrow gasket.
  const profile = [
    [0.101, 0.006],
    [0.114, 0.008],
    [0.119, 0.013],
    [0.122, 0.023],
    [0.119, 0.048],
    [0.113, 0.098],
    [0.111, 0.16],
    [0.116, 0.193],
    [0.127, 0.212],
    [0.154, 0.248],
    [0.171, 0.292],
    [0.179, 0.341],
    [0.179, 0.386],
    [0.177, 0.398],
    [0.173, 0.403],
    [0.16, 0.405],
    [0.143, 0.404],
    [0.126, 0.395],
    [0.11, 0.353],
    [0, 0.318],
  ];
  const base = turn(q, M.porcelain, 0, 0, 0.37, profile, 52);
  base.scale.z = 1.404;
  const foot = ring(q, '#b8b7ae', 0, 0.007, 0.37, 0.11, 0.0045);
  foot.scale.y = 1.388;
  box(q, M.porcelain, 0, 0.225, 0.124, 0.226, 0.44, 0.207, 0.064, 5);
  box(q, M.porcelain, 0, 0.579, 0.117, 0.343, 0.383, 0.195, 0.065, 5);
  box(q, '#979994', 0, 0.762, 0.113, 0.335, 0.014, 0.187, 0.006, 2);
  box(q, M.porcelain, 0, 0.784, 0.116, 0.351, 0.042, 0.207, 0.02, 6);
  ring(q, M.chrome, 0, 0.807, 0.115, 0.035, 0.0033);
  disc(q, M.blackMetal, 0, 0.808, 0.115, 0.034, 0.003);
  disc(q, M.brushed, 0, 0.8103, 0.115, 0.031, 0.003, 32);
  box(q, '#565956', 0.006, 0.812, 0.115, 0.0013, 0.0009, 0.059);
  for (const s of [-1, 1]) {
    disc(q, M.brushed, s * 0.095, 0.415, 0.239, 0.014, 0.023, 16);
    rod(q, M.chrome, [s * 0.069, 0.43, 0.239], [s * 0.124, 0.43, 0.239], 0.0096);
    box(q, '#aaa9a1', s * 0.095, 0.407, 0.519, 0.024, 0.009, 0.035, 0.004);
  }
  // With the lid down there are three distinct edges and two air gaps.
  const seat = turn(
    q,
    ceramic('#f3f2ed'),
    0,
    0.407,
    0.418,
    [
      [0.117, 0.005],
      [0.163, 0.005],
      [0.171, 0.008],
      [0.173, 0.015],
      [0.172, 0.023],
      [0.167, 0.027],
      [0.12, 0.025],
      [0.117, 0.005],
    ],
    56,
  );
  seat.scale.z = 1.197;
  const lid = turn(
    q,
    ceramic('#fdfcfa'),
    0,
    0.437,
    0.418,
    [
      [0, 0],
      [0.17, 0],
      [0.176, 0.002],
      [0.178, 0.006],
      [0.178, 0.012],
      [0.176, 0.016],
      [0.169, 0.019],
      [0.11, 0.023],
      [0, 0.025],
    ],
    56,
  );
  lid.scale.z = 1.195;
  shade(q, 0, 0.32, 0.49, 0.79);
}
function vanity(g, u, x, z, a, w) {
  const p = group(g, x, 0, z, a),
    q = group(u, x, 0, z, a);
  // Poem cabinet with two unequal fronts under the thin Hav ceramic rim.
  box(p, M.pale, 0, 0.484, 0.205, w - 0.037, 0.452, 0.41, 0.002);
  for (const s of [-1, 1]) box(p, M.pale, s * (w * 0.5 - 0.0095), 0.557, 0.207, 0.019, 0.598, 0.412, 0.002);
  box(p, '#775f45', 0, 0.556, 0.415, w - 0.014, 0.599, 0.008);
  face(p, -w / 2, w / 2, 0.258, 0.59, 0.439, M.pale, 'top', 0.192);
  face(p, -w / 2, w / 2, 0.59, 0.856, 0.439, M.pale, 'top', 0.192);
  bowl(p, M.porcelain, 0, 0.225, [
    [w - 0.004, 0.44, 0.009, 0.855],
    [w + 0.009, 0.452, 0.012, 0.856],
    [w + 0.014, 0.454, 0.012, 0.862],
    [w + 0.014, 0.454, 0.012, 0.874],
    [w + 0.012, 0.452, 0.013, 0.88],
    [w + 0.006, 0.449, 0.015, 0.884],
    [w - 0.004, 0.438, 0.017, 0.885],
    [w - 0.022, 0.421, 0.026, 0.883],
    [w - 0.041, 0.386, 0.034, 0.881, 0.009],
    [w - 0.068, 0.311, 0.044, 0.88, 0.036],
    [w - 0.083, 0.297, 0.049, 0.876, 0.036],
    [w - 0.093, 0.285, 0.054, 0.865, 0.036],
    [w - 0.13, 0.249, 0.06, 0.807, 0.03],
    [w - 0.15, 0.222, 0.063, 0.79, 0.023],
    [w - 0.194, 0.179, 0.068, 0.779, 0.019],
    [0.134, 0.115, 0.056, 0.765, 0.012],
    [0.056, 0.056, 0.028, 0.76, 0.006],
    [0.001, 0.001, 0.0005, 0.76, 0.006],
  ]);
  ring(p, M.brushed, 0, 0.762, 0.231, 0.028, 0.0019);
  disc(p, M.chrome, 0, 0.768, 0.231, 0.027, 0.009, 36);
  disc(p, M.black, 0, 0.844, 0.129, 0.009, 0.012).rotation.x = PI / 2;
  ring(p, M.brushed, 0, 0.844, 0.135, 0.009, 0.0016, true);
  spout(p, 0, 0.883, 0.07, false);
  soap(p, -w * 0.317, 0.885, 0.061, '#88502d', 0.79);
  box(q, M.pale, 0, 1.561, 0.078, w, 0.773, 0.148, 0.005);
  for (let i = 0; i < 2; i++)
    box(
      q,
      material('mirror', { color: '#d6e0df', roughness: 0.105, metalness: 0.61 }),
      ((i - 0.5) * w) / 2,
      1.56,
      0.161,
      w / 2 - 0.005,
      0.742,
      0.018,
      0.002,
    );
  mirror(q, 0, 1.56, 0.171, w - 0.007, 0.738);
  box(q, '#93968c', 0, 1.56, 0.174, 0.003, 0.738, 0.003);
  box(q, M.pale, 0, 1.953, 0.11, w + 0.012, 0.024, 0.219, 0.003);
  box(q, M.brushed, 0, 1.939, 0.2, w - 0.027, 0.009, 0.031, 0.002);
  box(q, M.light, 0, 1.934, 0.201, w - 0.04, 0.01, 0.024, 0.002).userData.socket = a ? 21 : 22;
  box(q, M.light, 0, 1.173, 0.122, w - 0.047, 0.013, 0.025, 0.002).userData.socket = a ? 21 : 22;
  for (const sign of [-1, 1]) box(q, M.brushed, sign * (w * 0.5 - 0.004), 1.562, 0.171, 0.002, 0.739, 0.003);
  shade(p, 0, 0.229, w * 1.35, 0.657, 0.013, 0.24);
}
function hangingTowel(g, x, z, a, tint, w = 0.404, h = 0.739) {
  const p = group(g, x, 0, z, a);
  disc(p, M.brushed, 0, 1.6, 0.009, 0.027, 0.014, 24).rotation.x = PI / 2;
  rod(p, M.chrome, [0, 1.6, 0], [0, 1.6, 0.075], 0.009);
  disc(p, M.chrome, 0, 1.607, 0.074, 0.016, 0.018, 18);
  const m = material('towel' + tint, { color: tint, map: cloth(tint, true).map, side: T.DoubleSide });
  const hanging = creases(w, h, 758, [[9, 0.132, 0.029, 0.012, 1.36]]);
  const f = (u, v) => {
    const a = 2 * u - 1,
      d = 1 - v;
    const spread = 0.08 + 0.823 * (1 - v ** 1.49);
    const t = u + 0.029 * Math.sin(6 * u - 3 * v) + 0.023 * Math.cos(12 * u + 4 * v);
    const fold =
      Math.cos(5 * PI * t) + 0.64 * Math.sin(9 * PI * t + 1.6 * v) + 0.22 * Math.cos(16 * PI * u + 2 * v);
    const tip = h * d + 0.067 * a * a * v + 0.037 * a * d + 0.008 * Math.cos(u * 11) * d;
    return [
      0.5 * a * w * spread + 0.014 * Math.sin(t * 5 + v) * d + 0.004 * a,
      1.606 - tip,
      0.085 + 0.014 * d + (0.006 + 0.021 * Math.sqrt(d)) * fold + hanging(u, v),
    ];
  };
  const n = 68;
  const { geometry } = patch(p, m, n, 34, f, [w / 0.308, h / 0.308]);
  stitched(geometry, n, 34, (u, v) => 1 - 0.21 * v ** 6 - 0.126 * (1 - v) ** 21);
  const trim = cloth('#d7c6a9');
  for (const [a, width] of [
    [0.031, 0.003],
    [0.039, 0.009],
    [0.06, 0.002],
  ]) {
    patch(
      p,
      trim,
      n,
      2,
      (u, v) => {
        const [x, y, z] = f(u, (a + width * v) / h);
        return [x, y, z + 0.0017];
      },
      [1, 0.06],
    );
  }
  const path = (n, point) => Array.from({ length: n + 1 }, (_, i) => point(i / n));
  curve(
    p,
    m,
    path(n, (u) => f(u, 0.002)),
    0.0038,
    n,
    5,
  );
  for (const s of [0, 1])
    curve(
      p,
      m,
      path(25, (v) => f(s, v)),
      0.003,
      28,
      5,
    );
  curve(
    p,
    m,
    [
      [-0.016, 1.592, 0.079],
      [0, 1.636, 0.069],
      [0.016, 1.597, 0.097],
    ],
    0.0048,
    16,
    6,
  );
}
export function bathroom(l, h, c) {
  laundryPair(l);
  box(l, M.trim, 0.753, 0.911, 5.48, 1.492, 0.042, 0.753, 0.007);
  box(h, M.base, 0.754, 1.935, 5.285, 1.489, 0.933, 0.343);
  for (let i = 0; i < 3; i++)
    face(
      h,
      0.011 + i * 0.494,
      0.011 + (i + 1) * 0.494,
      1.471,
      2.396,
      5.48,
      M.trim,
      i === 1 ? 'left' : 'right',
    );
  // Vent grille, two service panels and a recessed heat pump controller.
  const enamel = ceramic('#f3f5f2');
  box(l, M.base, 2, 0.48, 5.396, 0.602, 0.935, 0.575, 0.006);
  box(h, M.base, 2, 1.574, 5.396, 0.602, 1.275, 0.575, 0.006);
  for (const [root, y, span] of [
    [l, 0.507, 0.873],
    [h, 1.179, 0.466],
    [h, 1.817, 0.803],
  ]) {
    box(root, enamel, 2, y, 5.707, 0.594, span, 0.037, 0.005);
  }
  box(l, '#777a74', 2, 0.044, 5.529, 0.562, 0.055, 0.342, 0.006);
  box(h, M.brushed, 2.0, 1.63, 5.727, 0.226, 0.122, 0.016, 0.006);
  box(h, M.smoked, 2.0, 1.63, 5.734, 0.211, 0.105, 0.014, 0.005);
  const display = picture(
    'heat pump control',
    (g, w, h) => {
      g.fillStyle = '#192327';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#557777';
      g.lineWidth = 2;
      g.strokeRect(1, 1, w - 2, h - 2);
      g.fillStyle = '#9fb7b2';
      g.font = '41px Arial, sans-serif';
      g.fillText('21.0°', 23, 68);
      g.font = '20px Arial';
      g.fillText('INNE', 27, 28);
      g.fillText('VATTEN', 156, 28);
      g.font = '41px Arial';
      g.fillText('47°', 158, 68);
    },
    264,
    88,
  );
  plane(h, display, 1.972, 1.634, 5.742, 0.135, 0.056);
  disc(h, M.brushed, 2.068, 1.632, 5.746, 0.022, 0.009, 30).rotation.x = PI / 2;
  for (let i = 0; i < 7; i++) {
    box(h, '#545a57', 2, 1.93 + i * 0.023, 5.726, 0.457, 0.011, 0.003, 0.001);
    box(h, enamel, 2, 1.934 + i * 0.023, 5.728, 0.458, 0.005, 0.008, 0.001);
  }
  vanity(l, h, 1.95, 7.53, 180, 0.6);
  toilet(l, 1.153, 7.528, 180);
  const q = group(h, 0.409, 0, 7.523, 180);
  // 80 by 80 cm Skoga. Wall profiles take the weight, the centre
  // edges meet at a clear magnetic strip. Each finger pull is a hole.
  const clear = material('shower-glass', {
    color: '#aed0cd',
    opacity: 0.032,
    transparent: true,
    side: T.DoubleSide,
    roughness: 0.093,
    metalness: 0.1,
    depthWrite: false,
  });
  const seal = material('screen-strip', {
    color: '#a6c1bc',
    transparent: true,
    opacity: 0.43,
    roughness: 0.211,
    metalness: 0.18,
    depthWrite: false,
  });
  for (const [x, z, a] of [
    [0.402, 6.737, 0],
    [0.805, 7.136, 90],
  ]) {
    const p = group(h, x, 0, z, a);
    const panel = memo('skoga-drilled', () => {
      const outline = new T.Shape();
      outline.moveTo(-0.363, -0.968);
      outline.lineTo(0.381, -0.968);
      outline.lineTo(0.381, 0.968);
      outline.lineTo(-0.363, 0.968);
      outline.closePath();
      const cut = new T.Path();
      cut.absarc(0.289, 0.045, 0.021, 0, PI * 2, true);
      outline.holes.push(cut);
      return new T.ExtrudeGeometry(outline, { depth: 0.006, bevelEnabled: false, curveSegments: 18 });
    });
    mesh(p, panel, clear, 0, 0.995, -0.003);
    const screen = mirror(p, 0.009, 0.995, a === 0 ? -0.0034 : 0.0034, 0.744, 1.936, 'shower');
    if (a === 0) screen.rotation.y = PI;
    screen.material.uniforms.grip.value.set(a === 0 ? 1 : 0, 1);
    box(p, '#679089', 0.009, 1.963, 0, 0.743, 0.0017, 0.006, 0.0007);
    box(p, M.brushed, -0.378, 0.991, 0, 0.038, 1.971, 0.034, 0.003);
    box(p, M.chrome, -0.357, 0.993, 0, 0.016, 1.953, 0.029, 0.006, 2);
    for (const y of [0.054, 0.321, 1.669, 1.932]) {
      disc(p, M.chrome, -0.356, y, 0, 0.016, 0.051, 20);
      ring(p, M.blackMetal, -0.356, y - 0.026, 0, 0.014, 0.0014);
    }
    box(p, seal, 0.387, 0.994, 0, 0.011, 1.944, 0.011, 0.002);
    box(p, seal, 0.01, 0.021, 0, 0.752, 0.019, 0.012, 0.003);
    ring(p, '#699996', 0.289, 1.04, 0, 0.021, 0.0017, true, 32);
    for (const side of [-1, 1]) ring(p, seal, 0.289, 1.04, side * 0.003, 0.021, 0.001, true, 32);
  }
  disc(l, M.steel, 0.409, 0.013, 7.365, 0.087, 0.009, 44);
  ring(l, M.chrome, 0.409, 0.017, 7.365, 0.083, 0.0026);
  for (let i = 0; i < 5; i++) {
    const s = i - 2;
    box(l, M.blackMetal, 0.409 + s * 0.021, 0.0176, 7.365, 0.009, 0.003, 0.121 - 0.009 * s * s, 0.001);
  }
  // Slim chrome handpiece, telescopic riser and two thermostat barrels.
  rod(q, M.chrome, [-0.139, 0.992, 0.073], [0.139, 0.992, 0.073], 0.023, 0.023, 24);
  for (const s of [-1, 1]) {
    rod(q, M.brushed, [s * 0.077, 0.992, 0], [s * 0.077, 0.992, 0.062], 0.015, 0.014, 18);
    disc(q, M.chrome, s * 0.077, 0.992, 0.005, 0.033, 0.014, 20).rotation.x = PI / 2;
    rod(q, M.blackMetal, [s * 0.101, 0.992, 0.073], [s * 0.11, 0.992, 0.073], 0.022, 0.022, 22);
    rod(q, M.chrome, [s * 0.105, 0.992, 0.073], [s * 0.158, 0.992, 0.073], 0.024, 0.024, 24);
    rod(q, M.brushed, [s * 0.158, 0.992, 0.073], [s * 0.16, 0.992, 0.073], 0.018, 0.018, 22);
    box(q, s === 1 ? '#a9614e' : '#445360', s * 0.122, 1.015, 0.073, 0.016, 0.005, 0.009, 0.002);
  }
  curve(
    q,
    M.chrome,
    [
      [0, 0.99, 0.073],
      [0, 2.139, 0.073],
      [0, 2.202, 0.084],
      [0, 2.225, 0.121],
      [0, 2.225, 0.343],
      [0, 2.215, 0.38],
      [0, 2.178, 0.389],
    ],
    0.011,
    39,
    14,
  );
  rod(q, M.chrome, [0, 1.759, 0], [0, 1.759, 0.073], 0.01);
  disc(q, M.chrome, 0, 1.759, 0.006, 0.022, 0.01, 18).rotation.x = PI / 2;
  disc(q, M.brushed, 0, 1.502, 0.073, 0.019, 0.045);
  rod(q, M.chrome, [0, 1.502, 0.073], [0.06, 1.502, 0.091], 0.011);
  turn(
    q,
    M.chrome,
    0,
    2.153,
    0.389,
    [
      [0, -0.006],
      [0.109, -0.006],
      [0.116, -0.005],
      [0.116, 0.001],
      [0.11, 0.003],
      [0.026, 0.007],
      [0.019, 0.011],
      [0.013, 0.028],
      [0, 0.029],
    ],
    48,
  );
  disc(q, M.brushed, 0, 2.146, 0.389, 0.105, 0.004, 40);
  for (let j = 1; j <= 4; j++)
    for (let i = 0; i < j * 7; i++) {
      const a = (2 * PI * i) / (j * 7);
      disc(q, '#333838', 0.023 * j * Math.cos(a), 2.143, 0.389 + 0.023 * j * Math.sin(a), 0.0023, 0.0036, 7);
    }
  curve(
    q,
    M.chrome,
    [
      [0, 0.981, 0.076],
      [-0.032, 0.484, 0.133],
      [0.072, 0.317, 0.113],
      [0.221, 0.554, 0.113],
      [0.058, 1.433, 0.09],
    ],
    0.0072,
    44,
    8,
  );
  rod(q, M.chrome, [0.058, 1.429, 0.088], [0.131, 1.729, 0.166], 0.013, 0.015, 18);
  rod(q, '#767a78', [0.103, 1.588, 0.142], [0.137, 1.718, 0.178], 0.007);
  soap(q, -0.259, 1.087, 0.064, '#57504b', 0.89);
  soap(q, -0.175, 1.087, 0.074, '#a69b78', 0.72);
  box(q, M.brushed, -0.23, 1.077, 0.076, 0.228, 0.015, 0.139, 0.002);
  for (const s of [-1, 1]) {
    box(q, M.chrome, -0.23 + 0.085 * s, 1.092, 0.014, 0.028, 0.045, 0.018, 0.004);
    rod(q, M.chrome, [-0.23 + 0.085 * s, 1.074, 0.013], [-0.23 + 0.085 * s, 1.074, 0.077], 0.0041);
  }
  hangingTowel(h, 0.018, 6.12, 90, color(c, 'towel'));
  if (c.bathMat) {
    const p = group(l, 1.322, 0, 6.351);
    rug(p, 0.879, 0.446, color(c, 'towel'));
  }
  if (c.bathPlant) plant(l, 0.245, 0.932, 5.494, 0.329, 'pale', 'ficus');
  for (let i = 0; i < 3; i++) {
    const tint = i === 1 ? '#ebe4d4' : color(c, 'towel');
    const linen = cloth(tint, true);
    const stack = group(l, 1.156 + (i - 1) * 0.008, 0.933 + i * 0.071, 5.519, (i - 1.6) * 2.8);
    const trim = cloth(i === 1 ? '#c3ab84' : '#efe0c2');
    for (let j = 0; j < 2; j++) {
      const centre = 0.0177 + j * 0.0355;
      const len = 0.424 + j * 0.003 - 0.003 * i;
      softbox(stack, linen, 0, centre, -0.004 + j * 0.006, len, 0.034, 0.284, 0.015, 0.0016);
      // A woven border rounds the front fold and runs over the top.
      for (const [x, width] of [
        [-0.147, 0.0035],
        [-0.136, 0.0084],
        [-0.123, 0.0025],
      ]) {
        patch(
          stack,
          trim,
          2,
          14,
          (u, v) => {
            const a = Math.min(v * 1.55, 1) * PI,
              offset = Math.max(0, v - 0.645) / 0.355;
            return [
              x + width * u,
              centre - 0.0185 * Math.cos(a) + 0.002 * offset,
              0.123 + j * 0.006 + 0.019 * Math.sin(a) - 0.248 * offset,
            ];
          },
          [0.045, 1],
        );
      }
    }
    shade(stack, 0, 0, 0.513, 0.343, 0.001, 0.439);
  }
  if (c.laundry) {
    const basket = objectAt(l, 'wicker', 0.214, 0, 6.23, 0.353, -6);
    basket.scale.y *= 1.43;
    shade(l, 0.214, 6.23, 0.535, 0.542, 0.003, 0.68);
  }
}
export function guestWC(l, h, c) {
  vanity(l, h, 1.95, 3.201, 0, 0.5);
  toilet(l, 1.952, 4.978, 180);
  hangingTowel(h, 1.52, 3.91, 90, color(c, 'wcTowel'), 0.273, 0.466);
  if (c.wcArt) art(h, 1.528, 1.594, 4.426, 90, 0.32, 0.475, 2, M.ash);
  if (c.wcShelf) {
    box(h, M.pale, 1.968, 1.405, 4.875, 0.693, 0.033, 0.196, 0.005);
    plant(h, 1.815, 1.425, 4.861, 0.307, 'pale', 'ficus');
    vase(h, 2.056, 1.422, 4.862, 0.74, '#9b7958');
  }
}
