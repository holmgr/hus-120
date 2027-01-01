import { planFor, delta as measureDelta } from '../house/survey.js';
import { translate, dist, rad, clamp, footprint, roomAt } from '../house/site.js';
import { part, local, roomBlocks, doorParts, touches, separation, motionRig } from './movement.js';
import { changeOption } from './design.js';

// Rear axle, yaw, front wheel elevation and lift above the floor, metres.
// The wheels are circles in the bike plane even while the frame tilts.
const R = 0.343,
  axles = 0.99,
  carryHeight = 0.235;
const delta = (a, b) => ((((b - a) % 360) + 540) % 360) - 180;
const offset = (p, x, z) => ({ ...p, ...translate(p, x, z) });
export function rackPose(p) {
  const high = p.k === 'bikeRack';
  return {
    ...translate(p, 0, high ? -0.171 : -0.495),
    a: p.a + (high ? 180 : 0),
    tilt: high ? 90 : 0,
    lift: high ? 0.001 : 0,
  };
}
export function bikeParts(p) {
  const c = Math.cos(rad(p.tilt)),
    s = Math.sin(rad(p.tilt)),
    y0 = R + p.lift;
  const piece = (z, y, w, d, h) => {
    const l = z * c - y * s,
      m = y0 + z * s + y * c;
    const r = (h * c + d * s) / 2;
    return local(p, 0, l, w, d * c + h * s, 0, m - r, m + r);
  };
  const wheel = (z) => local(p, 0, z * c, 0.036, 2 * R, 0, y0 + z * s - R, y0 + z * s + R);
  return [
    wheel(0),
    wheel(axles),
    piece(0, -0.045, 0.177, 0.175, 0.305),
    piece(0.964, 0.029, 0.153, 0.126, 0.184),
    piece(0.453, 0.193, 0.144, 0.99, 0.642),
    piece(0.778, 0.372, 0.149, 0.322, 0.34),
    piece(0.188, 0.58, 0.161, 0.314, 0.169),
    piece(0.398, -0.057, 0.336, 0.409, 0.279),
    piece(0.946, 0.488, 0.429, 0.256, 0.238),
  ];
}
export function bikeObstacles(d, p) {
  const blocks = roomBlocks(d, (q) => q.id === p.id || q.k === 'ride');
  if (d.cfg.cycleRoom === 2)
    blocks.push({
      ...part(6.691, 8.769 - measureDelta(d.cfg, 'guest'), 0.966, 0.047, 0, 1.27, 1.942),
      name: 'Print frame',
      fixed: true,
    });
  if (d.cfg.cycleRoom === 1)
    blocks.push({ ...part(0.063, 9.305, 0.047, 0.966, 0, 1.28, 1.944), name: 'Print frame', fixed: true });
  for (const ride of d.pieces.filter((q) => q.k === 'ride')) {
    const add = (z, w, depth, bottom, top) =>
      blocks.push({ ...local(ride, 0, z, w, depth, 0, bottom, top), name: 'Zwift Ride', id: ride.id });
    add(-0.406, 0.607, 0.504, 0, 0.088);
    add(-0.452, 0.202, 0.42, 0, 0.478);
    add(-0.008, 0.192, 0.739, 0.224, 0.826);
    add(0.012, 0.381, 0.42, 0.085, 0.445);
    add(-0.18, 0.19, 0.336, 0.637, 1.05);
    add(0.495, 0.139, 0.387, 0.01, 1.029);
    add(0.459, 0.441, 0.351, 0.776, 1.27);
  }
  for (const door of doorParts(d.cfg).filter(
    (d) => d.id === 'guest' || d.id === 'study' || d.id === 'front',
  )) {
    blocks.push(...door.pose(1).map((b) => ({ ...b, name: 'Open door', leaf: true })));
    const o = door.opening;
    for (const k of [-1, 1])
      blocks.push({
        ...part(
          o.horiz ? (k > 0 ? o.X : o.x) : door.midX,
          o.horiz ? door.midZ : k > 0 ? o.Z : o.z,
          o.horiz ? 0.097 : 0.145,
          o.horiz ? 0.145 : 0.097,
        ),
        name: 'Door frame',
        leaf: true,
      });
  }
  return blocks.filter((b) => {
    const r = footprint(b);
    return r.Z >= 6.5 && r.z < 11.94 && r.X >= -0.03 && r.x < 8.39;
  });
}
export function standParts(p) {
  const b =
    p.k === 'bikeRack'
      ? [
          local(p, 0, -0.526, 0.072, 0.054, 0, 0.008, 1.659),
          local(p, 0, -0.432, 0.146, 0.208, 0, 1.502, 1.649),
          local(p, 0, -0.287, 0.167, 0.453, 0, 0, 0.197),
          local(p, 0, -0.102, 0.354, 0.845, 0, 0, 0.039),
        ]
      : [local(p, 0, -0.492, 0.384, 0.561, 0, 0, 0.039), local(p, 0, -0.741, 0.13, 0.087, 0, 0, 0.22)];
  return b.map((a) => ({ ...a, name: 'Stand', id: 'rack' }));
}
export function mixPose(u, v, t) {
  const f = (k) => u[k] + t * (v[k] - u[k]);
  return { x: f('x'), z: f('z'), tilt: f('tilt'), a: u.a + t * delta(u.a, v.a), lift: f('lift') };
}
function effort(p, q) {
  return (
    dist(p, q) +
    Math.abs(rad(delta(p.a, q.a))) * 0.646 +
    Math.abs(rad(q.tilt - p.tilt)) * 1.075 +
    Math.abs(p.lift - q.lift)
  );
}
function checker(blocks, margin = 0) {
  if (margin) blocks = blocks.map((b) => ({ ...b, w: b.w + 2 * margin, d: b.d + 2 * margin }));
  // Cull far away obstacles once per edge and use the exact same
  // interpolation for the sweep and playback, including rotation.
  return (a, b, spacing = 0.026) => {
    const margin = (a.tilt === 90 && b.tilt === 90 ? 0.896 : 1.55) + dist(a, b) / 2;
    const mx = (a.x + b.x) * 0.5,
      mz = (a.z + b.z) * 0.5;
    const local = blocks.filter(
      (o) => Math.abs(mx - o.x) < margin + (o.w + o.d) / 2 && Math.abs(mz - o.z) < margin + (o.w + o.d) / 2,
    );
    const n = Math.max(1, Math.ceil(effort(a, b) / spacing));
    for (let i = 1; i <= n; i++) {
      const parts = bikeParts(i === n ? b : mixPose(a, b, i / n));
      for (const q of parts) for (const o of local) if (touches(q, o, -0.003)) return o.name;
    }
    return '';
  };
}
// Weighted A* in the horizontal plane plus yaw. Once released from its
// rack the bike may be carried upright, allowing the rider to pivot and
// side-step. Keep the tyres clear of the trainer feet, never the wall.
function carry(start, finish, clear, maxSteps = 5250) {
  if (clear(start, start) || clear(finish, finish)) return null;
  if (!clear(start, finish)) return [finish];
  const open = [],
    seen = new Map(),
    dx = 0.085,
    turn = 15;
  function push(q) {
    let i = open.length;
    while (i && open[(i - 1) >> 1].f > q.f) {
      open[i] = open[(i - 1) >> 1];
      i = (i - 1) >> 1;
    }
    open[i] = q;
  }
  function pop() {
    const a = open[0],
      tail = open.pop();
    if (open.length) {
      let i = 0;
      while (i * 2 + 1 < open.length) {
        let j = i * 2 + 1;
        if (j + 1 < open.length && open[j + 1].f < open[j].f) j++;
        if (open[j].f >= tail.f) break;
        open[i] = open[j];
        i = j;
      }
      open[i] = tail;
    }
    return a;
  }
  function add(from, i, j, r) {
    r = (r + 24) % 24;
    const key = ((i + 130) * 260 + (j + 130)) * 24 + r;
    const p = { ...start, x: start.x + i * dx, z: start.z + j * dx, a: start.a + r * turn };
    if (p.x < 0.18 || p.x > 8.16 || p.z < 7.084 || p.z > 10.824) return;
    const g = from ? from.g + effort(from.p, p) : 0;
    if ((seen.get(key) ?? Infinity) <= g + 0.0001) return;
    if (from && clear(from.p, p)) return;
    seen.set(key, g);
    const f = g + 1.93 * dist(p, finish) + 0.32 * Math.abs(rad(delta(p.a, finish.a)));
    push({ i, j, r, key, p, g, f, from });
  }
  add(null, 0, 0, 0);
  const moves = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ];
  for (let n = 0; open.length && n < maxSteps; n++) {
    const q = pop(),
      { i, j, r, p } = q;
    if (seen.get(q.key) < q.g) continue;
    if (dist(p, finish) < 0.976 && !clear(p, finish)) {
      const path = [finish];
      for (let node = q; node; node = node.from) path.push(node.p);
      path.reverse();
      const out = [];
      for (let a = 0; a < path.length - 1; ) {
        let b = path.length - 1;
        while (b > a + 1 && clear(path[a], path[b], 0.0125)) b--;
        out.push(path[b]);
        a = b;
      }
      return out;
    }
    for (const [x, z] of moves) add(q, i + x, j + z, r);
    add(q, i, j, r + 1);
    add(q, i, j, r - 1);
  }
  return null;
}

export function extraction(d) {
  const p = d.pieces.find((p) => p.id === 'road');
  if (!p || !['bikeRack', 'aeroad'].includes(p.k)) return null;
  const room = roomAt(p.x, p.z, planFor(d.cfg).roomRects),
    guest = room === 'guest',
    high = p.k === 'bikeRack';
  const lift = guest && d.cfg.rideLayout ? 0.301 : carryHeight;
  const world = bikeObstacles(d, p),
    rack = standParts(p),
    obstacles = world.concat(rack);
  const external = checker(world),
    clear = checker(obstacles),
    roomy = checker(obstacles, 0.059);
  const origin = rackPose(p);
  const legs = [];
  let current = origin,
    total = 0,
    reason = '';
  function append(end, label, hit = false, slow = 1) {
    const from = current;
    if (effort(from, end) < 0.00001) return;
    const length = Math.max(0.144, effort(from, end) * slow);
    legs.push({ from, end, start: total, length, label, hit });
    total += length;
    current = end;
  }
  const up = { ...origin, lift };
  let obstacle = external(origin, up, 0.009);
  if (!obstacle) append(up, high ? 'Unhook' : 'Lift clear', true, 1.58);
  else reason = obstacle;
  let released;
  if (!reason) {
    for (const run of high ? [-0.379, -0.309, -0.251] : [0.221, 0.133, 0.067, 0.028]) {
      const q = offset(up, 0, run);
      const vertical = { ...q, tilt: 90, lift };
      const next = high ? vertical : { ...offset(q, 0, 0.172), tilt: 90, lift };
      const hit = external(up, q, 0.009) || clear(q, next, 0.009);
      if (hit) {
        obstacle = hit;
        continue;
      }
      append(q, high ? 'Clear the rack' : 'Clear the stand', true, 1.33);
      append(next, high ? 'Balance upright' : 'Raise the front wheel', false, high ? 1 : 0.85);
      released = next;
      break;
    }
    if (!released) reason = obstacle || 'Stand';
  }
  function section(goal, label) {
    if (reason) return;
    const target = { ...goal, tilt: 90, lift };
    const track = carry(current, target, roomy, 1400) || carry(current, target, clear);
    if (!track) {
      reason = clear(current, target) || 'Narrow turn';
      return;
    }
    for (const step of track) {
      const stop = clear(current, step, 0.0075);
      if (stop) {
        reason = stop;
        return;
      }
      append(step, label);
    }
  }
  if (guest) {
    const shift = measureDelta(d.cfg, 'guestDoor') / 2;
    if (!high && d.cfg.rideLayout && !reason) {
      const turn = { x: 7.934, z: 9.518, a: 180, tilt: 90, lift };
      if (!clear(current, turn)) append(turn, 'Pivot behind the trainer');
      else section(turn, 'Pivot behind the trainer');
    }
    section({ x: 5.174 + shift, z: 9.593, a: 180 }, 'Past the trainer');
    section({ x: 5.155 + shift, z: 8.086, a: 180 }, 'Through the doorway');
    section({ x: 4.188, z: 8.106, a: 90 }, 'Across the landing');
  } else if (room === 'study') {
    const shift = measureDelta(d.cfg, 'studyDoor') / 2;
    section({ x: 1.761, z: 8.175 + shift, a: 90 }, 'Turn to the door');
    section({ x: 2.887, z: 8.176 + shift, a: 90 }, 'Through the doorway');
  } else if (!reason) reason = 'Use a bedroom setup';
  section({ x: 3.076, z: 8.34, a: 0 }, guest ? 'Across the landing' : 'Through the doorway');
  if (!reason) {
    const feet = { ...current, lift: 0 };
    const level = { ...feet, tilt: 0 };
    for (const [to, label] of [
      [feet, 'Rear wheel down'],
      [level, 'Lower the front wheel'],
      [{ ...level, z: 9.003 }, 'Roll to the entrance'],
    ]) {
      const hit = clear(current, to, 0.007);
      if (hit) {
        reason = hit;
        break;
      }
      append(to, label);
    }
  }
  const legAt = (t) => legs.find((l) => l.start + l.length >= total * t) || legs.at(-1);
  function pose(t) {
    if (t <= 0 || !legs.length) return origin;
    if (t >= 1) return current;
    const l = legAt(t);
    const f = clamp((t * total - l.start) / l.length, 0, 1);
    // Ease in on lift and out on placement. Smooth the short waypoints
    // without pausing at every change of heading.
    const blend =
      l.hit || l.label === 'Lower the front wheel' || l.label === 'Roll to the entrance' ? 1 : 0.26;
    return mixPose(l.from, l.end, f * (1 - blend) + blend * f * f * (3 - 2 * f));
  }
  const label = (t) =>
    t <= 0
      ? high
        ? 'Upright rack'
        : 'Floor stand'
      : t >= 1
        ? reason
          ? 'Limited travel'
          : 'At the entrance'
        : legAt(t)?.label || 'Parked';
  return { p, origin, legs, room, lift, high, reason, pose, label, total, obstacles, world, rack };
}

export function bikePreview(base, overrides = {}) {
  let d = base;
  const room = overrides.cycleRoom || base.cfg.cycleRoom || 2;
  if (room !== base.cfg.cycleRoom) d = changeOption(base, 'cycleRoom', room);
  for (const key of ['rideLayout', 'bikeStorage'])
    if (overrides[key] != null && d.cfg[key] !== overrides[key]) d = changeOption(d, key, overrides[key]);
  if (!d.pieces.some((p) => p.id === 'road')) d = changeOption(d, 'bikeStorage', d.cfg.bikeStorage);
  return d;
}
function margin(journey) {
  let min = Infinity,
    at = 0,
    name = '';
  for (let i = 0; i <= 248; i++) {
    const t = i / 248;
    for (const shape of bikeParts(journey.pose(t)))
      for (const b of journey.world) {
        if (
          Math.abs(b.x - shape.x) > (b.w + b.d + shape.w + shape.d) * 0.5 + 0.35 ||
          Math.abs(b.z - shape.z) > (b.w + b.d + shape.w + shape.d) * 0.5 + 0.35
        )
          continue;
        const gap = separation(shape, b);
        if (gap < min) {
          min = gap;
          name = b.name;
          at = t;
        }
      }
  }
  return { min, name, at };
}
export function bikeRig(d) {
  const journey = extraction(d);
  if (!journey) return null;
  const spec = {
    id: 'road',
    axis: 'bike',
    group: 'Aeroad',
    title: 'Canyon Aeroad',
    pose: (t) => bikeParts(journey.pose(t)).concat(journey.rack),
    limit: journey.total ? 1 : 0,
    seconds: Math.max(1.6, journey.total * 0.765),
  };
  const rig = motionRig('bike', d, { parts: [spec], obstacles: journey.obstacles, hide: ['road'] });
  journey.margin = margin(journey);
  rig.journey = journey;
  return rig;
}
export function bikeCamera(journey, t) {
  const p = journey.pose(t),
    guest = journey.room === 'guest';
  const mid = translate(p, 0, 0.495 * Math.cos(rad(p.tilt)) - 0.087 * Math.sin(rad(p.tilt)));
  const y = 0.53 + 0.36 * Math.sin(rad(p.tilt)) + p.lift;
  if (guest && p.x > 4.945)
    return [
      'guest',
      5.49,
      10.655,
      mid.x,
      mid.z,
      y,
      1.396,
      Math.min(96, 65 + Math.max(0, 2.4 - dist(p, { x: 5.49, z: 10.655 })) * 25),
    ];
  if (!guest && p.x < 2.547 && p.z >= 9.27) return ['study', 1.148, 8.17, mid.x, mid.z, y, 1.418, 81];
  if (!guest && p.x < 2.12 && p.z >= 8.483) return ['study', 1.431, 10.572, mid.x, mid.z, y, 1.332, 79];
  if (!guest && p.x < 2.592) return ['hall', 3.755, 8.18, mid.x, mid.z, y, 1.318, 79];
  if (guest && p.x > 4.158) return ['hall', 2.815, 8.227, mid.x, mid.z, y, 1.385, 86];
  if (p.x > 3.51) return ['hall', 3.012, 9.127, mid.x, mid.z, y, 1.363, 92];
  return ['hall', 3.882, 10.723, mid.x, mid.z, y, 1.348, 76];
}
