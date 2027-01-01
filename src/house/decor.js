import { objectAt } from '../furniture/objects.js';
import { rails, panelWidth, singlePanel, fabricAt } from './drapes.js';
import { stitched } from '../furniture/textiles.js';
import * as T from 'three';
import {
  M,
  material,
  ceramic,
  glow,
  wood,
  cloth,
  picture,
  rng,
  canvas,
  tex,
} from '../rendering/materials.js';
import {
  V,
  mesh,
  memo,
  group,
  plane,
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
} from '../rendering/geometry.js';
import { PI, clamp, windows, glazing } from './site.js';
import { blindBottom, blindOffset } from '../planner/sightlines.js';
import { palette } from '../planner/design.js';

const leafNames = ['#455c35', '#456543', '#61783d', '#709245', '#375636', '#527441'];
function venation(broad) {
  return memo('leafskin' + broad, () =>
    tex(
      canvas(384, 192, (c, w, h) => {
        const random = rng(7310),
          pigment = c.createLinearGradient(0, 0, w, h * 0.4);
        pigment.addColorStop(0, '#939663');
        pigment.addColorStop(0.31, '#dee1ae');
        pigment.addColorStop(0.72, '#eedfc1');
        pigment.addColorStop(1, '#c7c889');
        c.fillStyle = pigment;
        c.fillRect(0, 0, w, h);
        for (const s of [-1, 1]) {
          const grad = c.createLinearGradient(0, 96, 0, 96 + s * 96);
          grad.addColorStop(0, '#1c362356');
          grad.addColorStop(0.22, '#ac994809');
          grad.addColorStop(0.91, '#5b742b04');
          grad.addColorStop(1, '#61593440');
          c.fillStyle = grad;
          c.fillRect(0, 96, w, s * 96);
          for (let j = 0; j < 20; j++) {
            const x = (j - 1) * 21 + 8 * random(),
              end = x + 36 + random() * 54;
            c.lineWidth = 0.85 + random() * 0.82;
            c.strokeStyle = '#65704562';
            c.beginPath();
            c.moveTo(x, 96);
            c.bezierCurveTo(x + 36, 96 + 22 * s, end - 22, 96 + 69 * s, end, 96 + 100 * s);
            c.stroke();
            c.lineWidth = 1.42;
            c.strokeStyle = '#fffab685';
            c.beginPath();
            c.moveTo(x + 1.5, 96);
            c.bezierCurveTo(x + 38, 96 + 22 * s, end - 20, 96 + 69 * s, end + 1.3, 96 + 100 * s);
            c.stroke();
          }
        }
        for (let i = 0; i < 12200; i++) {
          c.fillStyle = random() > 0.36 ? '#feffcd21' : '#385d2b25';
          c.fillRect(random() * w, random() * h, random() * (broad ? 3 : 12), random() * 1.7);
        }
        c.fillStyle = '#ffedadba';
        c.beginPath();
        c.moveTo(0, 93);
        c.lineTo(w, 95.3);
        c.lineTo(w, 96.7);
        c.lineTo(0, 99);
        c.fill();
      }),
      false,
    ),
  );
}
function leafMesh(rounded, index) {
  return memo('leaf' + rounded + index, () => {
    const v = [],
      idx = [],
      uv = [],
      n = rounded ? 9 : 8,
      m = 4,
      alpha = index * 1.72;
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        hump = Math.max(0.007, Math.sin(t * PI)),
        s = Math.pow(hump, rounded ? 0.726 : 0.91);
      const side = s * (rounded ? 0.324 + 0.036 * Math.cos(alpha) : 0.11) * (0.84 + 0.23 * t);
      const up =
        (0.164 + 0.074 * Math.cos(alpha)) * s + 0.12 * t - (0.26 + 0.26 * Math.sin(alpha * 0.76)) * t * t;
      for (let j = 0; j <= m; j++) {
        const q = (2 * j) / m - 1,
          span = q * side * (1 + 0.056 * Math.cos(t * 16 + alpha + q));
        const curl = (0.052 * Math.pow(Math.abs(q), 0.58) + 0.02 * q * q * Math.sin(t * 13 + alpha)) * s;
        v.push(
          t,
          up + curl + q * s * (t - 0.38) * 0.116 * Math.sin(alpha),
          span + 0.064 * Math.cos(t * 4 + alpha) * t,
        );
        uv.push(t, j / m);
        if (i < n && j < m) {
          const a = i * (m + 1) + j,
            b = a + (m + 1);
          idx.push(a, a + 1, b, b, a + 1, b + 1);
        }
      }
    }
    const geo = new T.BufferGeometry();
    geo.setIndex(idx);
    geo.setAttribute('position', new T.Float32BufferAttribute(v, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    return geo;
  });
}
export function leaf(g, x, y, z, len, a, bend, index = 0, broad = true, tint = null) {
  const c = tint || leafNames[index % leafNames.length];
  const m = material('leaf' + c + broad, {
    map: venation(broad),
    color: c,
    side: T.DoubleSide,
    roughness: 0.48,
  });
  m.userData.custom = 'indoorLeaf';
  const o = mesh(g, leafMesh(broad, index % 4), m, x, y, z);
  o.scale.setScalar(len);
  o.rotation.order = 'YZX';
  o.rotation.y = a;
  o.rotation.z = bend;
  o.rotation.x = Math.sin(a * 7) * 0.53;
  return o;
}
export function planter(g, x, y, z, r, h, mode = 'clay', tint = null) {
  let m =
    tint ||
    { clay: '#d2bba1', basket: '#b28758', black: '#393634', pale: '#ede8dc', terra: '#bd7351' }[mode] ||
    '#e4ddd1';
  const p = group(g, x, y, z);
  const clay = mode === 'terra' || mode === 'clay' || mode === 'basket';
  const ceramicPot = clay
    ? material('earth' + m, {
        color: m,
        roughness: 0.852,
        bumpMap: cloth('#fff', true).map,
        bumpScale: 0.0011,
      })
    : ceramic(m);
  turn(
    p,
    ceramicPot,
    0,
    0,
    0,
    [
      [0, 0],
      [r * 0.71, 0],
      [r * 0.76, 0.05 * h],
      [r, 0.905 * h],
      [r, 0.98 * h],
      [r * 0.97, h],
      [r * 0.915, h],
      [r * 0.895, h * 0.98],
      [r * 0.83, h * 0.7],
      [0, h * 0.67],
    ],
    33,
  );
  if (mode === 'basket') {
    const reed = material('reed', { color: '#b38b5d', map: M.ash.map, roughness: 0.77 });
    const rows = Math.max(9, Math.ceil(h / 0.0152)),
      spokes = 48;
    const radius = (t) => r * (0.755 + 0.252 * t);
    for (let i = 0; i < rows; i++) {
      const v = (i + 0.5) / rows;
      const pts = Array.from({ length: spokes }, (_, j) => {
        const a = (j * PI * 2) / spokes,
          rad = radius(v) + 0.005 + 0.0042 * Math.cos((i + j) * PI);
        return [Math.sin(a) * rad, v * h, Math.cos(a) * rad];
      });
      curve(p, i % 4 ? reed : '#a98052', pts, 0.0068, spokes * 2, 5, true);
    }
    for (let i = 0; i < spokes; i++) {
      const a = (i * PI * 2) / spokes;
      const rib = (v) => [Math.sin(a) * (radius(v) + 0.005), h * v, Math.cos(a) * (radius(v) + 0.005)];
      rod(p, '#c7a375', rib(0.007), rib(0.993), 0.0035, 0.0035, 5);
    }
  } else if (clay) {
    for (const t of [0.884, 0.955]) ring(p, ceramicPot, 0, h * t, 0, r * 0.986, r * 0.028);
  }
  const soil = material('pot soil', {
    color: '#4e372b',
    map: cloth('#fff', true).map,
    bumpMap: cloth('#fff', true).map,
    bumpScale: 0.006,
  });
  disc(p, soil, 0, h * 0.898, 0, r * 0.931, 0.012);
  const scatter = rng(683);
  for (let i = 0; i < 24; i++) {
    const a = 2.4 * i,
      d = Math.sqrt(scatter()) * r * 0.83,
      q = 0.008 * r + 0.029 * r * scatter();
    ball(
      p,
      i % 4 ? '#3e2e22' : '#88725b',
      d * Math.cos(a),
      0.9 * h + 0.006,
      d * Math.sin(a),
      q * 1.5,
      q * 0.71,
      q,
      5,
    );
  }
  ring(p, ceramicPot, 0, h * 0.983, 0, r * 0.975, r * 0.035);
  shade(p, 0, 0, r * 2.94, r * 2.94, 0.00186, 0.46);
  shade(p, 0, 0, r * 2.016, r * 2.016, 0.002, 0.565);
  return p;
}
// The forked stems carry alternate leaves on short, flexible petioles.
// Upper leaves open towards the light while lower leaves hang outwards.
function fig(p, h, potH, r) {
  const bark = '#66523a',
    young = '#778149',
    stem = '#6c773a',
    a = 2.39996;
  const leafTints = ['#3c6437', '#4c763d', '#477338', '#45683d', '#5f8244', '#35623c', '#4f8344'];
  const branch = (start, finish, angle, levels, thick) => {
    const point = (t) => {
      const bow = Math.sin(t * PI) * h * 0.023;
      return start.map(
        (n, j) => n + (finish[j] - n) * t + [Math.cos(angle) * bow, 0, Math.sin(angle) * bow][j],
      );
    };
    const pieces = Array.from({ length: levels + 1 }, (_, i) => point(i / levels));
    for (let i = 1; i <= levels; i++) {
      const t = i / levels,
        base = pieces[i],
        top = i === levels;
      const size = (1 - 0.724 * t) * thick * h;
      rod(p, t < 0.67 ? bark : stem, pieces[i - 1], base, size + (thick * h * 0.73) / levels, size, 8);
      if (t < 0.253 && levels > 6) continue;
      const turn = angle + i * a + 0.32 * (r() - 0.5),
        s = Math.sin(turn),
        c = Math.cos(turn);
      const l = h * (0.018 + r() * 0.029);
      const tip = [base[0] + c * l, base[1] + h * (0.012 + r() * 0.014), base[2] - s * l];
      rod(p, stem, base, tip, h * 0.00181, h * 0.0011, 6);
      const length = h * (top ? 0.098 : 0.144 + r() * 0.047) * (0.968 - (thick < 0.007 ? 0.16 : 0));
      const tilt = (top ? 1.126 : 0.68 * t - 0.19) + 0.43 * (r() - 0.5);
      const tint = top ? '#83a34a' : leafTints[(r() * leafTints.length) | 0];
      const b = leaf(p, ...tip, length, turn, tilt, i % 4, true, tint);
      b.scale.z *= 1.067 + 0.28 * r();
      b.rotation.x *= 0.76;
      if (top) {
        const q = [base[0] + s * h * 0.01, base[1] + 0.053 * h, base[2] + c * h * 0.012];
        rod(p, young, base, q, h * 0.0037, 0.0001, 6);
      }
    }
    return point;
  };
  const main = branch([-0.011, potH - 0.026, 0.006], [0.019 * h, 0.889 * h, -0.021 * h], 1.28, 13, 0.0126);
  for (let i = 0; i < 5; i++) {
    const t = 0.142 + 0.126 * i,
      f = i * a + 1.3;
    const dest = [Math.cos(f) * 0.109 * h, h * (0.531 + 0.081 * i), Math.sin(f) * h * 0.081];
    const b = branch(main(t), dest, f, 6 + (i % 3), 0.0062);
    if (i === 2 || i === 0)
      branch(b(0.5), [dest[0] * 0.37, dest[1] + h * 0.078, dest[2] + h * 0.073], f + 0.85, 4, 0.0048);
  }
  return p;
}
function palmPlant(p, h, potH, random) {
  for (let i = 0; i < 11; i++) {
    const turn = i * 2.39996,
      len = h * (0.258 + 0.052 * random() - 0.0098 * i),
      rise = h * (0.2 + i * 0.032);
    const origin = group(p, 0, potH - 0.027, 0, (turn * 180) / PI);
    const point = (t) => [
      len * (0.175 + 0.4 * t + 0.45 * t * t),
      rise * t * 1.09 + h * 0.209 * Math.sin(PI * t),
      0.013 * Math.sin(6 * t + i),
    ];
    const stem = '#758045';
    for (let j = 1; j <= 15; j++) {
      const t = j / 15,
        tip = point(t);
      rod(origin, stem, point(t - 1 / 15), tip, h * (0.0047 - 0.00385 * t), h * (0.0044 - 0.00383 * t), 6);
      if (j < 5) continue;
      for (const s of [-1, 1]) {
        const v = leaf(
          origin,
          ...tip,
          h * (0.196 - 0.106 * t * t) * (0.86 + 0.27 * random()),
          s * (1.17 - 0.78 * t),
          0.26 - 0.47 * t,
          j % 4,
          false,
        );
        v.scale.z *= 0.74;
        v.scale.y *= 0.54;
        v.rotation.x *= 0.57;
      }
    }
  }
  return p;
}
export function plant(g, x, y, z, h = 1.35, mode = 'basket', shape = 'ficus', seed = 105) {
  const p = group(g, x, y, z),
    rand = rng(seed);
  const a = shape === 'palm',
    mini = h < 0.65;
  const r = h * (mini ? 0.242 : 0.132),
    potH = mini ? h * 0.35 : h * 0.226;
  planter(p, 0, 0, 0, r, potH, mode);
  if (!mini) return a ? palmPlant(p, h, potH, rand) : fig(p, h, potH, rand);
  const stems = 8;
  for (let i = 0; i < stems; i++) {
    const angle = i * 2.399 + rand() * 0.21;
    const sy = h * (0.59 + rand() * 0.22);
    const length = h * (0.135 + rand() * 0.04);
    const cx = Math.cos(angle) * length,
      cz = Math.sin(angle) * length;
    const start = [cx * 0.2, potH * 0.85, cz * 0.2],
      end = [cx, sy, cz];
    rod(p, '#557144', start, end, 0.003, h * 0.0028, 7);
    const count = a ? 19 : 6;
    for (let j = 0; j < count; j++) {
      const t = a ? 0.968 + rand() * 0.03 : 0.47 + rand() * 0.53;
      const bx = start[0] + (end[0] - start[0]) * t,
        bz = start[2] + (end[2] - start[2]) * t,
        by = start[1] + (end[1] - start[1]) * t;
      const ang = j * 2.4 + i * 0.84,
        extent = h * (0.19 + rand() * 0.18);
      leaf(p, bx, by, bz, extent, ang, a ? 0.1 + rand() * 1.34 : 0.23 + rand() * 0.89, ~~(rand() * 6), !a);
    }
  }
  return p;
}
export function bouquet(g, x, y, z, h = 0.43, flower = true) {
  const p = group(g, x, y, z);
  p.scale.setScalar(h / 0.43);
  const rand = rng(689),
    v = ceramic(flower ? '#dce4dc' : '#c6ac8b');
  // A soft fluted porcelain body with a rolled lip. Make the ribs a
  // continuous surface so their profile follows the shoulder of the vase.
  const profile = [
    [0.001, 0],
    [0.063, 0],
    [0.069, 0.003],
    [0.072, 0.009],
    [0.078, 0.014],
    [0.087, 0.031],
    [0.091, 0.066],
    [0.09, 0.091],
    [0.082, 0.115],
    [0.071, 0.13],
    [0.05, 0.146],
    [0.041, 0.156],
    [0.039, 0.176],
    [0.04, 0.186],
    [0.041, 0.189],
    [0.039, 0.191],
    [0.036, 0.19],
    [0.036, 0.175],
    [0.034, 0.137],
    [0, 0.1],
  ];
  patch(p, v, 124, profile.length - 1, (u, t) => {
    const a = PI * 2 * u,
      [rad, y] = profile[Math.round(t * (profile.length - 1))];
    const groove = 0.5 + 0.5 * Math.cos(a * 31);
    const r = rad + 0.0028 * groove * groove * clamp(y / 0.021, 0, 1) * clamp((0.157 - y) / 0.046, 0, 1);
    return [Math.sin(a) * r, y, Math.cos(a) * r];
  });
  ring(p, v, 0, 0.189, 0, 0.038, 0.0022, false, 43);
  for (let i = 0; i < (flower ? 13 : 18); i++) {
    const a = i * 2.399,
      r = Math.sqrt(i / 14) * 0.145;
    const X = Math.cos(a) * r,
      Z = Math.sin(a) * r,
      Y = 0.427 - r * 0.58 + rand() * 0.044;
    const base = V(X * 0.11, 0.184, Z * 0.11),
      end = V(X, Y - 0.009, Z),
      mid = base.clone().lerp(end, 0.5);
    mid.x += 0.018 * Math.cos(a * 3);
    mid.z += 0.021 * Math.sin(a * 3);
    const stem = new T.QuadraticBezierCurve3(base, mid, end);
    curve(
      p,
      flower ? '#638043' : '#976b42',
      stem.getPoints(6).map((q) => q.toArray()),
      0.0029,
      8,
      5,
    );
    if (flower) {
      for (let j = 0; j < 3; j++) {
        const point = stem.getPoint(0.051 + rand() * 0.51);
        leaf(
          p,
          point.x,
          point.y,
          point.z,
          0.089 + rand() * 0.101,
          -a + (j - 1) * 0.86,
          0.24 + rand() * 0.914,
          ~~(rand() * 6),
          false,
        );
      }
      const b = group(p, X, Y - 0.026, Z);
      b.rotation.set(Z * 5.7, a, -X * 5.7);
      const colour = ['#ee8659', '#dc4c26', '#ed9566', '#c4442e', '#e6764b'][i % 5];
      const m = material('petal' + colour, {
        color: colour,
        side: T.DoubleSide,
        roughness: 0.58,
        emissive: colour,
        emissiveIntensity: 0.041,
      });
      const size = 0.87 + 0.23 * rand(),
        spread = 0.76 + 0.54 * rand();
      for (let j = 0; j < 6; j++) {
        const angle = (j * PI) / 3 + 0.133 * rand(),
          large = j % 2 === 0;
        const open = (large ? 0.029 : 0.019) * spread;
        const tall = (large ? 0.049 : 0.058) * size * (1 + 0.085 * rand());
        const { geometry } = patch(b, m, 6, 6, (u, v) => {
          const a = u * 2 - 1;
          const t = angle + a * (large ? 0.95 : 1.04) * (0.758 + 0.264 * Math.sin(PI * v));
          const R =
            0.004 +
            0.012 * Math.sin(PI * v) +
            open * Math.sqrt(v) +
            0.003 * a * a * v +
            0.002 * Math.cos(u * 7 + j) * v;
          return [
            Math.sin(t) * R,
            (tall - 0.009 * a * a) * v + 0.0016 * Math.sin(u * 11 + j) * v ** 4,
            Math.cos(t) * R,
          ];
        });
        stitched(geometry, 6, 6, (u, v) => 0.58 + 0.58 * v + 0.072 * Math.cos(u * 7 + 1));
      }
      ball(b, '#ffc251', 0, 0.015, 0, 0.009, 0.009, 0.009, 9);
      for (let j = 0; j < 5; j++) {
        const t = j * 2.4;
        rod(b, '#713c22', [0, 0.012, 0], [0.008 * Math.cos(t), 0.039, 0.008 * Math.sin(t)], 0.001, 0.0018, 4);
      }
    } else {
      const k = ball(p, i % 3 ? '#d4b989' : '#bc9156', X, Y, Z, 0.013, 0.075, 0.014, 7);
      k.quaternion.setFromUnitVectors(V(0, 1, 0), V(X, Y - 0.17, Z).normalize());
    }
  }
  shade(p, 0, 0, 0.246, 0.253, 0.001, 0.528);
  shade(p, 0, 0, 0.182, 0.172, 0.00054, 0.716);
}
export function votive(g, x, y, z, s = 1) {
  const p = group(g, x, y, z);
  p.scale.setScalar(s);
  p.userData.socket = 28;
  p.userData.lights = [{ at: V(0, 0.093, 0), power: s * s, socket: 28 }];
  // Pressed amber glass, a recessed pool of wax and a smaller bright
  // flame inside the warm outer flame. Raised ribs catch the windows.
  const glass = material('amber', {
    color: '#ad531c',
    roughness: 0.184,
    metalness: 0.22,
    emissive: '#ff851a',
    emissiveIntensity: 0.213,
  });
  glass.userData.custom = 'amber';
  const face = material('amber edge', { color: '#944111', roughness: 0.153, metalness: 0.26 });
  const profile = [
    [0, 0],
    [0.034, 0],
    [0.04, 0.005],
    [0.045, 0.014],
    [0.048, 0.043],
    [0.046, 0.078],
    [0.041, 0.088],
    [0.036, 0.091],
    [0.036, 0.093],
    [0.034, 0.093],
    [0.034, 0.088],
    [0.04, 0.069],
    [0.04, 0.025],
    [0, 0.02],
  ];
  turn(p, glass, 0, 0, 0, profile, 42);
  for (let i = 0; i < 30; i++) {
    const a = (i * PI) / 15;
    curve(
      p,
      face,
      profile.slice(2, 8).map(([r, v]) => [Math.cos(a) * r, v, Math.sin(a) * r]),
      0.00136,
      9,
      4,
    );
  }
  for (const [h, r] of [
    [0.006, 0.04],
    [0.09, 0.037],
  ])
    ring(p, face, 0, h, 0, r, 0.0023);
  disc(p, '#ffdea2', 0, 0.062, 0, 0.039, 0.009);
  rod(p, '#443424', [0, 0.066, 0], [0.001, 0.079, 0], 0.0012);
  const flame = turn(
    p,
    glow('#ffb438', 3.76),
    0,
    0.072,
    0,
    [
      [0, 0],
      [0.005, 0.003],
      [0.006, 0.009],
      [0.004, 0.016],
      [0.001, 0.026],
      [0, 0.031],
    ],
    12,
  );
  flame.rotation.z = 0.137;
  ball(p, glow('#fff2b1', 5.4), -0.001, 0.08, 0, 0.004, 0.007, 0.0065, 10);
  shade(p, 0, 0, 0.171, 0.171, 0.00075, 0.486);
  shade(p, 0, 0, 0.104, 0.104, 0.00092, 0.605);
}
export function vase(g, x, y, z, s = 1, tint = '#d8d1c5') {
  const p = group(g, x, y, z);
  p.scale.setScalar(s);
  turn(p, ceramic(tint), 0, 0, 0, [
    [0, 0],
    [0.064, 0],
    [0.082, 0.04],
    [0.079, 0.145],
    [0.05, 0.211],
    [0.038, 0.226],
    [0.036, 0.283],
    [0.029, 0.283],
    [0.029, 0.24],
    [0, 0.16],
  ]);
  shade(p, 0, 0, 0.22, 0.21, 0.002, 0.3);
}
export function fruit(g, x, y, z, s = 1) {
  const p = group(g, x, y, z);
  p.scale.setScalar(s);
  turn(
    p,
    M.porcelain,
    0,
    0,
    0,
    [
      [0, 0.003],
      [0.054, 0.003],
      [0.056, 0.009],
      [0.074, 0.016],
      [0.103, 0.04],
      [0.118, 0.064],
      [0.128, 0.099],
      [0.127, 0.104],
      [0.123, 0.104],
      [0.119, 0.097],
      [0.109, 0.064],
      [0.093, 0.043],
      [0.055, 0.019],
      [0, 0.019],
    ],
    42,
  );
  shade(p, 0, 0, 0.329, 0.33, 0.001, 0.506);
  shade(p, 0, 0, 0.179, 0.172, 0.0014, 0.646);
  const citrus = (i, x, y, z, size) => {
    const q = group(p, x, y, z, i * 137);
    q.scale.setScalar(size);
    q.rotation.z = 0.19 + 0.46 * Math.cos(i * 4.268);
    q.rotation.x = 0.37 * Math.cos(3.21 * i + 0.4);
    const tint = ['#eda228', '#df8727', '#f7a932', '#ed9221', '#f8b23e'][i];
    const peel = memo('peel pores', () =>
      tex(
        canvas(128, 128, (g, w, h) => {
          const rand = rng(25742);
          g.fillStyle = '#fffbec';
          g.fillRect(0, 0, w, h);
          for (let j = 0; j < 3200; j++) {
            g.fillStyle = rand() < 0.11 ? '#ba6e3c68' : '#d69d414d';
            const r = 0.145 + 0.654 * rand();
            g.beginPath();
            g.arc(rand() * w, rand() * h, r, 0, 2 * PI);
            g.fill();
          }
        }),
      ),
    );
    const m = material('peel' + i, {
      color: tint,
      map: peel,
      roughness: 0.385,
      bumpMap: peel,
      bumpScale: 0.0019,
    });
    turn(
      q,
      m,
      0,
      0,
      0,
      [
        [0, -0.038],
        [0.018, -0.037],
        [0.035, -0.026],
        [0.042, -0.011],
        [0.044, 0.002],
        [0.042, 0.016],
        [0.034, 0.029],
        [0.022, 0.038],
        [0.01, 0.04],
        [0.005, 0.037],
        [0, 0.034],
      ],
      20,
    );
    ball(q, '#636332', 0, 0.038, 0, 0.0056, 0.002, 0.006, 8);
    rod(q, '#776134', [0, 0.037, 0], [0.003, 0.045, -0.002], 0.0018, 0.0015, 7);
  };
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2 + 0.122;
    const X = Math.cos(a) * 0.06,
      Z = Math.sin(a) * 0.06;
    if (i === 1 || i === 3) objectAt(p, 'apple', X, 0.032, Z, 0.073, 48 + i * 111);
    else citrus(i, X, 0.071, Z, 0.92 + i * 0.025);
  }
  const top = group(p, 0.001, 0.131, 0.004, 34);
  objectAt(top, 'lemon', 0, -0.045, 0, 0.09);
  top.rotation.z = 1.28;
}
// A single atlas keeps distant shelves cheap. At reading distance every
// volume has its own cloth spine, paper block and printed lettering.
const covers = [
  '#686046',
  '#e6dec6',
  '#bcac87',
  '#303b37',
  '#e6e1d7',
  '#9c654b',
  '#e4d8c0',
  '#657a75',
  '#9d3e2e',
  '#d1d1cb',
  '#293537',
  '#b58665',
];
function bindings() {
  const titles = [
    'SKÄRGÅRD',
    'Odlingsår',
    'M A T',
    'RUM & FORM',
    'Vårt hem',
    'S Ö D E R',
    'LJUS',
    'Öar',
    'Köksboken',
    'Design',
    'CYKEL',
    'KERAMIK',
  ];
  return picture(
    'bindings',
    (g, w, h) => {
      const dw = w / covers.length;
      for (const [i, t] of titles.entries()) {
        const ink = [1, 2, 4, 6, 9, 11].includes(i) ? '#373632' : '#ede7d4';
        g.save();
        g.translate((i + 0.5) * dw, 0);
        g.fillStyle = covers[i];
        g.fillRect(-dw * 0.5, 0, dw, h);
        g.fillStyle = ink;
        g.strokeStyle = ink;
        g.textAlign = 'left';
        g.textBaseline = 'middle';
        if (i % 4 === 0) {
          g.fillRect(-dw * 0.29, 41, dw * 0.58, 2);
          g.fillRect(-dw * 0.29, h - 96, dw * 0.58, 2);
        }
        g.beginPath();
        g.arc(0, h - 42, 9, 0, PI * 2);
        g.stroke();
        g.fillRect(-4, h - 45, 8, 6);
        g.translate(1, 63 + (i % 3) * 23);
        g.rotate(PI / 2);
        g.font = i % 2 ? '600 33px Georgia, serif' : 'bold 30px Arial, sans-serif';
        g.fillText(t, 0, 0);
        g.font = '18px Georgia,serif';
        g.fillText('·    ' + String(i + 1).padStart(2, '0') + '    ·', 333, 0);
        g.restore();
      }
    },
    1152,
    592,
  );
}
export function books(g, x, y, z, length = 0.49, h = 0.25, seed = 835) {
  const rand = rng(seed),
    art = bindings();
  let prev = -1;
  for (let a = 0; a < length - 0.029; ) {
    const w = Math.min(length - a - 0.001, 0.018 + rand() * 0.033),
      ht = (0.73 + 0.27 * rand()) * h,
      d = 0.14 + rand() * 0.046,
      X = x + w / 2 + a;
    let id = ~~(rand() * covers.length);
    if (id === prev) id = (id + 3) % covers.length;
    prev = id;
    const m = covers[id];
    const offset = 0.009 * Math.sin(a * 179 + seed),
      spine = z + d / 2 + offset;
    box(g, '#e7dfc8', X, y + ht / 2, z + offset - 0.002, w - 0.0033, ht - 0.007, d - 0.011);
    for (const side of [-1, 1])
      box(g, m, X + side * (w / 2 - 0.00075), y + ht / 2, z + offset, 0.0015, ht, d - 0.003);
    box(g, m, X, y + ht / 2, spine - 0.003, w, ht, 0.007, 0.002);
    const page = plane(g, art, X, y + ht / 2, spine + 0.0007, w - 0.003, ht - 0.002);
    const data = (page.geometry = page.geometry.clone());
    const uv = data.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, (id + 0.012 + 0.976 * uv.getX(i)) / covers.length);
    if (id % 4 === 0) box(g, M.brass, X, y + 0.018, spine + 0.001, w * 0.52, 0.0016, 0.0016);
    a += w + 0.00125 + rand() * 0.0028;
  }
}
function drawPrint(g, w, h, kind) {
  const rand = rng(6753 + kind);
  g.fillStyle = ['#f1e7d6', '#f3eee3', '#eee9db', '#efe1ce'][kind % 4];
  g.fillRect(0, 0, w, h);
  g.save();
  g.scale(w / 480, h / 640);
  if (kind % 4 === 0) {
    // A meadow in the orange and olive colours of the apartment print.
    for (let i = 0; i < 49; i++) {
      const x = 22 + rand() * 430,
        y = 44 + rand() * 512;
      g.strokeStyle = i % 3 ? '#55684a' : '#69785e';
      g.lineWidth = 0.9 + rand() * 1.3;
      g.beginPath();
      g.moveTo(x + rand() * 130 - 65, 655);
      g.quadraticCurveTo(x - 54 + rand() * 112, y + 85, x, y);
      g.stroke();
      for (let j = 0; j < 4; j++) {
        g.fillStyle = ['#a4a874', '#879061', '#7c8a68', '#c1b67c', '#466954'][~~(rand() * 5)];
        g.beginPath();
        g.ellipse(
          x + rand() * 32 - 16,
          y + 18 + rand() * 87,
          4 + rand() * 3,
          15 + rand() * 9,
          rand() * 3,
          0,
          PI * 2,
        );
        g.fill();
      }
      const c = ['#de7658', '#d74e32', '#c55332', '#e28b45', '#eee6d0', '#d3a443'][~~(rand() * 6)];
      g.save();
      g.translate(x, y);
      for (let j = 0; j < 5; j++) {
        g.rotate(1.256);
        g.fillStyle = c;
        g.beginPath();
        g.ellipse(0, 7, 5 + rand() * 5, 10 + rand() * 8, rand(), 0, 2 * PI);
        g.fill();
      }
      g.fillStyle = '#95602c';
      g.beginPath();
      g.arc(0, 0, 4.2, 0, 2 * PI);
      g.fill();
      g.restore();
    }
  } else if (kind % 4 === 1) {
    const cols = ['#af684a', '#a5ab8e', '#475c4c', '#d5aa86', '#e5ccac'];
    g.fillStyle = '#c78055';
    g.beginPath();
    g.arc(318, 151, 73, 0, PI * 2);
    g.fill();
    for (let i = 0; i < 5; i++) {
      g.fillStyle = cols[(i + 2) % 5];
      g.beginPath();
      g.moveTo(-2, 642);
      g.lineTo(-2, 210 + 64 * i);
      g.bezierCurveTo(
        85 + 105 * rand(),
        130 + i * 76,
        292 + 154 * rand(),
        110 + rand() * 265 + i * 61,
        482,
        263 + 75 * i,
      );
      g.lineTo(482, 645);
      g.fill();
    }
  } else if (kind % 4 === 2) {
    // An olive sprig with curved stems and translucent washes. Alternate
    // short leaves on each stalk, leaving negative space between branches.
    function branch(x, y, tx, ty, arc, n, factor) {
      const dx = tx - x,
        dy = ty - y,
        length = Math.hypot(dx, dy),
        nx = -dy / length,
        ny = dx / length;
      const at = (t) => [x + t * dx + nx * arc * 4 * t * (1 - t), y + t * dy + ny * arc * 4 * t * (1 - t)];
      const line = (i) => at(i / n);
      const points = Array.from({ length: n + 1 }, (_, i) => line(i));
      for (let j = 1; j <= n; j++) {
        g.beginPath();
        g.moveTo(...points[j - 1]);
        g.lineTo(...points[j]);
        g.lineWidth = (3.2 - (2.1 * j) / n) * factor;
        g.strokeStyle = '#615941';
        g.stroke();
        const t = (j - 0.04 - rand() * 0.33) / n;
        if (t < 0.12) continue;
        const [X, Y] = at(t),
          [X2, Y2] = at(t + 0.009),
          sign = j % 2 ? 1 : -1;
        const a = Math.atan2(Y2 - Y, X2 - X) + sign * (0.234 + rand() * 0.936);
        const size = (rand() * 31 + 52) * factor * (1 - 0.44 * t),
          d = (0.234 + rand() * 0.131) * size;
        g.save();
        g.translate(X, Y);
        g.rotate(a);
        g.beginPath();
        g.moveTo(0, 0);
        g.bezierCurveTo(size * 0.27, -d * 0.366, size * 0.66, -d * 0.756, size, d * 0.19);
        g.bezierCurveTo(size * 0.738, d * 0.219, size * 0.54, d * 1.17, 0, 0);
        const tone = g.createLinearGradient(0, -d * 0.49, 0, d * 0.39);
        const c = ['#405138', '#788165', '#8e976a', '#6e804e', '#5b674d', '#8f9b7a'][Math.floor(rand() * 6)];
        tone.addColorStop(0, c);
        tone.addColorStop(0.59, c + 'f0');
        tone.addColorStop(1, '#a8a577d1');
        g.fillStyle = tone;
        g.fill();
        g.strokeStyle = '#d3cba4be';
        g.lineWidth = 0.9;
        g.beginPath();
        g.moveTo(0, 0);
        g.quadraticCurveTo(size * 0.43, d * 0.18, size * 0.919, d * 0.115);
        g.stroke();
        if (rand() < 0.21) {
          g.fillStyle = rand() > 0.42 ? '#814d36' : '#353f30';
          g.beginPath();
          g.ellipse(6, 7, 5.8, 8.4, -0.78, 0, 2 * PI);
          g.fill();
        }
        g.restore();
      }
    }
    branch(172, 661, 309, 83, -12, 14, 1.08);
    branch(226, 393, 77, 206, 21, 7, 0.98);
    branch(210, 454, 396, 292, -27, 8, 0.93);
    branch(260, 254, 214, 99, -18, 6, 0.86);
    branch(197, 502, 102, 422, 2, 4, 0.83);
    branch(267, 224, 381, 159, 9, 5, 0.82);
  } else {
    for (let j = 0; j < 7; j++) {
      g.lineWidth = 24;
      g.strokeStyle = j % 3 === 0 ? '#976a51' : '#c69476';
      g.beginPath();
      g.moveTo(-11, 79 * j - 15);
      g.bezierCurveTo(299, 84 * j + 265, 146, 69 * j - 48, 495, 97 * j + 96);
      g.stroke();
    }
  }
  g.restore();
  for (let i = 0; i < 8000; i++) {
    g.fillStyle = '#6b433316';
    g.fillRect(rand() * w, rand() * h, 1.2, 1.2);
  }
}
export function art(root, x, y, z, a, w, h, kind = 0, frame = M.black) {
  const p = group(root, x, y, z, a);
  box(p, frame, 0, 0, 0.024, w, h, 0.046, 0.002);
  const border = 0.012;
  for (const s of [-1, 1]) {
    box(p, frame, (w - border) * s * 0.5, 0, 0.051, border, h, 0.011, 0.0014);
    box(p, frame, 0, (h - border) * s * 0.5, 0.051, w - 0.024, border, 0.011, 0.0014);
  }
  box(p, M.trim, 0, 0, 0.048, w - 0.025, h - 0.025, 0.004);
  plane(
    p,
    picture('print' + kind, (g, w, h) => drawPrint(g, w, h, kind), 640, 854),
    0,
    0,
    0.051,
    w * 0.798,
    h * 0.838,
  );
  const glass = material('glaze-frame', {
    color: '#acb3b0',
    roughness: 0.198,
    metalness: 0.828,
    transparent: true,
    opacity: 0.078,
    depthWrite: false,
  });
  plane(p, glass, 0, 0, 0.0524, w - 0.026, h - 0.026);
  return p;
}
export function slats(root, key, x, z, a, w, h = 2.69, low = 0.015) {
  if (key === 'white' || !key) return;
  if (root.userData.cutTrim) slats(root.userData.cutTrim, key, x, z, a, w, 0.904, low);
  const p = group(root, x, 0, z, a);
  if (key === 'sage') {
    box(p, palette[key][1], 0, h * 0.5 + 0.013, 0.006, w, h, 0.013);
    return;
  }
  const tone = {
    oak: ['#e4bb8e', '#d6a77a', '#e6c6a2'],
    walnut: ['#a76d45', '#98603f', '#995e3f', '#b77a54'],
    smoke: ['#654639', '#815640', '#725043'],
  }[key];
  box(p, '#282421', 0, low + h / 2, 0.006, w, h, 0.013);
  const n = Math.floor(w / 0.045),
    dist = w / n;
  for (let i = 0; i < n; i++) {
    box(
      p,
      wood(tone[(i * 167 + i * i) % tone.length], true),
      -w / 2 + (i + 0.5) * dist,
      low + h / 2,
      0.022,
      dist * 0.685,
      h,
      0.021,
      0.0015,
    );
  }
  if (h < 2.1) box(p, wood(tone[0]), 0, low + h + 0.008, 0.022, w, 0.021, 0.056, 0.003);
}
export function hangPanels(root, index, cfg) {
  const [x, z, a, w, , height, off] = rails[index];
  const id = [0, 1, -1, 2, 4, 3][index],
    opening = windows[id],
    b = glazing[id];
  const drop = cfg[opening.room + 'Blind'];
  if (drop) {
    // Within the reveal, between the handle and the pot on the sill.
    const roll = group(root, (b.x + b.X) / 2, 0, (b.z + b.Z) / 2, a);
    const lo = blindBottom[drop],
      width = opening.end - opening.start - 0.099;
    const linen = cloth('#ded7c3'),
      filter = material(
        'blind fabric',
        {
          map: linen.map,
          bumpMap: linen.map,
          bumpScale: 0.0018,
          color: '#ddd5bf',
          roughness: 0.963,
          emissive: '#ffedc7',
          emissiveIntensity: 0.078,
        },
        [0.152, 0.152],
      );
    filter.userData.custom = 'drapery';
    box(roll, M.trim, 0, 2.073, 0.064, width + 0.068, 0.073, 0.065, 0.01);
    box(roll, filter, 0, (2.044 + lo) / 2, blindOffset, width, 2.044 - lo, 0.006);
    box(roll, '#b8b2a1', 0, lo + 0.009, 0.058, width + 0.006, 0.021, 0.021, 0.006);
    box(roll, M.trim, 0, lo + 0.014, 0.068, 0.107, 0.015, 0.022, 0.004);
  }
  curtain(
    root,
    x,
    z,
    a,
    w,
    fabricAt(index, cfg),
    singlePanel(index, cfg) ? 1 : 0,
    height,
    off,
    rails[index][4],
  );
}
function curtain(root, x, z, a, width, c, side = 0, height = 2.608, offset = 0.114, field) {
  if (c === 'clear') return;
  if (root.userData.cutTrim) curtain(root.userData.cutTrim, x, z, a, width, c, side, 0.88, offset, field);
  const p = group(root, x, 0, z, a);
  if (field) p.userData.pick = 'f:' + field;
  rod(
    p,
    M.trim,
    [-width / 2 - 0.13, height + 0.032, offset],
    [width / 2 + 0.13, height + 0.032, offset],
    0.014,
  );
  const tint = palette[c][1];
  const base = cloth(tint);
  const m = material('curtain' + c, {
    map: base.map,
    color: tint,
    side: T.DoubleSide,
    roughness: 0.946,
    emissive: tint,
    emissiveIntensity: c === 'snow' ? 0.219 : 0.059,
  });
  m.userData.custom = 'curtain';
  const low = height < 1;
  for (const s of [-1, 1]) {
    if (side && s !== side) continue;
    const extent = panelWidth(width),
      x0 = s * (width * 0.5 + extent * 0.16);
    const seed = 10.63 * x + 17.45 * z + 3.1 * s;
    const folds = Math.round(clamp(extent / 0.071, 4, 8));
    // Narrow pleats relax as they fall away from the rings. Distort the
    // phase as well as the amplitude so no two lines of light are alike.
    const hang = (u, v) => {
      const f = 1 - v,
        t = u * folds;
      const swing = 0.213 * Math.sin(u * 9 + v * 3 + seed) + 0.098 * Math.cos(t * 2.7 - v * 2.5 - seed);
      const phi = 2 * PI * (t + f * swing + 0.136 * Math.sin(16 * u + seed) * Math.sin(PI * u));
      const crest = Math.sin(phi),
        back = Math.cos(phi);
      const amplitude = 0.047 + 0.01 * Math.cos(23 * u + 3 * v + seed) + 0.015 * f;
      const hem = (0.011 + 0.007 * Math.cos(t * 2.8 + seed) + 0.004 * back) * f ** 7;
      const Y = 0.019 + (height - 0.019) * v + hem - 0.006 * crest * crest * v ** 9;
      const lateral = 0.014 * Math.sin(6 * v + seed) + 0.018 * Math.cos(13 * u + 4 * v + seed);
      return [
        x0 + (u - 0.5) * extent * (1 + 0.247 * f) + f * lateral + 0.005 * back,
        Y,
        offset +
          0.014 +
          amplitude * crest +
          0.011 * Math.sin(2 * phi + u) +
          0.045 * f +
          0.022 * Math.sin(u * 11 + seed + v * 4) * f,
      ];
    };
    const n = low ? 42 : folds * 16,
      r = low ? 4 : 31;
    const panel = patch(p, m, n, r, hang, [(extent * 2.18) / 0.33, height / 0.33]);
    panel.castShadow = false;
    stitched(
      panel.geometry,
      n,
      r,
      (u, v) =>
        1 - 0.162 * v ** 11 - 0.166 * (1 - v) ** 21 - 0.069 * Math.cos(u * 2 * PI * folds + seed) * (1 - v),
    );
    if (low) continue;
    for (const s of [0, 1]) {
      const hem = curve(
        p,
        m,
        Array.from({ length: 31 }, (_, i) => hang(s, i / 30)),
        0.0023,
        32,
        4,
      );
      hem.castShadow = false;
    }
    for (const h of [0.006, 0.067, height - 0.058]) {
      const trim = curve(
        p,
        m,
        Array.from({ length: n + 1 }, (_, i) => hang(i / n, h / height)),
        h < 0.01 ? 0.0027 : 0.00148,
        n,
        4,
      );
      trim.castShadow = false;
    }
    for (let j = 0; j < folds; j++) {
      const [x, y, z] = hang((j + 0.5) / folds, 1);
      const hook = group(p, x, height + 0.016, offset);
      ring(hook, M.trim, 0, 0, 0, 0.026, 0.0031, true, 14).rotation.y = PI / 2;
      rod(p, M.trim, [x, height + 0.003, offset], [x, y - 0.012, z], 0.005);
    }
  }
}
export function paperLamp(g, x, z, y, r = 0.294, round = false, slot) {
  disc(g, M.trim, x, 2.665, z, 0.077, 0.062);
  rod(g, '#908e80', [x, 2.65, z], [x, y, z], 0.005);
  const p = group(g, x, y, z);
  p.userData.socket = slot ?? 16;
  if (slot !== undefined) p.userData.lights = [{ at: V(0, -r * (round ? 1.06 : 0.967) - 0.022, 0), slot }];
  if (round) {
    disc(p, M.brass, 0, r * 0.926, 0, 0.057, 0.063);
    ball(p, glow('#fff2d6', 0.27), 0, 0, 0, r, r * 0.973, r, 42);
  } else {
    const ivory = glow('#f5ead3', 0.225);
    let last = 0;
    for (let j = 0; j < 22; j++) {
      const v = -0.95 + (j / 22) * 1.9,
        u = v + 1.9 / 22;
      const a = Math.sqrt(1 - v * v) * r,
        b = Math.sqrt(1 - u * u) * r;
      cyl(p, ivory, 0, (u + v) * 0.459 * r, 0, b, a, r * 0.083, 36);
      ring(p, '#ebdec4', 0, v * 0.915 * r, 0, a, 0.0025, false, 36);
      last = b;
    }
    ring(p, M.trim, 0, 0.86 * r, 0, last, 0.005);
  }
}
export function rug(g, w, d, tint) {
  const mat = cloth(tint, true),
    edge = cloth('#b5a38c', true);
  box(g, mat, 0, 0.012, 0, w - 0.008, 0.018, d - 0.008, 0.0085, 2);
  // A soft bound selvedge follows the rug all the way around. The raised
  // loops are part of the border mesh, not hundreds of extra objects.
  for (const axis of [0, 1])
    for (const s of [-1, 1]) {
      const length = axis ? d : w,
        breadth = axis ? w : d;
      const n = Math.ceil(length / 0.0116);
      const { geometry } = patch(
        g,
        mat,
        n,
        6,
        (u, v) => {
          const theta = v * PI;
          const along = (u - 0.5) * (length - 0.006);
          const side = s * (breadth / 2 - 0.0095 + 0.011 * Math.sin(theta) + 0.00085 * Math.sin(u * 237));
          const y = 0.012 + 0.0104 * Math.cos(theta) + 0.00076 * Math.cos(PI * u * n);
          return axis ? [side, y, along] : [along, y, side];
        },
        [length / 0.23, 0.111],
        (s === 1) !== !!axis,
      );
      stitched(geometry, n, 6, (u, v) => 0.91 + 0.106 * Math.cos(PI * n * u) - 0.18 * v);
      for (const [offset, width, m] of [
        [0.013, 0.0028, edge],
        [0.022, 0.0031, mat],
        [0.032, 0.0017, edge],
      ]) {
        const cross = s * (breadth / 2 - offset);
        box(
          g,
          m,
          axis ? cross : 0,
          0.0214,
          axis ? 0 : cross,
          axis ? width : length - 2 * offset,
          0.0015,
          axis ? length - 2 * offset : width,
        );
      }
    }
}
