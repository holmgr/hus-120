import { PI, clamp } from '../house/site.js';
import { M, cloth, corduroy } from '../rendering/materials.js';
import { box, group, disc, shade, seam, curve, batch, patch, rod } from '../rendering/geometry.js';
import { color } from '../planner/design.js';
import { softbox, blanket, pillow } from './seating.js';
import { quilt } from '../house/private.js';
import { sleepers, madeUp } from './sweef.js';
import { sofaPose } from './sofa-motion.js';

const ease = (x) => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};
function slideTo(group, t, travel) {
  group.position.z = travel * ease(t / 0.72);
  group.position.y = 0.019 * Math.sin(PI * clamp(t / 0.72, 0, 1));
}
function tuck(g, m, fabric, accent) {
  const [width, length] = m.bed;
  const topper = cloth('#eeeae0'),
    w = Math.min(m.w - 2 * m.arm - 0.016, length),
    d = width - 0.027;
  softbox(g, topper, 0, 0.487, 0, w, 0.065, d, 0.031, 0.004);
  seam(g, topper, 0, 0.501, 0, w - 0.004, d - 0.007, 0.038, 0.0022);
  const linens = group(g, 0, -0.055, 0, 90);
  for (const sign of [-1, 1]) {
    const p = pillow(
      linens,
      sign * width * 0.237,
      0.64,
      -w / 2 + 0.292,
      width * 0.456,
      0.501,
      '#f8f6f1',
      -1.466,
      0.032 * sign,
      false,
      0.104,
    );
    p.rotation.y = sign * 0.025;
  }
  const duvet = quilt(linens, width, w, fabric, true);
  // Sample the quilt underneath to keep the folded throw on the fabric.
  const wool = cloth(accent, true);
  function woven(u, v, layer = 0) {
    const t = 0.62 + v * 0.268 + 0.02 * u + 0.006 * Math.sin(11 * u) + 0.014 * layer;
    const [x, y, z] = duvet(0.013 + u * 0.976, t);
    const ripple = 0.005 * Math.cos(11 * u + 7 * v) + 0.0025 * Math.sin(21 * v - 5 * u);
    return [x, y + 0.008 + 0.013 * layer + ripple, z];
  }
  for (const layer of [0, 1]) {
    patch(linens, wool, 108, 38, (u, v) => woven(u, v, layer), [width / 0.37, 1], true);
    for (const v of [0, 1])
      curve(
        linens,
        wool,
        Array.from({ length: 87 }, (_, j) => woven(j / 86, v, layer)),
        0.0044,
        108,
        5,
      );
  }
  for (let i = 0; i < 66; i++) {
    const u = (i + 0.5) / 66,
      at = woven(u, 1, 1);
    const [x, y, z] = woven(u, 1.128 + 0.018 * Math.sin(i), 0);
    rod(linens, wool, at, [x + 0.008 * Math.cos(i), y, z], 0.005, 0.0027, 5);
  }
}

// Build separate slides and hinges. At rest the whole assembly can share
// ordinary room batches. During a pull, only the changing parts need draws.
export function sleeper(g, p, c, motion = null) {
  const m = sleepers[p.k],
    { w, d, arm } = m,
    inner = w - arm * 2,
    back = -d / 2;
  const guest = p.r === 'guest',
    tint = color(c, guest ? 'guestLinen' : 'upholstery');
  const accent = guest ? '#ddc6b7' : color(c, 'accents');
  const mat = !guest && c.sofaWeave ? cloth(tint) : corduroy(tint, !!m.whole);
  const trim = cloth(tint),
    state = sofaPose(p);
  const moving = (o, fn) => {
    if (!motion) {
      fn(state);
      return;
    }
    batch(o);
    motion.actions.push(fn);
  };
  const frame = motion ? group(g) : g;
  // Short round feet, shallow rear panel, upholstered rails and arm welts.
  for (const s of [-1, 1]) {
    const x = (s * (w - arm)) / 2,
      lid = m.whole && s < 0;
    for (const z of [-1, 1])
      disc(frame, M.black, x, 0.017, z * (d / 2 - 0.09), Math.min(0.032, arm * 0.39), 0.034);
    const height = m.armH - (lid ? 0.025 : 0);
    softbox(
      frame,
      mat,
      x,
      (height + 0.031) / 2,
      0,
      arm - 0.007,
      height - 0.034,
      d - 0.008,
      Math.min(0.037, arm * 0.39),
      0.004,
    );
    seam(frame, trim, x, height - 0.03, 0, arm - 0.006, d - 0.005, 0.026, 0.0031);
    // Ends have a fine vertical seam running down each side.
    for (const a of [-1, 1]) {
      const ax = x + a * (arm / 2 - 0.018);
      curve(
        frame,
        trim,
        [
          [ax, 0.063, d / 2 - 0.012],
          [ax, 0.32, d / 2 - 0.007],
          [ax, height - 0.043, d / 2 - 0.009],
          [ax, height - 0.011, d / 2 - 0.034],
          [ax, height - 0.004, 0],
          [ax, height - 0.014, back + 0.023],
        ],
        0.0029,
        42,
        5,
      );
    }
    if (lid) box(frame, M.walnut, x, height + 0.012, 0, arm + 0.005, 0.022, d, 0.006, 3);
  }
  softbox(frame, mat, 0, 0.279, back + 0.037, inner, 0.489, 0.071, 0.019, 0.002);
  box(frame, trim, 0, 0.129, back + 0.292, inner - 0.027, 0.178, 0.491, 0.014);
  shade(frame, 0, 0, w * 1.35, d * 1.43, 0.023, 0.47);
  if (motion) batch(frame);
  const number = m.whole ? 1 : 2,
    span = inner / number;
  for (let i = 0; i < number; i++) {
    const x = (i + 0.5 - number / 2) * span,
      ww = span - 0.013;
    const slide = group(g, x, 0, 0);
    const length = d - 0.209,
      centre = d / 2 - length / 2 - 0.009;
    const front = d / 2 - 0.015;
    for (const a of [-1, 1])
      for (const s of [-1, 1])
        disc(slide, M.black, a * (ww / 2 - 0.108), 0.019, centre + s * (length * 0.5 - 0.088), 0.037, 0.038);
    softbox(slide, mat, 0, 0.145, centre - 0.009, ww - 0.02, 0.222, length - 0.036, 0.034, 0.003);
    // The full-width mechanism moves as one piece. Two separately
    // stuffed covers on it compress into a stitched centre fold.
    if (m.whole)
      for (const side of [-1, 1]) {
        softbox(
          slide,
          mat,
          side * ww * 0.25,
          0.35,
          centre,
          ww * 0.5 - 0.005,
          0.181,
          length,
          0.049,
          0.012,
          false,
          side + 3,
        );
      }
    else softbox(slide, mat, 0, 0.35, centre, ww, 0.181, length, 0.054, 0.012, false, i + 5);
    seam(slide, trim, 0, 0.291, centre, ww + 0.004, length + 0.003, 0.063, 0.0034);

    // The full-width slider has two upholstered panels and a fabric grip.
    if (m.whole) {
      // A folded grip sits at the centre of the moving front rail.
      for (const sign of [-1, 1])
        curve(
          slide,
          trim,
          [
            [-0.079, 0.242, front - 0.007],
            [-0.054, 0.224, front + 0.017],
            [0, 0.219, front + 0.024],
            [0.054, 0.224, front + 0.017],
            [0.079, 0.242, front - 0.007],
          ].map(([x, y, z]) => [x, y + sign * 0.007, z]),
          0.0041,
          28,
          5,
        );
      box(slide, trim, 0, 0.216, front - 0.004, 0.149, 0.046, 0.017, 0.007);
      box(slide, trim, 0, 0.202, front + 0.005, 0.151, 0.009, 0.005, 0.002);
    }
    const hinge = group(g, x, 0.341, back + 0.112);
    const depth = m.open - d + 0.143;
    softbox(hinge, mat, 0, depth / 2 - 0.05, 0, ww, depth, 0.197, 0.045, 0.009);
    const piping = group(hinge, 0, depth / 2 - 0.05, 0);
    piping.rotation.x = PI / 2;
    seam(piping, trim, 0, 0.07, 0, ww, depth, 0.051, 0.003);
    moving(slide, (pose) => slideTo(slide, pose.seats[i], m.open - d));
    moving(hinge, (pose) => {
      hinge.rotation.x = (PI / 2) * ease((pose.seats[i] - 0.33) / 0.67);
    });
  }
  // The spare bolster replaces the upright section on the extended side.
  // Leave the sleeping surface free for the topper in bed mode.
  const canNeedPillows = !madeUp(p) || motion?.from.bed < 1;
  if (canNeedPillows)
    for (let i = 0; i < 2; i++) {
      const sign = i === 0 ? -1 : 1,
        side = group(g, sign * inner * 0.25, 0, back);
      const small = p.k === 'gorBaby',
        height = m.height - 0.393;
      const backCushion = pillow(
        side,
        0,
        0.426 + height * 0.48,
        0.286,
        inner * 0.512,
        height,
        mat,
        -0.207,
        sign * 0.045,
        false,
        small ? 0.136 : 0.172,
      );
      backCushion.rotation.y = -sign * 0.012;
      if (!small) {
        const lumbar = pillow(
          side,
          sign * 0.012,
          0.614,
          0.465,
          inner * 0.422,
          0.405,
          mat,
          -0.328,
          -sign * 0.077,
          false,
          0.126,
        );
        lumbar.rotation.y = -sign * 0.102;
      }
      const offset = inner * 0.25 - 0.232;
      const cushion = pillow(
        side,
        sign * offset,
        0.614,
        small ? 0.492 : 0.713,
        0.407,
        0.409,
        i === 0 ? accent : '#e5daca',
        -0.356,
        -sign * 0.219,
        true,
        0.112,
      );
      cushion.rotation.y = -sign * 0.236;
      if (i === 0 && !small) {
        const extra = pillow(
          side,
          0.098,
          0.596,
          0.776,
          0.357,
          0.333,
          guest ? '#f0e2d4' : '#705849',
          -0.348,
          0.14,
          true,
          0.088,
        );
        extra.rotation.y = 0.176;
      }
      moving(side, (pose) => {
        const t = pose.seats[i],
          arc = Math.sin(t * PI),
          lift = ease(pose.bed * 1.85);
        side.visible = lift < 1;
        side.position.set(sign * inner * 0.25, 0.113 * arc + lift * 0.251, back - 0.08 * t + 0.237 * arc);
        side.rotation.x = 0.051 * t;
        side.scale.y = 1 - 0.054 * t;
      });
    }
  if (madeUp(p) || motion?.from.bed > 0) {
    const bed = group(g, 0, 0, back + m.open - m.bed[0] * 0.5 - 0.011);
    tuck(bed, m, guest ? tint : '#dbd0c0', accent);
    moving(bed, (pose) => {
      bed.visible = pose.bed >= 0.52;
      bed.position.y = (1 - ease((pose.bed - 0.52) / 0.48)) * 0.11;
    });
  }
  if (canNeedPillows) {
    const toss = group(g),
      side = -1;
    blanket(
      toss,
      side * inner * 0.245,
      0.465,
      -0.012,
      Math.min(0.665, inner * 0.289),
      d / 2 + 0.021,
      0.293,
      accent,
      side * 2,
    );
    moving(toss, (pose) => {
      slideTo(toss, pose.seats[0], m.open - d);
      toss.visible = pose.bed < 0.54;
    });
  }
}
