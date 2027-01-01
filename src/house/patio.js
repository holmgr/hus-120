import { canopyPlan } from './outdoors.js';
import { M, material, wood, cloth, ceramic } from '../rendering/materials.js';
import { box, group, disc, ring, turn, rod, shade, curve } from '../rendering/geometry.js';
import { PI, rad } from './site.js';
import { color } from '../planner/design.js';
import { softbox } from '../furniture/seating.js';
import { fruit, votive, plant } from './decor.js';

export function pergola(l, h, c) {
  const plan = canopyPlan(c);
  if (!plan) return;
  const { x, X, z, Z, top, bottom, angle, size } = plan;
  const timber = c.pergola === 1;
  const graphite = material('powder-coated aluminium', {
    color: '#464847',
    metalness: 0.49,
    roughness: 0.378,
  });
  const edge = timber ? wood('#bf9569') : graphite,
    blade = timber
      ? wood('#d3af87')
      : material('aluminium blade', { color: '#656965', metalness: 0.384, roughness: 0.348 });
  const post = timber ? wood('#bc956c', true) : graphite;
  const w = X - x,
    d = Z - z,
    cx = (X + x) * 0.5,
    cz = (Z + z) * 0.5;
  for (const a of [x, X]) {
    const s = a === x ? 1 : -1;
    for (const b of [z, Z]) {
      const t = b === z ? 1 : -1;
      box(l, M.blackMetal, a, -0.037, b, size + 0.014, 0.013, size + 0.014, 0.003);
      box(l, post, a, (bottom - 0.031) * 0.5, b, size, bottom + 0.031, size, 0.005, 2);
      box(l, timber ? M.brushed : graphite, a, 0.016, b, size + 0.006, 0.091, size + 0.006, 0.002);
      for (const q of [-1, 1])
        for (const axis of [0, 1]) {
          const stud = disc(
            l,
            M.brushed,
            a + q * (axis ? size * 0.51 : 0),
            0.026,
            b + q * (axis ? 0 : size * 0.51),
            0.006,
            0.009,
            8,
          );
          if (axis) stud.rotation.z = PI / 2;
          else stud.rotation.x = PI / 2;
        }
      shade(l, a, b, 0.34, 0.34, -0.042, 0.53);
      if (timber) {
        // Housed diagonal knee braces and paired bolt heads.
        const strut = group(h, a + s * 0.184, bottom - 0.179, b);
        strut.rotation.z = (-s * PI) / 4;
        box(strut, post, 0, 0, 0, 0.081, 0.47, 0.074, 0.004);
        for (const v of [-1, 1])
          for (const f of [-1, 1]) {
            disc(strut, M.blackMetal, 0, 0.168 * v, 0.037 * f, 0.01, 0.004, 9).rotation.x = PI / 2;
          }
        const cross = group(h, a, bottom - 0.179, b + t * 0.184);
        cross.rotation.x = (t * PI) / 4;
        box(cross, post, 0, 0, 0, 0.069, 0.468, 0.084, 0.004);
      }
    }
    const beam = group(h, a, (bottom + top) * 0.5, cz, 90);
    box(beam, edge, 0, 0, 0, d - size, top - bottom, size, 0.004);
    box(beam, M.blackMetal, 0, -0.013, 0.051 * s, d - size, 0.047, 0.012, 0.002);
  }
  for (const b of [z, Z]) box(h, edge, cx, (bottom + top) * 0.5, b, w + size, top - bottom, size, 0.005);
  const number = 17,
    span = (d - size) / number;
  for (let i = 0; i < number; i++) {
    const at = z + size / 2 + span * (i + 0.5);
    const pivot = group(h, cx, top - 0.073, at);
    pivot.rotation.x = rad(-angle);
    const len = w - size - 0.024;
    box(pivot, blade, 0, 0, 0, len, timber ? 0.031 : 0.024, span - 0.005, 0.005, 2);
    if (!timber)
      for (const e of [-1, 1])
        box(pivot, graphite, 0, e * 0.015, e * (span * 0.5 - 0.007), len, 0.014, 0.009, 0.002);
    for (const s of [-1, 1])
      disc(pivot, M.blackMetal, s * (len * 0.5 + 0.006), 0, 0, 0.013, 0.024, 10).rotation.z = PI / 2;
  }
}

export function lounger(g, p, c) {
  const m = wood('#af7a51', false, 'teak'),
    tint = color(c, 'deckCloth'),
    cushion = cloth(tint);
  const l = group(g);
  l.scale.set(p.w / 0.747, 1, p.d / 2.01);
  const pitch = rad([0, 31, 57][c.sunrest]);
  for (const s of [-1, 1]) {
    const x = s * 0.325;
    const frame = group(l, x, 0.249, 0, 90);
    box(frame, m, 0, 0, 0, 1.937, 0.092, 0.057, 0.011, 3);
    box(l, m, x, 0.123, 0.861, 0.056, 0.245, 0.061, 0.006);
    disc(l, M.blackMetal, x, 0.007, 0.861, 0.026, 0.014, 14);
    box(l, m, x, 0.174, -0.838, 0.05, 0.185, 0.061, 0.005);
    const wheel = group(l, x, 0.083, -0.838);
    disc(wheel, M.blackMetal, s * 0.011, 0, 0, 0.083, 0.045, 34).rotation.z = PI / 2;
    disc(wheel, m, s * 0.035, 0, 0, 0.072, 0.012, 32).rotation.z = PI / 2;
    disc(wheel, M.brushed, s * 0.043, 0, 0, 0.018, 0.009, 16).rotation.z = PI / 2;
    for (const z of [-0.838, 0.861]) shade(l, x, z, 0.26, 0.23, 0.004, 0.52);
    for (const z of [-0.81, -0.241, 0.855])
      disc(l, M.brushed, s * 0.353, 0.251, z, 0.006, 0.003, 8).rotation.z = PI / 2;
  }
  shade(l, 0, 0, 0.985, 2.52, 0.005, 0.34);
  for (const s of [-1, 1]) box(l, m, 0, 0.243, s * 0.952, 0.637, 0.086, 0.041, 0.005);
  const hinge = group(l, 0, 0.312, -0.233);
  hinge.rotation.x = pitch;
  for (const s of [-1, 1]) {
    disc(l, M.blackMetal, s * 0.306, 0.306, -0.233, 0.022, 0.032, 17).rotation.z = PI / 2;
    box(hinge, m, s * 0.286, -0.027, -0.361, 0.038, 0.057, 0.719, 0.007);
    if (pitch)
      rod(
        l,
        M.brushed,
        [s * 0.273, 0.26, -0.856],
        [s * 0.273, 0.306 + Math.sin(pitch) * 0.517, -0.233 - Math.cos(pitch) * 0.517],
        0.011,
        0.011,
        10,
      );
  }
  for (let i = 0; i < 18; i++) {
    const back = i < 7;
    box(
      back ? hinge : l,
      m,
      0,
      back ? 0 : 0.311,
      back ? -0.054 - i * 0.104 : -0.177 + (i - 7) * 0.109,
      0.698,
      0.03,
      0.096,
      0.006,
    );
  }
  softbox(l, cushion, 0, 0.371, 0.36, 0.671, 0.09, 1.177, 0.039, 0.006, false, 16);
  softbox(hinge, cushion, 0, 0.059, -0.376, 0.671, 0.091, 0.734, 0.039, 0.006, false, 15);
  const head = cloth(c.deckCloth === 1 ? '#af8066' : '#eee5d9', true);
  softbox(hinge, head, 0, 0.144, -0.581, 0.532, 0.114, 0.247, 0.053, 0.017, false, 9);
  for (const side of [-1, 1]) box(hinge, head, 0.32 * side, 0.074, -0.584, 0.04, 0.027, 0.059, 0.006);
}

export function trolley(g, p) {
  const m = M.teak,
    ink = M.blackMetal;
  const l = group(g);
  l.scale.set(p.w / 0.86, 1, p.d / 0.493);
  shade(l, 0, 0, 1.148, 0.759, 0.007, 0.28);
  for (const s of [-1, 1]) {
    for (const f of [-1, 1]) {
      const x = 0.371 * s,
        z = 0.196 * f;
      box(l, ink, x, 0.451, z, 0.029, 0.715, 0.029, 0.004);
      disc(l, ink, x, 0.056, z, 0.056, 0.044, 16).rotation.z = PI / 2;
      disc(l, M.brushed, x + s * 0.023, 0.056, z, 0.029, 0.004, 14).rotation.z = PI / 2;
      disc(l, M.steel, x + s * 0.026, 0.056, z, 0.008, 0.006, 8).rotation.z = PI / 2;
      shade(l, x, z, 0.18, 0.164, 0.004, 0.6);
    }
    curve(
      l,
      ink,
      [
        [s * 0.37, 0.799, -0.196],
        [s * 0.394, 0.893, -0.196],
        [s * 0.397, 0.911, -0.158],
        [s * 0.397, 0.911, 0.158],
        [s * 0.394, 0.893, 0.196],
        [s * 0.37, 0.799, 0.196],
      ],
      0.015,
      21,
      8,
    );
    rod(l, m, [s * 0.397, 0.911, -0.121], [s * 0.397, 0.911, 0.121], 0.019, 0.019, 16);
    for (const y of [0.191, 0.807]) box(l, ink, 0, y, 0.226 * s, 0.78, 0.062, 0.015, 0.006);
  }
  for (const y of [0.189, 0.81])
    for (let i = 0; i < 8; i++) box(l, m, 0, y, (i - 3.5) * 0.053, 0.717, 0.038, 0.049, 0.004);
  for (let i = 0; i < 6; i++)
    turn(
      l,
      ceramic('#ece7dc'),
      0.139,
      0.214 + i * 0.019,
      0.004,
      [
        [0, 0],
        [0.069, 0],
        [0.079, 0.004],
        [0.116, 0.027],
        [0.115, 0.031],
        [0.107, 0.03],
        [0.067, 0.01],
        [0, 0.01],
      ],
      26,
    );
  for (const x of [-0.202, -0.113])
    for (const z of [-0.074, 0.039]) {
      const glaze = ceramic(z < 0 ? '#976146' : '#98aaaa');
      turn(
        l,
        glaze,
        x,
        0.212,
        z,
        [
          [0, 0],
          [0.031, 0],
          [0.04, 0.01],
          [0.041, 0.092],
          [0.038, 0.093],
          [0.034, 0.009],
          [0, 0.009],
        ],
        20,
      );
      ring(l, glaze, x, 0.261, z + 0.042, 0.021, 0.005, true, 16).rotation.y = PI / 2;
    }
  fruit(l, -0.148, 0.829, 0.007, 0.825);
  plant(l, 0.206, 0.829, -0.071, 0.254, 'pale', 'ficus', 839);
  votive(l, 0.131, 0.83, 0.078, 0.96);
}
