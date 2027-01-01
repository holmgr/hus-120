// Fourth-generation Superb estate, drawn in metres. The positive longitudinal
// axis points to the grille. Turning the parent reverses the complete assembly.
import * as T from 'three';
import { PI, clamp, superb as spec } from '../house/site.js';
import { grade } from '../house/garden.js';
import { partition } from './coachwork.js';
import { parkingMotion, travel } from '../house/driveway.js';
import { material, picture, canvas, tex } from '../rendering/materials.js';
import {
  group,
  box,
  ball,
  disc,
  rod,
  ring,
  curve,
  turn,
  patch,
  plane,
  batch,
  discard,
} from '../rendering/geometry.js';

const sides = [-1, 1],
  axles = [spec.frontAxle - spec.wheelbase, spec.frontAxle];
const mix = (a, b, t) => a + (b - a) * t;
const blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const sq = (x) => x * x;
const edge = (g, m, fn, r = 0.004, n = 24, lo = 0, hi = 1) => {
  const pts = Array.from({ length: n + 1 }, (_, i) => fn(mix(lo, hi, i / n)));
  return curve(g, m, pts, r, n, 5);
};
function linear(t, anchors) {
  for (let i = 2; i < anchors.length; i += 2) {
    if (t <= anchors[i])
      return mix(
        anchors[i - 1],
        anchors[i + 1],
        clamp((t - anchors[i - 2]) / (anchors[i] - anchors[i - 2]), 0, 1),
      );
  }
  return anchors.at(-1);
}
const finish = (name, color, metalness = 0.1, roughness = 0.38) =>
  material('car-' + name, { color, metalness, roughness, side: T.DoubleSide });
const white = finish('pearl', '#f6f7fa', 0.17, 0.239),
  alloy = finish('silver', '#e5e9ec', 0.67, 0.222);
const bright = finish('polish', '#e7edf1', 0.46, 0.17),
  dark = finish('blackout', '#151a1e', 0.25, 0.25);
const rubber = finish('rubber', '#202226', 0.025, 0.79),
  trim = finish('satin', '#33383d', 0.29, 0.418);
const joint = finish('seam', '#69717b', 0.18, 0.44),
  shadow = finish('underbody', '#0e1013', 0.01, 0.92);
const red = finish('red', '#a61321', 0.29, 0.217),
  lamp = finish('lens', '#334353', 0.43, 0.123);
const glass = material('vehicle windscreen', {
  color: '#1e2b35',
  metalness: 0.27,
  roughness: 0.165,
  side: T.DoubleSide,
  transparent: true,
  opacity: 0.485,
  depthWrite: false,
});
const cover = material('lamp cover', {
  color: '#8697ab',
  metalness: 0.61,
  roughness: 0.08,
  transparent: true,
  opacity: 0.105,
  side: T.DoubleSide,
  depthWrite: false,
});
cover.userData.custom = 'vehicleWindow';
const shadeGlass = material('vehicle privacy', {
  color: '#15212a',
  metalness: 0.24,
  roughness: 0.17,
  side: T.DoubleSide,
  transparent: true,
  opacity: 0.75,
  depthWrite: false,
});
white.userData.custom = 'coachwork';
glass.userData.custom = shadeGlass.userData.custom = 'vehicleWindow';
function diode(color, emissive) {
  const m = new T.MeshStandardMaterial({
    color,
    emissive,
    emissiveIntensity: 0,
    side: T.DoubleSide,
    roughness: 0.27,
    metalness: 0.18,
  });
  m.userData.dynamic = true;
  return m;
}
const tail = diode('#ba1820', '#ff1308'),
  stop = diode('#8a0a13', '#ff1307');
const strip = diode('#cfdfeb', '#e2f5ff'),
  lowBeam = diode('#344451', '#e3f1ff'),
  backUp = diode('#8798a0', '#fff2de');
const rear = -1.994,
  nose = 1.898,
  scuttle = 1.045;
const half = spec.width / 2;
// Longitudinal stations include the swage just below the window line.
// Heights use the wheel contact plane as the datum.
const belt = (z) =>
  linear(z, [
    rear,
    1.004,
    -1.68,
    1.022,
    -0.97,
    1.004,
    -0.22,
    0.982,
    0.55,
    0.958,
    scuttle,
    0.954,
    1.51,
    0.919,
    nose,
    0.87,
  ]);
const sill = (z) =>
  linear(z, [rear, 0.246, -1.72, 0.229, -1.04, 0.201, 1.07, 0.201, 1.526, 0.22, nose, 0.229]);
const lineY = (z) =>
  linear(z, [rear, 0.919, -1.5, 0.916, -0.85, 0.893, 0.256, 0.852, 1.037, 0.826, 1.44, 0.821, nose, 0.803]);
function sideY(sign, z, y, offset = 0) {
  const u = (y - sill(z)) / (lineY(z) - sill(z));
  const top = (y - lineY(z)) / (belt(z) - lineY(z));
  const tuck =
    y < lineY(z)
      ? linear(
          u,
          [
            0, 0.068, 0.052, 0.04, 0.076, 0.034, 0.146, 0.039, 0.183, 0.043, 0.202, 0.04, 0.336, 0.024, 0.585,
            0.011, 0.819, 0.015, 0.94, 0.009, 1, 0,
          ],
        )
      : linear(top, [0, 0, 0.115, 0.003, 0.6, 0.019, 1, 0.038]);
  const flare = Math.max(0, 1 - sq((Math.abs(z - 0.09) - 1.424) / 0.667));
  const narrow = 0.005 + 0.007 * sq(z / 2.1) - 0.006 * flare;
  return [sign * (half - narrow - tuck + offset), y, z];
}
const side = (s, z, t, o = 0) => sideY(s, z, mix(sill(z), belt(z), t), o);
const tip = (end) => (end > 0 ? nose : rear);
const low = (end, f) => sill(tip(end)) - (end > 0 ? 0.019 : 0.015) * (1 - f * f);
const high = (end, f) => (end > 0 ? 0.816 + 0.054 * Math.abs(f) ** 1.43 : 1.027 - 0.023 * f * f);
function corner(f) {
  const a = Math.min(1, Math.abs(f));
  return 0.243 * a * a + 0.362 * a ** 6 + 0.395 * (1 - Math.sqrt(Math.max(0, 1 - a ** 8)));
}
const frontProfile = [
  0.2, 0.113, 0.245, 0.073, 0.28, 0.09, 0.316, 0.079, 0.394, 0.067, 0.428, 0.035, 0.451, 0.026, 0.519, 0.03,
  0.551, 0.043, 0.576, 0.051, 0.725, 0.084, 0.775, 0.097, 0.814, 0.11, 0.866, 0.156,
];
const backProfile = [
  0.226, 0.143, 0.286, 0.093, 0.317, 0.057, 0.379, 0.024, 0.438, 0, 0.486, 0.005, 0.523, 0.031, 0.554, 0.061,
  0.578, 0.085, 0.614, 0.082, 0.761, 0.091, 0.804, 0.062, 0.84, 0.042, 0.887, 0.061, 0.946, 0.078, 0.987,
  0.11, 1.027, 0.149,
];
function faceY(end, f, y, offset = 0) {
  const z = tip(end),
    u = Math.abs(f);
  const x = sideY(1, z, y)[0];
  const depth = spec.length / 2 - linear(y, end > 0 ? frontProfile : backProfile);
  const crease =
    end > 0
      ? 0.015 * Math.exp(-sq((u - 0.718) / 0.17)) * Math.exp(-sq((y - 0.562) / 0.085))
      : 0.034 *
        clamp((u - 0.267) * 4.7, 0, 1) *
        clamp((y - 0.576) * 12, 0, 1) *
        clamp((0.839 - y) * 13, 0, 1);
  const r = mix(depth + crease, Math.abs(z), corner(u));
  return [x * f + Math.sign(f) * offset * u ** 5, y, end * (r + offset * (1 - 0.79 * u ** 8))];
}
const face = (end, f, t, o = 0) => faceY(end, f, mix(low(end, f), high(end, f), t), o);
function flank(g, s) {
  const radius = 0.384;
  // Cut the wheel openings first. Build the rolled lip over a dark return.
  const cuts = [rear, axles[0] - radius, axles[0] + radius, axles[1] - radius, axles[1] + radius, nose];
  for (let i = 0; i < 5; i++) {
    const a = cuts[i],
      b = cuts[i + 1],
      ax = i % 2 ? axles[(i - 1) / 2] : null,
      n = ax == null ? Math.max(3, Math.ceil((b - a) * 14)) : 44;
    function at(u, v, o = 0) {
      const z = mix(a, b, ax == null ? u : 0.5 - 0.5 * Math.cos(u * PI));
      const d = ax == null ? 1 : Math.abs(z - ax) / radius;
      const rim = 0.337 + 0.378 * Math.sqrt(Math.max(0, 1 - d * d)) - (0.337 - sill(z)) * d ** 28;
      const y = mix(ax == null ? sill(z) : rim, belt(z), v);
      const bulge = ax == null ? 0 : Math.min(0.016, 0.095 * v) * Math.exp(-sq((y - rim) / 0.089));
      return sideY(s, z, y, o + bulge);
    }
    patch(g, white, n, 32, at, [1, 1], s > 0);
    patch(g, ax == null ? trim : shadow, n, 1, (u, v) => at(u, 0, -0.213 * v), [1, 1], s < 0);
    if (ax != null) {
      edge(g, shadow, (u) => at(u, 0, -0.008), 0.009, 43);
      edge(g, white, (u) => at(u, 0, 0.002), 0.007, 44);
      patch(g, white, 44, 3, (u, v) => at(u, v * 0.032, 0.002 + 0.006 * Math.sin(v * PI)));
    } else {
      edge(g, dark, (u) => at(u, 0.004, 0.001), 0.011, 12);
      if (i === 2) {
        edge(g, alloy, (u) => at(u, 0.067, 0.006), 0.008, 27);
        edge(g, bright, (u) => at(u, 0.082, 0.005), 0.003, 27);
        edge(g, white, (u) => at(u, 0.202, 0.005), 0.003, 23);
      }
    }
  }
  edge(g, white, (z) => sideY(s, z, lineY(z), 0.002), 0.0027, 52, rear + 0.013, nose - 0.006);
  const seam = (pts, r = 0.00245) => {
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = pts[i - 1],
        [x, y] = pts[i];
      edge(
        g,
        joint,
        (t) => sideY(s, mix(a, x, t), mix(b, y, t), 0.004),
        r,
        Math.max(4, Math.ceil(Math.hypot(x - a, y - b) * 35)),
      );
    }
  };
  seam([
    [-1.187, belt(-1.187)],
    [-1.171, 0.886],
    [-1.137, 0.795],
    [-1.063, 0.727],
    [-0.985, 0.623],
    [-0.824, 0.39],
    [-0.728, 0.281],
    [-0.681, 0.262],
  ]);
  seam([
    [-0.144, belt(-0.144)],
    [-0.132, 0.818],
    [-0.104, 0.589],
    [-0.105, 0.406],
    [-0.114, 0.264],
  ]);
  seam([
    [1.047, belt(1.047)],
    [1.06, 0.782],
    [1.044, 0.556],
    [1.019, 0.303],
    [1.002, 0.263],
  ]);
  seam(
    [
      [-0.681, 0.262],
      [1.002, 0.263],
    ],
    0.002,
  );
  for (const z of [-1.014, 0.016]) {
    const [x, y] = sideY(s, z, lineY(z) - 0.031);
    ball(g, joint, x, y, z, 0.009, 0.025, 0.089);
    box(g, white, x + s * 0.009, y + 0.011, z, 0.028, 0.03, 0.184, 0.014, 2);
    box(g, bright, x + s * 0.025, y + 0.011, z, 0.004, 0.007, 0.157, 0.002);
    box(g, joint, x + s * 0.023, y + 0.011, z + 0.056, 0.005, 0.021, 0.0025);
  }
  if (s < 0) {
    const z = -1.719,
      t = 0.806;
    const flap = (u, v, o = 0.006) => sideY(s, z + (u - 0.5) * 0.177, t + (v - 0.5) * 0.135, o);
    patch(g, white, 6, 9, flap);
    for (const a of [0, 1]) {
      edge(g, joint, (u) => flap(u, a, 0.008), 0.0021, 7);
      edge(g, joint, (u) => flap(a, u, 0.008), 0.0021, 8);
    }
  }
}
function shoulder(s, z, u) {
  const p = side(s, z, 1),
    t = (z - rear) / (scuttle - rear);
  return [
    s * mix(Math.abs(p[0]), 0.8 + 0.03 * Math.sin(PI * t), u),
    p[1] + (0.011 + 0.012 * t) * u + 0.008 * Math.sin(u * PI),
    z,
  ];
}
const hoodSpan = 0.925;
function deckEdge(end, f) {
  const z = end > 0 ? scuttle : rear;
  const k = Math.abs(f),
    sign = f < 0 ? -1 : 1;
  if (k > hoodSpan) return shoulder(sign, z, (1 - k) / (1 - hoodSpan));
  const [x, y] = shoulder(sign, z, 1),
    r = k / hoodSpan;
  return [
    r * x,
    y + (end > 0 ? 0.039 : 0.012) * (1 - r * r),
    z + end * (end > 0 ? 0.178 : 0.286) * (1 - r * r),
  ];
}
function bonnet(end, f, t) {
  const p = blend(deckEdge(end, f), face(end, f, 1), t),
    q = Math.abs(f);
  // Raised bonnet shoulders, tapering centre ribs and rolled front lip.
  const outer = Math.exp(-sq((q - 0.725 + t * 0.114) / 0.072)),
    spine = Math.exp(-sq((q - 0.4 + t * 0.244) / 0.037));
  if (end > 0) {
    p[1] += Math.sin(t * PI) * (0.038 * (1 - q * q) + 0.028 * outer + 0.014 * spine);
    p[1] += 0.019 * t * (1 - t ** 12) * (1 - q * q);
    p[2] += 0.022 * Math.sin(t * PI) * (1 - q * q);
  } else p[1] += 0.004 * Math.sin(t * PI) * (1 - q * q);
  return p;
}
function body(g, panels = null) {
  box(g, shadow, 0, 0.245, 0, 1.398, 0.202, 4.087, 0.069, 2);
  for (const z of axles) box(g, shadow, 0, 0.459, z, 1.428, 0.507, 0.819, 0.058, 2);
  for (const s of sides) {
    const skin = panels?.get(s) || g;
    flank(skin, s);
    patch(skin, white, 42, 4, (u, t) => shoulder(s, mix(rear, scuttle, u), t), [1, 1], s > 0);
    edge(g, joint, (t) => bonnet(1, s * mix(0.873, 0.643, t), t), 0.0029, 36);
    edge(g, white, (t) => bonnet(1, s * mix(0.405, 0.159, t), t), 0.0038, 31);
    edge(g, white, (t) => bonnet(1, s * mix(0.723, 0.613, t), t), 0.0044, 30);
  }
  for (const end of sides) {
    const sheet = panels && end < 0 ? panels.tail : g;
    patch(sheet, white, 90, 48, (u, t) => face(end, Math.sin((u - 0.5) * PI), t), [1, 1], end < 0);
    patch(
      sheet,
      white,
      96,
      end > 0 ? 27 : 10,
      (u, t) => bonnet(end, Math.sin((u - 0.5) * PI), t),
      [1, 1],
      end > 0,
    );
    patch(g, trim, 64, 1, (u, t) => {
      const f = 2 * u - 1,
        p = face(end, f, 0);
      p[2] = mix(p[2], tip(end), t);
      return p;
    });
  }
}

// The glasshouse tapers in plan and the roof falls away over the tailgate.
// Each window is bounded in longitudinal metres so the pillars stay in line
// with the door seams below them.
const roof = (f, u) => [
  f * (0.633 + 0.057 * Math.sin(PI * u) + 0.013 * u),
  1.316 + 0.062 * Math.sin(PI * u) + 0.036 * u + 0.049 * (1 - f * f),
  mix(-1.819, 0.264, u) + (1 - f * f) * mix(-0.058, 0.222, u),
];
function surround(s, u, t, margin = 0) {
  const p = blend(shoulder(s, mix(rear, scuttle, u), 1), roof(s, u), t);
  p[0] += s * (0.026 * Math.sin(t * PI) + margin);
  p[1] += 0.019 * Math.sin(t * PI);
  return p;
}
function windshield(end, f, t, margin = 0) {
  const p = blend(deckEdge(end, hoodSpan * f), roof(f, end > 0 ? 1 : 0), t);
  p[1] += 0.016 * Math.sin(t * PI) + margin * 0.6;
  p[0] += 0.021 * Math.sin(t * PI) * f;
  p[2] += end * (0.028 * Math.sin(t * PI) * (1 - f * f) + margin);
  return p;
}
function border(g, outer, inner) {
  for (const i of [0, 1]) {
    patch(g, white, 42, 4, (u, t) => blend(outer(u, i), inner(u, i), t));
    patch(g, white, 4, 19, (t, v) => blend(outer(i, v), inner(i, v), t));
  }
}
function cabinSide(g, s) {
  function windowBounds(v) {
    return [
      -1.731 + 0.279 * v + 0.085 * (1 - v) ** 8 + 0.033 * v ** 8,
      0.992 - 0.722 * v - 0.047 * (1 - v) ** 9 - 0.089 * v ** 6,
    ];
  }
  function win(u, v, o = 0.006) {
    const l = clamp(1 - 7.5 * u, 0, 1),
      r = clamp(7.5 * u - 6.5, 0, 1);
    const t = mix(0.029 + 0.201 * l ** 3 + 0.034 * r ** 3, 0.877 - 0.114 * l ** 2 - 0.056 * r ** 2, v);
    const [a, b] = windowBounds(v);
    const z = mix(a, b, u);
    const from = mix(rear, roof(s, 0)[2], t),
      to = mix(scuttle, roof(s, 1)[2], t);
    return surround(s, (z - from) / (to - from), t, o);
  }
  function atZ(z, v, o) {
    const [a, b] = windowBounds(v);
    return win((z - a) / (b - a), v, o);
  }
  border(g, (u, v) => surround(s, u, v), win);
  const post = (v) => mix(-0.142, -0.215, v);
  patch(g, shadeGlass, 37, 18, (u, v) => atZ(mix(windowBounds(v)[0], post(v), u), v), [1, 1], s > 0);
  patch(g, glass, 25, 18, (u, v) => atZ(mix(post(v), windowBounds(v)[1], u), v), [1, 1], s > 0);
  for (const i of [0, 1]) {
    for (const fn of [(u) => win(u, i, 0.009), (v) => win(i, v, 0.009)]) {
      edge(g, dark, fn, 0.017, 42);
      edge(
        g,
        bright,
        (u) => {
          const p = fn(u);
          p[0] += 0.011 * s;
          return p;
        },
        0.008,
        42,
      );
    }
  }
  for (const [a, b, width] of [
    [-1.177, -1.057, 0.069],
    [-0.936, -0.879, 0.021],
    [-0.142, -0.215, 0.127],
  ]) {
    const from = (u, v, o = 0.014) => atZ(mix(a, b, v) + (u - 0.5) * width * (1 - 0.085 * v), v, o);
    patch(g, dark, 3, 18, from, [1, 1], s > 0);
    if (width > 0.03) edge(g, trim, (v) => from(0.58, v, 0.017), 0.0025, 18);
    for (const i of [0, 1]) edge(g, shadow, (v) => from(i, v, 0.017), 0.0029, 16);
  }
  for (const [a, b] of [
    [-1.177, -1.057],
    [-0.142, -0.215],
  ]) {
    const p = atZ(b, 1, 0);
    edge(g, joint, (t) => blend(p, roof(s, (b + 1.819) / 2.083), t), 0.0024, 4);
    edge(g, joint, (t) => blend(side(s, a, 1), atZ(a, 0, 0), t), 0.0025, 5);
  }
  // Slim plinth, lower satin housing and white upper mirror shell.
  const x = s * (spec.mirrorWidth * 0.5 - 0.103),
    z = spec.mirrorZ;
  rod(g, trim, [s * 0.819, 0.965, z - 0.081], [x, 1.016, z - 0.019], 0.031, 0.033, 13);
  ball(g, dark, x, 1.02, z, 0.104, 0.057, 0.082, 24);
  ball(g, white, x, 1.043, z + 0.009, 0.103, 0.049, 0.075, 24);
  ball(g, lamp, x, 1.026, z - 0.052, 0.088, 0.047, 0.034, 18);
  edge(
    g,
    bright,
    (t) => [x + s * 0.094 * Math.cos(1.46 * t), 1.022, z + 0.079 * Math.sin(1.46 * t)],
    0.004,
    10,
  );
}
function cabin(g, panels = null) {
  patch(g, white, 24, 30, (u, v) => roof(2 * u - 1, v), [1, 1], true);
  for (const s of sides) {
    cabinSide(panels?.get(s) || g, s);
    const rail = (t) => {
      const p = roof(0.907 * s, t);
      p[1] += 0.006 + 0.021 * Math.max(0, Math.sin(PI * (t - 0.043) * 1.109)) ** 0.54;
      return p;
    };
    edge(g, dark, (u) => roof(0.954 * s, u), 0.007, 25, 0.013, 0.98);
    edge(g, dark, rail, 0.018, 32, 0.045, 0.942);
    edge(
      g,
      alloy,
      (t) => {
        const p = rail(t);
        p[1] += 0.011;
        return p;
      },
      0.012,
      32,
      0.045,
      0.942,
    );
    for (const u of [0.057, 0.43, 0.925]) rod(g, trim, roof(0.931 * s, u), rail(u), 0.015);
  }
  const roofGroup = g;
  for (const end of sides) {
    const g = panels && end < 0 ? panels.lid : roofGroup;
    const screen = (f, v, d) => windshield(end, f, v, d);
    const glassAt = (u, v, o = 0.009) => {
      const f = u * 2 - 1;
      return screen(
        f * ((end > 0 ? 0.934 : 0.909) - 0.026 * Math.pow(2 * v - 1, 8)),
        mix(0.037 + 0.039 * f ** 8, 0.96 - 0.049 * f ** 8, v),
        o,
      );
    };
    border(g, (u, v) => screen(2 * u - 1, v, 0), glassAt);
    patch(g, end === 1 ? glass : shadeGlass, 36, 15, glassAt, [1, 1], end < 0);
    for (const side of [0, 1]) {
      edge(g, dark, (u) => glassAt(u, side, 0.012), 0.012, 26);
      edge(g, dark, (t) => glassAt(side, t, 0.012), 0.013, 13);
    }
    if (end === 1) {
      for (const s of [-1, 1]) {
        const mid = 0.5 + s * 0.18;
        edge(
          g,
          dark,
          (u) => glassAt(u, 0.082 + 0.021 * Math.sin(u * PI), 0.014),
          0.008,
          16,
          mid - 0.198,
          mid + 0.172,
        );
        edge(
          g,
          rubber,
          (u) => glassAt(u, 0.039 + 0.053 * (u - mid + 0.19) * 4, 0.011),
          0.009,
          11,
          mid - 0.19,
          mid + 0.023,
        );
      }
    } else {
      edge(g, dark, (u) => glassAt(u, 0.12 - 0.11 * (u - 0.5), 0.016), 0.011, 18, 0.451, 0.8);
      edge(g, dark, (u) => glassAt(u, 0.113 + 0.102 * (u - 0.5), 0.016), 0.011, 12, 0.305, 0.667);
      const spoiler = (f, u) => {
        const a = roof(f, 0);
        a[1] += 0.007 * Math.sin(u * PI) - 0.019 * u;
        a[2] -= 0.139 * u * (1 - 0.396 * f * f);
        return a;
      };
      patch(g, white, 32, 8, (u, v) => spoiler(2 * u - 1, v));
      edge(g, white, (f) => spoiler(f, 1), 0.018, 36, -1, 1);
      patch(g, dark, 32, 3, (u, v) => blend(spoiler(u * 2 - 1, 1), screen(u * 2 - 1, 0.883, 0.017), v));
      edge(g, dark, (f) => screen(f, 0.924, 0.029), 0.025, 29, -0.94, 0.94);
      edge(
        g,
        stop,
        (f) => {
          const a = spoiler(f, 1);
          a[1] -= 0.018;
          return a;
        },
        0.009,
        20,
        -0.41,
        0.41,
      );
    }
  }
  const antenna = roof(0, 0.185);
  ball(g, dark, 0, antenna[1] + 0.008, antenna[2], 0.03, 0.022, 0.079);
  ball(g, white, 0, antenna[1] + 0.019, antenna[2] - 0.017, 0.018, 0.023, 0.052);
}

function interior(g) {
  const weave = finish('weave', '#373c40', 0, 0.86);
  box(g, dark, 0, 0.585, -0.428, 1.615, 0.488, 3.327, 0.074, 3);
  box(g, dark, 0, 0.833, 0.828, 1.495, 0.108, 0.438, 0.051, 3);
  box(g, trim, 0, 0.938, 0.726, 0.365, 0.221, 0.038, 0.018);
  box(g, dark, 0, 0.954, 0.705, 0.337, 0.2, 0.012, 0.005);
  box(g, rubber, 0, 0.899, -1.564, 1.558, 0.078, 0.987, 0.033);
  for (const s of sides) {
    const x = s * 0.429;
    box(g, trim, x, 0.855, -0.185, 0.556, 0.606, 0.204, 0.089, 3).rotation.x = -0.178;
    box(g, weave, x, 0.867, -0.254, 0.344, 0.403, 0.063, 0.029).rotation.x = -0.185;
    for (const k of sides)
      rod(g, alloy, [x + k * 0.075, 1.102, -0.239], [x + k * 0.075, 1.201, -0.249], 0.008);
    box(g, trim, x, 1.199, -0.249, 0.324, 0.202, 0.152, 0.073, 3).rotation.x = 0.043;
    box(g, rubber, s * 0.788, 0.865, -0.48, 0.084, 0.085, 2.994, 0.037, 2);
  }
  box(g, trim, 0, 0.799, -1.127, 1.588, 0.455, 0.198, 0.077, 3).rotation.x = -0.24;
  for (let i = -1; i <= 1; i++) box(g, trim, 0.521 * i, 1.068, -1.184, 0.292, 0.187, 0.178, 0.073, 3);
  const sw = group(g, 0.414, 0.921, 0.492);
  sw.rotation.x = 0.377;
  ring(sw, dark, 0, 0, 0, 0.172, 0.022, true);
  box(sw, trim, 0, 0, 0, 0.136, 0.092, 0.057, 0.024, 2);
  for (const a of [-0.192, PI + 0.192, -PI / 2])
    rod(sw, dark, [0, 0, 0], [0.164 * Math.cos(a), 0.164 * Math.sin(a), 0], 0.028, 0.015);
  rod(g, trim, [0, 1.378, 0.347], [0, 1.228, 0.407], 0.017);
  box(g, dark, 0, 1.242, 0.422, 0.264, 0.076, 0.048, 0.022, 2);
}
function plateArt() {
  const number = JSON.parse(document.getElementById('vehicle').textContent);
  return picture(
    'swedish-reg',
    (c, w, h) => {
      c.fillStyle = '#f9fbfb';
      c.fillRect(0, 0, w, h);
      if (!number) {
        c.fillStyle = '#152528';
        c.textAlign = 'center';
        c.font = 'bold 146px Arial';
        for (const [i, l] of Array.from('SUPERB').entries()) c.fillText(l, 157 + 145 * i, 161, 129);
        return;
      }
      c.fillStyle = '#00358a';
      c.fillRect(0, 0, 85, h);
      for (let i = 0; i < 12; i++) {
        const a = (i * PI) / 6;
        c.beginPath();
        c.arc(42 + 26 * Math.cos(a), 57 + 26 * Math.sin(a), 3.7, 0, 2 * PI);
        c.fillStyle = '#ffd233';
        c.fill();
      }
      c.fillStyle = '#fff';
      c.font = 'bold 80px Arial';
      c.textAlign = 'center';
      c.fillText('S', 42, 186);
      c.fillStyle = '#0c1012';
      c.font = 'bold 185px Arial';
      for (let i = 0; i < 6; i++) c.fillText(number[i], 176 + 134 * i + (i > 2 ? 94 : 0), 176, 125);
    },
    1040,
    220,
  );
}
function plates(g, tailgate = g) {
  for (const s of sides) {
    const base = group(
      s < 0 ? tailgate : g,
      0,
      s === 1 ? 0.475 : 0.708,
      s === 1 ? 2.427 : -2.379,
      s === 1 ? 0 : 180,
    );
    box(base, dark, 0, 0, 0, 0.544, 0.131, 0.045, 0.009, 2);
    plane(base, plateArt(), 0, 0, 0.024, 0.52, 0.11);
  }
}
// Draw the front medallion and the spaced lettering on the wagon hatch.
function scriptBadge() {
  return picture(
    'badge',
    (c, w, h) => {
      c.fillStyle = '#20272a';
      c.fillRect(0, 0, w, h);
      c.beginPath();
      c.arc(128, 128, 121, 0, 2 * PI);
      c.strokeStyle = '#e3ecec';
      c.lineWidth = 12;
      c.stroke();
      c.beginPath();
      c.moveTo(40, 70);
      c.bezierCurveTo(85, 31, 175, 20, 180, 73);
      c.lineTo(180, 153);
      c.lineTo(183, 141);
      c.lineTo(224, 175);
      c.lineTo(178, 205);
      c.lineTo(178, 191);
      c.lineTo(82, 191);
      c.lineTo(60, 156);
      c.lineTo(105, 162);
      c.quadraticCurveTo(99, 123, 40, 70);
      c.fillStyle = '#c1ced1';
      c.fill();
      c.fillStyle = '#293137';
      c.beginPath();
      c.arc(147, 131, 15, 0, PI * 2);
      c.fill();
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.moveTo(68 + 26 * i, 45);
        c.lineTo(113 + 13 * i, 100);
        c.lineTo(82 + 26 * i, 41);
        c.fill();
      }
    },
    256,
    256,
  );
}
function script(g, tailgate = g) {
  const badge = disc(g, scriptBadge(), 0, 0.829, 2.333, 0.046, 0.015, 36);
  badge.rotation.x = 0.699;
  ring(g, bright, 0, 0.829, 2.337, 0.046, 0.003, true).rotation.x = -0.872;
  function lettering(text, f0, t0, w, h) {
    const m = picture(
      'car-' + text,
      (c, w, h) => {
        c.font = 'bold 92px Arial';
        c.textAlign = 'center';
        c.fillStyle = '#474e53';
        for (let j = 0; j < text.length; j++) c.fillText(text[j], ((j + 0.5) * w) / text.length, 102);
      },
      1024,
      128,
    );
    m.alphaTest = 0.5;
    patch(tailgate, m, 20, 3, (u, v) => faceY(-1, f0 + (0.5 - u) * w, t0 + (v - 0.5) * h, 0.008));
  }
  lettering('ŠKODA', 0, 0.893, 0.661, 0.062);
  lettering('SUPERB', 0.542, 0.629, 0.235, 0.034);
}
function front(g) {
  // Low octagonal grille. Fold each fin down the middle so light travels
  // along its polished edge as the viewer crosses the drive.
  const graphite = finish('graphite', '#485057', 0.57, 0.246);
  const grille = (f, t, o = 0.009) => {
    const w = linear(
      t,
      [0, 0.423, 0.064, 0.475, 0.163, 0.505, 0.732, 0.617, 0.829, 0.603, 0.965, 0.528, 1, 0.49],
    );
    return faceY(1, f * w, mix(0.55 + 0.006 * f * f, 0.796 - 0.022 * Math.exp(-sq(f / 0.32)), t), o);
  };
  patch(g, shadow, 40, 19, (u, t) => grille(2 * u - 1, t));
  for (const i of [0, 1]) {
    edge(g, graphite, (f) => grille(f, i, 0.014), 0.015, 36, -1, 1);
    edge(g, alloy, (f) => grille(f, i, 0.024), 0.007, 36, -1, 1);
  }
  for (const s of sides) {
    edge(g, graphite, (t) => grille(s, t, 0.014), 0.015, 24);
    edge(g, alloy, (t) => grille(s, t, 0.024), 0.007, 24);
    for (let i = 0; i < 10; i++) {
      const a = 0.031 + 0.0586 * i,
        lower = Math.max(0.039, (a - 0.412) * 4.37),
        upper = Math.min(0.966, 1.076 - (a - 0.47) * 1.246);
      const blade = (u, v) =>
        faceY(
          1,
          s * (a + (u - 0.5) * 0.032),
          mix(0.552, 0.793 - 0.023 * Math.exp(-sq(a / 0.172)), mix(lower, upper, v)),
          0.012 + 0.019 * (1 - Math.abs(2 * u - 1)),
        );
      patch(g, trim, 2, 9, blade);
      edge(g, graphite, (v) => blade(0.48, v), 0.0032, 10);
      edge(g, alloy, (v) => blade(0.463, v), 0.0014, 9);
    }
  }
  patch(g, shadow, 14, 5, (u, v) => faceY(1, (u - 0.5) * 0.251, 0.571 + v * 0.097, 0.035));
  // One uninterrupted bumper intake with a rising bright surround.
  const air = (f, t, o = 0.009) => {
    const a = Math.abs(f);
    const y0 = linear(a, [0, 0.304, 0.689, 0.307, 0.873, 0.314, 0.948, 0.333, 1, 0.4]);
    const y1 = linear(
      a,
      [0, 0.421, 0.67, 0.429, 0.744, 0.438, 0.796, 0.473, 0.864, 0.549, 0.982, 0.565, 1, 0.55],
    );
    return faceY(1, f * (0.884 + 0.048 * t), mix(y0, y1, t), o);
  };
  patch(g, shadow, 88, 9, (u, t) => air(2 * u - 1, t));
  for (let i = 0; i < 3; i++) edge(g, trim, (f) => air(f, 0.13 + 0.322 * i, 0.014), 0.005, 60, -0.935, 0.935);
  for (let i = -20; i <= 20; i++) {
    const a = i / 22.4;
    edge(g, trim, (t) => air(a + 0.012 * Math.sin(PI * 3 * t), t, 0.015), 0.0035, 10, 0.063, 0.95);
  }
  edge(g, alloy, (f) => air(f, 0, 0.016), 0.009, 66, -0.993, 0.993);
  edge(g, trim, (f) => face(1, f, 0.02, 0.006), 0.014, 54, -0.988, 0.988);
  edge(g, joint, (f) => face(1, f, 1, 0.002), 0.003, 42, -0.976, 0.976);
  const projector = finish('crystal', '#94afc0', 0.69, 0.135);
  for (const s of sides) {
    edge(g, alloy, (t) => air(s, t, 0.016), 0.009, 14);
    edge(g, bright, (u) => air(s * u, 1, 0.017), 0.006, 16, 0.838, 1);
    patch(g, dark, 5, 4, (u, t) => air(s * mix(0.824, 0.882, u), 0.47 + 0.47 * t, 0.022));
    edge(g, graphite, (t) => air(s * 0.883, t, 0.027), 0.008, 10, 0.16, 0.941);
    // Each swept light incorporates two angular projector modules and a
    // folded daytime strip. The outer tips wrap into the front wings.
    const eye = (u, v, o = 0.012) => {
      const f = mix(0.628 - 0.082 * v, 0.971 + 0.028 * v, u);
      const y = linear(
        u,
        [0, 0.692, 0.153, 0.693, 0.595, 0.707, 0.706, 0.678, 0.767, 0.656, 0.922, 0.714, 1, 0.789],
      );
      const top = linear(u, [0, 0.781, 0.694, 0.812, 0.874, 0.829, 1, 0.848]);
      return faceY(1, s * f, mix(y, top, v), o);
    };
    patch(g, dark, 38, 8, eye, [1, 1], s < 0);
    for (const i of [0, 1]) {
      edge(g, shadow, (u) => eye(u, i, 0.016), 0.005, 36);
      edge(g, dark, (t) => eye(i, t, 0.016), 0.004, 10);
    }
    for (const start of [0.051, 0.337]) {
      const cell = (u, v, o = 0.016) => eye(start + u * 0.247 + 0.018 * v, 0.26 + 0.576 * v, o);
      patch(g, graphite, 8, 4, cell);
      patch(g, projector, 6, 3, (u, v) => cell(0.053 + 0.882 * u, 0.135 + 0.718 * v, 0.02));
      patch(g, lowBeam, 4, 3, (u, v) => cell(0.15 + 0.723 * u + 0.065 * v, 0.212 + 0.579 * v, 0.024));
      edge(g, bright, (u) => cell(0.11 + 0.753 * u, 0.244 + Math.abs(0.42 - u) * 0.151, 0.026), 0.003, 9);
      edge(g, shadow, (u) => cell(u, 1, 0.021), 0.004, 11);
      edge(g, alloy, (t) => cell(0.949, t, 0.021), 0.0025, 8);
    }
    for (let j = 0; j < 7; j++) {
      const a = 0.607 + j * 0.041;
      edge(g, j % 2 ? graphite : alloy, (v) => eye(a + 0.049 * v, 0.206 + 0.604 * v, 0.019), 0.004, 7);
    }
    edge(
      g,
      strip,
      (u) => eye(u, linear(u, [0, 0.164, 0.616, 0.15, 0.754, 0.358, 0.909, 0.478, 1, 0.73]), 0.026),
      0.0063,
      34,
      0.006,
      0.985,
    );
    for (let i = 0; i < 4; i++)
      edge(g, strip, (v) => eye(0.717 + 0.045 * i + 0.023 * v, 0.114 + 0.152 * v, 0.024), 0.0031, 5);
    edge(g, alloy, (t) => eye(0.996, t, 0.017), 0.004, 6);
    // Curved polycarbonate ahead of the optics and the light signature.
    patch(
      g,
      cover,
      36,
      7,
      (u, v) => eye(u, v, 0.034 + 0.004 * Math.sin(PI * u) * Math.sin(PI * v)),
      [1, 1],
      s < 0,
    );
    for (const a of [0.051, 0.337])
      for (let i = 0; i < 5; i++) {
        edge(g, projector, (t) => eye(a + 0.061 + 0.029 * i, 0.335 + 0.206 * t, 0.025), 0.00089, 4);
      }
    for (const a of [0.452, 0.802]) ball(g, joint, ...faceY(1, a * s, 0.505, 0.003), 0.011, 0.011, 0.003);
  }
}
function back(g) {
  const wine = finish('burgundy', '#600c19', 0.26, 0.224);
  for (const s of sides) {
    // Narrow, split tail lamps turn around the full rear corner.
    const lens = (u, v, o = 0.013) => {
      const f = mix(0.562 - 0.087 * v, 0.998, u);
      const y = linear(u, [0, 0.882, 0.26, 0.868, 0.66, 0.799, 0.8, 0.83, 0.957, 0.873, 1, 0.91]);
      return faceY(-1, s * f, mix(y, 0.923 + 0.045 * u + 0.011 * Math.sin(u * PI), v), o);
    };
    patch(g, wine, 37, 8, lens, [1, 1], s > 0);
    patch(g, cover, 34, 6, (u, v) => lens(u, v, 0.034), [1, 1], s > 0);
    for (const i of [0, 1]) edge(g, dark, (u) => lens(u, i, 0.014), 0.0055, 39);
    patch(g, red, 31, 4, (u, t) => lens(0.155 + 0.842 * u, 0.079 + 0.354 * t, 0.016));
    edge(g, tail, (u) => lens(u, 0.849, 0.023), 0.008, 34);
    edge(g, tail, (u) => lens(u, 0.137, 0.021), 0.007, 32, 0.196, 0.99);
    edge(g, tail, (v) => lens(0.972 - 0.092 * Math.sin(v * PI), 0.138 + 0.709 * v, 0.021), 0.01, 12);
    edge(g, lamp, (u) => lens(u, 0.61, 0.019), 0.009, 22, 0.114, 0.765);
    edge(g, backUp, (u) => lens(u, 0.63, 0.023), 0.0082, 18, 0.174, 0.521);
    for (let j = 0; j < 8; j++)
      edge(g, tail, (v) => lens(0.372 + 0.064 * j + 0.033 * v, v, 0.023), 0.005, 7, 0.21, 0.458);
    const lineY = (t) => mix(0.558, 1.01, t);
    edge(
      g,
      joint,
      (v) =>
        faceY(
          -1,
          s * linear(v, [0, 0.711, 0.087, 0.742, 0.784, 0.765, 1, 0.759]),
          lineY(v),
          v > 0.595 ? 0.026 : 0.004,
        ),
      0.003,
      36,
    );
    edge(g, red, (u) => faceY(-1, s * u, 0.329 + 0.019 * u, 0.015), 0.013, 22, 0.591, 0.927);
    edge(g, tail, (u) => faceY(-1, s * u, 0.336 + 0.02 * u, 0.022), 0.004, 18, 0.598, 0.921);
  }
  edge(g, joint, (f) => faceY(-1, f, 0.558, 0.004), 0.0035, 36, -0.711, 0.711);
  edge(g, white, (f) => faceY(-1, f, 0.838, 0.004), 0.005, 38, -0.7, 0.7);
  patch(g, trim, 60, 8, (u, v) =>
    faceY(-1, u * 2 - 1, mix(low(-1, 2 * u - 1), 0.316 + 0.012 * sq(2 * u - 1), v), 0.007),
  );
  edge(g, alloy, (f) => faceY(-1, f, 0.306 + 0.014 * f * f, 0.017), 0.006, 42, -0.938, 0.938);
  for (const f of [-0.812, -0.376, 0.376, 0.812])
    ball(g, joint, ...faceY(-1, f, 0.48, 0.005), 0.011, 0.011, 0.003);
}

function wheel(g, s, front) {
  const z = axles[+front],
    x = (front ? spec.frontTrack : spec.rearTrack) * 0.5 * s;
  const hub = group(g, x, 0.331, z),
    w = group(hub, 0, 0, 0, s * 90);
  turn(
    w,
    rubber,
    0,
    0,
    0,
    [
      [0.207, -0.093],
      [0.241, -0.111],
      [0.297, -0.111],
      [0.322, -0.097],
      [0.332, -0.082],
      [0.332, 0.082],
      [0.322, 0.097],
      [0.299, 0.11],
      [0.277, 0.112],
      [0.234, 0.107],
      [0.209, 0.098],
      [0.194, 0.094],
      [0.194, -0.082],
      [0.207, -0.093],
    ],
    48,
  ).rotation.x = PI / 2;
  for (const z of [-0.061, -0.021, 0.021, 0.061]) ring(w, shadow, 0, 0, z, 0.332, 0.0033, true, 58);
  for (const s of [-1, 1])
    for (let j = 0; j < 68; j++) {
      const angle = (j * PI) / 34 + 0.04 * s,
        d = 0.017 * s;
      const seam = (a, r, t) => [r * Math.sin(a), r * Math.cos(a), s * t];
      rod(w, shadow, seam(angle, 0.313, 0.105), seam(angle + d, 0.329, 0.09), 0.00169, 0.0023, 4);
      rod(w, shadow, seam(angle + d, 0.329, 0.09), seam(angle + d * 2.6, 0.332, 0.059), 0.0023, 0.0019, 4);
    }
  ring(w, trim, 0, 0, 0.11, 0.271, 0.002, true, 46);
  ring(w, rubber, 0, 0, 0.111, 0.285, 0.002, true, 46);
  disc(w, dark, 0, 0, 0, 0.222, 0.153, 44).rotation.x = PI / 2;
  disc(w, trim, 0, 0, 0.079, 0.161, 0.014, 40).rotation.x = PI / 2;
  ring(w, alloy, 0, 0, 0.105, 0.23, 0.007, true, 52);
  ring(w, bright, 0, 0, 0.112, 0.224, 0.003, true, 52);
  box(hub, alloy, s * 0.089, 0.017, s * 0.144, 0.018, 0.116, 0.061, 0.009);
  // Diamond-cut aero wheel. Deep graphite inserts sit behind each pair of
  // polished blades. Neither the rim nor the tread is a billboard.
  const milled = finish('milled', '#cdd2d7', 0.47, 0.226);
  for (let i = 0; i < 5; i++) {
    const pair = group(w);
    pair.rotation.z = PI * 0.4 * i;
    const blade = (angle, rad, z) => [rad * Math.sin(angle), rad * Math.cos(angle), z];
    patch(pair, dark, 10, 5, (u, t) =>
      blade((u - 0.5) * mix(0.77, 1.055, t) + 0.052 * t, mix(0.068, 0.227, t), 0.102 + 0.007 * t),
    );
    for (const dir of sides) {
      const spoke = (u, t, o = 0) => {
        const k = linear(t, [0, 0.037, 0.31, 0.169, 0.71, 0.302, 1, 0.41]);
        const width = linear(t, [0, 0.565, 0.31, 0.242, 0.7, 0.161, 1, 0.179]);
        return blade(
          dir * (k + (u - 0.5) * width) + 0.047 * t,
          mix(0.039, 0.226, t),
          0.115 + 0.008 * Math.sin(t * PI) + o,
        );
      };
      patch(pair, milled, 4, 10, spoke);
      edge(pair, bright, (t) => spoke(0.952, t, 0.002), 0.0025, 10);
      edge(pair, trim, (t) => spoke(0.01, t, -0.005), 0.006, 9);
      patch(pair, alloy, 5, 3, (u, t) =>
        blade(dir * (0.298 + 0.169 * u) + 0.047, mix(0.194 + 0.02 * u, 0.226, t), 0.114),
      );
      edge(
        pair,
        trim,
        (t) => blade(0.051 + dir * (0.183 + 0.061 * t), mix(0.128, 0.208, t), 0.112),
        0.004,
        8,
      );
    }
    disc(pair, dark, 0, 0.041, 0.127, 0.009, 0.009, 12).rotation.x = PI / 2;
    disc(pair, trim, 0, 0.041, 0.131, 0.005, 0.006, 6).rotation.x = PI / 2;
  }
  disc(w, alloy, 0, 0, 0.109, 0.055, 0.029, 32).rotation.x = PI / 2;
  disc(w, dark, 0, 0, 0.128, 0.028, 0.009, 30).rotation.x = PI / 2;
  ring(w, bright, 0, 0, 0.133, 0.026, 0.002, true, 27);
  disc(w, scriptBadge(), 0, 0, 0.135, 0.023, 0.003, 30).rotation.x = PI / 2;
  batch(w);
  return { hub, w, s, front };
}
// The continuous flank is cut on these same contours for the inside
// moulding and the moving exterior. Z is measured forward from the car centre.
const trailing = (y) =>
  linear(
    y,
    [
      0.26, -0.676, 0.281, -0.728, 0.39, -0.824, 0.623, -0.985, 0.727, -1.063, 0.795, -1.137, 0.886, -1.171,
      1.008, -1.187, 1.371, -1.057,
    ],
  );
const central = (y) =>
  linear(y, [0.26, -0.114, 0.406, -0.105, 0.589, -0.104, 0.818, -0.132, 0.982, -0.144, 1.39, -0.215]);
const leading = (y) =>
  linear(
    y,
    [
      0.26, 1.002, 0.303, 1.019, 0.556, 1.044, 0.782, 1.06, 0.954, 1.047, 1.016, 0.944, 1.326, 0.238, 1.375,
      0.211,
    ],
  );
const headSeal = (z) =>
  linear(
    z,
    [
      -1.28, 1.335, -0.93, 1.361, -0.52, 1.386, -0.12, 1.376, 0.224, 1.34, 0.43, 1.266, 0.9, 1.047, 1.1,
      0.976,
    ],
  );
const stitch = finish('thread', '#878780', 0.05, 0.72),
  carpet = finish('boot mat', '#333636', 0.047, 0.909);
function doorTrim(fixed, g, s, frontDoor) {
  const first = frontDoor ? central : trailing,
    last = frontDoor ? leading : central;
  const panel = (u, v, o = -0.115) => {
    const y = mix(0.271, 0.943, v),
      z = mix(first(y) + 0.024, last(y) - 0.024, u);
    return sideY(s, z, y, o + 0.022 * Math.sin(v * PI));
  };
  patch(g, trim, 28, 21, panel, [1, 1], s < 0);
  for (const end of [0, 1]) {
    for (const f of [(v) => panel(end, v), (u) => panel(u, end)]) {
      const skin = (t, d) => {
        const p = f(t);
        const outer = sideY(s, p[2], p[1], -0.006);
        return blend(outer, p, d);
      };
      patch(g, white, 26, 3, skin);
      edge(g, rubber, (u) => skin(u, 0.58), 0.009, 25);
      edge(g, dark, (u) => skin(u, 1), 0.012, 25);
    }
    const contour = end ? last : first;
    const lip = (v) => {
      const y = mix(0.272, frontDoor && end ? 0.95 : 0.97, v),
        z = contour(y) + (end ? 0.012 : -0.012);
      return sideY(s, z, y, -0.074);
    };
    patch(fixed, white, 24, 3, (u, k) => {
      const a = lip(u);
      a[0] += s * (0.057 - k * 0.185);
      return a;
    });
    edge(fixed, rubber, lip, 0.011, 24);
    edge(
      fixed,
      trim,
      (v) => {
        const p = lip(v);
        p[0] -= s * 0.098;
        return p;
      },
      0.012,
      24,
    );
  }
  const span = frontDoor ? 0.969 : 0.744,
    zc = frontDoor ? 0.431 : -0.574;
  patch(g, dark, 23, 10, (u, v) => panel(0.05 + u * 0.88, 0.53 + v * 0.296, -0.143), [1, 1], s < 0);
  edge(g, alloy, (t) => panel(t, 0.844, -0.159), 0.005, 33, 0.083, 0.941);
  edge(g, stitch, (t) => panel(t, 0.602 - 0.08 * t, -0.152), 0.0014, 34, 0.083, 0.919);
  box(g, dark, s * 0.759, 0.64, zc, 0.134, 0.072, span * 0.791, 0.033, 3).rotation.x = 0.045;
  box(g, trim, s * 0.753, 0.672, zc, 0.118, 0.023, span * 0.75, 0.009, 3).rotation.x = 0.047;
  for (let i = 0; i < (frontDoor && s > 0 ? 4 : 1); i++) {
    const z = zc + 0.076 + Math.floor(i * 0.5) * 0.043;
    box(g, shadow, s * (0.727 + 0.042 * (i % 2)), 0.684, z, 0.031, 0.011, 0.036, 0.004);
    box(g, alloy, s * (0.727 + 0.042 * (i % 2)), 0.689, z - 0.011, 0.021, 0.004, 0.004, 0.001);
  }
  box(g, rubber, s * 0.768, 0.771, zc + 0.148, 0.029, 0.087, 0.198, 0.014);
  rod(g, alloy, [s * 0.744, 0.763, zc + 0.081], [s * 0.749, 0.789, zc + 0.211], 0.0145, 0.0118, 12);
  box(g, shadow, s * 0.802, 0.421, zc + 0.012, 0.066, 0.132, span * 0.647, 0.026, 2);
  box(g, trim, s * 0.765, 0.39, zc + 0.018, 0.025, 0.117, span * 0.68, 0.011, 3);
  const x = s * 0.775,
    z = zc + span * 0.351;
  disc(g, shadow, x, 0.474, z, 0.098, 0.019, 29).rotation.z = PI * 0.5;
  for (const r of [0.085, 0.092])
    ring(g, trim, x - s * 0.012, 0.474, z, r, 0.004, true, 30).rotation.y = PI / 2;
  for (let j = 0; j < 21; j++) {
    const t = (j * 2 * PI) / 21;
    rod(
      g,
      trim,
      [x - s * 0.01, 0.474 + 0.021 * Math.cos(t), z + 0.021 * Math.sin(t)],
      [x - s * 0.01, 0.474 + 0.08 * Math.cos(t), z + 0.08 * Math.sin(t)],
      0.0018,
    );
  }
  edge(g, shadow, (u) => panel(u, 0.993, -0.079), 0.016, 25);
}
function linedCabin(g) {
  const seat = finish('leather', '#544e48', 0.019, 0.588),
    weave = finish('seat fabric', '#5e5b55', 0.01, 0.92);
  const silver = finish('rim highlight', '#969a99', 0.51, 0.303);
  box(g, carpet, 0, 0.323, -0.116, 1.613, 0.061, 2.347, 0.029);
  box(g, dark, 0, 0.514, 0.898, 1.596, 0.423, 0.271, 0.075, 2);
  box(g, trim, 0, 0.793, 0.879, 1.581, 0.184, 0.454, 0.083, 3);
  box(g, dark, 0, 0.882, 0.87, 1.524, 0.083, 0.411, 0.04, 3);
  box(g, shadow, 0, 0.799, 0.631, 1.418, 0.06, 0.025, 0.011);
  box(g, silver, 0, 0.764, 0.618, 1.392, 0.009, 0.017, 0.004);
  for (const s of sides) {
    const x = s * 0.419;
    box(g, rubber, x, 0.364, 0.368, 0.521, 0.02, 0.536, 0.009);
    for (let n = 0; n < 6; n++) box(g, trim, x, 0.38, 0.42 + 0.019 * n, 0.366, 0.007, 0.006);
    box(g, dark, x, 0.41, 0.031, 0.557, 0.132, 0.423, 0.051, 2);
    box(g, seat, x, 0.508, 0.095, 0.568, 0.126, 0.562, 0.06, 3).rotation.x = 0.063;
    box(g, weave, x, 0.572, 0.11, 0.364, 0.052, 0.494, 0.024, 3).rotation.x = 0.06;
    for (const k of sides) {
      ball(g, seat, x + k * 0.219, 0.554, 0.061, 0.084, 0.085, 0.276, 18);
      edge(
        g,
        stitch,
        (t) => [
          x + k * (0.189 + 0.011 * Math.sin(t * PI)),
          0.594 + 0.032 * Math.sin(t * PI),
          0.076 + 0.229 * (2 * t - 1),
        ],
        0.00145,
        22,
      );
    }
    const chair = group(g, x, 0.827, -0.16);
    chair.rotation.x = -0.207;
    box(chair, seat, 0, 0, 0, 0.534, 0.602, 0.16, 0.073, 3);
    box(chair, weave, 0, 0.019, 0.082, 0.362, 0.471, 0.067, 0.032, 3);
    for (const k of sides) {
      ball(chair, seat, k * 0.217, -0.024, 0.071, 0.074, 0.276, 0.096, 18);
      rod(chair, stitch, [k * 0.179, -0.166, 0.114], [k * 0.173, 0.244, 0.114], 0.0016);
      rod(chair, alloy, [k * 0.076, 0.277, 0], [k * 0.076, 0.398, 0], 0.006);
    }
    box(chair, seat, 0, 0.399, 0.034, 0.331, 0.207, 0.158, 0.074, 3);
    for (let i = 0; i < 5; i++) box(chair, seat, 0, 0.011 + i * 0.035, 0.115, 0.294, 0.004, 0.004, 0.002);
    box(g, seat, x, 0.539, -0.817, 0.661, 0.135, 0.468, 0.062, 3);
    box(g, weave, x, 0.603, -0.815, 0.418, 0.051, 0.435, 0.024);
    box(g, seat, x, 0.835, -1.102, 0.69, 0.551, 0.196, 0.082, 3).rotation.x = -0.222;
    box(g, weave, x, 0.824, -1.007, 0.461, 0.376, 0.055, 0.022).rotation.x = -0.222;
    box(g, seat, x, 1.165, -1.169, 0.307, 0.176, 0.127, 0.056, 3);
    // Black glazing surround and narrow body-coloured centre post.
    const pillar = (t, z) => {
      const y = 0.32 + 1.031 * t;
      return [s * (0.816 - 0.159 * t ** 4), y, z];
    };
    for (const bound of [central, trailing, leading]) {
      edge(g, rubber, (t) => pillar(t, bound(0.32 + 1.031 * t)), bound === central ? 0.048 : 0.032, 24);
      edge(
        g,
        trim,
        (t) => {
          const p = pillar(t, bound(0.32 + 1.031 * t));
          p[0] -= 0.036 * s;
          return p;
        },
        0.033,
        24,
      );
    }
    box(g, white, s * 0.818, 0.251, 0.067, 0.179, 0.104, 1.976, 0.037, 3);
    box(g, rubber, s * 0.788, 0.307, 0.078, 0.11, 0.027, 1.877, 0.012);
    box(g, alloy, s * 0.839, 0.306, 0.38, 0.037, 0.008, 0.681, 0.003);
    for (const k of [-0.235, 0.018]) box(g, red, s * 0.129, 0.555, k, 0.034, 0.072, 0.054, 0.009);
    edge(
      g,
      dark,
      (t) => [s * (0.718 - 0.053 * (2 * t - 1) ** 2), headSeal(-1.35 + 1.706 * t) + 0.002, -1.35 + 1.706 * t],
      0.041,
      31,
    );
    // Rear quarter trim ends against the load lip.
    box(g, trim, s * 0.661, 0.755, -1.636, 0.16, 0.409, 1.002, 0.061, 3);
    box(g, carpet, s * 0.602, 0.65, -1.59, 0.195, 0.303, 0.909, 0.038, 3);
    box(g, rubber, s * 0.604, 0.871, -1.58, 0.121, 0.046, 0.993, 0.018, 2);
    box(g, trim, s * 0.748, 0.646, -1.16, 0.116, 0.681, 0.229, 0.048, 2);
    box(g, shadow, s * 0.657, 0.744, -2.14, 0.216, 0.423, 0.267, 0.068, 3);
  }
  box(g, seat, 0, 0.551, -0.813, 0.387, 0.124, 0.485, 0.053, 2);
  box(g, seat, 0, 0.812, -1.121, 0.267, 0.503, 0.171, 0.061, 2).rotation.x = -0.223;
  box(g, seat, 0, 1.086, -1.16, 0.274, 0.149, 0.153, 0.045, 2);
  box(g, dark, 0, 0.461, 0.185, 0.236, 0.227, 0.954, 0.046, 3);
  box(g, seat, 0, 0.619, -0.028, 0.213, 0.146, 0.34, 0.06, 3);
  for (const z of [0.206, 0.35]) {
    disc(g, rubber, 0, 0.58, z, 0.061, 0.043, 28);
    ring(g, silver, 0, 0.605, z, 0.062, 0.003);
  }
  const sw = group(g, 0.414, 0.914, 0.469);
  sw.rotation.x = 0.377;
  ring(sw, dark, 0, 0, 0, 0.17, 0.023, true, 38);
  box(sw, trim, 0, 0, 0, 0.136, 0.092, 0.057, 0.024, 2);
  for (const a of [-0.192, PI + 0.192, -PI / 2])
    rod(sw, dark, [0, 0, 0], [0.164 * Math.cos(a), 0.164 * Math.sin(a), 0], 0.028, 0.015);
  disc(sw, scriptBadge(), 0, 0, -0.031, 0.025, 0.008, 24).rotation.x = PI / 2;
  box(g, trim, 0, 0.951, 0.703, 0.369, 0.211, 0.041, 0.018);
  box(g, lamp, 0, 0.953, 0.683, 0.348, 0.193, 0.018, 0.006);
  box(g, dark, 0.413, 0.934, 0.686, 0.348, 0.128, 0.097, 0.038);
  box(g, lamp, 0.413, 0.931, 0.637, 0.319, 0.108, 0.024, 0.012);
  for (let j = 0; j < 3; j++) {
    disc(g, silver, (j - 1) * 0.063, 0.718, 0.622, 0.022, 0.037, 18).rotation.x = PI / 2;
    disc(g, dark, (j - 1) * 0.063, 0.718, 0.597, 0.018, 0.021, 18).rotation.x = PI / 2;
  }
  rod(g, trim, [0, 1.378, 0.347], [0, 1.228, 0.407], 0.017);
  box(g, dark, 0, 1.242, 0.422, 0.264, 0.076, 0.048, 0.022, 2);
  patch(g, trim, 20, 20, (u, v) => {
    const p = roof(u * 2 - 1, v);
    p[1] -= 0.028;
    return p;
  });
}
const gateSide = (y) => linear(y, [0.558, 0.711, 0.597, 0.742, 0.912, 0.765, 1.015, 0.759, 1.045, 0.828]);
const hatchPoint = (f, y, depth = 0) => {
  const p = faceY(-1, f * gateSide(y), y);
  p[2] += depth;
  return p;
};
function bootTrim(g, lid) {
  box(g, carpet, 0, 0.517, -1.707, 1.198, 0.096, 1.219, 0.037, 3);
  box(g, carpet, 0, 0.565, -1.824, 0.996, 0.018, 0.887, 0.008);
  box(g, rubber, 0, 0.54, -2.262, 1.358, 0.057, 0.142, 0.023);
  box(g, alloy, 0, 0.571, -2.265, 0.877, 0.008, 0.072, 0.003);
  box(g, dark, 0, 0.578, -2.242, 0.077, 0.022, 0.042, 0.007);
  box(g, dark, 0, 0.576, -2.106, 0.151, 0.006, 0.052, 0.003);
  for (const s of sides) {
    const p = (t) => hatchPoint(s * (1 + 0.012), mix(0.56, 1.027, t), 0.079);
    edge(g, rubber, p, 0.026, 22);
    patch(g, trim, 23, 4, (t, d) => blend(p(t), [s * 0.585, mix(0.544, 0.94, t), -2.009], d));
    patch(g, white, 23, 2, (t, d) => blend(p(t), hatchPoint(s * 1.004, mix(0.56, 1.017, t)), d));
    edge(g, rubber, (t) => windshield(-1, s * 0.992, t, -0.028), 0.026, 18);
    edge(g, trim, (t) => windshield(-1, s * 0.991, t, -0.081), 0.042, 18);
    for (const z of [-2.121, -1.34]) ring(g, alloy, s * 0.487, 0.597, z, 0.021, 0.004, true);
    edge(lid, trim, (t) => windshield(-1, s * 0.954, t, -0.042), 0.028, 20);
    const outer = (t) => hatchPoint(s * 0.99, mix(0.564, 1.02, t), 0.075);
    edge(lid, shadow, outer, 0.018, 22);
    patch(lid, white, 22, 3, (u, v) => blend(outer(u), hatchPoint(s, mix(0.561, 1.019, u)), v));
  }
  patch(lid, dark, 24, 16, (u, v) => hatchPoint(1.954 * (u - 0.5), mix(0.566, 1.02, v), 0.078));
  patch(lid, white, 28, 2, (u, v) => hatchPoint(2 * u - 1, 0.561, 0.078 * v));
  edge(lid, trim, (t) => hatchPoint(2 * t - 1, 0.576, 0.081), 0.023, 28);
  edge(lid, trim, (t) => hatchPoint(2 * t - 1, 1.012, 0.067), 0.034, 29);
  box(lid, shadow, 0, 0.578, -2.282, 0.08, 0.04, 0.05, 0.009);
  for (const s of sides) box(lid, trim, s * 0.28, 0.631, -2.251, 0.138, 0.047, 0.036, 0.014);
}
function openingBody(chassis, rig) {
  const root = group(chassis),
    fixed = group(root);
  const panels = new Map(sides.map((s) => [s, group()]));
  panels.tail = group();
  const leaves = new Map();
  for (const item of rig.all) {
    const { id, hinge, s, angle } = item.spec,
      pivot = group(root, hinge.x, hinge.y, hinge.z);
    const skin = group(pivot, -hinge.x, -hinge.y, -hinge.z);
    pivot.userData.openId = id;
    leaves.set(id, skin);
    rig.attach(id, (t) => {
      if (id === 'boot') pivot.rotation.x = (t * angle * PI) / 180;
      else pivot.rotation.y = (-s * t * angle * PI) / 180;
    });
  }
  const lid = (panels.lid = leaves.get('boot'));
  body(fixed, panels);
  cabin(fixed, panels);
  front(fixed);
  back(panels.tail);
  plates(fixed, lid);
  script(fixed, lid);
  linedCabin(fixed);
  bootTrim(fixed, lid);
  for (const [id, g] of leaves) {
    if (id !== 'boot') {
      const spec = rig.get(id).spec;
      doorTrim(fixed, g, spec.s, spec.front);
    }
    batch(g);
  }
  batch(fixed);
  for (const s of sides) {
    const f = leaves.get(s > 0 ? 'driver' : 'passenger'),
      r = leaves.get(s > 0 ? 'rearLeft' : 'rearRight');
    partition(
      panels.get(s),
      [fixed, f, r],
      [
        (x, y) => y - 0.265,
        (x, y, z) => z - trailing(y),
        (x, y, z) => leading(y) - z,
        (x, y, z) => headSeal(z) - y,
      ],
      (x, y, z) => z - central(y),
    );
  }
  partition(
    panels.tail,
    [fixed, lid],
    [(x, y) => y - 0.558, (x, y) => gateSide(y) * sideY(1, rear, y)[0] - Math.abs(x)],
  );
  return root;
}
export function car(root, app, cfg) {
  const chassis = group(root, spec.x, grade + 0.009, spec.z),
    g = group(chassis);
  body(g);
  cabin(g);
  interior(g);
  front(g);
  back(g);
  plates(g);
  script(g);
  batch(g);
  const wheels = sides.flatMap((s) => [true, false].map((front) => wheel(chassis, s, front)));
  const motion = parkingMotion(cfg.park, cfg.headlamps, app.dark);
  const { carPose, carLight } = app.shared;
  let active = false,
    style = cfg;
  // Soft scatter close to each lens. The actual road and façade lighting
  // is evaluated per fragment in world space, including on vertical surfaces.
  const scatter = tex(
    canvas(128, 128, (c, w, h) => {
      const fade = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      for (const [x, a] of [
        [0, 1],
        [0.08, 0.88],
        [0.22, 0.29],
        [0.43, 0.094],
        [0.74, 0.021],
        [1, 0],
      ])
        fade.addColorStop(x, 'rgba(255,255,255,' + a + ')');
      c.fillStyle = fade;
      c.fillRect(0, 0, w, h);
    }),
    false,
  );
  const glints = [];
  for (const s of sides)
    for (const end of [1, -1]) {
      const bulb = new T.SpriteMaterial({
        map: scatter,
        transparent: true,
        color: end === 1 ? '#e1f4ff' : '#ff2415',
        blending: T.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const p = new T.Sprite(bulb);
      const [x, y, z] = faceY(end, s * (end === 1 ? 0.71 : 0.782), end === 1 ? 0.744 : 0.892, 0.045);
      p.position.set(x, y, z);
      p.renderOrder = 5;
      p.scale.set(end === 1 ? 0.74 : 0.55, end === 1 ? 0.68 : 0.49, 1);
      chassis.add(p);
      glints.push({ end, p });
    }
  function apply() {
    const a = motion.pose;
    if (
      chassis.visible !== a.visible ||
      chassis.position.x !== a.x ||
      chassis.position.z !== a.z ||
      g.rotation.x !== a.dip ||
      chassis.rotation.y !== a.heading
    ) {
      app.vehicleMoved();
      app.renderer.shadowMap.needsUpdate = true;
    }
    chassis.visible = a.visible;
    chassis.userData.distance = a.distance;
    chassis.position.set(a.x, grade + 0.009 + 0.004 * clamp((a.distance - 0.82) / 3.2, 0, 1), a.z);
    chassis.rotation.y = a.heading;
    g.rotation.x = a.dip;
    for (const { hub, w, s, front } of wheels) {
      hub.rotation.y = front ? a.wheelAngle(s) : 0;
      w.rotation.z = s * a.roll;
    }
    lowBeam.emissiveIntensity = a.head * 12.7;
    strip.emissiveIntensity = 0.08 + a.running * 4.68;
    tail.emissiveIntensity = 0.04 + a.red * 2.7 + a.brake * 3.35;
    stop.emissiveIntensity = a.brake * 6.8;
    backUp.emissiveIntensity = a.reverse * 4.2;
    carPose.value.set(a.x, a.z, Math.sin(a.heading), Math.cos(a.heading));
    // The projected light can still reach the bay after the car has left
    // the frame. Let the beam recede across the last stretch of road.
    if (a.visible)
      carLight.value
        .set(a.head, a.red * 0.53 + a.brake * 0.85, a.reverse)
        .multiplyScalar(1 - T.MathUtils.smoothstep(a.distance, travel - 1.82, travel));
    else carLight.value.set(0, 0, 0);
  }
  function settle() {
    motion.reset();
    active = false;
    apply();
  }
  let access = null;
  function configure(c, animate = false, rig = null) {
    if ((access?.rig || null) !== rig) {
      if (access) discard(access.parts);
      access = rig ? { rig, parts: openingBody(chassis, rig) } : null;
      g.visible = !rig;
      app.renderer.shadowMap.needsUpdate = true;
    }
    style = c;
    motion.choose(c.park, c.headlamps, app.dark, animate, !!app.shared.cutaway.value);
    active = animate;
    apply();
  }
  function tick(dt) {
    if (!active) return false;
    while (dt > 0.018) {
      active = motion.tick(0.016);
      dt -= 0.016;
    }
    active = motion.tick(Math.max(0.001, dt));
    apply();
    return true;
  }
  function face(camera) {
    if (!chassis.visible) return;
    const { x, z, heading, head, red, brake } = motion.pose;
    const dx = camera.position.x - x,
      dz = camera.position.z - z;
    const angle = (Math.sin(heading) * dx + Math.cos(heading) * dz) / Math.max(1, Math.hypot(dx, dz));
    const night = 1 - 0.63 * app.shared.daylight.value;
    for (const { end, p } of glints) {
      p.material.opacity =
        Math.pow(clamp((end * angle - 0.16) / 0.84, 0, 1), 1.4) *
        night *
        (end === 1 ? head * 1.42 : red * 0.55 + brake * 0.63);
      p.visible = p.material.opacity > 0.001;
    }
  }
  apply();
  app.driveway(chassis);
  return {
    configure,
    tick,
    face,
    settle,
    chassis,
    wheels,
    refresh: () => configure(style, active, access?.rig || null),
    get pose() {
      return motion.pose;
    },
    get moving() {
      return active;
    },
  };
}
