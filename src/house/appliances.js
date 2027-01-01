import * as T from 'three';
import { PI } from './site.js';
import { M, picture, material, wood, ceramic, rng } from '../rendering/materials.js';
import { group, plane, box, ball, shade, cyl, disc, turn, curve, ring, rod } from '../rendering/geometry.js';
import { assembly, ovenInterior, microwaveInterior } from './cabinetry.js';
import { mirror } from '../rendering/reflections.js';

function faceplate(k, draw, w, h) {
  const m = picture(k, draw, w, h);
  m.transparent = true;
  m.alphaTest = 0.24;
  m.depthWrite = false;
  return m;
}
function knob(p, x, y, z, r) {
  const k = group(p, x, y, z);
  k.rotation.x = PI / 2;
  turn(
    k,
    M.blackMetal,
    0,
    0,
    0,
    [
      [0, 0],
      [r + 0.003, 0],
      [r + 0.002, 0.005],
      [r, 0.006],
      [0, 0.006],
    ],
    32,
  );
  turn(
    k,
    M.chrome,
    0,
    0,
    0,
    [
      [r, 0.002],
      [r, 0.021],
      [r - 0.002, 0.024],
      [0, 0.024],
    ],
    36,
  );
  disc(k, M.brushed, 0, 0.024, 0, r - 0.002, 0.002, 36);
  ring(k, M.chrome, 0, 0.025, 0, r - 0.003, 0.00087);
  box(k, '#32332f', 0, 0.0256, 0.008 - r, 0.0018, 0.001, 0.012);
}
function badge(p, x, y, z) {
  const m = faceplate(
    'appliance-badge',
    (g, w, h) => {
      g.font = 'bold 45px Arial, sans-serif';
      g.textAlign = 'center';
      g.fillStyle = '#cecfc9';
      g.fillText('BOSCH', w / 2, h * 0.785);
    },
    192,
    58,
  );
  plane(p, m, x, y, z, 0.076, 0.022);
}
function cooktop(g, x) {
  box(g, M.hob, x, 0.9138, 0.334, 0.58, 0.0136, 0.52, 0.004, 3);
  const surface = picture(
    'induction',
    (g, w, h) => {
      g.fillStyle = '#161819';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#7d8181';
      g.lineWidth = 2;
      for (const i of [-1, 1])
        for (const j of [-1, 1]) {
          const r = i * j === 1 ? 202 : 152,
            X = w / 2 + 270 * i,
            Y = h / 2 + 223 * j - 42;
          g.beginPath();
          g.arc(X, Y, r, 0, PI * 2);
          g.stroke();
          for (const a of [0, 0.5, 1, 1.5]) {
            g.beginPath();
            g.moveTo(X + (r - 9) * Math.cos(PI * a), Y + (r - 9) * Math.sin(PI * a));
            g.lineTo(X + (r + 3) * Math.cos(PI * a), Y + (r + 3) * Math.sin(PI * a));
            g.stroke();
          }
        }
      g.fillStyle = '#bebfbd';
      g.font = '600 25px Arial';
      g.fillText('BOSCH', 46, h - 32);
      g.font = '18px Arial';
      g.textAlign = 'right';
      g.fillText('Induction', w - 44, h - 35);
      g.font = '24px Arial';
      g.textAlign = 'center';
      g.fillStyle = '#e2e4e0';
      g.fillText('−     +      ◷', w / 2 + 47, h - 46);
      g.strokeStyle = '#b9bdbb';
      g.lineWidth = 2.7;
      g.beginPath();
      g.arc(w * 0.33, h - 54, 12, -1.08, 4.14);
      g.stroke();
      g.fillRect(w * 0.33 - 1, h - 69, 2.1, 14);
      for (let i = 0; i < 4; i++) {
        const left = w * (i < 2 ? 0.388 : 0.582) + 37 * i;
        g.strokeRect(left, h - 65, 20, 20);
        g.fillRect(left + (i % 2 ? 12 : 2), h - 63 + (i < 2 ? 0 : 10), 6, 6);
      }
    },
    1104,
    984,
  );
  surface.roughness = 0.146;
  surface.metalness = 0.195;
  surface.userData.custom = 'counter';
  plane(g, surface, x, 0.9222, 0.334, 0.572, 0.512, -PI / 2);
}

export function appliances(g, u, oven, rig = null) {
  // The door has a recessed rack behind the outer enamel and a separate,
  // view-dependent return from its glass. No photo is baked into the door.
  const door = assembly(g, rig, 'oven');
  if (rig) ovenInterior(g, oven);
  else box(g, M.steel, oven, 0.506, 0.589, 0.596, 0.747, 0.057, 0.006);
  box(door, M.smoked, oven, 0.474, 0.617, 0.587, 0.554, 0.021, 0.005);
  box(door, '#14161a', oven, 0.456, 0.628, 0.471, 0.341, 0.005, 0.002);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      box(door, '#424447', oven + s * 0.206, 0.344 + i * 0.057, 0.631, 0.028, 0.004, 0.002);
    }
  }
  for (const y of [0.347, 0.491]) {
    box(door, '#323339', oven, y, 0.632, 0.418, 0.016, 0.004);
    box(door, '#626362', oven, y + 0.005, 0.634, 0.414, 0.0021, 0.002);
  }
  const screen = faceplate(
    'oven grille',
    (g, w, h) => {
      g.fillStyle = '#101214';
      for (let y = 0; y < h; y += 6)
        for (let x = 0; x < w; x += 6) {
          const edge = Math.min(x, w - x, y, h - y);
          const n = edge < 14 ? 5.8 : edge < 23 ? 4.7 : 2.1;
          g.fillRect(x, y, n, n);
        }
    },
    624,
    450,
  );
  plane(door, screen, oven, 0.456, 0.636, 0.466, 0.338);
  badge(door, oven, 0.243, 0.637);
  mirror(door, oven, 0.474, 0.639, 0.579, 0.545, 'appliance');
  for (const k of [-1, 1]) knob(g, oven + k * 0.196, 0.81, 0.62, 0.029);
  const marks = faceplate(
    'oven settings',
    (g, w, h) => {
      g.lineWidth = 2;
      g.strokeStyle = g.fillStyle = '#252725';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const nums = ['0', '50', '100', '150', '175', '200', '225', '250', '275'];
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * PI * 2;
        for (const s of [-1, 1]) {
          const x = w * 0.5 + s * 385 + 84 * Math.sin(a),
            y = h * 0.5 - 84 * Math.cos(a);
          g.font = '11px Arial';
          if (s === 1 || !i) {
            g.fillText(nums[i], x, y);
            continue;
          }
          g.strokeRect(x - 6, y - 6, 12, 12);
          if (i % 2) g.fillRect(x - 4, y - 4, 8, 2);
          if (i >= 4) g.fillRect(x - 4, y + 2, 8, 2);
          if (i % 3 === 0) {
            g.beginPath();
            g.arc(x, y, 3, 0, PI * 2);
            g.stroke();
          }
        }
      }
    },
    1120,
    200,
  );
  plane(g, marks, oven, 0.81, 0.618, 0.571, 0.102);
  box(g, M.smoked, oven, 0.815, 0.622, 0.172, 0.074, 0.009, 0.003);
  plane(g, M.applianceScreen, oven, 0.823, 0.63, 0.1, 0.036);
  for (const i of [-1, 0, 1]) box(g, '#b3b3af', oven + i * 0.044, 0.795, 0.627, 0.009, 0.0015, 0.002);
  box(door, M.brushed, oven, 0.693, 0.676, 0.545, 0.025, 0.033, 0.007);
  box(door, M.blackMetal, oven, 0.682, 0.674, 0.518, 0.005, 0.019, 0.002);
  for (const k of [-1, 1]) box(door, M.brushed, oven + k * 0.229, 0.693, 0.652, 0.023, 0.021, 0.055, 0.003);
  cooktop(g, oven);

  if (rig) {
    box(door, M.blackMetal, oven, 0.474, 0.588, 0.521, 0.496, 0.038, 0.009);
    box(door, M.smoked, oven, 0.474, 0.566, 0.463, 0.417, 0.01, 0.004);
    microwaveInterior(u);
  }
  const flap = assembly(u, rig, 'micro');
  if (!rig) box(u, M.steel, 0.344, 1.676, 0.333, 0.589, 0.402, 0.067, 0.002);
  box(flap, M.smoked, 0.286, 1.677, 0.372, 0.452, 0.334, 0.023, 0.006);
  const grid = faceplate(
    'microwave door',
    (g, w, h) => {
      g.fillStyle = '#5e6060';
      for (let y = 1; y < h; y += 5)
        for (let x = 1; x < w; x += 5) {
          g.fillRect(x + (y % 2 ? 2 : 0), y, 2, 2);
        }
    },
    480,
    255,
  );
  plane(flap, grid, 0.286, 1.686, 0.384, 0.366, 0.193);
  badge(flap, 0.286, 1.546, 0.3845);
  mirror(flap, 0.286, 1.677, 0.3855, 0.445, 0.329, 'appliance');
  box(u, M.black, 0.566, 1.675, 0.372, 0.095, 0.33, 0.023, 0.005);
  plane(u, M.applianceScreen, 0.566, 1.761, 0.385, 0.079, 0.031);
  const keys = faceplate(
    'microwave settings',
    (g, w, h) => {
      g.fillStyle = '#dbddd9';
      g.textAlign = 'center';
      g.font = '21px Arial';
      for (const [j, t] of ['90     180     360', '600    800     ◷', 'start    stop'].entries())
        g.fillText(t, w / 2, j * 38 + 32);
    },
    192,
    128,
  );
  plane(u, keys, 0.566, 1.694, 0.3845, 0.084, 0.063);
  knob(u, 0.566, 1.613, 0.383, 0.028);
  box(u, M.brushed, 0.566, 1.538, 0.385, 0.077, 0.022, 0.006, 0.003);
}

export function coffeeCorner(g) {
  const p = group(g, 0.296, 0.907, 0.244);
  const enamel = ceramic('#252525');
  const foot = material('coffee gasket', { color: '#131418', roughness: 0.478 });
  shade(p, 0, 0.056, 0.442, 0.66, 0.001, 0.57);
  box(p, foot, 0, 0.016, 0.045, 0.244, 0.029, 0.438, 0.012, 3);
  box(p, enamel, 0, 0.162, -0.019, 0.237, 0.279, 0.284, 0.037, 5);
  // A smoked removable reservoir and calibrated fill marks on both sides.
  const resin = material('coffee window', {
    color: '#637179',
    metalness: 0.35,
    roughness: 0.19,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  box(p, foot, 0, 0.162, -0.148, 0.234, 0.27, 0.078, 0.018, 3);
  box(p, '#43525a', 0, 0.122, -0.145, 0.241, 0.179, 0.072, 0.014, 3);
  box(p, resin, 0, 0.162, -0.145, 0.248, 0.268, 0.081, 0.013, 4);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 15; i++)
      box(p, '#b3b0a7', s * 0.1244, 0.077 + i * 0.013, -0.144, 0.0008, 0.001, i % 5 ? 0.005 : 0.011);
    box(p, M.brushed, s * 0.1186, 0.159, -0.096, 0.002, 0.246, 0.003);
    for (let j = 0; j < 10; j++)
      box(p, foot, s * 0.1186, 0.107 + 0.0075 * j, 0.023, 0.003, 0.0037, 0.129, 0.001);
    box(p, M.brushed, s * 0.118, 0.209, 0.073, 0.003, 0.024, 0.055, 0.0013);
    box(p, foot, s * 0.119, 0.209, 0.073, 0.003, 0.022, 0.053, 0.001);
    box(p, M.chrome, s * 0.123, 0.292, 0.142, 0.002, 0.013, 0.126);
  }
  box(p, foot, 0, 0.299, 0.025, 0.236, 0.026, 0.376, 0.009, 3);
  box(p, enamel, 0, 0.29, 0.135, 0.247, 0.097, 0.192, 0.023, 4);
  const hopper = group(p, 0, 0.311, -0.06);
  turn(
    hopper,
    M.brushed,
    0,
    0,
    0,
    [
      [0, 0],
      [0.083, 0],
      [0.086, 0.008],
      [0.081, 0.017],
      [0, 0.017],
    ],
    40,
  );
  turn(
    hopper,
    resin,
    0,
    0,
    0,
    [
      [0.079, 0.012],
      [0.099, 0.089],
      [0.091, 0.089],
      [0.074, 0.012],
    ],
    42,
  );
  disc(hopper, '#38241a', 0, 0.028, 0, 0.083, 0.026);
  const random = rng(7962);
  for (let i = 0; i < 126; i++) {
    const a = 2.399964 * i,
      r = 0.086 * Math.sqrt(i / 126);
    const bean = ball(
      hopper,
      i % 4 ? '#5c3220' : '#3e261c',
      r * Math.cos(a),
      0.049 - 0.06 * r + random() * 0.009,
      r * Math.sin(a),
      0.009,
      0.006,
      0.007,
      7,
    );
    bean.rotation.y = random() * PI;
  }
  turn(
    hopper,
    foot,
    0,
    0,
    0,
    [
      [0, 0.087],
      [0.101, 0.087],
      [0.1, 0.094],
      [0.09, 0.098],
      [0, 0.099],
    ],
    42,
  );
  ring(hopper, M.brushed, 0, 0.093, 0, 0.097, 0.0016);
  ring(hopper, M.blackMetal, 0, 0.0996, 0, 0.083, 0.0015);
  for (let i = 0; i < 4; i++) box(p, M.steel, 0, 0.3392, 0.099 + i * 0.024, 0.191, 0.004, 0.004, 0.002);
  const readout = picture(
    'espresso display',
    (g, w, h) => {
      g.fillStyle = '#161c1d';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = g.fillStyle = '#e7e1d3';
      g.lineWidth = 7;
      g.beginPath();
      g.moveTo(48, 72);
      g.lineTo(56, 113);
      g.quadraticCurveTo(85, 139, 112, 111);
      g.lineTo(121, 72);
      g.closePath();
      g.stroke();
      g.beginPath();
      g.arc(122, 90, 13, -1.7, 1.56);
      g.stroke();
      g.fillRect(45, 133, 78, 6);
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.ellipse(70 + i * 16, 44, 4, 10, 0.218, 0, 2 * PI);
        g.fill();
      }
      g.font = 'bold 34px sans-serif';
      g.fillText('Espresso', 166, 71);
      g.font = '28px sans-serif';
      g.fillStyle = '#afbebe';
      g.fillText('40 ml', 167, 116);
      g.fillStyle = '#d3b480';
      g.fillRect(275, 106, 58, 4);
    },
    384,
    184,
  );
  const dial = group(p, 0, 0.285, 0.207);
  box(dial, M.blackMetal, 0, 0, 0.023, 0.2, 0.067, 0.013, 0.012, 2);
  box(dial, M.smoked, 0, 0.001, 0.031, 0.092, 0.046, 0.004, 0.002);
  plane(dial, readout, 0, 0.001, 0.0336, 0.088, 0.042);
  for (let i = 0; i < 4; i++) {
    const s = i > 1 ? 1 : -1;
    disc(
      dial,
      i % 2 ? M.light : M.chrome,
      s * 0.053,
      0.012 - (i % 2) * 0.024,
      0.033,
      0.0027,
      0.0014,
      12,
    ).rotation.x = PI / 2;
  }
  for (const y of [-0.031, 0.031]) box(dial, M.brushed, 0, y, 0.027, 0.175, 0.0025, 0.0015);
  for (const s of [-1, 1]) {
    knob(dial, 0.074 * s, 0, 0.028, 0.017);
    for (let i = 0; i < 10; i++) {
      const a = (i / 9) * PI * 1.6 - 0.81 * PI;
      disc(
        dial,
        i === 2 ? M.light : M.brushed,
        0.074 * s + Math.sin(a) * 0.0215,
        Math.cos(a) * 0.0215,
        0.03,
        0.00092,
        0.002,
        6,
      ).rotation.x = PI / 2;
    }
  }
  box(p, M.brushed, -0.018, 0.212, 0.176, 0.088, 0.068, 0.071, 0.011, 4);
  box(p, M.smoked, -0.018, 0.213, 0.21, 0.076, 0.056, 0.012, 0.006, 2);
  for (const s of [-1, 1]) {
    disc(p, M.chrome, -0.018 + s * 0.014, 0.17, 0.188, 0.008, 0.031, 16);
    disc(p, M.black, -0.018 + s * 0.014, 0.154, 0.188, 0.005, 0.002, 14);
  }
  curve(
    p,
    M.chrome,
    [
      [0.079, 0.238, 0.179],
      [0.089, 0.21, 0.179],
      [0.099, 0.196, 0.181],
      [0.109, 0.145, 0.215],
      [0.109, 0.111, 0.216],
    ],
    0.0062,
    17,
    8,
  );
  rod(p, foot, [0.105, 0.161, 0.204], [0.109, 0.115, 0.216], 0.0096, 0.0096, 15);
  box(p, foot, 0, 0.026, 0.213, 0.235, 0.034, 0.183, 0.013, 3);
  box(p, M.brushed, 0, 0.044, 0.21, 0.217, 0.008, 0.166, 0.003, 2);
  for (let i = 0; i < 18; i++) box(p, '#1a1b1b', (i - 8.5) * 0.011, 0.048, 0.22, 0.004, 0.002, 0.112, 0.0008);
  const cup = group(p, -0.018, 0.049, 0.19, 11);
  turn(
    cup,
    M.porcelain,
    0,
    0,
    0,
    [
      [0, 0],
      [0.025, 0],
      [0.027, 0.007],
      [0.03, 0.01],
      [0.034, 0.022],
      [0.036, 0.058],
      [0.035, 0.061],
      [0.032, 0.061],
      [0.031, 0.057],
      [0.029, 0.018],
      [0, 0.016],
    ],
    34,
  );
  disc(cup, '#543322', 0, 0.048, 0, 0.0306, 0.006);
  ring(cup, '#bb7c41', 0, 0.051, 0, 0.028, 0.0027);
  curve(
    cup,
    M.porcelain,
    [
      [0.032, 0.049, 0],
      [0.051, 0.051, 0],
      [0.058, 0.04, 0],
      [0.051, 0.023, 0],
      [0.031, 0.019, 0],
    ],
    0.0048,
    21,
    6,
  );
  shade(cup, 0, 0, 0.093, 0.092, 0.0009, 0.55);
  // Brushed jug, rolled lip, enamel interior and handle next to the wand.
  const jug = group(p, 0.233, 0, 0.205, -13);
  turn(
    jug,
    M.brushed,
    0,
    0,
    0,
    [
      [0, 0.002],
      [0.042, 0.002],
      [0.047, 0.005],
      [0.049, 0.011],
      [0.039, 0.094],
      [0.04, 0.101],
      [0.039, 0.102],
      [0.038, 0.1],
      [0.038, 0.092],
      [0.047, 0.014],
      [0.042, 0.006],
      [0, 0.005],
    ],
    42,
  );
  ring(jug, M.chrome, 0, 0.101, 0, 0.0398, 0.001);
  curve(
    jug,
    M.brushed,
    [
      [0.041, 0.087, 0],
      [0.067, 0.085, 0],
      [0.072, 0.075, 0],
      [0.064, 0.034, 0],
      [0.044, 0.025, 0],
    ],
    0.0043,
    17,
    8,
  );
  shade(jug, 0, 0, 0.157, 0.157, 0.001, 0.54);
  // A soft loop runs behind the case, out of sight of the brew head.
  curve(
    p,
    foot,
    [
      [-0.072, 0.081, -0.17],
      [-0.161, 0.031, -0.191],
      [-0.186, 0.02, -0.158],
      [-0.157, 0.005, -0.098],
      [-0.112, 0.01, -0.072],
    ],
    0.0033,
  );
}

export function utensils(g) {
  for (const s of [-1, 1]) {
    const h = s === -1 ? 0.288 : 0.25;
    const board = group(g, 1.839 + s * 0.08, 0.91, 0.068 + (s + 1) * 0.025);
    board.rotation.x = -0.19;
    board.rotation.z = s * 0.054;
    const grain = s === 1 ? M.ash : wood('#b48356', true);
    box(board, grain, 0, h * 0.5, 0, 0.195, h, 0.019, 0.009, 4);
    box(board, grain, 0, h + 0.031, 0, 0.053, 0.091, 0.019, 0.008, 3);
    ring(board, '#7f5734', 0, h + 0.055, 0.009, 0.006, 0.003, true, 14);
    disc(board, '#4d3924', 0, h + 0.055, 0.01, 0.0059, 0.003, 14).rotation.x = 0.5 * PI;
    shade(g, board.position.x, 0.122, 0.264, 0.084, 0.908, 0.399);
  }
  const q = group(g, 1.854, 0.907, 0.265);
  const glaze = ceramic('#f0eadc'),
    stained = wood('#b1865e', true);
  turn(
    q,
    glaze,
    0,
    0,
    0,
    [
      [0, 0],
      [0.067, 0],
      [0.071, 0.009],
      [0.074, 0.039],
      [0.079, 0.158],
      [0.077, 0.163],
      [0.072, 0.163],
      [0.069, 0.158],
      [0.066, 0.022],
      [0, 0.022],
    ],
    44,
  );
  for (const y of [0.029, 0.038]) ring(q, glaze, 0, y, 0, 0.073, 0.0014);
  shade(q, 0, 0, 0.249, 0.242, 0.0011, 0.51);
  // Spatula, two spoons, whisk, a slotted turner and wooden tongs.
  for (const [i, [x, z, len, twist]] of [
    [0.102, -0.043, 0.324, -0.24],
    [-0.1, -0.027, 0.29, 0.363],
    [0.036, -0.074, 0.276, 0.833],
    [-0.046, 0.017, 0.302, 0.13],
    [0.066, 0.064, 0.272, 0.389],
    [-0.117, 0.054, 0.23, 0.341],
  ].entries()) {
    const tool = group(q, x * 0.067, 0.022, z * 0.067);
    const v = Math.hypot(x, len, z);
    tool.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(x, len, z).normalize());
    const face = group(tool);
    face.rotation.y = twist;
    const m = i === 4 ? M.black : i === 3 ? M.brushed : i === 2 ? stained : M.ash;
    cyl(face, i === 3 ? M.black : m, 0, (v - 0.026) / 2, 0, 0.0073, 0.009, v - 0.026, 12);
    if (i === 1 || i === 2) {
      ball(face, m, 0, v, 0, 0.025, 0.047, 0.009, 18);
      ball(face, i === 1 ? stained : wood('#94613e'), 0, v + 0.004, 0.004, 0.02, 0.034, 0.006, 18);
    } else if (i === 3) {
      for (let j = 0; j < 5; j++) {
        const wire = group(face);
        wire.rotation.y = j * 0.63;
        curve(
          wire,
          M.chrome,
          [
            [0, v - 0.044, 0],
            [-0.021, v + 0.004, 0],
            [-0.017, v + 0.039, 0],
            [0, v + 0.051, 0],
            [0.017, v + 0.039, 0],
            [0.021, v + 0.004, 0],
            [0, v - 0.044, 0],
          ],
          0.00134,
          25,
          5,
        );
      }
    } else if (i === 4) {
      box(face, m, 0, v - 0.022, 0, 0.063, 0.029, 0.006, 0.003);
      for (let j = 0; j < 5; j++) box(face, m, (j - 2) * 0.014, v + 0.012, 0, 0.009, 0.05, 0.006, 0.002);
      box(face, m, 0, v + 0.037, 0, 0.068, 0.01, 0.006, 0.002);
    } else if (i === 5) {
      for (const s of [-1, 1])
        box(face, stained, s * 0.011, v / 2, 0, 0.005, v, 0.019, 0.002).rotation.z = -s * 0.07;
    } else box(face, m, 0, v, 0, 0.051, 0.081, 0.008, 0.004, 3).rotation.z = 0.082;
  }
}
