import { objectAt } from '../furniture/objects.js';
import * as T from 'three';
import { M, material, wood, ceramic, glow } from '../rendering/materials.js';
import { group, box, ball, shade, cyl, disc, rod, ring, turn, curve, patch } from '../rendering/geometry.js';
import { books, plant, vase } from './decor.js';
import { color } from '../planner/design.js';
import { PI } from './site.js';

function folios(g, x, y, z, n = 3, seed = 0) {
  const covers = ['#52493e', '#f3e8ce', '#b67851', '#3e5852', '#d7c6ac', '#462e26'];
  for (let j = 0; j < n; j++) {
    const a = group(g, x + 0.006 * Math.cos(j + seed), y + j * 0.031, z, Math.sin(j * 3.48 + seed) * 4.8);
    const w = 0.238 - j * 0.006,
      d = 0.181 - j * 0.002,
      tone = covers[(seed + j) % covers.length];
    box(a, '#dfd3b9', 0, 0.015, 0, w - 0.008, 0.026, d - 0.009);
    for (const h of [0.001, 0.029]) box(a, tone, 0, h, 0, w, 0.0028, d, 0.001);
    box(a, tone, 0, 0.015, d / 2 - 0.002, w, 0.03, 0.004, 0.002);
    box(a, '#eadfbf', 0, 0.015, d / 2 + 0.0004, 0.097, 0.003, 0.001);
  }
  return y + n * 0.031;
}
function bowl(g, x, y, z, s, tone) {
  const b = group(g, x, y, z);
  b.scale.setScalar(s);
  turn(
    b,
    ceramic(tone),
    0,
    0,
    0,
    [
      [0, 0],
      [0.045, 0],
      [0.046, 0.01],
      [0.074, 0.022],
      [0.093, 0.045],
      [0.1, 0.068],
      [0.096, 0.069],
      [0.087, 0.047],
      [0.068, 0.028],
      [0.044, 0.021],
      [0, 0.02],
    ],
    36,
  );
  shade(b, 0, 0, 0.217, 0.217, 0.001, 0.34);
}
function display(g, w, right) {
  const X = w / 2 - 0.027;
  if (right) {
    books(g, -X, 0.137, 0.005, w * 0.52, 0.272, 69);
    folios(g, X - 0.117, 0.137, 0.023, 4, 2);
    vase(g, -X + 0.113, 0.487, -0.029, 0.894, '#9b7955');
    bowl(g, -X + 0.229, 0.487, 0.024, 0.72, '#e1d7bc');
    books(g, X - w * 0.331, 0.487, 0.005, w * 0.334, 0.235, 44);
    books(g, -X, 0.837, 0.013, w * 0.413, 0.28, 381);
    objectAt(g, 'succulent', X - 0.142, 0.837, 0.001, 0.268, 42);
    const y = folios(g, -X + 0.151, 1.187, 0.014, 2, 4);
    bowl(g, -X + 0.148, y, 0.028, 0.76, '#535450');
    vase(g, X - 0.111, 1.187, -0.019, 0.72, '#535a48');
    books(g, X - w * 0.483, 1.537, 0.006, w * 0.462, 0.231, 601);
    bowl(g, -X + 0.122, 1.537, 0.014, 0.936, '#c7ae8f');
  } else {
    folios(g, -X + 0.139, 0.137, 0.008, 5, 0);
    books(g, X - w * 0.463, 0.137, 0.018, w * 0.461, 0.252, 284);
    books(g, -X, 0.487, 0.016, w * 0.646, 0.275, 28);
    objectAt(g, 'earthen', X - 0.097, 0.487, 0.016, 0.246, -26);
    objectAt(g, 'burl', -X + 0.117, 0.837, -0.012, 0.104, 32);
    const y = folios(g, X - 0.13, 0.837, 0.011, 4, 2);
    ball(g, M.brass, X - 0.159, y + 0.039, 0.015, 0.039);
    objectAt(g, 'succulent', -X + 0.132, 1.187, 0.004, 0.259, -29);
    books(g, X - w * 0.476, 1.187, 0.014, w * 0.478, 0.275, 981);
    books(g, -X, 1.537, 0.023, w * 0.421, 0.238, 775);
    folios(g, X - 0.127, 1.537, 0, 2, 3);
  }
}
// Floor panels with 50 mm wire spacing. Adjacent bays share an upright.
export function stringShelves(g, p, c) {
  const frame = M.blackMetal,
    finish = c.shelfFinish === 3 ? M.base : wood(color(c, 'shelfFinish'));
  const bays = p.w > 1 ? 2 : 1,
    span = (p.w - 0.022) / bays;
  for (let j = 0; j <= bays; j++) {
    const x = (j - bays / 2) * span;
    for (const z of [-0.141, 0.141]) {
      rod(g, frame, [x, 0.025, z], [x, 1.974, z], 0.005, 0.005, 9);
      disc(g, frame, x, 0.018, z, 0.009, 0.033, 12);
      shade(g, x, z, 0.066, 0.059, 0.009, 0.36);
    }
    curve(
      g,
      frame,
      [
        [x, 1.948, 0.141],
        [x, 1.988, 0.132],
        [x, 1.995, 0.098],
        [x, 1.995, -0.106],
        [x, 1.987, -0.14],
        [x, 1.939, -0.141],
      ],
      0.005,
      14,
      7,
    );
    for (let i = 0; i < 39; i++)
      rod(g, frame, [x, 0.065 + i * 0.05, -0.141], [x, 0.065 + i * 0.05, 0.141], 0.0024, 0.0024, 6);
    for (const y of [0.342, 1.913]) {
      box(g, frame, x, y, -0.145, 0.021, 0.036, 0.009, 0.002);
      disc(g, M.brushed, x, y, -0.14, 0.004, 0.004, 10).rotation.x = PI / 2;
    }
  }
  for (let i = 0; i < bays; i++) {
    const b = group(g, (i - (bays - 1) / 2) * span, 0, 0);
    for (let j = 0; j < 6; j++) {
      const y = 0.126 + 0.35 * j;
      box(b, finish, 0, y, 0, span - 0.012, 0.021, 0.294, 0.0025);
      for (const s of [-1, 1])
        for (const z of [-0.111, 0.111])
          box(b, frame, s * (span * 0.5 - 0.007), y - 0.01, z, 0.024, 0.004, 0.017, 0.001);
    }
    display(b, span - 0.014, i === 1);
    if (i === 1) {
      vase(b, -0.072, 1.887, -0.031, 0.754, '#c9b998');
      vase(b, 0.068, 1.887, 0.031, 0.507, '#eedfc5');
    } else {
      plant(b, -span * 0.198, 1.887, -0.008, 0.335, 'pale', 'ficus', 128);
      bowl(b, span * 0.216, 1.887, 0.021, 0.935, '#836846');
    }
  }
  shade(g, 0, 0, p.w * 1.16, 0.411, 0.011, 0.31);
}

// The three steps of the SINNERLIG shade are continuous. Individual flat
// strips cross one another with a slight radial offset at each junction.
// Openings between them reveal the bulb from a seated or standing eye.
const profile = [
  [0.958, 0.071],
  [0.961, 0.084],
  [0.966, 0.09],
  [0.975, 0.093],
  [1.004, 0.093],
  [1.012, 0.09],
  [1.021, 0.092],
  [1.024, 0.112],
  [1.032, 0.126],
  [1.045, 0.133],
  [1.061, 0.135],
  [1.144, 0.135],
  [1.16, 0.133],
  [1.173, 0.126],
  [1.18, 0.111],
  [1.183, 0.092],
  [1.19, 0.09],
  [1.199, 0.093],
  [1.226, 0.093],
  [1.237, 0.091],
  [1.244, 0.086],
  [1.249, 0.075],
];
function radiusAt(y) {
  for (let j = 1; j < profile.length; j++) {
    const [a, r] = profile[j - 1],
      [b, s] = profile[j];
    if (y <= b) return r + (s - r) * ((y - a) / (b - a));
  }
  return profile.at(-1)[1];
}
function bambooWeave(g) {
  const cane = ['#efd499', '#dfb974', '#eaca8c', '#dbb16e', '#f4d899'].map((tint) => {
    const m = material('reed ' + tint, {
      color: tint,
      emissive: '#ffb150',
      emissiveIntensity: 0.144,
      side: T.DoubleSide,
      roughness: 0.71,
    });
    m.userData.custom = 'luminaire';
    return m;
  });
  const n = 52,
    step = (2 * PI) / n;
  for (const s of [-1, 1])
    for (let i = 0; i < n; i++) {
      const strip = cane[(i * 3 + (s > 0 ? 1 : 0)) % cane.length];
      patch(g, strip, 1, 65, (u, v) => {
        const y = 0.958 + 0.291 * v,
          R = radiusAt(y),
          t = v * 15;
        const a = step * (i + s * t) + ((u - 0.5) * 0.00385) / R;
        const r = R + s * 0.00088 * Math.cos(t * PI * 2) + 0.00031 * Math.sin(i * 1.8 + v * 5);
        return [Math.sin(a) * r, y, Math.cos(a) * r];
      });
    }
  for (const [y, n] of [
    [0.963, 4],
    [1.019, 4],
    [1.028, 3],
    [1.177, 3],
    [1.185, 4],
    [1.244, 4],
  ]) {
    for (let i = 0; i < n; i++) {
      const h = y + (i - (n - 1) * 0.5) * 0.00186;
      ring(g, cane[(i + 2) % 5], 0, h, 0, radiusAt(h) + 0.0006, 0.00123, false, 56);
    }
  }
  for (const y of [0.97, 1.02, 1.105, 1.181, 1.237])
    ring(g, M.blackMetal, 0, y, 0, radiusAt(y) - 0.003, 0.00165, false, 52);
  for (let j = 0; j < 6; j++) {
    const f = group(g, 0, 0, 0, j * 60);
    curve(
      f,
      M.blackMetal,
      profile.map(([y, r]) => [0, y, r - 0.003]),
      0.0015,
      28,
      5,
    );
    rod(f, M.blackMetal, [0, 0.961, 0.076], [0, 0.961, 0.018], 0.002);
  }
}
export function sinnerlig(g) {
  const frame = M.blackMetal;
  for (let j = 0; j < 3; j++) {
    const l = group(g, 0, 0, 0, 120 * j + 14);
    rod(l, frame, [0, 0.018, 0.251], [0, 0.866, 0.051], 0.0053, 0.0051, 12);
    curve(
      l,
      frame,
      [
        [0, 0.864, 0.0514],
        [0, 0.876, 0.049],
        [0, 0.91, 0.049],
        [0, 0.964, 0.049],
      ],
      0.0052,
      8,
      8,
    );
    disc(l, frame, 0, 0.014, 0.251, 0.0088, 0.023, 14);
    shade(l, 0, 0.251, 0.092, 0.079, 0.011, 0.37);
  }
  ring(g, frame, 0, 0.903, 0, 0.049, 0.004);
  disc(g, frame, 0, 0.955, 0, 0.054, 0.013);
  disc(g, frame, 0, 0.992, 0, 0.022, 0.07);
  disc(g, M.brass, 0, 1.023, 0, 0.019, 0.018);
  cyl(g, glow('#ffe3b0', 0.87), 0, 1.048, 0, 0.026, 0.015, 0.039);
  ball(g, glow('#fff2d6', 1.57), 0, 1.103, 0, 0.062, 0.064, 0.062, 24);
  bambooWeave(g);
  curve(
    g,
    frame,
    [
      [-0.043, 1.243, 0],
      [-0.042, 1.265, 0],
      [-0.028, 1.268, 0],
      [0.028, 1.268, 0],
      [0.042, 1.265, 0],
      [0.043, 1.243, 0],
    ],
    0.00195,
    18,
    8,
  );
  curve(
    g,
    M.black,
    [
      [0, 0.949, 0],
      [0.01, 0.537, 0.024],
      [-0.007, 0.142, 0.058],
      [0.019, 0.033, 0.081],
      [0.056, 0.009, 0.113],
      [0.145, 0.01, 0.141],
      [0.193, 0.009, 0.208],
      [0.153, 0.008, 0.25],
    ],
    0.00232,
    34,
  );
  disc(g, M.black, 0.155, 0.018, 0.246, 0.024, 0.019, 20);
  disc(g, frame, 0.155, 0.028, 0.246, 0.017, 0.006, 20);
  shade(g, 0, 0, 0.54, 0.49, 0.01, 0.118);
}
