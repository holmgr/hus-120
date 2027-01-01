import { planFor } from '../house/survey.js';
import { xy, translate, walkBounds, dist, clamp, footprint, glazing, shed } from '../house/site.js';
import { pointGap } from '../house/site.js';
import { staticSolids, shapeParts } from '../planner/design.js';
import { roomViews } from '../planner/ride-room.js';
import { walkEye } from '../rendering/lens.js';
const R = 0.155;
const clear = (b, x, z, r = R) =>
  b.shape
    ? pointGap({ x, z }, b.shape) >= r
    : x <= b.x - r ||
      x >= b.X + r ||
      z <= b.z - r ||
      z >= b.Z + r ||
      (x - clamp(x, b.x, b.X)) ** 2 + (z - clamp(z, b.z, b.Z)) ** 2 >= r * r;
const allowed = (b, x, z) => x >= b.x && x <= b.X && z >= b.z && z <= b.Z;
function obstacle(p) {
  if (['round', 'long', 'alfresco', 'banquette'].includes(p.k)) return [footprint(p, p.w - 0.15, p.d - 0.15)];
  if (p.k === 'floorlamp' || p.k === 'plant') return [footprint(p, p.w * 0.73, p.d * 0.73)];
  return shapeParts(p);
}
export function navMesh(design, extra = [], hide = []) {
  const blocks = [
    ...staticSolids(design.cfg),
    ...design.pieces.filter((p) => !hide.includes(p.id)).flatMap(obstacle),
    ...extra,
  ];
  // A step only needs nearby obstacles. This keeps small sections of the
  // angled hedge out of the inner loop for indoor routes and floor hover.
  const bands = Array.from({ length: 1 + Math.ceil(walkBounds.Z - walkBounds.z) }, (_, i) => {
    const start = walkBounds.z + i;
    return blocks.filter((b) => b.Z + R >= start && b.z - R <= start + 1);
  });
  function open(x, z) {
    if (!allowed(walkBounds, x, z)) return false;
    for (const b of bands[Math.floor(z - walkBounds.z)]) if (!clear(b, x, z)) return false;
    return true;
  }
  function nearest(x, z, max = 4, filter = () => true) {
    x = clamp(x, walkBounds.x, walkBounds.X);
    z = clamp(z, walkBounds.z, walkBounds.Z);
    if (open(x, z) && filter(x, z)) return xy(x, z);
    for (let i = 1; i <= max / 0.055; i++) {
      const n = Math.ceil(Math.PI * 2 * i);
      for (let j = 0; j < n; j++) {
        const a = (j / n) * Math.PI * 2,
          px = x + Math.sin(a) * i * 0.055,
          pz = z + Math.cos(a) * i * 0.055;
        if (open(px, pz) && filter(px, pz)) return xy(px, pz);
      }
    }
    return null;
  }
  function direct(a, b) {
    const steps = Math.ceil(dist(a, b) / 0.058);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      if (!open(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false;
    }
    return true;
  }
  function step(pos, dx, dz) {
    const steps = Math.ceil(Math.hypot(dx, dz) / 0.04);
    let { x, z } = pos;
    for (let i = 0; i < steps; i++) {
      if (open(x + dx / steps, z)) x += dx / steps;
      if (open(x, z + dz / steps)) z += dz / steps;
    }
    return xy(x, z);
  }
  // An obstacle grid is only needed for a click that can't be reached in
  // a straight line. Shortcuts between visible points remove stair steps.
  const unit = 0.1,
    nx = 2 + Math.floor(walkBounds.X / unit),
    z0 = Math.ceil(-walkBounds.z / unit),
    nz = z0 + 2 + Math.floor(walkBounds.Z / unit),
    total = nx * nz;
  const point = (i) => xy((i % nx) * unit, (Math.floor(i / nx) - z0) * unit);
  let grid;
  function anchor(a) {
    let best = -1,
      score = Infinity;
    for (let j = -2; j <= 2; j++)
      for (let i = -2; i <= 2; i++) {
        const v = Math.round(a.x / unit) + i + (Math.round(a.z / unit) + z0 + j) * nx;
        if (grid[v]) {
          const test = point(v),
            d = dist(a, test);
          if (d < score && direct(a, test)) {
            best = v;
            score = d;
          }
        }
      }
    return best;
  }
  function route(from, to, near = 0.42) {
    const a = nearest(from.x, from.z),
      b = nearest(to.x, to.z, near);
    if (!a || !b) return [];
    if (direct(a, b)) return [b];
    if (!grid) {
      grid = new Uint8Array(total);
      for (let i = 0; i < total; i++) {
        const p = point(i);
        grid[i] = open(p.x, p.z) ? 1 : 0;
      }
    }
    const start = anchor(a),
      end = anchor(b);
    if (start === -1 || end === -1) return [];
    const prev = new Int32Array(total).fill(-1),
      q = new Int32Array(total);
    let tail = 1;
    q[0] = start;
    prev[start] = start;
    for (let h = 0; h < tail && prev[end] === -1; h++) {
      const u = q[h];
      for (const delta of [1, -1, nx, -nx, nx + 1, nx - 1, -nx + 1, -nx - 1]) {
        const v = u + delta;
        if (!grid[v] || prev[v] !== -1) continue;
        if (Math.abs(delta) > 1 && Math.abs(delta) !== nx) {
          const stepZ = delta > 0 ? nx : -nx;
          if (!grid[u + stepZ] || !grid[v - stepZ]) continue;
        }
        prev[v] = u;
        q[tail++] = v;
      }
    }
    if (prev[end] === -1) return [];
    const chain = [b];
    for (let v = end; v !== start; v = prev[v]) chain.push(point(v));
    chain.push(point(start));
    const way = [];
    let current = a;
    for (let j = chain.length - 1; j >= 0; ) {
      let i = 0;
      while (i <= j && !direct(current, chain[i])) i++;
      if (i > j) return [];
      current = chain[i];
      way.push(current);
      j = i - 1;
    }
    return way;
  }
  function station(id, index = 0) {
    const list = roomViews(design, id);
    let [x, z, tx, tz, ty] = list[index % list.length];
    const living = id === 'living' && index === 3,
      guest = id === 'guest' && index === 2;
    if (living || guest) {
      const sofa = design.pieces.find((v) => v.id === (guest ? 'guestSofa' : 'sofa'));
      if (sofa) {
        const aim = translate(sofa, 0, 0.196);
        tx = aim.x;
        tz = aim.z;
        if (living && design.cfg.seating === 1) [x, z] = [5.034, 8.137];
        if (living && design.cfg.seating === 2) [x, z] = [5.307, 4.46];
        if (guest && design.cfg.second) [x, z] = [4.875, 9.359];
        if (sofa.edited) {
          // Try the same diagonal angle on either side of a rotated sofa.
          // Keep the eye on a walkable spot, in sight of both front corners.
          const visible = [-1, 1].map((s) => translate(sofa, sofa.w * 0.44 * s, sofa.d * 0.4));
          check: for (const radius of [2.67, 2.38, 2.13, 1.86])
            for (const offset of [0.56, -0.56, 0.36, -0.36, 0, 0.78, -0.78]) {
              const a = translate(sofa, Math.sin(offset) * radius, Math.cos(offset) * radius);
              if (open(a.x, a.z) && visible.every((v) => lineOfSight(a, v, design.cfg))) {
                x = a.x;
                z = a.z;
                break check;
              }
            }
        }
      }
    }
    const p = nearest(x, z) || nearest(x, z, 24) || xy(4.5, 18.6);
    const eye = walkEye,
      yaw = Math.atan2(tx - p.x, p.z - tz),
      pitch = Math.atan2(ty - eye, Math.hypot(tx - p.x, tz - p.z));
    return { ...p, yaw, pitch, eye };
  }
  return { open, nearest, step, direct, route, station, blocks };
}

// Line of sight is separate from movement. A low table can be walked around,
// while a partition, window or full-height unit blocks a floor click.
export function fractionAlong(a, b, w) {
  const dx = b.x - a.x,
    dz = b.z - a.z;
  const x = (w.x - a.x) / (dx || 1e-10),
    X = (w.X - a.x) / (dx || 1e-10);
  const z = (w.z - a.z) / (dz || 1e-10),
    Z = (w.Z - a.z) / (dz || 1e-10);
  const start = Math.max(0, Math.min(x, X), Math.min(z, Z));
  const end = Math.min(1, Math.max(x, X), Math.max(z, Z));
  return start < end ? start : Infinity;
}
const sightLines = new WeakMap();
export function lineOfSight(a, b, cfg) {
  const plan = planFor(cfg);
  let obstacles = sightLines.get(plan);
  if (!obstacles) {
    obstacles = [
      ...plan.walls,
      ...glazing,
      shed,
      ...plan.fixed.filter((b) => ['wardrobe', 'pump', 'kitchen', 'shelf'].includes(b.kind)),
    ];
    sightLines.set(plan, obstacles);
  }
  return !obstacles.some((w) => fractionAlong(a, b, w) < 0.999);
}
const connections = [
  ['front', 'hall', 3.055, 11.074, 0, 0],
  ['bed', 'hall', 3.29, 3.148, 0, 2],
  ['closet', 'bed', 0.88, 3.15, 0, 0],
  ['study', 'hall', 2.45, 8.15, 0, 1],
  ['guest', 'living', 5.094, 8.648, 0, 1],
  ['wc', 'hall', 2.45, 4.04, 0, 2],
  ['bath', 'hall', 2.45, 6.45, 0, 1],
  ['deck', 'kitchen', 7.09, -0.17, 2, 1],
  ['living', 'hall', 4.24, 8.118, 1, 1],
  ['kitchen', 'hall', 4.01, 3.862, 0, 2],
  ['living', 'kitchen', 5.942, 4.342, 0, 0],
  ['deck', 'garden', 6.982, -3.324, 2, 0],
  ['garden', 'side', 9.44, -0.21, 2, 1],
  ['deck', 'side', 9.53, -0.19, 0, 1],
  ['side', 'front', 8.76, 11.98, 0, 0],
];
export function exits(room, cfg) {
  const doorways = planFor(cfg).doors;
  return connections
    .filter(([a, b]) => room === a || room === b)
    .map(([a, b, x, z, i, j]) => {
      const door = doorways.find((d) => d.id === (a === 'deck' && b === 'kitchen' ? 'terrace' : a));
      if (door) {
        x = (door.x + door.X) / 2;
        z = (door.z + door.Z) / 2;
      }
      return { x, z, room: a === room ? b : a, angle: a === room ? j : i };
    });
}

// For a newly added product or a budget lookup, look for a usable viewing
// position on the same side of the walls. Low furniture only hides the
// subject when its top cuts across the sightline at that distance.
export function productView(d, p, nav, eye = walkEye, ground = () => 0) {
  const heights = {
    rug: 0.01,
    desk: 1.04,
    pair: 1.04,
    plant: 1.04,
    stringshelf: 2,
    bookcase: 1.86,
    sinnerlig: 1.27,
    floorlamp: 1.7,
    bed: 0.83,
    single: 0.68,
    table: 0.4,
    decktable: 0.43,
    bench: 0.45,
    lounger: 0.42,
    media: 1.61,
    ride: 1.19,
    aeroad: 1.03,
    bikeRack: 1.9,
    alfresco: 0.8,
  };
  const height = (q) => (heights[q.k] ?? 0.921) + ground(q.x, q.z);
  const target = ground(p.x, p.z) + (heights[p.k] ?? 0.921) * 0.54;
  const span = Math.max(p.w, p.d);
  const radius = clamp(0.99 + span * 0.85, 1.51, 3.8);
  const obstacles = d.pieces
    .filter((q) => q.id !== p.id && q.k !== 'rug')
    .flatMap((q) => shapeParts(q).map((rect) => ({ rect, h: height(q) })));
  let best = null,
    score = Infinity;
  for (const size of [1, 0.85, 1.19, 0.67, 1.4, 0.51])
    for (let i = 0; i < 24; i++) {
      const angle = (Math.PI * i) / 12;
      const point = translate(p, Math.sin(angle) * radius * size, Math.cos(angle) * radius * size);
      if (!nav.open(point.x, point.z) || !lineOfSight(point, p, d.cfg)) continue;
      const y = eye + ground(point.x, point.z);
      const gap = dist(point, p);
      const front = Math.cos(angle);
      // Favour a slightly oblique front view, with depth for the handles.
      let cost = Math.abs(front - 0.86) * 0.88 + Math.abs(1 - size) * 1.8;
      if (p.r === 'deck' && point.z > -0.7) cost += 2;
      for (const { rect, h } of obstacles) {
        const t = fractionAlong(point, p, rect);
        if (t < 1 && y + (target - y) * t < h + 0.07) cost += 2.4;
      }
      for (const sign of [-1, 1]) {
        const corner = translate(p, sign * p.w * 0.43, p.d * 0.31);
        if (!lineOfSight(point, corner, d.cfg)) cost += 0.93;
      }
      if (cost < score) {
        score = cost;
        best = {
          ...point,
          yaw: Math.atan2(p.x - point.x, point.z - p.z),
          pitch: Math.atan2(target - y, gap),
        };
      }
    }
  return best;
}
