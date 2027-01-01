import { delta, planFor } from './survey.js';
import { objectAt } from '../furniture/objects.js';
import { stitches } from '../furniture/tailoring.js';
import { creases, stitched, coverShape } from '../furniture/textiles.js';
import { keyboard, accessories } from './worktop.js';
import { cyclingRoom, smallRoom } from '../planner/ride-room.js';
import { workstations } from '../planner/seats.js';
import * as T from 'three';
import { mirror } from '../rendering/reflections.js';
import { M, cloth, sateen, material, wood, rng, picture } from '../rendering/materials.js';
import {
  group,
  box,
  cyl,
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
  plane,
} from '../rendering/geometry.js';
import { PI, clamp, W } from './site.js';
import { swatchKey, color } from '../planner/design.js';
import { plant, bouquet, votive, books, slats, art, hangPanels, paperLamp } from './decor.js';
import { softbox, pillow, blanket } from '../furniture/seating.js';

function sconce(g, x, y, z) {
  const q = group(g, x, y, z);
  disc(q, M.blackMetal, 0, 0, 0.026, 0.057, 0.058).rotation.x = PI / 2;
  rod(q, M.blackMetal, [0, 0.012, 0.044], [0, 0.055, 0.175], 0.009);
  const a = group(q, 0, 0.01, 0.16, 0);
  a.rotation.x = -0.57;
  a.rotation.z = x < 0 ? 0.59 : -0.59;
  cyl(a, M.blackMetal, 0, 0, 0, 0.041, 0.067, 0.135);
  disc(a, M.bulb, 0, -0.071, 0, 0.049, 0.004).userData.socket = x < 0 ? 18 : 19;
}
export function quilt(g, w, d, tint, tucked = false, linen = false) {
  const fabric = linen
    ? material('washed' + tint, { color: tint, map: cloth(tint).map, roughness: 0.982, side: T.DoubleSide })
    : sateen(tint);
  const { width, length, path } = coverShape(w, d, tucked, linen);
  function sheet(n, m, sampler, height, shade) {
    const { geometry } = patch(g, fabric, n, m, sampler, [width / 0.48, height / 0.48], true);
    if (shade) stitched(geometry, n, m, shade);
    // Keep the subtle alternating warp of the satin horizontal, even
    // around the foot of the bed.
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i),
        v = uv.getY(i);
      uv.setXY(i, v + 0.012 * Math.sin(7 * u + v) + 0.007 * Math.cos(v * 10 + 3 * u), u);
    }
  }
  sheet(
    184,
    143,
    path,
    length,
    (u, v) =>
      1 - 0.12 * Math.exp(-1500 * (v - 0.115 - 0.024 * Math.sin(9 * u)) ** 2) - 0.14 * Math.exp(-35 * v),
  );
  const piping = cloth(tint);
  for (const end of [0, 1])
    for (const axis of [0, 1]) {
      const hem = (u, v) => {
        const a = axis ? u : end,
          b = axis ? end : u,
          round = Math.sin(v * PI) * 0.012 * (2 * end - 1);
        const [x, y, z] = path(a, b, 0.039 * v);
        return [x + (axis ? 0 : round), tucked ? y + (0.559 - y) * v : y, z + (axis ? round : 0)];
      };
      const { geometry } = patch(g, fabric, 140, 6, hem, [(axis ? width : length) / 0.48, 0.133]);
      stitched(geometry, 140, 6, (u, v) => 1 - 0.34 * v);
      curve(
        g,
        piping,
        Array.from({ length: 121 }, (_, i) => hem(i / 120, 0.38)),
        0.0029,
        138,
        4,
      );
    }
  // An uneven turn-back, rolled under at both edges. Follow the actual
  // surface so the little fold does not float over the two side drops.
  const fold = (u, v) => {
    const depth = 0.111 + 0.019 * Math.sin(u * 10 + 0.4) + 0.007 * Math.sin(u * 19 - 1);
    const lift =
      0.002 +
      (0.026 + 0.007 * Math.cos(31 * u + v * 6) + 0.005 * Math.sin(48 * u - v)) *
        Math.pow(Math.sin(v * PI), 0.56);
    const [x, y, z] = path(u, depth * v, -lift);
    return [x, y, z - 0.016 * Math.sin(v * 2 * PI)];
  };
  sheet(150, 21, fold, 0.12 * length, (u, v) => 1 - 0.17 * v ** 7);
  curve(
    g,
    piping,
    Array.from({ length: 137 }, (_, i) => fold(i / 136, 0.966)),
    0.0026,
    150,
    5,
  );
  stitches(
    g,
    piping,
    Array.from({ length: 158 }, (_, i) => fold(i / 157, 0.913)),
    [0, 1, 0],
    0.0066,
    0.00071,
  );
  return path;
}
export { readingLights } from '../planner/lighting.js';
import { readingLights } from '../planner/lighting.js';
export function bed(g, p, c) {
  const { w, d } = p,
    tint = p.guest ? color(c, 'guestLinen') : color(c, 'bedlinen'),
    base = cloth('#e2d9cf');
  const malm = p.sku === 'malm';
  shade(g, 0, 0, w * 1.33, d * 1.26, 0.023, 0.264);
  if (malm) {
    const oak = wood('#d7c6a9');
    box(g, oak, 0, 0.5, -d / 2 + 0.033, w, 1, 0.066, 0.005);
    box(g, oak, 0, 0.19, d / 2 - 0.022, w, 0.38, 0.044, 0.004);
    for (const i of [-1, 1]) box(g, oak, i * (w / 2 - 0.037), 0.302, 0, 0.074, 0.182, d - 0.028, 0.005);
  } else {
    legs(g, M.ash, w - 0.162, d - 0.175, 0.007, 0.176, 0.041, 0.026);
    box(g, base, 0, 0.255, 0.019, w, 0.295, d - 0.065, 0.058, 3);
    seam(g, base, 0, 0.277, 0.019, w + 0.005, d - 0.061, 0.056, 0.003);
  }
  box(g, cloth('#f2efe9'), 0, 0.473, 0.034, w - 0.024, 0.202, d - 0.095, 0.072, 3);
  seam(g, cloth('#d8c7ae'), 0, 0.539, 0.034, w - 0.029, d - 0.109, 0.089, 0.005);
  if (!malm) softbox(g, base, 0, 0.663, -d / 2 + 0.077, w + 0.024, 1.128, 0.134, 0.054, 0.011, true);
  const lights = readingLights(p, c);
  if (!malm)
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 9; j++) {
        const X = ((j - 4 + (i % 2 ? 0.5 : 0)) * (w + 0.024)) / 9;
        if (Math.abs(X) > w * 0.456) continue;
        ball(g, cloth('#ad9b89'), X, 0.566 + i * 0.298, -d / 2 + 0.132, 0.013, 0.013, 0.013, 12);
      }
  const linen = !p.guest && !!c.bedCover;
  for (const i of [-1, 1]) {
    const x = w * 0.236 * i,
      z = -d / 2;
    const a = pillow(g, x, 0.806, z + 0.331, w * 0.472, 0.528, '#fffdf9', -0.22, i * 0.045, false, 0.112);
    const mid = pillow(
      g,
      x,
      0.774,
      z + 0.456,
      w * 0.421,
      0.474,
      linen ? tint : sateen(tint),
      -0.293,
      -i * 0.066,
      false,
      0.097,
    );
    const b = pillow(
      g,
      x * 0.93,
      0.786,
      z + 0.63,
      w * 0.352,
      0.407,
      linen ? cloth(tint) : sateen(tint),
      -0.29,
      i * 0.061,
      false,
      0.119,
    );
    a.rotation.y = i * 0.081;
    mid.rotation.y = -i * 0.054;
    b.rotation.y = i * 0.118;
    if (lights) sconce(g, lights.x * i, 1.178, lights.z);
  }
  const path = quilt(g, w, d, tint, false, linen);
  if (!p.guest && c.bedCover === 2) footBlanket(g, path, w, tint);
}
export function bedside(g, p, c) {
  const { w, d } = p;
  legs(g, M.trim, w - 0.046, d - 0.049, 0.009, 0.489, 0.019, 0, true);
  box(g, M.trim, 0, 0.096, 0, w - 0.044, 0.038, d - 0.042, 0.004);
  box(g, '#e1ded5', 0, 0.466, 0, w, 0.149, d, 0.005);
  box(g, M.trim, 0, 0.478, d / 2 + 0.005, w - 0.035, 0.115, 0.023, 0.005);
  disc(g, M.brass, 0, 0.479, d / 2 + 0.031, 0.014, 0.026).rotation.x = PI / 2;
  box(g, M.trim, 0, 0.561, 0, w + 0.011, 0.041, d + 0.01, 0.004);
  if (p.id === 'nightL') {
    votive(g, -w * 0.16, 0.582, 0, 1.09);
    votive(g, 0.054, 0.583, 0.04, 0.725);
  } else objectAt(g, 'porcelain', 0, 0.5815, 0, 0.221, 103);
  shade(g, 0, 0, w * 1.25, d * 1.25);
}
export function daybed(g, p, c) {
  const { w, d } = p;
  const tint = color(c, 'guestLinen');
  shade(g, 0, 0, w * 1.25, d * 1.43, 0.026, 0.47);
  box(g, M.oak, 0, 0.208, 0, w, 0.344, d, 0.031);
  box(g, M.pale, 0, 0.559, -d / 2 + 0.048, w, 0.539, 0.092, 0.032);
  softbox(g, cloth('#f2eade'), 0, 0.436, 0.027, w - 0.079, 0.201, d - 0.088, 0.071, 0.011);
  for (const i of [-1, 1]) {
    box(g, M.pale, i * (w / 2 - 0.035), 0.484, 0, 0.072, 0.536, d, 0.017);
    box(g, M.pale, (i * w) / 4, 0.219, d / 2, w / 2 - 0.032, 0.25, 0.021, 0.004);
    ball(g, M.black, (i * w) / 4, 0.242, d / 2 + 0.023, 0.022, 0.021, 0.019);
    pillow(g, i * w * 0.3, 0.745, -0.202, 0.593, 0.498, tint, -0.255, i * 0.044, false, 0.121);
  }
  pillow(g, 0.052, 0.708, -0.164, 0.42, 0.405, '#c89e84', -0.19, -0.12, true, 0.108);
  blanket(g, -0.43, 0.555, -0.048, 0.62, 0.56, 0.272, tint);
}
function chairAtDesk(g, x, z, a) {
  const p = group(g, x, 0, z, a);
  const ivory = cloth('#e2d9c7', true);
  for (let i = 0; i < 5; i++) {
    const a = (PI * 2 * i) / 5,
      X = Math.sin(a) * 0.281,
      Z = Math.cos(a) * 0.281;
    const foot = group(p, X, 0, Z, i * 72 + 27);
    const spoke = group(p, 0, 0.097, 0, i * 72);
    box(spoke, M.trim, 0, 0, 0.146, 0.044, 0.035, 0.28, 0.014, 3).rotation.x = 0.132;
    disc(foot, M.brushed, 0, 0.062, 0, 0.012, 0.029, 15);
    disc(foot, M.base, 0, 0.044, 0, 0.022, 0.021, 17);
    for (const s of [-1, 1]) {
      const axle = s * 0.014;
      disc(foot, '#52514d', axle, 0.032, 0.011, 0.029, 0.017, 23).rotation.z = PI / 2;
      disc(foot, M.trim, axle + s * 0.008, 0.032, 0.011, 0.024, 0.004, 23).rotation.z = PI / 2;
      disc(foot, M.brushed, axle + s * 0.012, 0.032, 0.011, 0.006, 0.003, 14).rotation.z = PI / 2;
    }
    shade(foot, 0, 0.011, 0.089, 0.092, 0.002, 0.469);
  }
  disc(p, M.trim, 0, 0.126, 0, 0.057, 0.058);
  cyl(p, M.chrome, 0, 0.277, 0, 0.021, 0.031, 0.336, 14);
  cyl(p, M.trim, 0, 0.331, 0, 0.038, 0.049, 0.153, 18);
  box(p, M.base, 0, 0.416, 0, 0.311, 0.043, 0.202, 0.014);
  rod(p, M.brushed, [0.083, 0.41, -0.062], [0.211, 0.398, -0.104], 0.009);
  box(p, M.trim, 0.217, 0.398, -0.105, 0.056, 0.021, 0.042, 0.009);
  softbox(p, ivory, 0, 0.478, 0, 0.48, 0.115, 0.455, 0.072, 0.016);
  const spine = softbox(p, ivory, 0, 0.775, 0.217, 0.437, 0.565, 0.133, 0.066, 0.028);
  spine.rotation.x = 0.126;
  const edge = cloth('#bfb39f');
  seam(p, edge, 0, 0.481, 0, 0.482, 0.456, 0.067, 0.0028);
  const border = group(p, 0, 0.775, 0.217);
  border.rotation.x = 0.126 + PI / 2;
  seam(border, edge, 0, 0, 0, 0.442, 0.565, 0.066, 0.0027);
  for (const s of [-1, 1]) rod(p, M.base, [s * 0.136, 0.418, 0.058], [s * 0.136, 0.589, 0.215], 0.017);
  for (const s of [-1, 1]) {
    curve(
      p,
      M.trim,
      [
        [s * 0.184, 0.433, 0],
        [s * 0.276, 0.466, 0.016],
        [s * 0.27, 0.644, 0.001],
        [s * 0.244, 0.657, -0.037],
      ],
      0.016,
      10,
      6,
    );
    box(p, M.base, s * 0.256, 0.662, 0, 0.065, 0.044, 0.232, 0.021, 2);
  }
  shade(p, 0, 0, 0.76, 0.76, 0.012, 0.23);
}
function monitor(g, x, y, z, laptop = false) {
  const p = group(g, x, y, z);
  if (!laptop) {
    disc(p, M.black, 0, 0.009, 0, 0.124, 0.018);
    disc(p, M.blackMetal, 0, 0.021, 0, 0.118, 0.008);
    disc(p, M.blackMetal, 0, 0.209, -0.017, 0.018, 0.413);
    box(p, M.black, 0, 0.377, 0.026, 0.659, 0.389, 0.036, 0.012, 2);
    box(p, M.tv, 0, 0.38, 0.046, 0.64, 0.362, 0.008, 0.003);
    box(p, '#e3cfb6', 0.256, 0.191, 0.043, 0.009, 0.003, 0.006);
    mirror(p, 0, 0.38, 0.0506, 0.638, 0.36, 'tv');
    curve(
      p,
      M.black,
      [
        [-0.062, 0.279, -0.006],
        [-0.045, 0.144, -0.027],
        [-0.079, 0.024, -0.062],
        [-0.125, 0.003, -0.147],
        [-0.2, 0.003, -0.22],
      ],
      0.003,
    );
    ring(p, M.blackMetal, -0.2, 0.001, -0.216, 0.026, 0.004);
    disc(p, '#1d1b19', -0.2, 0.0007, -0.216, 0.026, 0.0014);
  } else {
    box(p, M.brushed, 0, 0.079, 0.095, 0.34, 0.018, 0.221, 0.008);
    keyboard(p, 0, 0.088, 0.061, 0.295, 0.105, false, true);
    box(p, '#777876', 0, 0.0883, 0.156, 0.138, 0.0008, 0.076, 0.00034);
    box(p, M.brushed, 0, 0.0888, 0.156, 0.136, 0.00065, 0.074, 0.0003);
    for (const side of [-1, 1]) {
      const x = side * 0.16;
      box(p, '#626565', x, 0.0886, 0.067, 0.008, 0.0014, 0.095, 0.00044);
      box(p, M.blackMetal, side * 0.17, 0.08, 0.019, 0.001, 0.004, 0.014);
    }
    curve(
      p,
      '#dcdcd7',
      [
        [-0.168, 0.08, 0.028],
        [-0.203, 0.08, 0.028],
        [-0.24, 0.037, -0.031],
        [-0.227, 0.004, -0.114],
        [-0.146, 0.004, -0.187],
      ],
      0.0024,
      18,
      6,
    );
    ring(p, M.brushed, -0.146, 0.001, -0.187, 0.023, 0.003);
    disc(p, '#39362d', -0.146, 0.0007, -0.187, 0.023, 0.0014);
    const lid = group(p, 0, 0.084, -0.007);
    lid.rotation.x = -0.219;
    box(lid, M.brushed, 0, 0.11, 0, 0.34, 0.223, 0.014, 0.006);
    box(lid, M.tv, 0, 0.11, 0.008, 0.326, 0.208, 0.006);
    mirror(lid, 0, 0.11, 0.0117, 0.325, 0.206, 'tv');
    disc(lid, M.black, 0, 0.218, 0.008, 0.002, 0.001, 8).rotation.x = PI / 2;
    for (const i of [-1, 1]) {
      rod(p, M.steel, [i * 0.116, 0.009, 0.153], [i * 0.116, 0.074, 0.02], 0.012);
      box(p, M.brushed, i * 0.116, 0.005, 0.066, 0.048, 0.01, 0.217, 0.004);
      box(p, M.brushed, i * 0.116, 0.065, 0.09, 0.027, 0.012, 0.19, 0.004);
    }
  }
}
function shelves(g, w, y, seed = 8) {
  const h = 0.695,
    d = 0.251;
  const p = group(g, 0, y, 0);
  const n = w > 1.7 ? 3 : 2;
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1) - 0.5) * (w - 0.055);
    for (let j = 0; j < 10; j++)
      rod(p, M.black, [x, (h * j) / 9, 0.01], [x, (h * j) / 9, d], 0.0032, 0.0032, 6);
    for (const z of [0.01, d]) rod(p, M.black, [x, 0, z], [x, h, z], 0.005);
  }
  for (const yy of [0.121, 0.592]) box(p, M.black, 0, yy, 0.13, w, 0.023, d, 0.006);
  const usable = w - 0.068;
  books(p, -usable / 2 + 0.031, 0.133, 0.123, usable * 0.235, 0.256, seed);
  const label = picture(
    'storage card',
    (g, w, h) => {
      g.fillStyle = '#ded9ca';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#4a4442';
      g.textAlign = 'center';
      g.font = '41px Georgia';
      g.fillText('A R K I V', w * 0.5, h * 0.71);
    },
    260,
    82,
  );
  for (let i = 0; i < (n === 3 ? 4 : 2); i++) {
    const x = (i - (n === 3 ? 1.5 : 0.5)) * 0.337;
    const bin = group(p, x, 0.604, 0.129, ((i % 3) - 1) * 1.39);
    const cover = cloth(i % 2 ? '#55554c' : '#353734');
    box(bin, cover, 0, 0.098, 0, 0.291, 0.194, 0.218, 0.004);
    box(bin, cover, 0, 0.19, 0, 0.296, 0.026, 0.223, 0.003);
    box(bin, M.brushed, 0, 0.095, 0.111, 0.077, 0.031, 0.006, 0.002);
    plane(bin, label, 0, 0.095, 0.1148, 0.067, 0.022);
    for (const s of [-1, 1]) ball(bin, M.chrome, s * 0.035, 0.094, 0.115, 0.0022, 0.0023, 0.0012, 7);
    shade(bin, 0, 0, 0.362, 0.247, 0.001, 0.31);
  }
  // Two-piece printer with a paper tray and a recessed opening.
  const printer = group(p, w * 0.273, 0.133, 0.142);
  box(printer, M.base, 0, 0.073, 0, 0.312, 0.144, 0.247, 0.014, 3);
  box(printer, M.black, 0, 0.078, 0.12, 0.258, 0.073, 0.021, 0.004);
  box(printer, '#151616', 0, 0.088, 0.129, 0.247, 0.039, 0.008, 0.003);
  box(printer, '#c7c7c2', 0, 0.029, 0.125, 0.253, 0.023, 0.013, 0.003);
  box(printer, M.smoked, 0, 0.144, 0, 0.3, 0.008, 0.239, 0.002);
  box(printer, M.trim, 0, 0.16, 0.001, 0.31, 0.026, 0.242, 0.007, 3);
  box(printer, '#525655', -0.08, 0.127, 0.125, 0.104, 0.018, 0.006, 0.002);
  for (let i = 0; i < 3; i++)
    disc(printer, M.brushed, -0.114 + i * 0.013, 0.127, 0.13, 0.0034, 0.002, 10).rotation.x = PI / 2;
  box(printer, '#eee9df', 0, 0.055, 0.139, 0.223, 0.004, 0.089, 0.001);
  box(printer, M.trim, 0, 0.0575, 0.143, 0.21, 0.002, 0.085, 0.0006).rotation.y = 0.03;
  plant(p, -0.107, 0.133, 0.119, 0.243, 'pale', 'ficus', 98);
}
export function desk(g, h, p, c) {
  const compact = p.sku === 'linnmon',
    alex = p.sku === 'lagkapten',
    oak = p.sku === 'mittzon';
  const { w, d } = p,
    top = alex || compact ? M.base : wood(oak ? '#c5a070' : color(c, 'deskTop')),
    n = p.k === 'pair' ? 2 : 1,
    depth = alex || compact ? 0.6 : oak ? 0.8 : Math.min(d * 0.574, 0.795);
  if (compact || alex) g.scale.y = (compact ? 0.74 : 0.73) / 0.7725;
  const z = -d / 2;
  box(g, top, 0, 0.749, z + depth / 2, w, 0.047, depth, 0.006);
  if (compact) {
    for (const z0 of [0.073, 0.519])
      for (const side of [-1, 1]) disc(g, M.base, side * (w / 2 - 0.063), 0.36, z + z0, 0.023, 0.724, 18);
  } else if (alex) {
    const x = -w * 0.5 + 0.192;
    box(g, '#d7d4cf', x, 0.368, z + 0.302, 0.36, 0.723, 0.565, 0.003);
    for (let i = 0; i < 5; i++) {
      const y = 0.099 + 0.14 * i;
      box(g, M.base, x, y, z + 0.591, 0.359, 0.136, 0.017, 0.003);
      box(g, '#6d6c68', x, y + 0.055, z + 0.598, 0.089, 0.015, 0.006, 0.003);
    }
    for (const at of [0.067, 0.531]) disc(g, M.base, w / 2 - 0.064, 0.36, z + at, 0.023, 0.722, 18);
  } else
    for (const i of [-1, 1]) {
      box(g, M.blackMetal, i * (w / 2 - 0.079), 0.382, z + depth * 0.51, 0.056, 0.692, 0.066, 0.011);
      box(g, M.blackMetal, i * (w / 2 - 0.079), 0.039, z + depth * 0.494, 0.079, 0.053, depth * 0.888, 0.011);
    }
  if (n === 2) {
    box(g, '#292929', 0, 0.359, z + 0.403, 0.326, 0.709, 0.55, 0.009);
    for (let i = 0; i < 5; i++) {
      box(g, '#393938', 0, 0.119 + i * 0.129, z + 0.688, 0.326, 0.119, 0.022, 0.004);
      box(g, M.black, 0, 0.16 + i * 0.129, z + 0.706, 0.117, 0.017, 0.008, 0.004);
    }
    const pc = group(g, -w / 2 + 0.247, 0, z + 0.389);
    box(pc, M.black, 0, 0.254, 0, 0.221, 0.481, 0.467, 0.012);
    for (let i = 0; i < 8; i++)
      box(pc, M.walnut, -0.084 + 0.024 * i, 0.245, 0.242, 0.014, 0.407, 0.013, 0.002);
    shade(pc, 0, 0, 0.32, 0.56);
  }
  for (const [index, station] of workstations(p).entries()) {
    const { x, laptop: lap } = station;
    monitor(g, x, 0.7726, station.screen, lap);
    accessories(g, x, 0.7726, z, depth, w / n, lap);
    const lx = x + (lap ? 1 : -1) * Math.min(0.398, (w / n) * 0.347);
    disc(g, M.trim, lx, 0.786, z + 0.197, 0.063, 0.026);
    shade(g, lx, z + 0.197, 0.185, 0.182, 0.7733, 0.45);
    curve(
      g,
      '#d7d2ca',
      [
        [lx, 0.778, z + 0.145],
        [lx - 0.04, 0.777, z + 0.086],
        [lx - 0.012, 0.775, z + 0.046],
        [lx + 0.06, 0.774, z + 0.024],
        [lx + 0.06, 0.744, z + 0.01],
      ],
      0.0024,
      18,
      5,
    );
    disc(g, M.brushed, lx - 0.038, 0.801, z + 0.215, 0.008, 0.005, 14);
    rod(g, M.base, [lx, 0.78, z + 0.194], [lx, 1.128, z + 0.157], 0.013);
    rod(g, M.trim, [lx, 1.128, z + 0.157], [lx + 0.032, 1.335, z + 0.34], 0.012);
    const hood = group(g, lx + 0.032, 1.332, z + 0.377);
    hood.rotation.x = -0.682;
    turn(
      hood,
      M.trim,
      0,
      0,
      0,
      [
        [0.079, -0.042],
        [0.083, -0.042],
        [0.082, -0.034],
        [0.049, 0.037],
        [0.035, 0.045],
        [0.011, 0.045],
        [0, 0.044],
      ],
      32,
    );
    turn(
      hood,
      M.base,
      0,
      0,
      0,
      [
        [0, 0.041],
        [0.031, 0.041],
        [0.046, 0.035],
        [0.079, -0.04],
        [0.079, -0.042],
      ],
      32,
    );
    ball(hood, M.bulb, 0, -0.013, 0, 0.026, 0.032, 0.026, 16);
    const socket = g.userData.sockets?.[index] ?? -1;
    hood.userData.socket = socket;
    hood.userData.lights = [{ at: V(0, -0.043, 0), axis: V(0, -1, 0), power: -1, socket }];
    disc(hood, M.brushed, 0, 0.044, 0, 0.019, 0.012);
    chairAtDesk(g, x, station.z, station.angle);
  }
  const alongWall = p.id === 'mainDesk' && Math.abs(p.a - 90) < 0.5 && p.x - d / 2 < 0.15;
  if (
    c.storage &&
    p.id === 'mainDesk' &&
    c.cycleRoom === 1 &&
    p.a % 360 === 0 &&
    Math.abs(p.z - d / 2 - 8.7 + delta(c, 'guest')) < 0.153
  ) {
    const rack = group(h, 0, 0, 8.743 - delta(c, 'guest') - p.z);
    shelves(rack, w * 0.869, 1.425);
  }
  if (c.storage && alongWall) {
    const rack = group(h, 0, 0, -p.x + 0.028);
    shelves(rack, w * 0.869, 1.425);
  }
  if (p.id === 'secondDesk' || n === 1) plant(g, w * 0.371, 0.775, z + 0.16, 0.257, 'pale', 'ficus', 85);
}
export function otherPiece(g, h, p, c) {
  const { w, d, k } = p;
  if (k === 'bed') return bed(g, p, c);
  if (k === 'bedside') return bedside(g, p, c);
  if (k === 'single') return daybed(g, p, c);
  if (k === 'pair' || k === 'desk') return desk(g, h, p, c);
  if (k === 'pouf') {
    cyl(g, cloth('#b5957d'), 0, 0.219, 0, w * 0.5, w * 0.487, 0.424);
    disc(g, cloth('#c49d7d'), 0, 0.425, 0, w * 0.495, 0.052);
    ring(g, '#9b795a', 0, 0.409, 0, w * 0.5, 0.005);
    shade(g, 0, 0, w * 1.54, d * 1.51);
  }
  if (k === 'sideboard') {
    legs(g, M.black, w - 0.116, d - 0.064, 0.009, 0.325, 0.013, 0.012);
    box(g, M.walnut, 0, 0.519, 0, w, 0.443, d, 0.01);
    for (let i = 0; i < 3; i++) {
      const x = (w * (i - 1)) / 3;
      box(g, wood(i === 1 ? '#ab7351' : '#a66c43'), x, 0.519, d / 2, w / 3 - 0.01, 0.392, 0.022, 0.003);
      ball(g, M.black, x + w * 0.116, 0.52, d / 2 + 0.02, 0.011);
    }
    bouquet(g, -w * 0.298, 0.747, 0.017, 0.403, false);
    plant(g, w * 0.289, 0.749, 0, 0.288, 'pale', 'ficus');
    shade(g, 0, 0, w * 1.35, d * 1.69);
  }
  if (k === 'bench') {
    const outside = p.x > W || p.z < 0 || p.z > 10.9;
    const oak = outside ? M.teak : M.ash;
    legs(g, oak, w - 0.098, d - 0.083, 0.007, 0.431, 0.031, 0.007, true);
    for (let i = 0; i < 5; i++) box(g, oak, 0, 0.428, ((i - 2) * d) / 5, w, 0.041, d / 5 - 0.007, 0.003);
    if (!outside) {
      for (let i = 0; i < 4; i++)
        box(g, oak, 0, 0.126, ((i - 1.5) * d) / 4, w - 0.103, 0.026, d / 4 - 0.018, 0.004);
      softbox(g, cloth('#aea092'), 0, 0.484, 0, w - 0.03, 0.079, d - 0.009, 0.021, 0.006);
    }
    shade(g, 0, 0, w * 1.3, d * 1.46);
  }
}

export function hanging(g, x, y, z, tint, length, wide = 0.42) {
  const p = group(g, x, y, z);
  curve(
    p,
    M.chrome,
    [
      [-0.032, -0.04, 0],
      [-0.018, 0.019, 0],
      [0.022, 0.025, 0],
      [0.036, -0.02, 0],
      [0, -0.074, 0],
    ],
    0.004,
    10,
  );
  rod(p, M.oak, [0, -0.07, 0], [-wide / 2, -0.149, 0], 0.011);
  rod(p, M.oak, [0, -0.07, 0], [wide / 2, -0.149, 0], 0.011);
  const m = material('coat' + tint, { color: tint, map: cloth(tint).map, side: T.DoubleSide });
  const seed = Math.floor(x * 1340 + y * 310 + z * 28),
    angle = Math.sin(seed) * 0.067;
  const random = rng(seed);
  p.rotation.y = angle;
  const wrinkles = creases(wide, length, seed + 7, [[11, 0.24, 0.029, 0.01, 1.44]]);
  const sleeve = length * 0.583,
    phase = 7 * random();
  const surface = (u, v, s) => {
    const lateral = 2 * u - 1,
      span = 0.97 + 0.06 * Math.cos(v * 6 + phase * 0.21);
    const fold = (0.012 * Math.sin(21 * u + v + phase) + 0.005 * Math.sin(34 * u - 4 * v)) * (1 - v ** 4);
    return [
      0.5 * lateral * wide * span * (1 - 0.12 * v ** 5),
      -length +
        (length - 0.102) * v -
        0.064 * Math.abs(lateral) ** 1.17 * v ** 4 +
        0.011 * Math.sin(u * 11) * (1 - v),
      s * (0.034 + fold + wrinkles(u, v)) * (1 - 0.37 * lateral ** 4),
    ];
  };
  for (const s of [-1, 1]) {
    patch(p, m, 24, 17, (u, v) => surface(u, v, s), [wide / 0.29, length / 0.29], s < 0);
    const arm = (u, v) => {
      const theta = u * PI * 2,
        r = (0.067 - 0.018 * v) * (1 + 0.075 * Math.cos(16 * v + theta * 2 + phase));
      return [
        s * (wide * (0.38 + 0.137 * v) + 0.017 * Math.sin(4 * v)) + r * Math.cos(theta),
        -0.165 - sleeve * v - 0.033 * Math.cos(theta) * s * (1 - v) ** 5,
        0.007 + 0.012 * Math.sin(6 * v + phase) + 0.81 * r * Math.sin(theta),
      ];
    };
    patch(p, m, 12, 15, arm, [1.12, 2.1]);
    curve(
      p,
      m,
      Array.from({ length: 14 }, (_, j) => arm(j / 14, 0.966)),
      0.0037,
      16,
      4,
      true,
    );
    const lapel = (u, v) => {
      const [a, b, c] = surface(0.5 + s * (0.162 * u + 0.05) * (1 - v), 0.995 - 0.281 * v, 1);
      return [a, b, c + 0.004 + 0.013 * Math.sin(u * PI)];
    };
    patch(p, m, 6, 9, lapel, [0.3, 0.7]);
    curve(
      p,
      m,
      Array.from({ length: 21 }, (_, j) => surface(j / 20, 0, s)),
      0.0025,
      22,
      4,
    );
  }
  if (random() > 0.42)
    for (let i = 0; i < 5; i++) {
      const [X, Y, Z] = surface(0.503, 0.19 + i * 0.134, 1);
      disc(p, M.walnut, X, Y, Z + 0.002, 0.008, 0.003, 9).rotation.x = PI / 2;
    }
  curve(
    p,
    m,
    Array.from({ length: 21 }, (_, j) => surface(0.492, j / 20, 1)),
    0.0034,
    23,
    4,
  );
}
// Fabric boxes. The lid, piping and loop share the selected linen finish.
export function storageBin(parent, bins, x, y, z, w, h, d, angle) {
  const g = group(parent, x, y, z, angle);
  const lip = Math.min(0.042, h * 0.14),
    top = h / 2 - lip;
  box(g, bins, 0, -lip * 0.43, 0, w, h - lip, d, 0.011, 2);
  box(g, bins, 0, (h - lip) / 2, 0, w + 0.011, lip - 0.002, d + 0.011, 0.007, 2);
  seam(g, bins, 0, top + 0.006, 0, w + 0.01, d + 0.01, 0.013, 0.0024);
  seam(g, bins, 0, -h / 2 + 0.011, 0, w, d, 0.012, 0.0017);
  const strap = material('leather pull', { color: '#8b5636', roughness: 0.52 });
  const edge = d * 0.5;
  patch(
    g,
    strap,
    14,
    2,
    (u, v) => [
      (u - 0.5) * 0.136,
      0.008 + (v - 0.5) * 0.026 - 0.008 * Math.sin(u * PI),
      edge + 0.002 + 0.023 * Math.sin(u * PI) ** 2,
    ],
    [1, 1],
  );
  for (const s of [-1, 1]) {
    ball(g, M.brass, 0.06 * s, 0.008, edge + 0.004, 0.004, 0.004, 0.003, 8);
    rod(
      g,
      bins,
      [s * (w * 0.5 - 0.004), top, edge - 0.002],
      [s * (w * 0.5 - 0.004), -h / 2 + 0.008, edge - 0.002],
      0.0023,
    );
  }
  shade(g, 0, 0, w * 1.35, d * 1.35, -h / 2 + 0.002, 0.28);
}
function closet(l, h, c) {
  const use = c.closetUse,
    bins = cloth(color(c, 'closetBins'));
  for (const z of [3.341, 3.966, 4.658]) {
    box(h, M.trim, 0.021, 1.261, z, 0.032, 2.321, 0.036);
    rod(h, M.brushed, [0.015, 2.031, z], [0.519, 2.031, z], 0.007);
  }
  for (const y of [2.064, ...(use === 1 ? [0.38, 0.784, 1.18, 1.62] : [])]) {
    for (let i = 0; i < 14; i++)
      rod(h, M.base, [0.04 + 0.033 * i, y, 3.284], [0.04 + 0.033 * i, y, 4.91], 0.006);
    rod(h, M.brushed, [0.504, y + 0.022, 3.286], [0.504, y + 0.022, 4.91], 0.014);
    for (let i = 0; i < 3; i++) {
      const z = 3.569 + i * 0.527;
      storageBin(h, bins, 0.247, y + 0.154, z, 0.447, 0.291, 0.418, 90);
    }
  }
  if (use !== 1) {
    rod(h, M.chrome, [0.268, 1.883, 3.277], [0.268, 1.883, 4.868], 0.018);
    const colors = ['#30343a', '#78736a', '#efe6cf', '#b8a18e', '#936742', '#34463b', '#e2d9c8'];
    const p = group(h, 0.268, 0, 4.8, 90);
    for (let i = 0; i < 10; i++)
      hanging(p, 0.17 + i * 0.125, 1.879, 0, colors[i % colors.length], 0.893 + (i % 4) * 0.113);
  }
  if (use === 2) {
    for (let i = 0; i < 3; i++) {
      storageBin(l, bins, 0.262, 0.185, 3.522 + 0.489 * i, 0.396, 0.349, 0.417, 90);
    }
  }
  for (const y of [0.66, 1.11, 1.58]) {
    box(h, M.trim, 0.917, y, 4.825, 0.823, 0.029, 0.306);
    storageBin(h, bins, 0.947, y + 0.127, 4.81, 0.514, 0.221, 0.275, 180);
  }
}
function wallPlate(parent, x, z, a, rocker = false) {
  const p = group(parent, x, rocker ? 1.008 : 0.267, z, a);
  const width = rocker ? 0.086 : 0.148;
  box(p, '#d0cdc5', 0, 0, 0.005, width, 0.085, 0.011, 0.005);
  box(p, M.trim, 0, 0, 0.011, width, 0.083, 0.012, 0.005);
  if (rocker) {
    box(p, M.base, 0, 0, 0.017, 0.063, 0.064, 0.005, 0.002);
    box(p, M.trim, 0, 0, 0.021, 0.058, 0.06, 0.008, 0.003).rotation.x = 0.075;
  } else
    for (const s of [-1, 1]) {
      disc(p, '#dfddd6', s * 0.032, 0, 0.017, 0.02, 0.002, 24).rotation.x = PI / 2;
      ring(p, M.trim, s * 0.032, 0, 0.019, 0.022, 0.0031, true);
      for (const r of [-1, 1])
        disc(p, '#524d43', s * 0.032 + r * 0.009, 0, 0.0185, 0.0025, 0.001, 8).rotation.x = PI / 2;
    }
}
// A stack of shaped rings follows the sole, then sweeps up over the
// instep to a recessed heel. Use the same surface to place the laces.
export function trainers(rack, index) {
  const pair = index >> 1,
    side = index % 2 ? 1 : -1;
  const g = group(
    rack,
    (pair - 0.5) * 0.303 + 0.069 * side,
    0.114,
    0.009 + [0.005, 0, -0.013, 0.002][index],
    [-5, 3, -2, 6][index],
  );
  if (pair) g.scale.setScalar(0.91);
  const suede = cloth(pair ? '#b8a487' : '#3e4041'),
    rubber = pair ? '#e3d6c1' : '#e9e5db',
    tie = pair ? '#f0e2d0' : '#95938c';
  const loop = (t, [z, w, l, y, slope = 0, bow = 0]) => {
    const f = Math.cos(t),
      r = Math.sin(t);
    const depth = Math.sign(f) * Math.abs(f) ** 0.78;
    return [
      w * (1 + 0.11 * depth) * Math.sign(r) * Math.abs(r) ** 0.81 + side * 0.004 * (1 - depth * depth),
      y + f * slope + Math.max(f, 0) ** 5 * bow,
      z + l * depth,
    ];
  };
  const bands = (m, rows) =>
    patch(
      g,
      m,
      20,
      rows.length - 1,
      (u, v) => loop(2 * PI * u, rows[Math.round(v * (rows.length - 1))]),
      [0.95, 0.36],
    );
  const lip = [0, 0.049, 0.138, 0.027, -0.004, 0.012];
  bands(rubber, [
    [0, 0, 0, 0.002],
    [0, 0.047, 0.135, 0.001, 0, 0.015],
    [0, 0.052, 0.141, 0.006, 0, 0.014],
    [0, 0.052, 0.141, 0.022, -0.003, 0.013],
    lip,
  ]);
  const rows = [
    lip,
    [0, 0.048, 0.137, 0.04, -0.006, 0.002],
    [-0.006, 0.046, 0.128, 0.057, -0.012],
    [-0.023, 0.041, 0.09, 0.078, -0.019],
    [-0.038, 0.036, 0.068, 0.096, -0.009],
    [-0.056, 0.032, 0.053, 0.105, 0.009],
    [-0.063, 0.026, 0.047, 0.106, 0.007],
  ];
  bands(suede, rows);
  bands(pair ? '#66503c' : '#26232a', [
    rows[6],
    [-0.063, 0.024, 0.044, 0.099, 0.006],
    [-0.063, 0.022, 0.04, 0.063],
    [-0.063, 0, 0, 0.062],
  ]);
  const edge = (row, col, w) =>
    curve(
      g,
      col,
      Array.from({ length: 20 }, (_, i) => loop((2 * PI * i) / 20, row)),
      w,
      34,
      5,
      true,
    );
  edge([0, 0.052, 0.141, 0.017, -0.002, 0.013], pair ? '#b7a792' : '#96958c', 0.0011);
  edge(rows[6], suede, 0.0027);
  for (let k = 0; k < 4; k++) {
    const pts = [];
    for (const a of [-0.48, 0, 0.48]) {
      const f = 2.9 + k * 0.47 + a * 0.275,
        lo = Math.floor(f),
        p = loop(a, rows[lo]),
        q = loop(a, rows[lo + 1]);
      pts.push(p.map((v, i) => v + (q[i] - v) * (f - lo) + (i === 1 ? 0.0023 : 0)));
    }
    curve(g, tie, pts, 0.0022, 6, 5);
  }
  shade(g, 0, 0, 0.156, 0.35, 0.0016, 0.56);
}
function hall(l, h, c) {
  wallPlate(h, 2.5 + delta(c, 'study'), 8.805, 90, true);
  wallPlate(l, 2.5 + delta(c, 'study'), 9.273, 90);
  slats(h, swatchKey(c, 'hallPanel'), 4.49, 9.811 - delta(c, 'guest') / 2, -90, 2.137 + delta(c, 'guest'));
  if (c.mirror) {
    const g = group(h, 4.44, 1.517, 9.365, -90);
    disc(g, M.black, 0, 0, 0.007, 0.356, 0.023, 56).rotation.x = PI / 2;
    mirror(g, 0, 0, 0.036, 0.673, 0.673, 'round');
    disc(
      g,
      material('hallMirror', { color: '#d2d7d2', roughness: 0.137, metalness: 0.655 }),
      0,
      0,
      0.026,
      0.338,
      0.018,
      56,
    ).rotation.x = PI / 2;
  }
  const rack = group(h, 4.43, 0, 10.48, -90);
  for (let i = 0; i < 4; i++)
    rod(rack, M.brushed, [-0.354, 1.816, 0.066 + i * 0.076], [0.354, 1.816, 0.066 + i * 0.076], 0.014);
  for (const i of [-1, 1]) {
    box(rack, M.brushed, i * 0.374, 1.829, 0.159, 0.036, 0.059, 0.329, 0.009);
    box(rack, M.brushed, i * 0.374, 1.704, 0.014, 0.026, 0.263, 0.034, 0.006);
    rod(rack, M.brushed, [i * 0.374, 1.611, 0.026], [i * 0.374, 1.816, 0.291], 0.009);
  }
  rod(rack, M.brushed, [-0.356, 1.529, 0.177], [0.354, 1.529, 0.177], 0.014);
  hanging(rack, -0.139, 1.52, 0.184, '#746555', 0.84, 0.305);
  hanging(rack, 0.128, 1.52, 0.209, '#25282b', 0.721, 0.305);
  const shoe = group(l, 4.265, 0, 10.486, -90);
  for (const y of [0.101, 0.31])
    for (let i = 0; i < 5; i++) box(shoe, M.trim, 0, y, 0.051 * i - 0.107, 0.709, 0.026, 0.038, 0.003);
  for (const x of [-0.316, 0.316])
    for (const z of [-0.132, 0.132]) box(shoe, M.trim, x, 0.163, z, 0.032, 0.31, 0.033);
  for (let i = 0; i < 4; i++) trainers(shoe, i);
  art(h, 2.516 + delta(c, 'study'), 1.557, 9.82, 90, 0.52, 0.695, 3);
  art(h, 2.519, 1.55, 5.206, 90, 0.43, 0.603, 2, M.oak);
  box(h, M.trim, 4.136, 1.006, 8.589 - delta(c, 'guest'), 0.514, 1.488, 0.038, 0.009);
}
function mountainPrint(g, x, y, z, a) {
  const b = group(g, x, y, z, a);
  box(b, M.ash, 0, 0, 0.017, 0.962, 0.653, 0.03, 0.004);
  box(b, M.trim, 0, 0, 0.034, 0.935, 0.626, 0.005);
  const print = picture(
    'col switchbacks',
    (q, w, h) => {
      const rand = rng(399);
      q.fillStyle = '#efe5cf';
      q.fillRect(0, 0, w, h);
      q.fillStyle = '#cb683d';
      q.beginPath();
      q.arc(625, 148, 91, 0, PI * 2);
      q.fill();
      for (let i = 0; i < 5; i++) {
        q.fillStyle = ['#a9b5b2', '#768985', '#4e6458', '#263f3a', '#202d29'][i];
        q.beginPath();
        q.moveTo(0, h);
        for (let j = 0; j <= w; j += 3) {
          const ridge = Math.abs(((j + i * 191) % 361) - 181);
          const yy =
            93 +
            74 * i +
            ridge * (i < 2 ? 0.654 : 0.358) +
            Math.sin(j * 0.031 + i * 4) * 14 +
            (rand() - 0.5) * 8;
          q.lineTo(j, yy);
        }
        q.lineTo(w, h);
        q.fill();
      }
      q.strokeStyle = '#e3ba86';
      q.lineWidth = 7;
      q.beginPath();
      q.moveTo(175, 529);
      q.bezierCurveTo(295, 446, 723, 529, 583, 464);
      q.bezierCurveTo(451, 410, 343, 456, 293, 411);
      q.bezierCurveTo(252, 374, 629, 398, 513, 335);
      q.bezierCurveTo(451, 302, 361, 342, 409, 285);
      q.stroke();
      q.fillStyle = '#f8edd6';
      q.font = '600 23px Helvetica, sans-serif';
      q.fillText('A L P E   D ’ H U E Z', 606, 498);
      for (let j = 0; j < 32000; j++) {
        q.fillStyle = j % 2 ? '#faedd519' : '#40352513';
        q.fillRect(w * rand(), h * rand(), 1.4, 1.4);
      }
    },
    864,
    523,
  );
  plane(b, print, 0, 0, 0.037, 0.862, 0.521);
}
function workAndRide(r, h, c) {
  const br2 = r === 'study',
    ride = cyclingRoom(c) === r;
  const finish = swatchKey(c, br2 ? 'studyWall' : 'guestPanel');
  if (br2) {
    slats(h, finish, 0.004, 9.242, 90, 3.14);
    hangPanels(h, 5, c);
  } else {
    slats(h, finish, 6.936, 8.707 - delta(c, 'guest'), 0, 2.683);
    hangPanels(h, 4, c);
  }
  if (ride) {
    const x = br2 ? 1.203 : 6.5,
      z = br2 ? 9.274 : 9.78;
    const ledge = br2 ? 0.904 : 7.516;
    plant(h, ledge, 0.623, 10.994, 0.237, 'pale', 'ficus', 63);
    disc(h, M.trim, x, 2.665, z, 0.195, 0.057, 36);
    disc(h, M.light, x, 2.631, z, 0.185, 0.021, 36).userData.socket = br2 ? 14 : 15;
    h.userData.lights = [{ at: V(x, 2.59, z), slot: br2 ? 14 : 15 }];
    if (br2) mountainPrint(h, 0.045, 1.613, 9.305, 90);
    else mountainPrint(h, 6.691, 1.606, 8.748 - delta(c, 'guest'), 0);
  } else {
    if (c.bikeOffice === 1 && c.storage) {
      const rack = br2 ? group(h, 0.059, 0, 8.931, 90) : group(h, 6.87, 0, 8.759 - delta(c, 'guest'), 0);
      shelves(rack, br2 ? 1.58 : 2.06, 1.158);
    }
    if (br2) {
      art(h, 2.392 + delta(c, 'study'), 1.605, 9.354, -90, 0.597, 0.72, 1);
      paperLamp(h, 1.377, 9.255, 2.235, 0.17, true, 14);
    } else {
      art(h, 5.336, 1.64, 10.891, 180, 0.588, 0.728, 3, M.ash);
      paperLamp(h, 6.568, 9.834, 2.235, 0.17, true, 15);
    }
  }
}
export function privateDetail(r, l, h, c, pieces) {
  if (c.cycleRoom && smallRoom(r)) return workAndRide(r, h, c);
  const key = (k) => swatchKey(c, k);
  switch (r) {
    case 'bed': {
      wallPlate(h, planFor(c).doors.find((d) => d.id === 'bed').x - 0.167, 3.096, 180, true);
      const side = c.bedWall === 0;
      if (side) slats(h, key('head'), 0.005, 1.547, 90, 3.072, c.slatHeight ? 1.365 : 2.68);
      else slats(h, key('head'), 1.254, 0.006, 0, 2.491, c.slatHeight ? 1.365 : 2.68);
      hangPanels(h, 0, c);
      paperLamp(h, 2.116, 1.584, 2.166, 0.275, false, 13);
      if (!side) art(h, 0.006, 1.549, 1.45, 90, 0.56, 0.77, 2);
      if (side) art(h, 1.807, 1.581, 0.006, 0, 0.526, 0.653, 1, M.oak);
      break;
    }
    case 'study':
      if (c.desks === 1) slats(h, key('studyWall'), 0.004, 9.26, 90, 3.183);
      else slats(h, key('studyWall'), 0.004, 9.242, 90, 3.14);
      hangPanels(h, 5, c);
      paperLamp(h, 1.377, 9.255, 2.235, 0.17, true, 14);
      if (c.desks === 1 && c.storage) {
        const rack = group(h, 0.059, 0, 8.931, 90);
        shelves(rack, 1.58, 1.158);
      }
      art(h, 2.392 + delta(c, 'study'), 1.605, 9.354, -90, 0.597, 0.72, 1);
      plant(l, 1.537, 0.625, 11.0, 0.38, 'terra', 'palm');
      break;
    case 'guest':
      slats(h, key('guestPanel'), 6.936, 8.707 - delta(c, 'guest'), 0, 2.683);
      if (c.guestUse === 0) {
        art(h, 7.056, 1.514, 8.744 - delta(c, 'guest'), 0, 0.623, 0.793, 1);
        art(h, 6.411, 1.584, 8.746 - delta(c, 'guest'), 0, 0.428, 0.622, 0, M.ash);
      } else if (!pieces.some((p) => p.k === 'stringshelf' && p.id === 'guestBooks'))
        art(h, 6.719, 1.792, 8.744 - delta(c, 'guest'), 0, 0.695, 0.732, 0);
      hangPanels(h, 4, c);
      paperLamp(h, 6.568, 9.834, 2.152, 0.219, false, 15);
      art(h, 5.336, 1.64, 10.891, 180, 0.588, 0.728, 3, M.ash);
      break;
    case 'hall':
      return hall(l, h, c);
    case 'wc':
      break;
    case 'closet':
      return closet(l, h, c);
  }
}

// A doubled wool throw takes its height from the chosen duvet. Carry the
// hems and the fringes over both shoulders so the silhouette survives a
// change between the two mattress widths or a rotation of the bed.
function footBlanket(g, path, w, tint) {
  const light = tint === '#d9cfc0' || tint === '#cc9686';
  const colour = light ? '#986a56' : '#dbceb9',
    wool = cloth(colour, true);
  const yarn = material('covered wool' + colour, {
    map: wool.map,
    color: colour,
    roughness: 0.964,
    side: T.DoubleSide,
  });
  const thread = cloth(light ? '#d9b4a1' : '#97694c');
  const r = rng(584);
  function drape(u, v, layer) {
    const t = 0.515 + v * 0.283 + 0.02 * u + 0.013 * Math.sin(10 * u + v) + 0.018 * layer;
    const s = 0.008 + u * 0.978 + (layer ? u * 0.009 : 0);
    const [x, y, z] = path(s, t);
    const fall = clamp((Math.abs(x) - w / 2 + 0.088) / 0.11, 0, 1);
    const flute =
      0.019 * Math.exp(-((v - 0.16 - 0.06 * Math.sin(u * 11)) ** 2) * 103) +
      0.013 * Math.exp(-((u - 0.35 + 0.056 * v) ** 2) * 73) +
      0.007 * Math.cos(21 * v - 6 * u) +
      0.0032 * Math.cos(28 * u + 1.9 * v);
    const lift =
      0.0056 + layer * 0.009 + Math.max(-0.003, flute) * Math.min(1, Math.min(v, 1 - v) * 9 + 0.31);
    return [x + Math.sign(x) * lift * fall, y + lift * (1 - 0.59 * fall), z];
  }
  for (const layer of [0, 1]) {
    const { geometry } = patch(
      g,
      yarn,
      148,
      42,
      (u, v) => drape(u, v, layer),
      [(w + 0.22) / 0.43, 1.12],
      true,
    );
    stitched(geometry, 148, 42, (u, v) => {
      const d = Math.min(u, 1 - u);
      return (
        (layer ? 0.994 : 0.806) *
        (1 - 0.287 * Math.exp(-((d - 0.074) ** 2) * 8700) - 0.163 * Math.exp(-((d - 0.096) ** 2) * 14000))
      );
    });
    for (const v of [0, 1]) {
      const hem = Array.from({ length: 138 }, (_, i) => drape(i / 137, v, layer));
      curve(g, wool, hem, 0.0043, 158, 5);
      if (layer) stitches(g, thread, hem, [0, 0.9, 0.16], 0.008, 0.00072);
    }
    // A soft rolled selvage joins the two faces, even when seen from
    // below the bed. The edge rests on the duvet between the folds.
    if (layer)
      for (const edge of [0, 1])
        patch(
          g,
          yarn,
          148,
          7,
          (u, v) => {
            const [x, y, z] = drape(u, edge, 0),
              [X, Y, Z] = drape(u, edge, 1);
            return [
              x + v * (X - x),
              y + v * (Y - y),
              z + v * (Z - z) + Math.sin(PI * v) * (edge ? 0.005 : -0.005),
            ];
          },
          [(w + 0.22) / 0.43, 0.05],
          !edge,
        );
    for (const s of [0, 1])
      curve(
        g,
        wool,
        Array.from({ length: 57 }, (_, i) => drape(s, i / 56, layer)),
        0.0048,
        61,
        6,
      );
  }
  for (const s of [0, 1])
    for (let i = 0; i < 42; i++) {
      const [x, y, z] = drape(s, (i + 0.5) / 42, 1);
      const knot = [x + (s ? 1 : -1) * 0.006, y - 0.017, z + 0.004 * (r() - 0.5)];
      rod(g, wool, [x, y, z], knot, 0.0041, 0.0032, 6);
      for (const q of [-1, 0, 1]) {
        const end = [
          knot[0] + (s ? 1 : -1) * (0.005 + r() * 0.011),
          y - 0.056 - 0.026 * r(),
          z + q * 0.0042 + 0.008 * (r() - 0.5),
        ];
        rod(g, wool, knot, end, 0.0019, 0.0011, 5);
      }
    }
}
