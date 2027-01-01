import { objectAt } from '../furniture/objects.js';
import * as T from 'three';
import { M, material, cloth, ceramic, wood, rng } from '../rendering/materials.js';
import { group, patch, turn, disc, rod, box, ball, ring, curve, shade } from '../rendering/geometry.js';
import { plant } from './decor.js';
import { PI } from './site.js';
import { stitched } from '../furniture/textiles.js';

export function parasol(g, closed, offset = false) {
  const shaft = wood('#987453', true, 'teak');
  if (offset) {
    // A separate weighted stand slips under the end of the metal table.
    // The support folds back against the post when the canopy is shut.
    const metal = M.blackMetal;
    box(g, metal, 0.641, 0.019, 0, 0.416, 0.038, 0.508, 0.014, 3);
    box(g, metal, 0.641, 0.043, 0, 0.398, 0.018, 0.49, 0.008);
    rod(g, metal, [0.673, 0.044, 0], [0.673, 0.53, 0], 0.037);
    curve(
      g,
      metal,
      [
        [0.673, 0.51, 0],
        [0.68, 0.599, 0],
        [0.754, 0.629, 0],
        [0.858, 0.632, 0],
        [0.903, 0.69, 0],
        [0.903, 0.863, 0],
      ],
      0.03,
      20,
      16,
    );
    disc(g, metal, 0.903, 1.262, 0, 0.029, 0.87, 20);
    const x = closed ? 0.903 : 0.104;
    if (!closed) {
      curve(
        g,
        metal,
        [
          [0.903, 1.59, 0],
          [0.903, 1.74, 0],
          [0.8, 1.806, 0],
          [0.31, 1.812, 0],
          [x, 1.861, 0],
        ],
        0.028,
        20,
        16,
      );
      rod(g, metal, [0.903, 1.498, 0], [0.403, 1.811, 0], 0.014);
    }
    for (const y of [1.035, 1.51, 1.643]) disc(g, M.brass, 0.903, y, 0, 0.035, 0.022, 20);
    g = group(g, x, 0, 0);
    disc(g, metal, 0, closed ? 2.104 : 2.182, 0, 0.024, closed ? 0.885 : 0.744);
  } else {
    disc(g, shaft, 0, 1.277, 0, 0.023, 2.54);
    turn(
      g,
      M.blackMetal,
      0,
      0.006,
      0,
      [
        [0, 0],
        [0.264, 0],
        [0.262, 0.027],
        [0.249, 0.034],
        [0.049, 0.057],
        [0.042, 0.112],
        [0.029, 0.118],
      ],
      36,
    );
    disc(g, M.brushed, 0, 0.779, 0, 0.045, 0.009);
    for (const [h, r] of [
      [0.565, 0.026],
      [1.03, 0.025],
      [1.713, 0.027],
      [2.484, 0.034],
    ])
      disc(g, M.brass, 0, h, 0, r, 0.028);
  }
  const canopy = material('canopy', {
    map: cloth('#ede0cb').map,
    color: '#f7edda',
    side: T.DoubleSide,
    roughness: 0.946,
    emissive: '#ffe7c0',
    emissiveIntensity: 0.132,
  });
  canopy.userData.custom = 'parasol';
  const binding = cloth('#d8c6a9');
  const q = group(g, 0, 2.382, 0);
  turn(q, shaft, 0, 0.171, 0, [
    [0.036, 0],
    [0.039, 0.014],
    [0.037, 0.028],
    [0.047, 0.042],
    [0.045, 0.061],
    [0.041, 0.068],
    [0.029, 0.074],
    [0, 0.076],
  ]);
  if (closed) {
    const sheet = (u, v) => {
      const theta = 2 * PI * u;
      const pinched = Math.exp(-((v - 0.414) ** 2) * 113);
      const pleat =
        Math.sin(10 * theta + 0.251 * Math.cos(v * 9 + theta)) + 0.49 * Math.cos(20 * theta - v * 3);
      const radius =
        0.035 +
        0.155 * (1 - v ** 1.65) -
        0.066 * pinched +
        (0.031 - 0.026 * pinched) * (1 - 0.791 * v) * pleat;
      return [
        Math.sin(theta) * radius,
        -0.953 + v * 1.127 + 0.068 * Math.cos(10 * theta) * (1 - v) ** 6,
        Math.cos(theta) * radius,
      ];
    };
    patch(q, canopy, 124, 36, sheet, [6.1, 3.8]);
    curve(
      q,
      binding,
      Array.from({ length: 120 }, (_, i) => sheet(i / 120, 0)),
      0.003,
      139,
      5,
      true,
    );
    disc(q, binding, 0, -0.485, 0, 0.102, 0.069, 40);
    box(q, M.brass, 0, -0.485, 0.103, 0.025, 0.037, 0.005, 0.002);
    return;
  }
  const n = 10;
  turn(q, shaft, 0, -0.505, 0, [
    [0.028, -0.051],
    [0.033, -0.045],
    [0.035, 0.007],
    [0.061, 0.026],
    [0.064, 0.041],
    [0.043, 0.056],
    [0.026, 0.061],
  ]);
  disc(q, M.brass, 0, -0.541, 0, 0.036, 0.012);
  disc(q, shaft, 0, 0.104, 0, 0.062, 0.049);
  for (let i = 0; i < n; i++) {
    const a = (2 * PI * i) / n,
      sa = Math.sin(a),
      ca = Math.cos(a);
    // Each seam follows a rib. The panel sags between the radial braces.
    const sector = (u, v, cap = false) => {
      const theta = ((i + u) * 2 * PI) / n,
        mid = Math.sin(u * PI),
        r = v * (cap ? 0.312 : 1.291) * (1 - 0.043 * mid);
      const seam = 0.003 * Math.cos(2 * u * PI * 4) * mid * v ** 2;
      const y = cap
        ? 0.178 - 0.08 * v + 0.008 * mid * v
        : 0.134 - 0.417 * v - 0.035 * v * (1 - v) - 0.031 * mid * v + 0.026 * mid * v ** 10;
      return [Math.sin(theta) * r, y + seam, Math.cos(theta) * r];
    };
    const { geometry } = patch(q, canopy, 13, 13, sector, [2.12, 3.57], true);
    stitched(
      geometry,
      13,
      13,
      (u, v) => 0.955 + 0.039 * Math.sin(u * PI) - 0.12 * v ** 15 - 0.15 * Math.exp(-86 * (v - 0.225) ** 2),
    );
    patch(q, canopy, 8, 4, (u, v) => sector(u, v, true), [0.47, 0.84], true);
    curve(
      q,
      binding,
      Array.from({ length: 12 }, (_, k) => sector(k / 11, 1)),
      0.0043,
      13,
      5,
    );
    curve(
      q,
      binding,
      Array.from({ length: 8 }, (_, k) => sector(k / 7, 1, true)),
      0.0032,
      8,
      5,
    );
    curve(
      q,
      binding,
      Array.from({ length: 8 }, (_, k) => sector(0, k / 7)),
      0.0041,
      12,
      5,
    );
    const rib = Array.from({ length: 6 }, (_, k) => {
      const [x, y, z] = sector(0, 0.026 + (0.974 * k) / 5);
      return [x, y - 0.012, z];
    });
    curve(q, shaft, rib, 0.01, 9, 6);
    rod(q, shaft, [sa * 0.049, -0.468, ca * 0.049], rib[2], 0.009, 0.008, 7);
    ball(q, M.brass, ...rib[2], 0.015, 0.014, 0.015, 8);
    ball(q, shaft, ...rib[5], 0.015, 0.014, 0.015, 8);
  }
  curve(
    q,
    binding,
    [
      [0.006, -0.476, 0.052],
      [0.023, -0.62, 0.075],
      [0.029, -0.774, 0.059],
      [0.032, -0.791, 0.03],
      [0.031, -0.74, 0.026],
      [0.018, -0.507, 0.04],
    ],
    0.0033,
    16,
    5,
  );
}

export function pad(p, tint) {
  const m = cloth(tint);
  const cushion = turn(
    p,
    m,
    0,
    0.471,
    0,
    [
      [0, -0.006],
      [0.16, -0.006],
      [0.183, 0.002],
      [0.19, 0.011],
      [0.189, 0.023],
      [0.183, 0.03],
      [0.163, 0.035],
      [0.094, 0.035],
      [0.055, 0.03],
      [0, 0.028],
    ],
    32,
  );
  cushion.scale.z = 0.965;
  ring(p, m, 0, 0.491, 0, 0.19, 0.0025, false, 36).scale.y = 0.965;
  for (const x of [-0.094, 0.094])
    curve(
      p,
      m,
      [
        [x, 0.483, -0.139],
        [x, 0.49, -0.201],
        [x + 0.009, 0.476, -0.222],
        [x + 0.021, 0.445, -0.228],
      ],
      0.0043,
      9,
      4,
    );
}

function coffeeCup(p, mat, angle) {
  const c = group(p, 0.127, 0.0006, 0.036, angle);
  const glaze = ceramic('#f6f1e4');
  turn(c, glaze, 0, 0, 0, [
    [0, 0],
    [0.061, 0],
    [0.076, 0.007],
    [0.076, 0.01],
    [0.072, 0.011],
    [0.038, 0.006],
    [0, 0.005],
  ]);
  turn(
    c,
    mat,
    0,
    0.005,
    0,
    [
      [0, 0],
      [0.031, 0],
      [0.032, 0.006],
      [0.039, 0.025],
      [0.043, 0.071],
      [0.041, 0.077],
      [0.039, 0.077],
      [0.038, 0.063],
      [0.032, 0.014],
      [0, 0.009],
    ],
    30,
  );
  curve(
    c,
    mat,
    [
      [0.04, 0.066, 0],
      [0.06, 0.062, 0],
      [0.065, 0.044, 0],
      [0.054, 0.027, 0],
      [0.038, 0.023, 0],
    ],
    0.005,
    14,
    7,
  );
  disc(c, ceramic('#472e1c'), 0, 0.067, 0, 0.038, 0.002, 26);
  ring(c, '#b17f54', 0, 0.0681, 0, 0.0364, 0.0014);
  shade(c, 0, 0, 0.163, 0.161, 0.001, 0.55);
}

function bun(p, phase) {
  const dough = material('bun', { map: M.ash.map, color: '#e6ab61', roughness: 0.571 });
  const crust = material('baked crust', { color: '#ac5723', map: M.ash.map, roughness: 0.419 });
  const syrup = ceramic('#8a4224');
  const centre = group(p, -0.067, 0.008, 0.004, phase);
  const stripe = (t, off) => {
    const a = t * 16.6,
      r = 0.007 + 0.037 * t;
    return [Math.cos(a) * r, 0.019 + 0.009 * (1 - t * t) + off, Math.sin(a) * r];
  };
  turn(
    centre,
    dough,
    0,
    0,
    0,
    [
      [0, 0],
      [0.036, 0],
      [0.048, 0.007],
      [0.054, 0.016],
      [0.053, 0.022],
      [0.044, 0.03],
      [0, 0.033],
    ],
    26,
  );
  curve(
    centre,
    crust,
    Array.from({ length: 45 }, (_, i) => stripe(i / 44, 0.006)),
    0.009,
    52,
    6,
  );
  curve(
    centre,
    syrup,
    Array.from({ length: 45 }, (_, i) => stripe(i / 44, 0.013)),
    0.0023,
    49,
    5,
  );
  const rand = rng(774);
  for (let i = 0; i < 27; i++) {
    const [x, y, z] = stripe(rand(), 0.015);
    box(centre, '#fff6dc', x, y, z, 0.004, 0.0028, 0.0032).rotation.y = i * 2.39;
  }
  shade(centre, 0, 0, 0.151, 0.156, 0.001, 0.548);
}

function dinnerPlace(p, mat) {
  const r = 0.124;
  const glaze = ceramic('#e7decf');
  turn(
    p,
    mat,
    0,
    0.0007,
    0,
    [
      [0, 0],
      [r * 0.71, 0],
      [r * 0.921, 0.014],
      [r, 0.019],
      [r, 0.025],
      [r * 0.979, 0.026],
      [r * 0.887, 0.021],
      [r * 0.704, 0.008],
      [0, 0.008],
    ],
    32,
  );
  ring(p, glaze, 0, 0.028, 0, r * 0.986, 0.00158);
  const napkin = group(p, 0.003, 0.009, 0, -9);
  box(napkin, cloth('#c6b89f'), 0, 0.008, 0, 0.095, 0.013, 0.191, 0.005);
  box(napkin, cloth('#d2c3a9'), 0.006, 0.018, 0.002, 0.082, 0.009, 0.189, 0.003);
  const band = ring(napkin, M.brass, 0, 0.021, -0.013, 0.028, 0.0027, true, 24);
  band.scale.set(1.69, 0.526, 1);
  for (const s of [-1, 1]) {
    const x = s * 0.153;
    box(p, M.brushed, x, 0.0043, 0.046, 0.013, 0.006, 0.123, 0.002);
    shade(p, x, 0, 0.034, 0.316, 0.001, 0.51);
    if (s === 1) box(p, M.brushed, x, 0.005, -0.052, 0.016, 0.005, 0.095, 0.002);
    else {
      box(p, M.brushed, x, 0.006, -0.023, 0.024, 0.004, 0.029, 0.001);
      for (let j = 0; j < 4; j++)
        rod(
          p,
          M.steel,
          [x - 0.009 + j * 0.006, 0.006, -0.035],
          [x - 0.009 + j * 0.006, 0.012, -0.081],
          0.00193,
          0.00109,
          5,
        );
    }
  }
  const glass = group(p, 0.185, 0.0009, -0.141);
  const crystal = material('tumbler', {
    color: '#b8cacf',
    roughness: 0.093,
    transparent: true,
    opacity: 0.11,
    side: T.DoubleSide,
    depthWrite: false,
  });
  crystal.userData.custom = 'crystal';
  turn(
    glass,
    crystal,
    0,
    0,
    0,
    [
      [0, 0],
      [0.028, 0],
      [0.031, 0.006],
      [0.038, 0.119],
      [0.036, 0.12],
      [0.033, 0.013],
      [0, 0.01],
    ],
    24,
  );
  ring(glass, crystal, 0, 0.119, 0, 0.037, 0.00175);
  ring(glass, crystal, 0, 0.007, 0, 0.029, 0.0036);
  shade(glass, 0, 0, 0.102, 0.115, 0.002, 0.33);
}

export function setTable(g, W, D, h, seats, setting) {
  if (!setting) return;
  const top = group(g, 0, h + 0.027, 0),
    dinner = setting === 2;
  const stone = ceramic('#e5dfce'),
    glaze = ceramic('#697566');
  const spots = dinner ? seats : [seats[0], seats[1]];
  for (const [i, seat] of spots.entries()) {
    const s = Math.sign(seat.z),
      x = seat.x;
    const place = group(top, x, 0, s * (D * 0.5 - 0.209), s > 0 ? 0 : 180);
    const mat = dinner ? stone : i ? glaze : ceramic('#c4aa8b');
    if (dinner) dinnerPlace(place, mat);
    else {
      const dish = turn(
        place,
        stone,
        -0.067,
        0.0007,
        0,
        [
          [0, 0],
          [0.076, 0],
          [0.093, 0.012],
          [0.093, 0.016],
          [0.089, 0.017],
          [0.073, 0.007],
          [0, 0.006],
        ],
        28,
      );
      dish.rotation.y = 0.28;
      coffeeCup(place, mat, i ? 33 : -22);
      if (i) bun(place, i * 133);
      else objectAt(place, 'pastry', -0.067, 0.008, 0, 0.052, -21);
    }
    shade(place, dinner ? 0 : -0.067, 0, dinner ? 0.31 : 0.235, dinner ? 0.31 : 0.235, 0.00063, 0.552);
  }
  plant(top, W * 0.225, 0.002, 0, 0.258, 'terra', 'ficus');
}
