import { planFor } from '../house/survey.js';
import { PI, rad, clamp, translate, W, footprint, pointGap } from '../house/site.js';
import { staticSolids, kindName } from './design.js';
import { silhouettes } from './clearance.js';

// Metres, clockwise-positive in Three's Y-up frame. A part can have
// several smaller boxes and a height range. Never use a single bounding
// rectangle for the entire sweep of an angled door or a bicycle.
export function part(x, z, w, d, a = 0, lo = 0, hi = 2.1) {
  return { x, z, w, d, a, lo, hi };
}
export function local(p, x, z, w, d, angle = 0, lo = 0, hi = 2.1) {
  const q = translate(p, x, z);
  return part(q.x, q.z, w, d, p.a + angle, lo, hi);
}
export function shapeOf(b, name = 'Wall') {
  return { ...part((b.x + b.X) / 2, (b.z + b.Z) / 2, b.X - b.x, b.Z - b.z), name };
}
export function vertex(b, u, v) {
  return translate(b, b.w * 0.5 * u, b.d * 0.5 * v);
}
export const corners = (b) => [vertex(b, -1, -1), vertex(b, 1, -1), vertex(b, 1, 1), vertex(b, -1, 1)];
// Separating axes are exact for contact. Measure corner-to-edge distance
// separately when an actual gap, rather than a yes/no result, is needed.
export function touches(a, b, epsilon = 0.0003) {
  if (a.hi <= b.lo + epsilon || b.hi <= a.lo + epsilon) return false;
  const dx = b.x - a.x,
    dz = b.z - a.z;
  if (Math.abs(dx) > (a.w + a.d + b.w + b.d) * 0.5 || Math.abs(dz) > (a.w + a.d + b.w + b.d) * 0.5)
    return false;
  const r = rad(a.a),
    s = rad(b.a),
    x = Math.cos(r),
    z = Math.sin(r),
    X = Math.cos(s),
    Z = Math.sin(s);
  const c = Math.abs(x * X + z * Z),
    k = Math.abs(x * Z - z * X);
  return (
    Math.abs(dx * x - dz * z) < 0.5 * (a.w + b.w * c + b.d * k) - epsilon &&
    Math.abs(dx * z + dz * x) < 0.5 * (a.d + b.d * c + b.w * k) - epsilon &&
    Math.abs(dx * X - dz * Z) < 0.5 * (b.w + a.w * c + a.d * k) - epsilon &&
    Math.abs(dx * Z + dz * X) < 0.5 * (b.d + a.d * c + a.w * k) - epsilon
  );
}
export function separation(a, b) {
  if (a.hi <= b.lo || b.hi <= a.lo) return Infinity;
  if (touches(a, b)) return 0;
  let gap = Infinity;
  for (const v of corners(a)) gap = Math.min(gap, pointGap(v, b));
  for (const v of corners(b)) gap = Math.min(gap, pointGap(v, a));
  return gap;
}
export function barrier(b) {
  return { ...footprint(b), shape: b };
}
const shortName = {
  round: 'dining set',
  long: 'dining set',
  banquette: 'dining set',
  chair: 'chair',
  table: 'coffee table',
};
const heights = {
  turboFan: 0.408,
  table: 0.499,
  decktable: 0.486,
  desk: 1.55,
  pouf: 0.5,
  media: 0.61,
  round: 0.83,
  banquette: 0.83,
  long: 0.83,
  decksofa: 0.94,
  chair: 0.94,
  sofa: 1.04,
  alfresco: 0.92,
  sideboard: 1.16,
  bedside: 0.59,
  bed: 1.18,
  planter: 0.994,
};
export function roomBlocks(d, skip = null) {
  const features = staticSolids(d.cfg).map((b) => ({
    ...shapeOf(b, b.zone ? 'Hedge' : b.kind || 'Wall'),
    fixed: true,
    zone: b.zone,
    kind: b.kind,
  }));
  for (const p of d.pieces) {
    if (skip?.(p)) continue;
    for (const a of silhouettes(p))
      features.push({
        ...part(a.x, a.z, a.w, a.d, a.a, 0, heights[p.k] || 2.1),
        name: shortName[p.k] || kindName(p),
        id: p.id,
      });
  }
  return features;
}
// First contact over the whole motion. A shutter can hit an obstruction
// halfway through even when neither the closed nor open position does.
export function sweep(shape, obstacles, steps = 96) {
  function collision(t) {
    const moving = shape(t);
    for (const box of moving) for (const obstacle of obstacles) if (touches(box, obstacle)) return obstacle;
    return null;
  }
  for (let i = 0; i <= steps; i++) {
    const stop = collision(i / steps);
    if (stop) {
      let lo = Math.max(0, (i - 1) / steps),
        hi = i / steps;
      for (let j = 0; j < 12; j++) {
        const t = (lo + hi) * 0.5;
        if (collision(t)) hi = t;
        else lo = t;
      }
      return { limit: Math.max(0, lo - 0.003), stop: stop.name || 'Obstacle' };
    }
  }
  return { limit: 1, stop: '' };
}

export const kitchenWall = W - 0.005;
export const lowerBays = [0.042, 0.642, 1.442, 1.852, 2.263, 2.863, 3.311];
export const upperBays = [0.045, 0.64, 1.046, 1.45, 1.85, 2.26, 2.867, 3.296];
export const wardrobes = [
  [0.024, 3.071, 'bed', 'Bedroom'],
  [4.686, 7.487, 'hall', 'Hall'],
];
const drawerNames = {
  1: ['Sorting bins', 'Sink drawer'],
  2: ['Mixing bowls', 'Plates', 'Cutlery'],
  3: ['Pans', 'Saucepans', 'Tools'],
  5: ['Oils', 'Dry goods', 'Spices'],
};
const upperNames = [
  'Coffee',
  'Cups',
  'Glasses',
  'Side plates',
  'Bowls',
  'Above hood',
  'Jars',
  'Top left',
  'Top right',
];
const kitchen = part(kitchenWall, 0, 0, 0, -90);
const folded = (x1, x2, z, y, h, t) => {
  const depth = h * Math.sin((t * PI) / 2) + 0.066;
  return [
    local(
      kitchen,
      (x1 + x2) / 2,
      z + depth / 2 - 0.034,
      x2 - x1 - 0.012,
      depth,
      0,
      y - 0.026,
      y + h * Math.cos((t * PI) / 2) + 0.054,
    ),
  ];
};
const panel =
  (x1, x2, z, left, y, h, thickness = 0.032) =>
  (t) => {
    const pivot = local(kitchen, left ? x1 + 0.005 : x2 - 0.005, z, 0, 0, (left ? -90 : 90) * t);
    return [
      local(
        pivot,
        (left ? 1 : -1) * ((x2 - x1) * 0.5 - 0.005),
        -0.005,
        x2 - x1 - 0.011,
        thickness,
        0,
        y,
        y + h,
      ),
    ];
  };
export function kitchenParts() {
  const controls = [];
  for (const i of [2, 3, 5, 1]) {
    const x1 = lowerBays[i],
      x2 = lowerBays[i + 1],
      ys = i === 1 ? [0.125, 0.525, 0.873] : [0.125, 0.421, 0.703, 0.873];
    for (let j = ys.length - 2; j >= 0; j--) {
      const id = 'drawer' + i + j,
        y = ys[j],
        top = ys[j + 1],
        travel = i === 1 && j === 1 ? 0.381 : 0.465;
      controls.push({
        id,
        title: drawerNames[i][j],
        group: 'Drawers',
        x1,
        x2,
        y,
        top,
        travel,
        axis: 'slide',
        z: 0.607,
        pose: (t) => [
          local(
            kitchen,
            (x1 + x2) * 0.5,
            0.603 + t * travel * 0.5,
            x2 - x1 - 0.009,
            0.061 + t * travel,
            0,
            y,
            top,
          ),
        ],
      });
    }
  }
  for (let i = 0; i < 9; i++) {
    const x1 = i < 7 ? upperBays[i] : 3.334 + 0.6 * (i - 7),
      x2 = i < 7 ? upperBays[i + 1] : x1 + 0.6;
    const left = i < 7 ? i % 2 === 0 : i === 7,
      z = i < 7 ? 0.357 : 0.626,
      y = i === 0 ? 1.877 : i < 7 ? 1.474 : 2.051,
      top = i < 7 ? 2.437 : 2.457;
    controls.push({
      id: 'shelf' + i,
      title: upperNames[i],
      group: 'Cupboards',
      x1,
      x2,
      y,
      top,
      z,
      left,
      angle: 90,
      axis: 'hinge',
      pose: panel(x1, x2, z, left, y, top - y),
    });
  }
  for (const [id, title, x1, x2, z, y, h] of [
    ['dish', 'Dishwasher', 0.042, 0.642, 0.607, 0.124, 0.748],
    ['oven', 'Oven', 2.263, 2.863, 0.63, 0.197, 0.554],
  ]) {
    controls.push({
      id,
      title,
      group: 'Appliances',
      x1,
      x2,
      z,
      y,
      top: y + h,
      angle: 90,
      axis: 'down',
      pose: (t) => folded(x1, x2, z, y, h, t),
    });
  }
  controls.push({
    id: 'micro',
    title: 'Microwave',
    group: 'Appliances',
    x1: 0.06,
    x2: 0.512,
    z: 0.379,
    left: true,
    y: 1.51,
    top: 1.844,
    angle: 90,
    axis: 'hinge',
    pose: panel(0.06, 0.512, 0.379, true, 1.51, 0.334),
  });
  for (const [i, title] of ['Fridge', 'Freezer'].entries()) {
    const x1 = 3.334 + 0.6 * i,
      x2 = x1 + 0.6,
      left = !i;
    controls.push({
      id: i ? 'freezer' : 'fridge',
      title,
      group: 'Appliances',
      x1,
      x2,
      z: 0.646,
      left,
      y: 0.11,
      top: 2.02,
      angle: 90,
      axis: 'hinge',
      pose: panel(x1, x2, 0.633, left, 0.11, 1.91, 0.083),
    });
  }
  return controls;
}
export function wardrobeParts() {
  return wardrobes.flatMap(([l, r, room, group]) =>
    Array.from({ length: 4 }, (_, j) => {
      const step = (r - l) / 4,
        travel = step - 0.041,
        sign = j % 2 ? -1 : 1;
      return {
        id: room + 'Bay' + j,
        title: 'Bay ' + (j + 1),
        group,
        room,
        axis: 'rail',
        travel,
        sign,
        exclude: room + 'Bay' + (j ^ 1),
        x1: l + j * step,
        x2: l + (j + 1) * step,
        pose: () => [],
      };
    }),
  );
}

export function doorMount(d) {
  const { x, z, X, Z, horiz, hinge, swing } = d,
    midX = (x + X) / 2,
    midZ = (z + Z) / 2,
    w = d.width - 0.091;
  const hallSide = d.id === 'wc' || d.id === 'bath';
  const px = midX - (horiz ? (hinge * w) / 2 : 0) + (hallSide ? 0.092 : 0),
    pz = midZ - (horiz ? 0 : (hinge * w) / 2);
  const start = horiz ? (hinge > 0 ? 0 : 180) : hinge > 0 ? -90 : 90;
  // The wet-room hinges are on the hall face. The short return at
  // the WC and the handle by the bedroom wardrobe limit rotation.
  const degrees = { wc: 128, bath: 168, bed: 86.5 }[d.id] || 90;
  const arc = hinge * swing * (horiz ? -1 : 1) * degrees;
  return { px, pz, w, start, arc, midX, midZ };
}
const doorLabels = {
  bed: 'Bedroom 1',
  guest: 'Bedroom 3',
  study: 'Bedroom 2',
  wc: 'WC',
  bath: 'Bathroom',
  front: 'Front door',
  terrace: 'Terrace',
  closet: 'Closet',
};
export function doorParts(cfg) {
  return planFor(cfg).doors.map((d) => {
    const { px, pz, w, start, arc, midX, midZ } = doorMount(d);
    return {
      opening: d,
      id: d.id,
      title: doorLabels[d.id],
      room: d.id,
      midX,
      midZ,
      group: 'Doorways',
      axis: 'swing',
      angle: Math.abs(arc),
      pose(t) {
        const root = part(px, pz, 0, 0, start + arc * t);
        return [
          local(root, w * 0.5, 0, w, d.exterior ? 0.079 : 0.042),
          local(root, w - 0.121, 0, 0.112, d.exterior ? 0.212 : 0.165, 0, 0.969, 1.09),
        ];
      },
    };
  });
}

export const cmText = (value) => Math.round(value * 100) + ' cm';
export function amountText(spec, value) {
  if (spec.distanceText) return spec.distanceText(value);
  if (!value) return spec.axis === 'bike' ? 'Parked' : 'Closed';
  if (spec.angle) return Math.round(value * spec.angle) + '°';
  return cmText(spec.travel * value);
}
export function openingReport(rig, id) {
  const item = rig.get(id),
    spec = item.spec,
    t = item.target;
  const parts = spec.pose(t);
  const out = { amount: amountText(spec, t), stop: item.stop, title: spec.title };
  if (spec.axis === 'rail') {
    out.detail = t
      ? cmText(t * spec.travel) + ' of clear opening. The panels share a double track.'
      : 'Slide a panel across the bay beside it.';
  } else if (rig.kind === 'doors') {
    const d = spec.opening;
    const arc = Math.min(90, spec.angle * t);
    const run =
      (d.width - 0.091) * (1 - Math.cos(rad(arc))) - (d.exterior ? 0.093 : 0.055) * Math.sin(rad(arc));
    out.detail = cmText(Math.max(0, run)) + ' clear across the doorway at this angle.';
  } else if (rig.kind === 'kitchen') {
    // Project the edge into the aisle. Use the opposing chair and table
    // silhouettes, even when testing a higher door above seat height.
    const all = parts.flatMap(corners);
    const front = Math.min(...all.map((a) => a.x), spec.y >= 1.4 ? W : W - 0.645);
    const closed = Math.min(
      ...spec
        .pose(0)
        .flatMap(corners)
        .map((a) => a.x),
    );
    const z = Math.min(...all.map((a) => a.z)),
      Z = Math.max(...all.map((a) => a.z));
    let closest = 0,
      name = '';
    for (const b of rig.obstacles) {
      const o = footprint(b);
      if (o.Z < z || o.z > Z || o.X > front + 0.001 || o.X <= closest) continue;
      closest = o.X;
      name = b.fixed ? 'wall' : b.name;
    }
    const gap = Math.max(0, front - closest);
    out.detail =
      spec.y >= 1.4
        ? 'Projects ' + cmText(Math.max(0, closed - front)) + ' past the closed front. Check headroom.'
        : cmText(gap) + ' of floor space to the ' + (name || 'opposite wall').toLowerCase() + '.';
    if (spec.y < 1.4) out.gap = gap;
  } else if (spec.report) Object.assign(out, spec.report(t, rig));
  return out;
}

// A rig belongs to one temporary experiment. Poses and animation time
// are deliberately absent from the editable or shared design object.
export function motionRig(kind, d, options = {}) {
  const parts =
    options.parts ||
    (kind === 'kitchen' ? kitchenParts() : kind === 'wardrobes' ? wardrobeParts() : doorParts(d.cfg));
  const obstacles =
    options.obstacles ?? roomBlocks(d).filter((b) => kind !== 'kitchen' || b.kind !== 'kitchen');
  const map = new Map();
  for (const spec of parts) {
    const hit =
      spec.limit !== undefined ? { limit: spec.limit, stop: spec.stop || '' } : sweep(spec.pose, obstacles);
    const value = Math.min(spec.initial || 0, hit.limit);
    map.set(spec.id, {
      spec,
      ...hit,
      stop: '',
      reason: hit.stop,
      value,
      target: value,
      from: value,
      elapsed: 0,
      drivers: [],
    });
  }
  const get = (id) => map.get(id);
  const all = [...map.values()];
  function attach(id, fn) {
    const info = get(id);
    info.drivers.push(fn);
    fn(info.value);
  }
  function apply(item, t) {
    item.value = t;
    for (const fn of item.drivers) fn(t);
  }
  function set(item, t, instant) {
    item.from = item.value;
    item.target = t;
    item.elapsed = 0;
    item.duration = (item.spec.seconds || 0.6) * Math.max(0.32, Math.abs(item.value - t));
    if (instant) apply(item, t);
  }
  function request(id, t = null, instant = false) {
    const item = get(id);
    if (!item) return;
    const { spec, limit } = item;
    if (t === null) t = item.target > 0 ? 0 : 1;
    t = clamp(t, 0, 1);
    item.stop = t > limit ? item.reason : '';
    if (t > 0 && spec.exclude) set(get(spec.exclude), 0, instant);
    // Cabinet fronts can share a hinge line. The four car doors are
    // mechanically independent. Their coarse swept volumes overlap at
    // the centre post, which must not lock one door when another moves.
    if (t > item.target && (kind === 'doors' || kind === 'kitchen')) {
      const other = [];
      for (const q of all)
        if (q !== item && q.target > 0.001)
          for (const b of q.spec.pose(q.target)) other.push({ ...b, name: q.spec.title });
      if (other.length) {
        const hit = sweep(spec.pose, other);
        if (hit.limit < t && hit.limit < limit) {
          t = hit.limit;
          item.stop = hit.stop;
        }
      }
    }
    set(item, Math.min(t, limit), instant);
    return item;
  }
  function tick(dt) {
    let moved = false;
    for (const p of all)
      if (p.value !== p.target) {
        p.elapsed += dt;
        const t = clamp(p.elapsed / p.duration, 0, 1);
        const f = p.spec.axis === 'bike' ? t : t * t * (3 - 2 * t);
        apply(p, t === 1 ? p.target : p.from + (p.target - p.from) * f);
        moved = true;
      }
    return moved;
  }
  function reset(instant = false) {
    for (const p of all) {
      p.stop = '';
      set(p, Math.min(p.spec.initial || 0, p.limit), instant);
    }
  }
  function barriers(atTarget = false) {
    const current = [];
    for (const o of all) {
      const t = atTarget ? o.target : o.value;
      if (t <= 0 && kind !== 'doors' && kind !== 'bike') continue;
      for (const box of o.spec.pose(t)) {
        if (box.lo < 1.815) current.push(barrier(box));
      }
    }
    return current;
  }
  const rig = {
    kind,
    all,
    get,
    obstacles,
    attach,
    request,
    reset,
    tick,
    barriers,
    hide: options.hide || [],
    settle: () => tick(Infinity),
    get moving() {
      return all.some((o) => o.target !== o.value);
    },
  };
  return rig;
}
