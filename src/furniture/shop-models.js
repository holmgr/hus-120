import { box, disc, ring, turn, curve, shade, group, rod } from '../rendering/geometry.js';
import { M, material, wood } from '../rendering/materials.js';
import { diningLayout } from '../planner/seats.js';
import { parasol, setTable } from '../house/terrace.js';
import { rad } from '../house/site.js';
import { votive } from '../house/decor.js';

// Product studies use the catalogue's outside dimensions. Slat curvature,
// feet, hardware and small styling props are approximations, in metres.
const graphite = () => material('anthracite-enamel', { color: '#464a49', roughness: 0.43, metalness: 0.28 });
function palissade(g) {
  const metal = graphite();
  const rails = [
    [0.312, 0.382],
    [0.297, 0.433],
    [0.224, 0.443],
    [0.077, 0.426],
    [-0.074, 0.412],
    [-0.16, 0.428],
    [-0.207, 0.486],
    [-0.233, 0.57],
    [-0.267, 0.684],
    [-0.283, 0.769],
  ];
  // Continuous pressed blades turn from the seat up the back.
  for (let i = 0; i < 8; i++) {
    const x = (i - 3.5) * 0.064;
    for (let j = 1; j < rails.length; j++) {
      const [a, y] = rails[j - 1],
        [b, Y] = rails[j];
      box(
        g,
        metal,
        x,
        (y + Y) / 2,
        (a + b) / 2,
        0.049,
        0.009,
        Math.hypot(a - b, Y - y) + 0.003,
        0.003,
        2,
      ).rotation.x = Math.atan2(Y - y, a - b);
    }
  }
  for (const s of [-1, 1]) {
    const x = s * 0.295;
    const frame = [
      [x, 0.018, 0.294],
      [x, 0.367, 0.258],
      [x, 0.616, 0.228],
      [x, 0.646, 0.197],
      [x, 0.649, 0.097],
      [x, 0.64, -0.15],
      [x, 0.639, -0.233],
      [x, 0.594, -0.26],
      [x, 0.019, -0.306],
    ];
    for (let j = 1; j < frame.length; j++) rod(g, metal, frame[j - 1], frame[j], 0.014, 0.014, 14);
    curve(
      g,
      metal,
      [
        [s * 0.276, 0.423, 0.301],
        [s * 0.276, 0.394, 0.045],
        [s * 0.276, 0.39, -0.176],
        [s * 0.276, 0.51, -0.244],
        [s * 0.276, 0.74, -0.298],
        [s * 0.245, 0.784, -0.305],
        [s * 0.135, 0.784, -0.305],
        [0, 0.784, -0.305],
      ],
      0.014,
      32,
      12,
    );
    for (const z of [0.294, -0.306]) {
      disc(g, M.black, x, 0.011, z, 0.016, 0.02, 16);
      shade(g, x, z, 0.091, 0.092, 0.002, 0.57);
    }
  }
  for (const [z, y] of [
    [0.301, 0.411],
    [-0.166, 0.404],
    [-0.267, 0.618],
    [-0.29, 0.768],
  ])
    rod(g, metal, [-0.296, y, z], [0.296, y, z], 0.0125, 0.0125, 13);
  shade(g, 0, 0, 0.865, 0.907, 0.009, 0.31);
}
function dining(g, p, c) {
  const steel = graphite(),
    { W, D, seats } = diningLayout(p);
  for (let i = 0; i < 18; i++) box(g, steel, (i - 8.5) * 0.092, 0.742, 0, 0.078, 0.016, D - 0.021, 0.006, 2);
  for (const side of [-1, 1]) {
    const x = side * 0.833;
    rod(g, steel, [x, 0.724, -0.429], [x, 0.724, 0.429], 0.015, 0.015, 18);
    rod(g, steel, [-0.835, 0.725, side * 0.433], [0.835, 0.725, side * 0.433], 0.016, 0.016, 16);
    for (const sign of [-1, 1]) {
      const z = sign * 0.388;
      curve(
        g,
        steel,
        [
          [x, 0.014, z],
          [x, 0.57, z],
          [x, 0.678, z],
          [x, 0.724, z * 0.87],
          [x, 0.724, z * 0.2],
        ],
        0.015,
        28,
        14,
      );
      disc(g, M.black, x, 0.009, z, 0.016, 0.018, 12);
    }
  }
  for (const seat of seats) palissade(group(g, seat.x, 0, seat.z, seat.a));
  if (c.shade !== 2 && !c.pergola) parasol(g, c.shade === 1, true);
  setTable(g, W, D, 0.723, seats, c.patioSetting);
}
function roundTable(g) {
  const timber = wood('#cfaa74'),
    edge = wood('#b79567', true);
  turn(
    g,
    timber,
    0,
    0.352,
    0,
    [
      [0.448, 0],
      [0.481, 0],
      [0.485, 0.005],
      [0.485, 0.022],
      [0.482, 0.028],
      [0.465, 0.028],
      [0.462, 0.022],
      [0.462, 0.012],
      [0.448, 0.01],
      [0.448, 0],
    ],
    80,
  );
  disc(g, M.glass, 0, 0.373, 0, 0.462, 0.011, 80);
  ring(g, '#b2c5bd', 0, 0.373, 0, 0.461, 0.0025, false, 76);
  for (const i of [0, 1, 2, 3]) {
    const f = group(g, 0, 0, 0, i * 90 + 45);
    box(f, edge, 0.441, 0.176, 0, 0.049, 0.352, 0.059, 0.009, 2);
    box(f, timber, 0.218, 0.088, 0, 0.441, 0.039, 0.043, 0.005);
    shade(f, 0.441, 0, 0.14, 0.123, 0.006, 0.56);
  }
  shade(g, 0, 0, 1.22, 1.22, 0.005, 0.23);
  votive(g, 0.17, 0.379, 0.042, 0.82);
}
function bench(g) {
  const timber = wood('#b0835e', false, 'teak');
  for (let j = 0; j < 5; j++) box(g, timber, 0, 0.436, (j - 2) * 0.081, 1.2, 0.028, 0.075, 0.005);
  for (const s of [-1, 1]) {
    box(g, timber, 0.526 * s, 0.394, 0, 0.055, 0.057, 0.379, 0.003);
    for (const k of [-1, 1]) {
      box(g, timber, 0.523 * s, 0.207, k * 0.151, 0.066, 0.414, 0.057, 0.005);
      shade(g, 0.523 * s, k * 0.151, 0.182, 0.164, 0.004, 0.52);
    }
    box(g, timber, 0, 0.378, s * 0.141, 1.046, 0.072, 0.036, 0.006);
  }
}
function sunbed(g, c) {
  const m = wood('#ad7d54', false, 'teak'),
    slope = rad([0, 24, 39][c.sunrest]);
  const support = group(g, 0, 0.284, -0.195);
  support.rotation.x = slope;
  for (const sign of [-1, 1]) {
    box(g, m, sign * 0.305, 0.228, 0, 0.057, 0.083, 1.93, 0.005);
    for (const z of [-0.815, 0.815]) {
      box(g, m, sign * 0.305, 0.111, z, 0.059, 0.222, 0.065, 0.005);
      shade(g, sign * 0.305, z, 0.164, 0.153, 0.005, 0.41);
    }
    box(support, m, sign * 0.264, -0.037, -0.369, 0.044, 0.049, 0.732, 0.004);
    rod(
      g,
      M.brushed,
      [sign * 0.237, 0.206, -0.681],
      [sign * 0.237, 0.284 + 0.46 * Math.sin(slope), -0.195 - 0.46 * Math.cos(slope)],
      0.009,
    );
  }
  for (let i = 0; i < 20; i++) {
    const back = i < 8;
    box(
      back ? support : g,
      m,
      0,
      back ? 0 : 0.284,
      back ? -0.047 - i * 0.095 : -0.145 + (i - 8) * 0.096,
      0.666,
      0.032,
      0.089,
      0.004,
    );
  }
  shade(g, 0, 0, 0.902, 2.371, 0.008, 0.28);
}
export function shopModel(g, p, c) {
  switch (p.sku) {
    case 'stockholm':
      roundTable(g);
      return true;
    case 'gardenBench':
      bench(g);
      return true;
    case 'palChair':
      palissade(g);
      return true;
    case 'palDining':
      dining(g, p, c);
      return true;
    case 'nammaro':
      sunbed(g, c);
      return true;
    default:
      return false;
  }
}
