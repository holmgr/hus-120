import * as T from 'three';
import { M, material, paint, ceramic, picture, rng } from '../rendering/materials.js';
import {
  group,
  box,
  ball,
  shade,
  cyl,
  disc,
  rod,
  ring,
  turn,
  curve,
  patch,
  plane,
} from '../rendering/geometry.js';
import { PI, rad } from '../house/site.js';
import { padFace } from '../planner/ride-room.js';

// Both bikes use Y up, Z forward. The same floor-plan transform carries
// the frame, tablet, saddle view and projected riding space.
const sides = [-1, 1],
  tau = PI * 2;
const black = () => material('satin carbon', { color: '#1e2022', roughness: 0.36, metalness: 0.27 });
const satin = () => material('graphite clearcoat', { color: '#343639', roughness: 0.235, metalness: 0.41 });
const rubber = () => material('tyre compound', { color: '#18191b', roughness: 0.815 });
const orange = () => material('training orange', { color: '#f66715', roughness: 0.414 });
const enamel = () => material('trainer enamel', { color: '#f2f3f1', roughness: 0.315, metalness: 0.094 });
function axle(g, m, x, y, z, r, h, n = 28) {
  const o = disc(g, m, x, y, z, r, h, n);
  o.rotation.z = PI / 2;
  return o;
}
function hoop(g, m, x, y, z, r, t, n = 56) {
  const o = ring(g, m, x, y, z, r, t, true, n);
  o.rotation.y = PI / 2;
  return o;
}
// Variable-section aerofoil with a broad face and soft shoulders. The
// width runs across the bike and the depth follows the frame silhouette.
function tube(g, m, from, to, w, h, w2 = w, h2 = h) {
  const [z, y] = from,
    dz = to[0] - z,
    dy = to[1] - y,
    len = Math.hypot(dy, dz);
  const a = group(g, 0, y, z);
  a.rotation.x = -Math.atan2(dy, dz);
  const f = (t) => Math.sign(t) * Math.pow(Math.abs(t), 0.553);
  patch(a, m, 16, 5, (u, v) => [
    f(Math.cos(tau * u)) * (w + (w2 - w) * v) * 0.5,
    f(Math.sin(tau * u)) * (h + (h2 - h) * v) * 0.5,
    len * v,
  ]);
  for (const i of [0, 1]) ball(a, m, 0, 0, i * len, (i ? w2 : w) * 0.499, (i ? h2 : h) * 0.497, 0.009, 14);
  return a;
}
function lettering(g, text, z, y, width, height, offset, slope, tint, italic = true) {
  const label = picture(
    'tubes ' + text + tint,
    (ctx, w, h) => {
      ctx.fillStyle = tint;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';
      ctx.font = (italic ? 'italic ' : '') + '900 104px Arial, sans-serif';
      ctx.translate(w / 2, h * 0.536);
      ctx.scale((w - 23) / ctx.measureText(text).width, 1.27);
      ctx.fillText(text, 0, 0);
    },
    768,
    112,
  );
  label.alphaTest = 0.28;
  label.userData.noCast = true;
  for (const i of sides) {
    const l = plane(g, label, i * offset, y, z, width, height, 0, i * 90);
    l.rotation.z = -i * slope;
  }
}
function saddle(g, y, z) {
  const b = group(g, 0, y, z);
  for (const s of sides) {
    curve(
      b,
      satin(),
      [
        [0.036 * s, -0.012, -0.082],
        [0.023 * s, -0.035, -0.043],
        [0.021 * s, -0.037, 0.048],
        [0.014 * s, -0.008, 0.091],
      ],
      0.0033,
      10,
    );
    const l = group(b, s * 0.037, 0, -0.038, -s * 6);
    ball(l, rubber(), 0, 0.005, 0, 0.038, 0.019, 0.089, 18);
    ball(l, black(), 0, -0.004, 0, 0.036, 0.014, 0.091, 14);
  }
  ball(b, rubber(), 0, 0.003, 0.055, 0.022, 0.014, 0.099, 18);
  box(b, black(), 0, -0.033, -0.006, 0.052, 0.019, 0.047, 0.006);
  rod(b, satin(), [-0.022, -0.011, -0.119], [0.022, -0.011, -0.119], 0.002);
}
function cockpit(g, z, y, zwift = false) {
  const bars = group(g, 0, y, z),
    tape = rubber(),
    grip = black(),
    metal = satin();
  for (const s of sides) {
    const x = (zwift ? 0.183 : 0.181) * s;
    const top = rod(bars, grip, [0, 0, 0], [x * 0.86, -0.003, 0.009], 0.016, 0.014, 14);
    if (!zwift) top.scale.z = 1.48;
    curve(
      bars,
      tape,
      [
        [x * 0.76, -0.002, 0.007],
        [x, -0.004, 0.037],
        [x, -0.004, 0.092],
        [x, -0.033, 0.115],
        [x * 1.042, -0.079, 0.106],
        [x * 1.08, -0.115, 0.056],
        [x * 1.08, -0.121, -0.029],
      ],
      0.0144,
      24,
      9,
    );
    // Tape follows the complete bend of each drop. The little ridge
    // between wraps disappears into the rubber at normal room scale.
    const wrap = new T.CatmullRomCurve3(
      [
        [x * 0.76, -0.002, 0.007],
        [x, -0.004, 0.037],
        [x, -0.004, 0.092],
        [x, -0.033, 0.115],
        [x * 1.042, -0.079, 0.106],
        [x * 1.08, -0.115, 0.056],
        [x * 1.08, -0.121, -0.029],
      ].map((a) => new T.Vector3(...a)),
    );
    const ridges = [],
      side = new T.Vector3(1, 0, 0);
    for (let i = 0; i <= 226; i++) {
      const u = i / 226,
        v = wrap.getPointAt(u),
        t = wrap.getTangentAt(u),
        a = tau * 24 * u * s;
      const n = t.clone().cross(side).normalize(),
        k = n.clone().cross(t);
      ridges.push(
        v
          .addScaledVector(n, 0.01445 * Math.sin(a))
          .addScaledVector(k, 0.01445 * Math.cos(a))
          .toArray(),
      );
    }
    curve(bars, grip, ridges, 0.00068, 264, 4);
    disc(bars, metal, 1.08 * x, -0.121, -0.029, 0.015, 0.0038, 14).rotation.x = PI / 2;
    disc(bars, rubber(), 1.08 * x, -0.121, -0.032, 0.011, 0.003, 14).rotation.x = PI / 2;
    const a = group(bars, x, 0.008, 0.088);
    a.rotation.x = -0.19;
    box(a, grip, 0, 0.001, 0, 0.041, 0.046, 0.069, 0.016, 2);
    box(a, grip, 0, 0.026, 0.027, 0.039, 0.079, 0.049, 0.015, 2);
    ball(a, metal, 0, 0.06, 0.025, 0.02, 0.012, 0.023, 12);
    curve(
      a,
      black(),
      [
        [0, 0.03, 0.046],
        [0, 0.003, 0.059],
        [0, -0.036, 0.068],
        [0.002 * s, -0.083, 0.048],
      ],
      0.008,
      12,
      8,
    );
    rod(a, metal, [0, -0.014, 0.042], [0, -0.062, 0.043], 0.005, 0.009);
    axle(a, satin(), 0, 0.012, 0.05, 0.0056, 0.025, 9);
    for (let j = 0; j < 7; j++) {
      const tip = box(a, rubber(), 0, 0.014 + 0.005 * j, 0.004, 0.033, 0.0019, 0.004, 0.0008);
      tip.rotation.x = -0.19;
    }
    if (!zwift) {
      rod(a, grip, [s * 0.004, 0.007, 0.064], [s * 0.008, -0.064, 0.061], 0.0078, 0.0048, 9);
      box(a, satin(), -s * 0.008, -0.033, 0.053, 0.01, 0.039, 0.006, 0.003).rotation.x = 0.117;
    }
    if (zwift) {
      box(a, orange(), -0.022 * s, 0.027, 0.017, 0.007, 0.023, 0.023, 0.003);
      for (const h of [0.014, 0.043]) axle(a, M.black, -0.021 * s, h, -0.002, 0.007, 0.006, 12);
      box(a, orange(), 0, 0.065, 0.017, 0.012, 0.006, 0.02, 0.002);
    }
  }
  for (const s of sides) axle(bars, satin(), s * 0.031, 0, 0, 0.019, 0.013, 16);
}
function links(g, start, end, offset) {
  const [x, y, z] = start,
    [X, Y, Z] = end,
    angle = Math.atan2(Y - y, Z - z),
    len = Math.hypot(Y - y, Z - z);
  const c = group(g, 0, 0, 0);
  rod(c, M.blackMetal, start, end, 0.00321, 0.00321, 6);
  const count = Math.floor(len / 0.0127);
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) / count;
    const px = x + (X - x) * u,
      py = y + (Y - y) * u,
      pz = z + (Z - z) * u;
    const plate = box(c, M.brushed, px, py, pz, i % 2 ? 0.0057 : 0.0068, 0.0066, len / count - 0.00045);
    plate.rotation.x = -angle;
    if (offset) axle(c, satin(), px, py, pz, 0.0019, 0.0071, 6);
  }
}
function sprocket(b, m, x, y, z, r, teeth) {
  const ring = group(b, x, y, z);
  const point = (u, v) => {
    const a = tau * u,
      t = Math.cos(a * teeth);
    const rad = r - 0.004 + v * ((t > 0 ? 0.0032 : 0) + 0.004);
    return [0, Math.sin(a) * rad, Math.cos(a) * rad];
  };
  patch(ring, m, teeth * 4, 1, point);
  patch(ring, m, teeth * 4, 1, point, [1, 1], true);
  hoop(ring, m, 0, 0, 0, r - 0.004, 0.0019, 32);
}
// Robotic trainer and road cranks share the same 170 mm arm length.
function transmission(g, z, y, hub, zwift = false) {
  const mat = satin(),
    side = -1,
    Z = hub[0],
    Y = hub[1],
    R = zwift ? 0.085 : 0.103;
  const x = side * 0.067;
  axle(g, black(), 0, y, z, 0.045, 0.157);
  hoop(g, M.brushed, x, y, z, R, 0.0029);
  hoop(g, mat, x, y, z, R - 0.009, 0.0088);
  if (zwift) {
    axle(g, black(), x, y, z, R - 0.003, 0.016, 38);
    hoop(g, satin(), x - 0.009, y, z, 0.067, 0.002);
    axle(g, orange(), x - 0.008, y, z, 0.018, 0.006);
  } else {
    for (let i = 0; i < 4; i++) {
      const a = (i * PI) / 2 + 0.24;
      rod(
        g,
        black(),
        [x, y, z],
        [x, y + Math.sin(a) * (R - 0.006), z + Math.cos(a) * (R - 0.006)],
        0.021,
        0.009,
      );
    }
    hoop(g, satin(), x + 0.007, y, z, 0.076, 0.005);
    sprocket(g, M.brushed, x, y, z, R + 0.002, 52);
    for (const n of sides)
      for (const d of sides) axle(g, M.brushed, x - 0.007, y + 0.032 * n, z + 0.031 * d, 0.0038, 0.005, 8);
    const mech = group(g, -0.063, Y - 0.056, Z - 0.015);
    box(mech, mat, 0, 0, 0, 0.044, 0.052, 0.061, 0.013);
    box(mech, black(), -0.014, -0.008, 0.026, 0.025, 0.042, 0.054, 0.009);
    for (const s of sides)
      rod(mech, black(), [s * 0.009, -0.024, -0.004], [s * 0.009, -0.113, 0.042], 0.009, 0.005);
    for (const [a, b] of [
      [-0.037, 0.003],
      [-0.111, 0.044],
    ]) {
      sprocket(mech, M.blackMetal, 0, a, b, 0.023, 12);
      axle(mech, black(), 0, a, b, 0.019, 0.016, 16);
      axle(mech, M.brushed, 0, a, b, 0.0047, 0.022, 10);
    }
    curve(
      mech,
      M.blackMetal,
      [
        [-0.016, 0.031, 0.067],
        [-0.034, 0.066, 0.016],
        [-0.032, 0.05, -0.055],
        [-0.019, 0.011, -0.042],
      ],
      0.0026,
      14,
    );
    rod(mech, M.brushed, [0, -0.041, -0.016], [0, -0.111, 0.022], 0.0025);
    rod(mech, M.brushed, [0, -0.111, 0.022], [0, -0.131, 0.047], 0.00255);
    // Wireless front derailleur and the guide around the large ring.
    const fd = group(g, -0.047, y + 0.119, z - 0.046);
    box(fd, black(), 0, 0, 0, 0.047, 0.051, 0.041, 0.009);
    box(fd, mat, -0.01, 0.018, -0.015, 0.026, 0.043, 0.026, 0.006);
    for (const s of sides) box(fd, M.brushed, -0.014 + s * 0.008, -0.019, -0.01, 0.002, 0.023, 0.091, 0.001);
  }
  for (const s of sides) {
    const a = s * 0.17 * Math.cos(0.516),
      b = s * 0.17 * Math.sin(0.516);
    rod(g, black(), [s * 0.087, y, z], [s * 0.088, y + b, z + a], 0.017, 0.01, 10);
    axle(g, mat, s * 0.112, y + b, z + a, 0.008, 0.068, 12);
    if (!zwift) {
      const shoe = group(g, s * 0.131, y + b, z + a);
      shoe.rotation.x = 0.21;
      box(shoe, black(), 0, 0, 0, 0.058, 0.013, 0.067, 0.006);
      box(shoe, M.brushed, 0, 0.007, 0, 0.035, 0.002, 0.044);
      for (const q of sides) {
        box(shoe, black(), q * 0.025, 0.001, -0.014, 0.012, 0.019, 0.058, 0.004);
        axle(shoe, M.brushed, q * 0.029, 0.002, -0.033, 0.0032, 0.005, 7);
      }
      axle(shoe, mat, 0, 0.008, -0.031, 0.008, 0.043, 12);
      box(shoe, rubber(), 0, 0.01, 0.031, 0.033, 0.008, 0.013, 0.002);
    } else box(g, rubber(), s * 0.14, y + b, z + a, 0.089, 0.018, 0.07, 0.004);
    if (zwift)
      for (const edge of sides) box(g, orange(), s * 0.14, y + b, z + a + 0.035 * edge, 0.061, 0.009, 0.002);
    axle(g, M.brushed, s * 0.094, y, z, 0.01, 0.004, 16);
  }
  if (zwift) axle(g, M.brushed, -0.062, Y, Z, 0.037, 0.0021, 24);
  else {
    for (let i = 0; i < 12; i++) {
      const t = [11, 12, 13, 14, 15, 16, 17, 19, 21, 24, 27, 30][i],
        r = 0.00206 * t;
      axle(g, i % 2 ? mat : M.brushed, -0.069 + 0.003 * i, Y, Z, r - 0.003, 0.0019, 32);
      sprocket(g, M.brushed, -0.069 + 0.003 * i, Y, Z, r, t);
    }
  }
  links(g, [x, y + R, z], [-0.058, Y + 0.035, Z], !zwift);
  links(g, [x, y - R, z], [-0.063, zwift ? Y - 0.036 : Y - 0.187, zwift ? Z : Z + 0.027], !zwift);
  if (!zwift) links(g, [-0.063, Y, Z - 0.037], [-0.063, Y - 0.094, Z - 0.03], false);
}
function sidewall(b, rear) {
  const words = picture(
    'tire stencil',
    (ctx, w, h) => {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#b2aa95';
      ctx.font = 'italic 700 66px Arial';
      ctx.fillText('28   •   622', w / 2, h * 0.54);
      ctx.fillStyle = '#ab8e6d';
      ctx.fillRect(6, h * 0.41, 34, h * 0.18);
      ctx.fillRect(w - 40, h * 0.41, 34, h * 0.18);
    },
    402,
    90,
  );
  words.alphaTest = 0.321;
  words.userData.noCast = true;
  const valve = (rear ? 0.78 : 1.04) * PI;
  const h = group(b);
  h.rotation.x = -valve;
  rod(h, satin(), [0, 0, 0.224], [0, 0, 0.274], 0.0029, 0.0035, 8);
  rod(h, M.brushed, [0, 0, 0.255], [0, 0, 0.263], 0.005, 0.005, 8);
  rod(h, rubber(), [0, 0, 0.219], [0, 0, 0.236], 0.0035, 0.0035, 8);
  for (const s of sides) {
    // Lettering and rubber sheen follow the tyre rather than a flat label.
    patch(
      b,
      words,
      20,
      3,
      (u, v) => {
        const a = s * (u - 0.5) * 0.303 + (rear ? 0.082 : -0.342);
        const r = 0.3215 + v * 0.0118;
        return [s * (Math.sqrt(0.01496 ** 2 - (r - 0.328) ** 2) + 0.00031), r * Math.cos(a), r * Math.sin(a)];
      },
      [1, 1],
      true,
    );
    hoop(b, paint('#514f49'), s * 0.014, 0, 0, 0.324, 0.00062, 64);
    hoop(b, paint('#252523'), s * 0.009, 0, 0, 0.3394, 0.00064, 64);
  }
}
function wheel(g, z, rear) {
  const y = 0.343,
    b = group(g, 0, y, z),
    rim = black();
  if (g.userData.wheels) {
    b.userData.articulated = true;
    g.userData.wheels.push(b);
  }
  // Deep carbon rims, fine beaded tyre, paired tangential spokes.
  hoop(b, rubber(), 0, 0, 0, 0.328, 0.0148, 92);
  sidewall(b, rear);
  turn(
    b,
    rim,
    0,
    0,
    0,
    [
      [0.317, -0.014],
      [0.323, -0.012],
      [0.322, 0.012],
      [0.317, 0.014],
      [0.284, 0.013],
      [0.264, 0.007],
      [0.261, 0],
      [0.264, -0.007],
      [0.284, -0.013],
      [0.317, -0.014],
    ],
    64,
  ).rotation.z = PI / 2;
  for (const s of sides) {
    hoop(b, satin(), s * 0.014, 0, 0, 0.315, 0.0013, 64);
    hoop(b, paint('#555355'), s * 0.011, 0, 0, 0.336, 0.00092, 64);
    axle(b, black(), s * 0.035, 0, 0, 0.025, 0.009);
  }
  axle(b, satin(), 0, 0, 0, 0.016, 0.136);
  for (let i = 0; i < 22; i++) {
    const a = (tau * i) / 22,
      t = a + (i % 4 < 2 ? -0.69 : 0.69),
      s = i % 2 ? 1 : -1;
    rod(
      b,
      M.blackMetal,
      [s * 0.035, 0.021 * Math.sin(t), 0.021 * Math.cos(t)],
      [0, 0.263 * Math.sin(a), 0.263 * Math.cos(a)],
      0.00106,
      0.00118,
      5,
    );
  }
  for (let i = 0; i < 3; i++) {
    const a = (tau * i) / 3 + (rear ? 0.51 : 0.11);
    for (const s of sides)
      for (let j = 0; j < 3; j++) {
        const t = a + j * 0.051;
        const decal = box(
          b,
          paint('#434549'),
          s * 0.014,
          0.291 * Math.sin(t),
          0.291 * Math.cos(t),
          0.001,
          0.008,
          0.034,
          0.0003,
        );
        decal.rotation.x = -t + 0.34;
      }
  }
  const brake = group(b, 0.047, 0, 0);
  hoop(brake, M.brushed, 0, 0, 0, 0.071, 0.0046, 42);
  hoop(brake, M.brushed, 0, 0, 0, 0.064, 0.002, 36);
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * tau;
    axle(brake, satin(), 0.004, 0.071 * Math.sin(a), 0.071 * Math.cos(a), 0.00162, 0.0017, 6);
  }
  for (let i = 0; i < 6; i++) {
    const a = (tau * i) / 6;
    rod(
      brake,
      M.brushed,
      [0, 0.02 * Math.sin(a), 0.02 * Math.cos(a)],
      [0, 0.068 * Math.sin(a + 0.337), 0.068 * Math.cos(a + 0.337)],
      0.0038,
      0.003,
      6,
    );
  }
  box(brake, black(), 0, 0.057, -0.04, 0.023, 0.049, 0.031, 0.006);
  rod(b, black(), [0, 0.229, 0], [0, 0.267, 0], 0.0032);
}
function roadFrame(g) {
  const frame = black(),
    head = [0.274, 0.815],
    fork = [0.309, 0.671],
    bb = [-0.094, 0.268],
    seat = [-0.246, 0.775];
  wheel(g, -0.495, true);
  wheel(g, 0.495, false);
  for (const s of sides) {
    rod(g, frame, [s * 0.068, 0.343, -0.495], [s * 0.018, 0.616, -0.201], 0.009, 0.013);
    rod(g, frame, [s * 0.068, 0.343, -0.495], [s * 0.026, 0.268, -0.094], 0.013, 0.018);
    const blade = group(g, s * 0.052, 0, 0);
    tube(blade, frame, [0.495, 0.343], [0.321, 0.684], 0.016, 0.032, 0.022, 0.061);
    rod(g, frame, [s * 0.052, 0.663, 0.333], [s * 0.019, 0.695, 0.304], 0.023, 0.032);
    for (const z of [-0.495, 0.495]) axle(g, satin(), s * 0.067, 0.343, z, 0.011, 0.012, 13);
  }
  tube(g, frame, bb, seat, 0.053, 0.092, 0.032, 0.065);
  tube(g, frame, seat, head, 0.034, 0.039, 0.043, 0.049);
  tube(g, frame, bb, [0.299, 0.695], 0.061, 0.079, 0.048, 0.077);
  tube(g, frame, fork, head, 0.053, 0.091, 0.058, 0.081);
  tube(g, satin(), [-0.242, 0.761], [-0.304, 0.945], 0.022, 0.052);
  tube(g, frame, [0.266, 0.846], [0.407, 0.859], 0.05, 0.05, 0.038, 0.032);
  tube(g, frame, head, [0.263, 0.85], 0.042, 0.059);
  lettering(g, 'CANYON', 0.106, 0.485, 0.374, 0.051, 0.0305, 0.826, '#787b7c');
  lettering(g, 'AEROAD', 0.128, 0.801, 0.104, 0.013, 0.021, 0.073, '#9b9d9c', false);
  for (const [z, y, a] of [
    [-0.037, 0.432, 0.742],
    [-0.064, 0.392, -0.296],
  ]) {
    const cage = group(g, 0, y, z);
    cage.rotation.x = a;
    rod(cage, satin(), [0, -0.071, 0.034], [0, 0.079, 0.034], 0.0042);
    for (const s of sides) {
      curve(
        cage,
        frame,
        [
          [0, -0.066, 0.037],
          [s * 0.02, -0.051, 0.025],
          [s * 0.035, 0.02, -0.015],
          [s * 0.028, 0.065, -0.028],
          [s * 0.012, 0.086, -0.031],
        ],
        0.0033,
        10,
        6,
      );
      disc(cage, M.brushed, 0, -0.025 + s * 0.031, 0.033, 0.004, 0.003, 8).rotation.x = PI / 2;
    }
  }
  saddle(g, 0.98, -0.307);
  cockpit(g, 0.402, 0.858);
  transmission(g, -0.094, 0.268, [-0.495, 0.343]);
}
function carryAeroad(g, rig) {
  const b = group(g),
    { p, pose } = rig.journey,
    axle = new T.Vector3(0, 0.343, -0.495);
  b.userData.articulated = true;
  b.userData.openId = 'road';
  const wheels = (b.userData.wheels = []);
  roadFrame(b);
  const c = Math.cos(rad(p.a)),
    s = Math.sin(rad(p.a)),
    v = new T.Vector3();
  const shadows = [0, 1].map(() => {
    const a = group(g);
    a.userData.articulated = true;
    shade(a, 0, 0, 0.168, 0.52, 0.014, 0.468);
    return a;
  });
  rig.attach('road', (t) => {
    const f = pose(t);
    const yaw = rad(f.a - p.a),
      angle = rad(f.tilt);
    b.rotation.set(-angle, yaw, 0, 'YXZ');
    const x = (f.x - p.x) * c - (f.z - p.z) * s,
      z = (f.x - p.x) * s + (f.z - p.z) * c;
    b.position.set(x, 0.343 + f.lift, z).sub(v.copy(axle).applyQuaternion(b.quaternion));
    for (const [j, o] of wheels.entries()) {
      o.rotation.x = f.tilt === 0 && f.lift === 0 && f.z >= 8.34 && t > 0.5 ? (f.z - 8.34) / 0.343 : 0;
      const a = shadows[j],
        r = j * 0.99 * Math.cos(angle),
        fade = f.lift + j * 0.99 * Math.sin(angle);
      a.position.set(x + Math.sin(yaw) * r, 0, z + Math.cos(yaw) * r);
      a.rotation.y = yaw;
      a.scale.set(1 + fade * 2, 1, 1 + fade * 0.4);
      a.visible = fade < 0.046;
    }
  });
}
export function aeroad(g, upright, rig = null) {
  if (rig) carryAeroad(g, rig);
  if (upright) {
    // Pivot through the rear contact point. Rear tyre sits on the floor,
    // front wheel up the rail, and the drops face into the room.
    if (!rig) {
      const b = group(g, 0, 0.839, -0.514, 180);
      b.rotation.order = 'YXZ';
      b.rotation.x = -PI / 2;
      roadFrame(b);
    }
    box(g, M.blackMetal, 0, 0.827, -0.527, 0.065, 1.633, 0.04, 0.008);
    box(g, M.blackMetal, 0, 0.046, -0.307, 0.162, 0.055, 0.435, 0.008);
    for (const s of sides) {
      box(g, M.blackMetal, s * 0.039, 0.109, -0.264, 0.016, 0.163, 0.239, 0.006);
      curve(
        g,
        M.blackMetal,
        [
          [s * 0.064, 1.53, -0.526],
          [s * 0.051, 1.537, -0.404],
          [s * 0.041, 1.573, -0.367],
          [s * 0.033, 1.613, -0.359],
        ],
        0.009,
        10,
      );
      rod(g, M.blackMetal, [s * 0.139, 0.022, -0.491], [s * 0.139, 0.022, 0.309], 0.016);
      if (s > 0) box(g, M.blackMetal, 0, 0.022, -0.476, 0.352, 0.03, 0.057, 0.006);
    }
    shade(g, 0, -0.093, 0.439, 1.047);
  } else {
    if (!rig) roadFrame(g);
    for (const s of sides) {
      rod(g, M.blackMetal, [s * 0.16, 0.018, -0.734], [s * 0.16, 0.018, -0.243], 0.015);
      rod(g, satin(), [s * 0.045, 0.026, -0.713], [s * 0.045, 0.196, -0.753], 0.012);
      for (const z of [-0.73, -0.248]) box(g, rubber(), s * 0.16, 0.015, z, 0.041, 0.029, 0.046, 0.005);
      if (s > 0) rod(g, M.blackMetal, [-0.16, 0.024, -0.682], [0.16, 0.024, -0.682], 0.014);
    }
    axle(g, rubber(), 0, 0.195, -0.752, 0.021, 0.104, 16);
    if (!rig) {
      for (const z of [-0.495, 0.495]) shade(g, 0, z, 0.113, 0.425, 0.009, 0.51);
      shade(g, 0, 0, 0.572, 1.936, 0.009, 0.16);
    }
  }
}

// A small, original mock ride display, mapped onto the actual tablet.
function trainingScreen(ctx, w, h) {
  const rand = rng(8433);
  const polygon = (fill, points) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fill();
  };
  const rect = (x, y, w, h, tint, r = 11) => {
    ctx.fillStyle = tint;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  };
  function text(value, x, y, size, fill = '#ffffff', bold = 700) {
    ctx.fillStyle = fill;
    ctx.font = bold + ' ' + size + 'px Arial, sans-serif';
    ctx.fillText(value, x, y);
  }
  const sky = ctx.createLinearGradient(0, 0, 0, 350);
  sky.addColorStop(0, '#2b8fc1');
  sky.addColorStop(1, '#e5f4ed');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  polygon('#7197a5', [
    [0, 245],
    [137, 136],
    [265, 224],
    [479, 107],
    [606, 212],
    [734, 138],
    [876, 221],
    [1024, 176],
    [1024, 420],
    [0, 420],
  ]);
  polygon('#fcf4da', [
    [387, 158],
    [480, 107],
    [563, 177],
    [506, 153],
    [493, 173],
    [468, 132],
    [436, 151],
    [429, 143],
  ]);
  polygon('#548978', [
    [0, 273],
    [185, 215],
    [390, 288],
    [704, 211],
    [807, 257],
    [955, 209],
    [1024, 233],
    [1024, 520],
    [0, 489],
  ]);
  polygon('#a5bb5d', [
    [0, 248],
    [145, 308],
    [586, 326],
    [830, 291],
    [1024, 244],
    [1024, h],
    [0, h],
  ]);
  for (let i = 0; i < 78; i++) {
    const x = rand() * w,
      s = rand() * 53 + 14,
      y = 305 + (x - 510) ** 2 * 0.00052 * rand();
    if (x > 350 && x < 648) continue;
    polygon(i % 2 ? '#2d6555' : '#3e7953', [
      [x - s * 0.38, y],
      [x, y - s * 1.6],
      [x + s * 0.38, y],
    ]);
  }
  polygon('#f9efcc', [
    [0, 670],
    [375, 348],
    [518, 324],
    [598, 324],
    [457, 353],
    [905, 570],
    [1024, 688],
    [1024, 768],
    [0, 768],
  ]);
  polygon('#5b6b72', [
    [0, 686],
    [390, 349],
    [520, 324],
    [582, 325],
    [436, 352],
    [891, 578],
    [1024, 715],
    [1024, 768],
    [0, 768],
  ]);
  for (let i = 0; i < 5; i++) {
    const t = i ** 2 / 16,
      x = 410 + t * 72,
      y = 357 + t * 366,
      r = 2 + t * 9;
    polygon('#efe7cb', [
      [x - r, y],
      [x + r, y],
      [x + r * 3, y + r * 6],
      [x - r * 0.5, y + r * 6],
    ]);
  }
  for (const [x, y, s, tint] of [
    [455, 402, 0.38, '#115473'],
    [536, 431, 0.514, '#b4363b'],
    [483, 535, 0.92, '#ff6c14'],
  ]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.fillStyle = '#19282f';
    ctx.beginPath();
    ctx.ellipse(0, 16, 6, 40, 0, 0, tau);
    ctx.fill();
    rect(-12, -54, 23, 48, '#20374a', 6);
    rect(-26, -98, 52, 55, tint, 10);
    rect(-25, -74, 50, 6, '#ffebc5', 0);
    rect(-15, -121, 30, 30, '#f1f3eb', 14);
    rect(-36, -68, 12, 30, '#e6a477');
    rect(24, -68, 12, 30, '#e6a477');
    ctx.restore();
  }
  rect(26, 26, 271, 173, '#092937e8', 18);
  text('215', 44, 115, 85);
  text('W', 202, 106, 38, '#ff9348');
  text('92 rpm', 47, 166, 26);
  text('148 bpm', 156, 166, 26, '#ffaea1');
  rect(374, 26, 345, 61, '#f5f6efee');
  text('36 km/h', 392, 66, 26, '#124957');
  text('14.8 km', 545, 66, 26, '#124957');
  rect(782, 26, 215, 132, '#184051e6');
  ctx.beginPath();
  ctx.strokeStyle = '#ffae52';
  ctx.lineWidth = 7;
  for (let i = 0; i < 89; i++)
    ctx.lineTo(793 + i * 2.15, 112 + 17 * Math.sin(i * 0.122) - 0.5 * i + 8 * Math.sin(i * 0.23));
  ctx.stroke();
  text('+2.4%', 802, 67, 26);
  rect(39, h - 83, w - 78, 54, '#123544df');
  for (let i = 0; i < 90; i++)
    rect(57 + i * 10, h - 39 - rand() * 12 - 16, 9, 16 + rand() * 12, i % 16 > 11 ? '#f5874a' : '#49bdd5', 1);
}
function tablet(g) {
  const shell = material('tablet aluminium', { color: '#515456', metalness: 0.61, roughness: 0.394 });
  rod(g, black(), [0, 0.944, 0.412], [0, 1.08, 0.592], 0.014, 0.011);
  rod(g, satin(), [0, 1.056, 0.566], [0, 1.135, 0.577], 0.011, 0.016);
  const mount = group(g, 0, padFace.y, padFace.z, 180);
  mount.rotation.x = -0.528;
  box(mount, black(), 0, 0, -0.021, 0.096, 0.184, 0.023, 0.009);
  for (const s of sides) {
    box(mount, rubber(), 0, 0.089 * s, -0.005, 0.074, 0.009, 0.023, 0.004);
    box(mount, rubber(), 0, 0.086 * s, 0.004, 0.064, 0.007, 0.004, 0.002);
  }
  box(mount, shell, 0, 0, -0.003, 0.248, 0.179, 0.006, 0.003, 2);
  box(mount, rubber(), 0, 0, 0.0001, 0.246, 0.177, 0.001, 0.0004);
  const screen = picture('cycling training display', trainingScreen, 1024, 732);
  screen.emissiveMap = screen.map;
  screen.emissive.set(0xffffff);
  screen.emissiveIntensity = 0.445;
  screen.roughness = 0.245;
  plane(mount, screen, 0, 0, 0.00082, padFace.w, 0.165);
  ball(mount, ceramic('#253441'), 0.072, 0.085, 0.0005, 0.00151, 0.00151, 0.0004, 10);
}
function bottle(g, z, y, pitch) {
  const b = group(g, 0, y, z);
  b.rotation.x = pitch;
  turn(
    b,
    orange(),
    0,
    0,
    0,
    [
      [0, 0],
      [0.03, 0],
      [0.035, 0.006],
      [0.035, 0.128],
      [0.03, 0.14],
      [0.03, 0.149],
      [0.034, 0.162],
      [0.034, 0.178],
      [0, 0.178],
    ],
    22,
  );
  cyl(b, rubber(), 0, 0.183, 0, 0.026, 0.034, 0.013);
  disc(b, black(), 0, 0.194, 0, 0.008, 0.012, 16);
  ring(b, black(), 0, 0.06, 0, 0.036, 0.0032);
  rod(b, black(), [0, 0, 0.041], [0, 0.108, 0.037], 0.006);
  disc(b, black(), 0, -0.003, 0, 0.03, 0.004, 16);
  for (let i = 0; i < 2; i++) ring(b, enamel(), 0, 0.092 + i * 0.008, 0, 0.035, 0.0016);
}
function kickr(g) {
  const frame = black();
  for (const z of [-0.61, -0.195]) {
    axle(g, frame, 0, 0.044, z, 0.03, 0.564);
    for (const s of sides) {
      axle(g, rubber(), s * 0.275, 0.044, z, 0.034, 0.052, 16);
      rod(g, frame, [s * 0.077, 0.044, z], [s * 0.071, 0.339, -0.377], 0.024, 0.018, 10);
      box(g, satin(), s * 0.278, 0.022, z, 0.045, 0.02, 0.082, 0.005);
      shade(g, s * 0.27, z, 0.115, 0.157, 0.014, 0.417);
    }
    shade(g, 0, z, 0.677, 0.174, 0.017, 0.32);
  }
  const a = group(g, 0, 0.342, -0.374);
  axle(a, frame, 0, 0, 0, 0.121, 0.113, 44);
  for (const s of sides) {
    axle(a, satin(), s * 0.057, 0, 0, 0.113, 0.007, 46);
    axle(a, frame, s * 0.061, 0, 0, 0.104, 0.006, 44);
    hoop(a, paint('#484e52'), s * 0.065, 0, 0, 0.098, 0.0027);
    axle(a, M.brushed, s * 0.069, 0, 0, 0.021, 0.022, 18);
    axle(a, rubber(), s * 0.081, 0, 0, 0.016, 0.018, 18);
    for (let i = 0; i < 13; i++) {
      const t = PI * 0.05 + i * 0.212;
      const vent = box(
        a,
        rubber(),
        s * 0.065,
        -0.076 * Math.sin(t),
        0.076 * Math.cos(t),
        0.003,
        0.023,
        0.006,
        0.001,
      );
      vent.rotation.x = t - PI * 0.44;
    }
  }
  lettering(a, 'wahoo', 0, 0.055, 0.152, 0.036, 0.066, 0, '#f4f4ef', false);
  axle(g, frame, 0, 0.172, -0.549, 0.101, 0.105, 36);
  for (const s of sides) {
    axle(g, satin(), s * 0.052, 0.172, -0.549, 0.092, 0.008, 36);
    hoop(g, M.blackMetal, s * 0.057, 0.172, -0.549, 0.081, 0.005);
    rod(g, frame, [s * 0.06, 0.169, -0.549], [s * 0.061, 0.305, -0.374], 0.029, 0.026);
    axle(g, M.brushed, s * 0.069, 0.171, -0.549, 0.012, 0.006, 16);
  }
}
function mat(parent) {
  const g = group(parent, 0, 0, -0.076);
  const texture = picture(
    'trainer mat',
    (ctx, w, h) => {
      ctx.fillStyle = '#23262a';
      ctx.fillRect(0, 0, w, h);
      const rand = rng(814);
      for (let i = 0; i < 110000; i++) {
        ctx.fillStyle = i % 2 ? '#0000001e' : '#f0f3f715';
        ctx.fillRect(rand() * w, rand() * h, 1.86, 1.3);
      }
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#43474b';
      ctx.beginPath();
      ctx.roundRect(6, 6, w - 12, h - 12, 9);
      ctx.stroke();
      ctx.fillStyle = '#8c8f89';
      ctx.textAlign = 'center';
      ctx.font = 'italic 900 29px Arial';
      ctx.fillText('ZWIFT', w * 0.5, h - 33);
      ctx.fillStyle = '#ed6d2d';
      ctx.fillRect(22, 25, 53, 4);
    },
    512,
    1024,
  );
  box(g, rubber(), 0, 0.008, 0, 0.858, 0.009, 1.7, 0.004);
  plane(g, texture, 0, 0.01262, 0, 0.849, 1.691, -PI / 2);
  shade(g, 0, 0, 0.98, 1.87, 0.008, 0.27);
  shade(g, 0, -0.209, 0.722, 1.296, 0.014, 0.297);
}
export function zwiftRide(g, c) {
  mat(g);
  kickr(g);
  const white = enamel(),
    ink = black();
  const bb = [0.014, 0.276],
    head = [0.383, 0.734],
    seat = [-0.102, 0.688];
  for (const s of sides) {
    rod(g, white, [s * 0.08, 0.342, -0.374], [s * 0.027, 0.549, -0.062], 0.015, 0.017, 10);
    rod(g, white, [s * 0.08, 0.342, -0.374], [s * 0.035, 0.276, 0.014], 0.014, 0.022, 10);
    axle(g, ink, s * 0.09, 0.342, -0.374, 0.014, 0.009, 16);
  }
  tube(g, white, bb, seat, 0.064, 0.065, 0.059, 0.069);
  tube(g, white, bb, [0.397, 0.675], 0.074, 0.095, 0.073, 0.083);
  tube(g, white, seat, head, 0.049, 0.043, 0.049, 0.052);
  tube(g, white, [0.373, 0.767], [0.53, 0.28], 0.068, 0.068, 0.061, 0.061);
  tube(g, rubber(), [0.523, 0.303], [0.606, 0.055], 0.065, 0.064, 0.06, 0.062);
  box(g, ink, 0, 0.037, 0.614, 0.084, 0.049, 0.118, 0.016);
  box(g, rubber(), 0, 0.021, 0.62, 0.09, 0.019, 0.115, 0.008);
  shade(g, 0, 0.614, 0.194, 0.239, 0.014, 0.45);
  lettering(g, 'ZWIFT', 0.225, 0.497, 0.279, 0.053, 0.038, 0.808, '#a4a8aa');
  tube(g, ink, [-0.099, 0.664], [-0.181, 0.921], 0.043, 0.044);
  tube(g, ink, [-0.194, 0.92], [-0.106, 0.92], 0.036, 0.022);
  tube(g, ink, [0.375, 0.754], [0.321, 0.928], 0.048, 0.053);
  tube(g, ink, [0.32, 0.93], [0.411, 0.944], 0.043, 0.037);
  for (const s of sides) {
    for (const [z, y] of [
      [-0.104, 0.68],
      [0.378, 0.744],
      [0.328, 0.927],
    ]) {
      axle(g, satin(), s * 0.042, y, z, 0.009, 0.006, 12);
      axle(g, M.brushed, s * 0.046, y, z, 0.004, 0.003, 7);
    }
    for (let i = 0; i < 10; i++) {
      const m = i % 2 ? satin() : M.brushed;
      box(g, m, s * 0.022, 0.735 + i * 0.016, -0.12 - i * 0.0052, 0.002, 0.0014, i % 2 ? 0.007 : 0.014);
    }
  }
  for (let i = 0; i < 8; i++) {
    const y = 0.727 + i * 0.021;
    box(g, M.brushed, 0, y, -0.132 - i * 0.0068, 0.012, 0.0013, 0.003);
    box(g, paint('#adafae'), 0, y + 0.056, 0.34 - i * 0.0064, 0.019, 0.0012, 0.003);
  }
  for (const [z, y] of [
    [-0.102, 0.667],
    [0.378, 0.744],
    [0.328, 0.927],
  ]) {
    box(g, ink, 0, y, z, 0.081, 0.032, 0.082, 0.005);
    box(g, orange(), -0.043, y, z, 0.013, 0.024, 0.044, 0.004);
  }
  box(g, orange(), 0, 0.679, 0.092, 0.041, 0.04, 0.055, 0.004);
  transmission(g, 0.014, 0.276, [-0.374, 0.342], true);
  saddle(g, 0.959, -0.177);
  cockpit(g, 0.41, 0.944, true);
  bottle(g, 0.035, 0.381, -0.264);
  bottle(g, 0.148, 0.526, 0.813);
  if (c.ridePad) tablet(g);
}
export function floorFan(g) {
  const mat = black(),
    rim = satin();
  for (const s of sides) {
    rod(g, mat, [s * 0.169, 0.038, 0.02], [s * 0.169, 0.235, 0], 0.011);
    box(g, rubber(), s * 0.151, 0.024, 0, 0.043, 0.025, 0.225, 0.011);
    shade(g, s * 0.15, 0, 0.117, 0.244, 0.017, 0.38);
  }
  axle(g, rim, 0, 0.22, 0, 0.024, 0.36);
  const a = group(g, 0, 0.22, 0);
  a.rotation.x = 0.346;
  for (const z of [-0.049, 0.049]) hoopFront(a, rim, z);
  for (let i = 0; i < 5; i++) {
    const b = group(a);
    b.rotation.z = (i * tau) / 5;
    const fin = ball(b, mat, 0, 0.086, 0, 0.043, 0.074, 0.009, 12);
    fin.rotation.y = 0.35;
    fin.rotation.z = 0.237;
  }
  disc(a, mat, 0, 0, 0, 0.046, 0.111).rotation.x = PI / 2;
  for (let i = 0; i < 36; i++) {
    const t = (tau * i) / 36,
      x = Math.sin(t),
      y = Math.cos(t);
    rod(a, mat, [x * 0.166, y * 0.166, -0.049], [x * 0.035, y * 0.035, -0.061], 0.00176, 0.00142, 5);
    rod(a, mat, [x * 0.166, y * 0.166, -0.049], [x * 0.166, y * 0.166, 0.049], 0.0023, 0.0021, 5);
  }
  disc(a, rim, 0, 0, -0.061, 0.035, 0.007).rotation.x = PI / 2;
  disc(a, M.brushed, 0, 0, -0.066, 0.014, 0.004).rotation.x = PI / 2;
  function hoopFront(b, m, z) {
    ring(b, m, 0, 0, z, 0.165, 0.006, true, 42);
    for (const r of [0.073, 0.118, 0.149]) ring(b, m, 0, 0, z, r, 0.0018, true, 40);
  }
}
