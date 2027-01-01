import { planFor } from '../house/survey.js';
import { superb as car, rad, translate, footprint } from '../house/site.js';
import { motionRig, local, corners, roomBlocks, cmText } from './movement.js';
import { changeOption } from './design.js';

// Opening angles and hinge positions are estimates on the drawn body,
// not manufacturer measurements. The paint, glass, liner and envelope
// all use the same axes in car coordinates. +Z points toward the nose.
export const bootHinge = { x: 0, y: 1.357, z: -1.85, angle: 88 };
export const doorHinge = (s, front) => ({
  x: (front ? 0.841 : 0.847) * s,
  y: 0,
  z: front ? 1.034 : -0.145,
  angle: front ? 68 : 71,
});
export function carAt(park) {
  return { x: car.x, z: car.z, a: park === 2 ? 180 : 0 };
}
export function localCamera(park, x, z, X, Z, height = 0.82, eye = 1.414, lens = 65) {
  const c = carAt(park),
    from = translate(c, x, z),
    to = translate(c, X, Z);
  return ['front', from.x, from.z, to.x, to.z, height, eye, lens];
}
export function bootProfile(t) {
  const a = rad(bootHinge.angle * t),
    s = Math.sin(a),
    c = Math.cos(a);
  return [
    [0.56, -2.393],
    [0.616, -2.424],
    [0.85, -2.437],
    [1.028, -2.326],
    [1.292, -2.016],
    [1.35, -1.994],
    [1.364, -1.86],
  ].map(([y, z]) => {
    const u = y - bootHinge.y,
      v = z - bootHinge.z;
    return { y: bootHinge.y + u * c - v * s, z: bootHinge.z + v * c + u * s };
  });
}
function tailgate(car) {
  const pose = (t) => {
    const out = [],
      points = bootProfile(t);
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i],
        lo = Math.min(a.y, b.y),
        hi = Math.max(a.y, b.y);
      out.push(local(car, 0, (a.z + b.z) / 2, 1.376, Math.abs(a.z - b.z) + 0.058, 0, lo - 0.031, hi + 0.031));
    }
    return out;
  };
  return pose;
}
function wing(c, hinge, s, front) {
  return (t) => {
    const a = local(c, hinge.x, hinge.z, 0, 0, -s * hinge.angle * t);
    const lens = front ? 1.183 : 1.046;
    const boxes = [
      local(a, s * 0.012, -lens * 0.51, 0.161, lens - 0.023, 0, front ? 0.26 : 0.48, 0.979),
      local(
        a,
        -s * 0.079,
        -lens * (front ? 0.723 : 0.46),
        0.185,
        lens * (front ? 0.652 : 0.918),
        0,
        0.958,
        1.372,
      ),
    ];
    if (front) boxes.push(local(a, s * 0.1, -0.221, 0.218, 0.173, 0, 0.953, 1.11));
    return boxes;
  };
}
export function accessRig(d) {
  const park = d.cfg.park,
    c = carAt(park);
  const obstacles = roomBlocks({ ...d, cfg: { ...d.cfg, park: 0 } }).filter((b) => {
    const f = footprint(b);
    return f.Z > 10.9 && f.x < 9 && f.X > 1.82 && f.z < 18.4;
  });
  const parts = [];
  for (const [id, title, s, front] of [
    ['driver', 'Driver', 1, true],
    ['passenger', 'Passenger', -1, true],
    ['rearLeft', 'Left rear', 1, false],
    ['rearRight', 'Right rear', -1, false],
  ]) {
    const hinge = doorHinge(s, front);
    parts.push({
      id,
      title,
      s,
      front,
      group: 'Side doors',
      axis: 'car',
      hinge,
      angle: hinge.angle,
      seconds: 0.84,
      pose: wing(c, hinge, s, front),
    });
  }
  parts.push({
    id: 'boot',
    title: 'Boot',
    group: 'Tailgate',
    axis: 'boot',
    hinge: bootHinge,
    angle: bootHinge.angle,
    seconds: 1.68,
    pose: tailgate(c),
  });
  const rig = motionRig('car', d, { parts, obstacles });
  rig.park = park;
  rig.parking = planFor(d.cfg).parking;
  return rig;
}
export function carPreview(d, park = d.cfg.park || 1, shift = false) {
  const next = d.cfg.park === park ? d : changeOption(d, 'park', park);
  if (!shift) return next;
  return {
    ...next,
    pieces: next.pieces.map((p) => (p.id === 'frontBay' ? { ...p, x: 6.893, z: 11.721, edited: true } : p)),
  };
}
export function vehicleView(rig, id, detail = true) {
  const park = rig.park,
    { s, front } = rig.get(id).spec;
  const away = park === 2;
  if (id === 'boot') {
    if (away)
      return detail
        ? localCamera(park, -1.876, -4.33, 0, -2.053, 1.086, 1.377, 65)
        : localCamera(park, -3.491, -3.58, 0, -1.139, 1.111, 1.583, 63);
    return detail
      ? localCamera(park, -1.98, -2.562, 0, -2.28, 1.067, 1.461, 74)
      : localCamera(park, 3.37, -1.77, 0, -1.205, 1.019, 1.488, 70);
  }
  if (detail) {
    if (away && s < 0)
      return localCamera(
        park,
        -2.337,
        front ? -0.291 : -1.051,
        -0.752,
        front ? 0.342 : -0.711,
        0.832,
        1.315,
        74,
      );
    return localCamera(
      park,
      s * 2.822,
      front ? -0.893 : -1.94,
      s * 0.755,
      front ? 0.338 : -0.693,
      0.851,
      1.387,
      65,
    );
  }
  return localCamera(park, s * 3.44, away ? 1.343 : -1.343, 0, 0.0, 0.855, 1.475, 88);
}
export function parkingReport(rig, id) {
  const { parking } = rig;
  const { spec, target, limit, stop, reason } = rig.get(id);
  const c = carAt(rig.park),
    carSide = c.a === 180 ? -1 : 1;
  const line =
    spec.axis === 'boot' ? (carSide === 1 ? 'apron' : 'street') : spec.s * carSide === 1 ? 'side' : 'path';
  const beyond = (t) => {
    const verts = spec.pose(t).flatMap(corners);
    return Math.max(
      ...verts.map((p) =>
        line === 'apron'
          ? parking.z - p.z
          : line === 'street'
            ? p.z - parking.Z
            : line === 'side'
              ? p.x - parking.X
              : parking.x - p.x,
      ),
    );
  };
  let max = -Infinity,
    safe = limit;
  for (let i = 0; i <= 100; i++) {
    const t = i * 0.01 * limit,
      r = beyond(t);
    max = Math.max(max, r);
    if (r > 0 && t < safe) safe = Math.max(0, t - 0.01 * limit);
  }
  const now = beyond(target);
  const bound = {
    apron: 'house-side edge',
    street: 'street edge',
    side: 'garden-side edge',
    path: 'path-side edge',
  }[line];
  const limitLabel = stop || reason;
  const action = limitLabel ? (stop ? 'Stops at ' : 'Limited by ') + limitLabel.toLowerCase() + '. ' : '';
  let msg =
    now > 0 && line === 'path'
      ? cmText(now) + ' over the entrance path.'
      : (now <= 0 ? cmText(-now) + ' inside the ' : cmText(now) + ' beyond the ') + bound + '.';
  if (spec.axis === 'boot') {
    const shape = bootProfile(target);
    const height = Math.max(...shape.map((p) => p.y)) + 0.031;
    msg += ' Top edge ' + cmText(height) + ' high.';
  }
  const hint =
    max > 0
      ? 'The sweep reaches ' + cmText(max) + ' beyond the ' + bound + '.'
      : 'The sweep stays inside the parking bay.';
  return {
    detail: action + msg,
    hint:
      hint + (max > 0 ? ' Keep within ' + Math.floor(safe * spec.angle) + '° to stay inside the bay.' : ''),
    line,
    now,
    max,
    safe,
    warning: !!limitLabel || now > 0,
    amount: target ? Math.round(spec.angle * target) + '°' : 'Closed',
  };
}
