import { delta } from './survey.js';
import * as T from 'three';
import { M, material, wood, rng, picture } from '../rendering/materials.js';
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
  shade,
  patch,
  plane,
} from '../rendering/geometry.js';
import { PI, shed } from './site.js';
import { plant, leaf } from './decor.js';
import { otherWindow } from './streetscape.js';
import { profile, roofRuns, roofHeight } from '../ui/profile.js';
import { grade } from './garden.js';

function facade(p, w, h, opening = [], z = 0, pitched = false) {
  const n = Math.round(w / 0.132),
    d = w / n;
  const tone = ['#79846c', '#778369', '#78856c', '#77826c', '#7a856f'].map((c) => wood(c, true));
  const nail = memo('cladding fastener', () => new T.CircleGeometry(0.0027, 6));
  const pin = material('coated nail', { color: '#536047', roughness: 0.543, metalness: 0.102 });
  // A small bevel on the long edges catches light even on a painted
  // batten. The profile uses only ten triangles per length of cladding.
  const profile = [
    [-0.0135, -0.001],
    [-0.0135, 0.015],
    [-0.0106, 0.018],
    [0.0106, 0.018],
    [0.0135, 0.015],
    [0.0135, -0.001],
  ];
  function board(i, bottom, height, m) {
    const L = i * d;
    box(p, m, L + d / 2, bottom + height / 2, z, d + 0.001, height, 0.057);
    const piece = patch(p, wood('#6d7b64', true), 5, 1, (u, v) => {
      const [x, t] = profile[Math.round(5 * u)];
      return [L + x, bottom + height * v, z + 0.028 + t];
    });
    const map = piece.geometry.attributes.uv;
    for (let k = 0; k < map.count; k++) {
      const v = map.getY(k),
        u = map.getX(k);
      map.setXY(k, (v * height) / 1.26 + ((i * 0.613) % 1), u * 0.084 + ((i * 0.113) % 1));
    }
    for (let j = 0.182; j < h; j += 0.649)
      if (j > bottom && j < bottom + height - 0.061) mesh(p, nail, pin, L, j, z + 0.0465).castShadow = false;
  }
  for (let i = 0; i < n; i++) {
    const left = i * d,
      right = left + d;
    const intervals = opening.filter((o) => o[0] < right - 0.0001 && o[1] > left + 0.0001);
    const top = pitched ? roofHeight(11.264 - (left + right) * 0.5) - 0.012 : h;
    const start = intervals.length ? intervals[0][2] : top;
    const end = intervals.length ? intervals[0][3] : top;
    const m = tone[(i * 133 + Math.floor(i * 0.38)) % tone.length];
    if (start > 0) board(i, 0, start, m);
    if (end < top) board(i, end, top - end, m);
  }
  box(p, wood('#59664e'), w / 2, -0.004, z + 0.029, w, 0.011, 0.036, 0.001);
  if (!pitched) box(p, M.fascia, w / 2, h, z + 0.014, w, 0.106, 0.12);
}
function light(g, x, y, z, socket = -1) {
  const p = group(g, x, y, z);
  p.userData.socket = socket;
  box(p, M.blackMetal, 0, 0, 0.06, 0.113, 0.276, 0.123, 0.012);
  for (const s of [-1, 1]) ring(p, M.blackMetal, 0, s * 0.138, 0.149, 0.071, 0.0039);
  cyl(p, M.blackMetal, 0, 0, 0.149, 0.073, 0.073, 0.272, 18);
  disc(p, M.bulb, 0, -0.14, 0.149, 0.068, 0.015, 18);
  disc(p, M.light, 0, 0.139, 0.149, 0.068, 0.015, 18);
}
function number(p, x, z, id = '120') {
  const display = picture(
    'door' + id,
    (g, w, h) => {
      g.fillStyle = '#484c40';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#c2b9a2';
      g.lineWidth = 7;
      g.strokeRect(4, 4, w - 8, h - 8);
      g.fillStyle = '#fffcf0';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = '500 130px sans-serif';
      g.fillText(id, w / 2, h * 0.536);
    },
    320,
    206,
  );
  box(p, M.blackMetal, x, 1.53, z, 0.354, 0.232, 0.057, 0.008);
  plane(p, display, x, 1.53, z + 0.031, 0.333, 0.212);
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      disc(p, M.brushed, x + a * 0.15, 1.53 + b * 0.088, z + 0.033, 0.005, 0.004, 12).rotation.x = PI / 2;
      box(p, M.black, x + a * 0.15, 1.53 + b * 0.088, z + 0.035, 0.005, 0.00091, 0.001).rotation.z =
        a * b * 0.61;
    }
}
function canopy(p, x) {
  const hood = group(p, x, 2.369, 0.545);
  hood.rotation.x = 0.052;
  hood.scale.x = 0.837;
  box(hood, M.glass, 0, 0, 0, 2.018, 0.021, 1.079);
  for (const s of [-1, 1]) {
    box(hood, M.brushed, 0, -0.013, 0.528 * s, 2.046, 0.036, 0.027, 0.005);
    box(hood, M.brushed, 1.003 * s, -0.013, 0, 0.03, 0.039, 1.077, 0.005);
    box(hood, M.brushed, 0.774 * s, -0.027, 0, 0.044, 0.036, 1.07);
    rod(p, M.brushed, [x + 0.661 * s, 2.704, 0.028], [x + 0.661 * s, 2.367, 0.966], 0.009);
    disc(p, M.steel, x + 0.661 * s, 2.706, 0.062, 0.047, 0.05, 12).rotation.x = PI / 2;
    disc(p, M.steel, x + 0.661 * s, 2.338, 0.963, 0.036, 0.04, 12);
  }
  box(p, M.brushed, x, 2.394, 0.074, 1.692, 0.068, 0.044);
}
export function shedHouse(g, socket = 26) {
  const x = shed.x,
    z = shed.z,
    w = shed.X - x,
    d = shed.Z - z;
  const p = group(g, x, -0.036, z);
  const board = wood('#737f66'),
    edge = wood('#53614c'),
    h = 2.28;
  // Low concrete plinth, overlapping weatherboards and a shed roof
  // draining away from the deck. The door faces along the terrace.
  block(g, M.render, x + 0.017, z + 0.026, shed.X - 0.026, shed.Z - 0.026, grade - 0.016, -0.016);
  box(p, edge, w * 0.5, 1.106, d * 0.5, w - 0.04, 2.209, d - 0.037);
  for (const s of [-1, 1]) {
    const f = s < 0 ? group(p, 0, 0, 0, -90) : group(p, w, 0, d, 90);
    for (let i = 0; i < 18; i++) {
      const y = 0.072 + i * 0.128;
      box(f, board, d / 2, y, -0.007, d, 0.122, 0.042).rotation.x = -0.063;
    }
    const a = group(p, s < 0 ? w : 0, 0, s < 0 ? 0 : d, s < 0 ? 180 : 0);
    for (let i = 0; i < 18; i++) {
      const y = 0.072 + i * 0.128;
      box(a, board, w / 2, y, -0.004, w, 0.121, 0.046).rotation.x = -0.068;
    }
    for (const xx of [0.034, w - 0.034]) box(a, M.fascia, xx, 1.148, 0.029, 0.084, 2.304, 0.049);
    box(a, M.fascia, w / 2, h + 0.006, 0.04, w + 0.289, 0.144, 0.069).rotation.z = -s * 0.06;
  }
  const f = group(p, 0, 0, 0, -90),
    cx = 0.832;
  for (const k of [-1, 1]) {
    box(f, M.fascia, cx + k * 0.524, 1.054, 0.05, 0.083, 2.123, 0.108, 0.004);
    box(f, M.fascia, d * 0.5 + k * (d * 0.5 - 0.041), 1.142, 0.028, 0.081, 2.291, 0.065);
  }
  box(f, M.fascia, cx, 2.111, 0.055, 1.144, 0.093, 0.119);
  box(f, edge, cx, 1.042, 0.044, 0.988, 2.073, 0.045);
  box(f, M.clad, cx, 1.045, 0.073, 0.948, 2.044, 0.034, 0.005);
  box(f, M.brushed, cx, 2.166, 0.119, 1.226, 0.027, 0.192).rotation.x = 0.081;
  box(f, M.brushed, cx, 0.012, 0.097, 1.047, 0.048, 0.161, 0.006);
  disc(f, M.steel, cx + 0.383, 0.981, 0.105, 0.032, 0.048, 16).rotation.x = PI / 2;
  box(f, M.chrome, cx + 0.333, 0.986, 0.138, 0.139, 0.021, 0.027, 0.007);
  for (const yy of [0.27, 1.025, 1.879]) disc(f, M.brushed, cx - 0.477, yy, 0.092, 0.01, 0.101, 10);
  light(f, 1.73, 1.786, 0.043, socket);
  const cover = group(p, w / 2, 2.329, d / 2);
  cover.rotation.z = -0.06;
  box(cover, M.roof, 0, 0.015, 0, w + 0.348, 0.084, d + 0.317);
  for (const s of [-1, 1]) {
    box(cover, M.brushed, 0, -0.006, s * (d / 2 + 0.152), w + 0.354, 0.117, 0.027);
    box(cover, M.brushed, s * (w / 2 + 0.17), -0.006, 0, 0.027, 0.117, d + 0.318);
  }
  for (let i = 0; i < 7; i++) box(cover, edge, 0, -0.078, ((i - 3) * d) / 6, w + 0.306, 0.098, 0.053);
}
function neighbour(g) {
  const p = group(g, -0.16, 0, 0);
  block(p, M.clad, -8.589, -0.334, 0, 11.232, grade, 2.831);
  for (const front of [true, false]) {
    const f = front ? group(p, -8.56, 0, 11.232) : group(p, 0, 0, -0.338, 180);
    facade(f, 8.574, front ? 2.945 : 3.638);
    const spans = front
      ? [
          [1.58, 1.6],
          [7.32, 1.2],
        ]
      : [
          [3.07, 1.2],
          [5.49, 1.6],
        ];
    for (const [x, w] of spans) {
      box(f, M.fascia, x, 1.352, 0.065, w + 0.2, 1.726, 0.139);
      otherWindow(f, x, 1.358, 0.14, w, 1.533, front ? (x > 4 ? 1 : 0) : x < 4 ? 3 : 2, true);
    }
    const x = front ? 5.436 : 7.08;
    box(f, M.fascia, x, 1.093, 0.098, 1.139, 2.259, 0.118);
    box(f, M.trim, x, 1.039, 0.176, 0.96, 2.113, 0.069);
    const pane = material('garden room glass', {
      map: M.exteriorGlass.map,
      color: '#7e8784',
      roughness: 0.143,
      metalness: 0.157,
    });
    pane.userData.custom = 'quietGlass';
    box(f, pane, x, front ? 1.326 : 1.168, 0.216, front ? 0.088 : 0.793, front ? 1.142 : 1.667, 0.022);
    for (const dir of [-1, 1]) box(f, '#858984', x + dir * 0.484, 1.057, 0.211, 0.009, 2.073, 0.022);
    box(f, M.steel, x + 0.389, 1.022, 0.24, 0.039, 0.249, 0.041);
    rod(f, M.brushed, [x + 0.278, 1.06, 0.298], [x + 0.386, 1.06, 0.298], 0.011, 0.011, 7);
    rod(f, M.brushed, [x + 0.386, 1.06, 0.298], [x + 0.386, 1.06, 0.237], 0.011, 0.011, 7);
    light(f, x - 0.792, 1.69, 0.062);
    if (front) {
      number(f, x - 0.78, 0.163, '119');
      canopy(f, x);
      box(f, M.render, x, -0.119, 0.454, 1.685, 0.205, 0.655, 0.011);
      box(f, M.render, x, -0.155, 0.923, 1.695, 0.128, 0.302, 0.008);
      box(f, '#826444', x, -0.011, 0.468, 0.868, 0.016, 0.449);
      // A low timber bench marks the second entrance at street scale.
      const bench = group(f, 3.911, grade + 0.036, 0.497);
      for (const s of [-1, 1])
        for (const d of [-1, 1]) box(bench, M.screen, s * 0.493, 0.213, d * 0.17, 0.054, 0.43, 0.056, 0.005);
      for (let j = 0; j < 4; j++)
        box(bench, M.screen, 0, 0.443, (j - 1.5) * 0.117, 1.197, 0.042, 0.105, 0.004);
      for (let j = 0; j < 11; j++) box(bench, M.fascia, (j - 5) * 0.105, 1.014, -0.354, 0.053, 2.021, 0.067);
      plant(bench, 0.872, 0.005, 0.014, 0.913, 'terra', 'palm', 88);
    }
  }
  block(p, M.render, -4.01, 11.225, -2.26, 17.21, grade - 0.03, grade + 0.034);
  block(p, M.render, -7.26, 11.225, -4.01, 12.14, grade - 0.03, grade + 0.034);
  block(p, M.asphalt, -7.26, 12.14, -4.01, 17.21, grade - 0.006, grade + 0.009);
  block(p, M.screen, -9.957, -3.322, 0.062, -0.344, grade, -0.096);
  for (let i = 0; i < 24; i++)
    box(
      p,
      wood(i % 3 ? '#c5b39a' : '#c3af93', false, 'deck'),
      -4.977,
      -0.071,
      -3.258 + i * 0.124,
      9.914,
      0.051,
      0.119,
    );
  const seat = group(p, -3.49, -0.045, -1.876);
  for (const s of [-1, 1]) {
    const chair = group(seat, s * 0.986, 0, 0, -s * 90);
    for (const t of [-1, 1]) {
      rod(chair, M.blackMetal, [t * 0.214, 0, 0.262], [t * 0.214, 0.708, -0.253], 0.018, 0.018, 6);
      rod(chair, M.blackMetal, [t * 0.214, 0, -0.214], [t * 0.214, 0.431, 0.235], 0.018, 0.018, 6);
      rod(chair, M.blackMetal, [t * 0.214, 0.364, -0.179], [t * 0.214, 0.945, -0.357], 0.018, 0.018, 6);
    }
    for (let i = 0; i < 6; i++) box(chair, M.screen, 0, 0.459, (i - 2.5) * 0.077, 0.466, 0.024, 0.069);
    for (let i = 0; i < 5; i++)
      box(chair, M.screen, 0, 0.602 + i * 0.076, -0.251 - i * 0.022, 0.477, 0.069, 0.023).rotation.x = -0.285;
    shade(chair, 0, 0, 0.841, 0.842, 0.003, 0.43);
  }
  disc(seat, M.screen, 0, 0.735, 0, 0.423, 0.034, 28);
  disc(seat, M.blackMetal, 0, 0.368, 0, 0.034, 0.734, 12);
  disc(seat, M.blackMetal, 0, 0.022, 0, 0.245, 0.033, 16);
  plant(seat, 0, 0.752, 0, 0.248, 'pale', 'palm', 29);
  // Match the narrow half of the 3.72 m shared store. The second half
  // is built with the other neighbouring structures.
  const share = 1.86 / (shed.X - shed.x),
    store = group(g, -10.32 + share * shed.x, 0, -2.9, 180);
  store.scale.x = share;
  shedHouse(store, -1);
  facade(group(g, -8.765, 0, 11.264, 90), 11.61, profile.wallTop, [], 0, true);
}
function roof(g) {
  const zinc = material('patinated zinc', { color: '#969a9c', roughness: 0.43, metalness: 0.71 });
  const flashing = material('flashing', { color: '#a9abae', roughness: 0.35, metalness: 0.64 });
  const { ridge, top, left, right } = profile,
    w = right - left,
    mid = (right + left) * 0.5;
  const r = rng(439);
  const felt = ['#434245', '#414044', '#454448', '#414043'].map((color, j) =>
    material(
      'roof felt ' + j,
      { color, map: M.roof.map, roughness: 0.889, bumpMap: M.roof.map, bumpScale: 0.0018 },
      [1.23, 0.83],
    ),
  );
  // The roof is bituminous felt. Model the lap and a slight roll at the
  // seam, to keep a low profile even at grazing angles along the verge.
  for (const { eave, sign, span, tilt, depth, height } of roofRuns) {
    const base = group(g, mid, (top + height) * 0.5, ridge + sign * span * 0.5);
    base.rotation.x = tilt;
    box(base, M.fascia, 0, -0.045, 0, w, 0.114, depth + 0.045);
    const count = Math.ceil(w / 0.963),
      width = w / count;
    for (let i = 0; i < count; i++) {
      const x = -w / 2 + (i + 0.5) * width;
      const strip = box(
        base,
        felt[Math.floor(r() * felt.length)],
        x,
        0.017,
        0,
        width + 0.0001,
        0.022,
        depth + 0.026,
      );
      strip.userData.grainOffset = { x: r(), y: r() };
      if (i) box(base, '#39393e', x - width * 0.5, 0.029, 0, 0.027, 0.006, depth + 0.025);
    }
    for (const dir of [-1, 1]) {
      const x = dir * (w / 2 - 0.022);
      box(base, M.fascia, x, -0.056, 0, 0.105, 0.208, depth + 0.059);
      box(base, zinc, x + dir * 0.053, 0.012, 0, 0.028, 0.095, depth + 0.071);
      box(base, flashing, x, 0.065, 0, 0.143, 0.018, depth + 0.073);
      for (let j = 0; j < depth; j += 1.69) {
        box(base, zinc, x, 0.075, j - depth * 0.5 + 0.054, 0.145, 0.007, 0.025);
        disc(base, M.steel, x, 0.078, j - depth * 0.5 + 0.096, 0.009, 0.006, 9);
      }
    }
    const edge = sign * depth * 0.5;
    box(base, M.fascia, 0, -0.063, edge, w, 0.157, 0.088);
    box(base, flashing, 0, -0.009, edge + sign * 0.043, w, 0.063, 0.022);
    // Exposed rafter tails, rolled gutter lip and downpipe straps.
    for (let i = 0; i <= 30; i++)
      box(
        base,
        M.fascia,
        -w / 2 + 0.102 + (i * (w - 0.204)) / 30,
        -0.134,
        edge - sign * 0.319,
        0.056,
        0.113,
        0.591,
      );
    const gutter = eave + 0.119 * sign;
    rod(g, zinc, [left, height - 0.073, gutter], [right, height - 0.073, gutter], 0.066, 0.066, 14);
    rod(
      g,
      flashing,
      [left, height - 0.042, gutter + sign * 0.062],
      [right, height - 0.042, gutter + sign * 0.062],
      0.008,
    );
    for (let i = 0; i <= 28; i++) {
      const x = left + 0.153 + (i * (w - 0.306)) / 28;
      box(g, zinc, x, height - 0.074, gutter, 0.028, 0.146, 0.155, 0.012);
    }
    for (const x of [-8.59, -0.267, -0.048, 8.55]) {
      const endZ = sign === 1 ? 11.354 : -0.461;
      curve(
        g,
        zinc,
        [
          [x, height - 0.079, gutter],
          [x, height - 0.22, gutter],
          [x, height - 0.312, gutter - sign * 0.084],
          [x, height - 0.571, endZ],
          [x, height - 0.709, endZ],
          [x, 0.21, endZ],
          [x, 0.053, endZ],
          [x, -0.032, endZ + 0.115 * sign],
        ],
        0.049,
        36,
        14,
      );
      for (const h of [0.428, 1.947, height - 0.688]) {
        disc(g, zinc, x, h, endZ, 0.053, 0.041, 20);
        box(g, M.steel, x, h, endZ - sign * 0.054, 0.037, 0.019, 0.101);
      }
      disc(g, zinc, x, height - 0.152, gutter, 0.068, 0.073, 20);
    }
    // Perforated snow guards stand above both long eaves.
    const rail = group(base, 0, 0.042, edge - sign * 0.465);
    for (let j = 0; j < 2; j++) {
      const x = j === 0 ? -w * 0.25 : w * 0.25;
      for (const y of [0.022, 0.154])
        rod(rail, M.blackMetal, [x - w / 4 + 0.356, y, 0], [x + w / 4 - 0.356, y, 0], 0.0095);
      for (let i = 0; i < 11; i++) {
        const xx = x - w * 0.25 + 0.39 + ((w * 0.5 - 0.78) * i) / 10;
        box(rail, zinc, xx, 0.073, 0.018, 0.036, 0.178, 0.061);
        box(rail, zinc, xx, 0.006, 0, 0.051, 0.016, 0.278);
        rod(rail, zinc, [xx, 0.142, 0.006], [xx, 0.01, sign * 0.134], 0.016);
      }
      for (let i = 0; i < 162; i++)
        box(
          rail,
          M.blackMetal,
          x - w * 0.25 + 0.364 + ((w * 0.5 - 0.728) * i) / 161,
          0.088,
          -0.003,
          0.009,
          0.132,
          0.011,
        );
    }
  }
  rod(g, M.roof, [left, top + 0.018, ridge], [right, top + 0.018, ridge], 0.057, 0.069, 14);
  for (const [x, z] of [
    [3.14, 4.908],
    [4.67, 1.83],
    [8.014, 1.995],
    [-3.264, 4.908],
    [-5.132, 1.83],
    [-8.026, 1.995],
  ]) {
    const h = roofHeight(z),
      p = group(g, x, h, z);
    box(p, M.roof, 0, 0.034, 0, 0.534, 0.048, 0.571).rotation.x =
      (z < ridge ? -1 : 1) * Math.atan(profile.slope);
    box(p, M.roof, 0, 0.152, 0, 0.328, 0.473, 0.353);
    box(p, zinc, 0, 0.372, 0, 0.334, 0.116, 0.363);
    box(p, M.blackMetal, 0, 0.445, 0, 0.355, 0.043, 0.384);
    box(p, flashing, 0, 0.478, 0, 0.427, 0.036, 0.451, 0.004);
  }
}
export function outer(g, c) {
  const frontHalf = delta(c, 'frontDoor') / 2,
    terraceHalf = delta(c, 'terraceDoor') / 2;
  const front = group(g, -0.164, 0, 11.262);
  facade(front, 8.801, 2.945, [
    [0.707, 1.911, 0.594, 2.139],
    [2.726 - frontHalf, 3.713 + frontHalf, 0, 2.168],
    [6.425, 8.025, 0.594, 2.139],
  ]);
  light(front, 4.06, 1.926, 0.03, 23);
  number(front, 4.06, 0.104);
  canopy(front, 3.218);
  for (let i = 0; i < 18; i++)
    box(front, M.fascia, 4.222 + i * 0.095, 1.06, 0.107, 0.041, 2.189, 0.109, 0.002);
  for (const y of [0.167, 1.025, 2.041]) box(front, M.fascia, 5.036, y, 0.061, 1.644, 0.068, 0.045);
  box(front, '#553b25', 5.036, 0.022, 0.171, 1.436, 0.382, 0.275, 0.008);
  for (let i = 0; i < 4; i++) {
    const grain = wood(['#bd9972', '#c6a37b', '#bc956a', '#c9a677'][i]);
    const board = box(front, grain, 5.036, -0.108 + i * 0.095, 0.169, 1.467, 0.088, 0.294, 0.004);
    board.userData.grainOffset = { x: 0.477 * i, y: 0.186 * i };
    for (const s of [-1, 1])
      for (const sign of [-1, 1])
        disc(
          front,
          M.brushed,
          5.036 + s * 0.677,
          -0.108 + i * 0.095 + sign * 0.025,
          0.317,
          0.0031,
          0.0024,
          8,
        ).rotation.x = PI / 2;
  }
  for (const a of [-1, 1]) box(front, M.screen, 5.036 + 0.717 * a, 0.224, 0.17, 0.033, 0.018, 0.305, 0.002);
  for (const z of [0.041, 0.301]) box(front, M.screen, 5.036, 0.22, z, 1.465, 0.024, 0.035, 0.002);
  shade(front, 5.036, 0.243, 1.94, 0.595, -0.17, 0.43);
  box(front, '#514337', 5.036, 0.222, 0.179, 1.381, 0.017, 0.24);
  for (const x of [1.311, 5.057, 7.218]) {
    box(front, '#4e5850', x, 2.405, 0.063, 0.151, 0.157, 0.041, 0.007);
    box(front, '#2d342e', x, 2.406, 0.084, 0.124, 0.117, 0.006, 0.003);
    for (let i = 0; i < 6; i++)
      box(front, M.fascia, x, 2.364 + i * 0.018, 0.094, 0.127, 0.006, 0.022, 0.001).rotation.x = 0.4;
  }
  for (const s of [-1, 1]) {
    const x = 5.035 + 0.557 * s;
    for (let i = 0; i < 3; i++)
      box(front, M.screen, x + (i - 1) * 0.059, 0.028, 0.329, 0.038, 0.397, 0.036, 0.003);
    box(front, M.screen, x, 0.238, 0.243, 0.169, 0.022, 0.209, 0.003);
  }
  const east = group(g, 8.63, 0, -0.355, 180);
  facade(east, 8.789, 3.638, [
    [1.039 - terraceHalf, 2.038 + terraceHalf, 0, 2.15],
    [2.318, 3.918, 0.595, 2.135],
    [4.917, 6.115, 0.594, 2.146],
  ]);
  light(east, 0.742, 1.876, 0.047, 24);
  light(east, 6.367, 1.866, 0.035, 25);
  const side = group(g, 8.65, 0, 11.264, 90);
  facade(side, 11.61, profile.wallTop, [[4.508, 5.913, 0.596, 2.137]], 0, true);
  // Vent grilles above the rear openings, weather covers, outdoor tap
  // and a flush service box on the gable.
  for (const x of [3.101, 8.372]) {
    box(east, M.fascia, x, 2.355, 0.067, 0.185, 0.179, 0.048, 0.009);
    box(east, '#272c28', x, 2.355, 0.093, 0.149, 0.143, 0.009);
    for (let i = 0; i < 7; i++)
      box(east, M.fascia, x, 2.298 + i * 0.019, 0.104, 0.143, 0.007, 0.023).rotation.x = 0.42;
  }
  for (const [obj, x, y] of [
    [east, 0.836, 1.477],
    [east, 4.446, 1.46],
    [front, 8.294, 1.312],
  ]) {
    box(obj, '#dbdcd0', x, y, 0.081, 0.116, 0.084, 0.085, 0.01);
    box(obj, M.trim, x, y + 0.015, 0.123, 0.119, 0.078, 0.016, 0.005).rotation.x = 0.14;
  }
  const tap = group(east, 4.499, 0.601, 0.102);
  box(tap, M.brushed, 0, 0, -0.018, 0.062, 0.116, 0.025, 0.005);
  curve(
    tap,
    M.brushed,
    [
      [0, 0, -0.035],
      [0, 0, 0.053],
      [0, -0.018, 0.071],
      [0, -0.056, 0.073],
    ],
    0.012,
    8,
    7,
  );
  rod(tap, M.steel, [0, 0.005, 0.033], [0, 0.044, 0.033], 0.009);
  rod(tap, M.brushed, [-0.035, 0.045, 0.033], [0.035, 0.045, 0.033], 0.007);
  box(side, M.fascia, 0.623, 0.639, 0.081, 0.536, 1.006, 0.057, 0.006);
  box(side, '#515c52', 0.623, 0.639, 0.114, 0.509, 0.987, 0.023);
  box(side, M.fascia, 0.623, 0.639, 0.13, 0.495, 0.975, 0.02, 0.004);
  disc(side, M.steel, 0.811, 0.632, 0.151, 0.021, 0.022, 10).rotation.x = PI / 2;
  neighbour(g);
  shedHouse(g);
  roof(g);
}
export function trellis(g) {
  const r = rng(278);
  const tints = ['#748d45', '#4b683b', '#527b44', '#59723d', '#84974d', '#6a8742'];
  for (let j = 0; j < 6; j++) {
    const start = 4.303 + j * 0.226,
      height = 1.09 + 0.9 * r();
    const at = (v) => [
      start + Math.cos(16 * v + j) * 0.054 + (0.519 - r0) * v * 0.203,
      0.213 + v * (height - 0.203),
      11.47 + 0.042 * Math.sin(13 * v + 3 * j) + 0.032 * v,
    ];
    const r0 = r();
    curve(
      g,
      '#625235',
      Array.from({ length: 15 }, (_, j) => at(j / 14)),
      0.0067,
      26,
      6,
    );
    for (let i = 0; i < 38; i++) {
      const v = 0.03 + i / 40;
      const [x, y, z] = at(v),
        s = i % 2 ? 1 : -1;
      const xx = x + s * (0.031 + r() * 0.051),
        yy = y + 0.072 * (r() - 0.4),
        zz = z + 0.091 * r();
      rod(g, '#546134', [x, y, z], [xx, yy, zz], 0.0025, 0.0017, 5);
      const ix = ~~(r() * 6),
        a = s > 0 ? -r() * 1.34 : PI + r() * 1.34;
      leaf(g, xx, yy, zz, 0.078 + r() * 0.122, a, 0.73 * r() - 0.29, ix, true, tints[ix]);
      if (i % 3 === 0)
        leaf(
          g,
          xx,
          yy,
          zz,
          0.063 + r() * 0.082,
          a + 0.84,
          0.42 + r() * 0.593,
          (ix + 1) % 6,
          true,
          tints[(ix + 1) % 6],
        );
    }
  }
}
