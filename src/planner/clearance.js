import { planFor, jamb } from '../house/survey.js';
import { mid, translate, rad, onPlot, clamp, roomAt, houseBox, inside } from '../house/site.js';
import { staticSolids, soft } from './design.js';
import { diningLayout, workstations } from './seats.js';
import { pullRect } from '../furniture/sweef.js';

// Plan-space modelling only. Diameter is in centimetres, using 25 mm
// cells. Fixed blocks are taken from the plan, movable silhouettes from
// the same local reference frames as the furniture meshes.
const step = 0.025,
  x0 = -0.25,
  z0 = -5.9,
  w = 490,
  h = 929,
  N = w * h;
const index = (x, z) => Math.floor((z - z0) / step) * w + Math.floor((x - x0) / step);
const point = (i) => ({ x: x0 + ((i % w) + 0.5) * step, z: z0 + (Math.floor(i / w) + 0.5) * step });
const dining = new Set(['round', 'long', 'banquette', 'alfresco', 'bistro']);
const rounded = new Set(['table', 'pouf', 'plant', 'pot', 'floorlamp']);
export function silhouettes(p) {
  const parts = [];
  const add = (x, z, w, d, round = false, angle = 0) =>
    parts.push({ ...translate(p, x, z), w, d, a: p.a + angle, round });
  if (soft(p)) return parts;
  if (dining.has(p.k)) {
    const { W, D, sx, sz, seats, round, bench } = diningLayout(p);
    add(0, 0, W * sx, D * sz, round);
    if (bench) add(0, -0.664, W, 0.407);
    for (const seat of seats) if (!seat.bench) add(seat.x * sx, seat.z * sz, 0.491 * sx, 0.456 * sz, true);
  } else if (p.k === 'pair' || p.k === 'desk') {
    const depth = Math.min(p.d * 0.574, 0.795);
    add(0, (depth - p.d) / 2, p.w, depth);
    for (const seat of workstations(p)) add(seat.x, seat.z, 0.59, 0.56, true, seat.angle);
  } else {
    add(0, 0, p.w, p.d, rounded.has(p.k));
    const extra = pullRect(p);
    if (extra) add(extra.x, extra.z, extra.w, extra.d);
    if (p.k === 'sofa' && p.ch) add(p.ch * p.w * 0.313, p.d * 0.8375, p.w * 0.372, p.d * 0.675);
  }
  return parts;
}
function occupancy(d) {
  const blocked = new Uint8Array(N);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      if (!onPlot(x0 + (i + 0.5) * step, z0 + (j + 0.5) * step)) blocked[j * w + i] = 1;
    }
  const span = (from, to, n, base) => [
    Math.max(0, Math.ceil((from - base) / step - 0.5)),
    Math.min(n, Math.ceil((to - base) / step - 0.5)),
  ];
  function obstacle({ x, z, X, Z }) {
    const [left, right] = span(x, X, w, x0),
      [top, bottom] = span(z, Z, h, z0);
    if (right <= left) return;
    for (let j = top; j < bottom; j++) blocked.fill(1, j * w + left, j * w + right);
  }
  for (const a of staticSolids(d.cfg)) obstacle(a);
  for (const o of planFor(d.cfg).doors) {
    // Jambs are part of the actual openings. Assume fully open doors.
    if (o.horiz) {
      obstacle({ ...o, X: o.x + jamb });
      obstacle({ ...o, x: o.X - jamb });
    } else {
      obstacle({ ...o, Z: o.z + jamb });
      obstacle({ ...o, z: o.Z - jamb });
    }
  }
  for (const p of d.pieces)
    for (const a of silhouettes(p)) {
      const u = a.w / 2,
        v = a.d / 2,
        r = Math.hypot(u, v),
        si = Math.sin(rad(a.a)),
        co = Math.cos(rad(a.a));
      const [left, right] = span(a.x - r, a.x + r, w, x0),
        [top, bottom] = span(a.z - r, a.z + r, h, z0);
      for (let j = top; j < bottom; j++) {
        const dz = z0 + (j + 0.5) * step - a.z;
        for (let i = left; i < right; i++) {
          const dx = x0 + (i + 0.5) * step - a.x,
            lx = (dx * co - dz * si) / u,
            lz = (dx * si + dz * co) / v;
          if (a.round ? lx * lx + lz * lz <= 1 : Math.abs(lx) <= 1 && Math.abs(lz) <= 1)
            blocked[j * w + i] = 1;
        }
      }
    }
  return blocked;
}
// Squared Euclidean distance transform. The lower envelope of parabolas
// along each row and column avoids checking every object at every cell.
function transform(field, scratch) {
  const { cost, sites, edges } = scratch;
  function scan(start, stride, n) {
    let high = 0;
    sites[0] = 0;
    edges[0] = -Infinity;
    edges[1] = Infinity;
    for (let i = 0; i < n; i++) cost[i] = field[start + i * stride];
    for (let i = 1; i < n; i++) {
      let k = sites[high],
        edge = (cost[i] + i * i - cost[k] - k * k) / (2 * (i - k));
      while (edge <= edges[high]) {
        k = sites[--high];
        edge = (cost[i] + i * i - cost[k] - k * k) / (2 * (i - k));
      }
      sites[++high] = i;
      edges[high] = edge;
      edges[high + 1] = Infinity;
    }
    high = 0;
    for (let i = 0; i < n; i++) {
      while (edges[high + 1] < i) high++;
      const k = sites[high],
        delta = i - k;
      field[start + i * stride] = delta * delta + cost[k];
    }
  }
  for (let j = 0; j < h; j++) scan(j * w, 1, w);
  for (let i = 0; i < w; i++) scan(i, w, h);
}
// Colour floor covered by a passage of a given width. Merely touching a
// wall in a wide hall does not turn its entire perimeter red.
function fieldFor(d) {
  const cells = occupancy(d),
    width = new Uint8Array(N),
    band = new Uint8Array(N);
  const field = new Float32Array(N);
  const scratch = { cost: new Float64Array(h), sites: new Uint16Array(h), edges: new Float64Array(h + 1) };
  for (let i = 0; i < N; i++) field[i] = cells[i] ? 0 : 1e7;
  transform(field, scratch);
  for (let i = 0; i < N; i++) {
    if (cells[i]) continue;
    width[i] = clamp(Math.round((Math.sqrt(field[i]) - 0.5) * step * 200), 1, 240);
    band[i] = 1;
  }
  for (const [cm, colour] of [
    [60, 2],
    [80, 3],
  ]) {
    const distance = (cm / 200 / step + 0.52) ** 2;
    for (let i = 0; i < N; i++) field[i] = width[i] >= cm ? 0 : 1e7;
    transform(field, scratch);
    for (let i = 0; i < N; i++) if (!cells[i] && field[i] <= distance) band[i] = colour;
  }
  return { band, width };
}
// Flood in descending order of clear diameter. Once queued, an adjacent
// cell can never improve on the narrower of this route and its own gap.
// Four neighbours avoid slipping diagonally past two touching corners.
function routes(width, plot, cfg) {
  const best = new Uint8Array(N),
    parent = new Int32Array(N),
    next = new Int32Array(N);
  const head = new Int32Array(241),
    tail = new Int32Array(241);
  const entrance = mid(planFor(cfg).doors.find((o) => o.id === 'front'));
  const start = index(entrance.x, entrance.z);
  const xMin = Math.ceil((houseBox.x - x0) / step - 0.5),
    xMax = Math.floor((houseBox.X - x0) / step - 0.5);
  const zMin = Math.ceil((houseBox.z - z0) / step - 0.5),
    zMax = Math.floor((houseBox.Z - z0) / step - 0.5);
  const queue = (v, u, limit) => {
    if (!width[v] || best[v]) return;
    if (!plot) {
      const x = v % w,
        z = Math.floor(v / w);
      if (x < xMin || x > xMax || z < zMin || z > zMax) return;
    }
    const size = Math.min(limit, width[v]);
    best[v] = size;
    parent[v] = u;
    if (head[size]) next[tail[size]] = v;
    else head[size] = v;
    tail[size] = v;
  };
  queue(start, 0, 240);
  for (let k = 240; k >= 1; k--)
    while (head[k]) {
      const i = head[k];
      head[k] = next[i];
      queue(i - w, i, k);
      queue(i - 1, i, k);
      queue(i + 1, i, k);
      queue(i + w, i, k);
    }
  return { best, parent };
}
function probe(width, { best, parent }, target, areas) {
  const at = index(target.x, target.z);
  if (!onPlot(target.x, target.z) || !width[at]) return { reason: 'Choose an open spot on the floor' };
  if (!best[at]) return { reason: 'No continuous route from the entrance' };
  let goal = at,
    score = -Infinity;
  // Snap a tap near a wall to an adjacent passage centre. Never hop across
  // a partition or through the narrow part of an opening.
  const source = point(at),
    room = roomAt(source.x, source.z, areas);
  for (let z = -10; z <= 10; z++)
    for (let x = -10; x <= 10; x++) {
      const i = at + z * w + x,
        r = Math.hypot(x, z);
      if (!best[i] || r > 10.1) continue;
      const value = best[i] - r * 0.7 + Math.min(width[i], 130) * 0.037;
      if (value <= score) continue;
      const p = point(i);
      if (room !== roomAt(p.x, p.z, areas)) continue;
      let valid = true;
      for (let j = 1; j < r; j++)
        if (!width[at + Math.round((z * j) / r) * w + Math.round((x * j) / r)]) {
          valid = false;
          break;
        }
      if (valid) {
        score = value;
        goal = i;
      }
    }
  const path = [];
  let v = goal,
    limiting = goal;
  while (v) {
    path.push(v);
    if (width[v] <= width[limiting]) limiting = v;
    v = parent[v];
  }
  // Remove staircase artefacts only if the shortcut fits the same circle.
  // A low-resolution, centre-line route is a guide, never a building check.
  const reduced = [goal],
    limit = best[goal];
  for (let i = 0; i < path.length - 1; ) {
    const a = point(path[i]);
    let j = Math.min(i + 52, path.length - 1);
    for (; j > i + 1; j--) {
      const b = point(path[j]);
      let valid = true;
      for (let t = 1; t < (j - i) * 2; t++) {
        const f = t / ((j - i) * 2);
        if (width[index(a.x + (b.x - a.x) * f, a.z + (b.z - a.z) * f)] < limit - 1) {
          valid = false;
          break;
        }
      }
      if (valid) break;
    }
    reduced.push(path[j]);
    i = j;
  }
  return { width: limit, goal: point(goal), limit: point(limiting), path: reduced.map(point) };
}
const palette = [
  [0, 0, 0, 0],
  [221, 100, 81, 161],
  [239, 183, 69, 178],
  [69, 168, 132, 147],
];
function overlay(band) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d'),
    im = g.createImageData(w, h);
  for (let i = 0; i < N; i++) {
    const color = palette[band[i]];
    im.data[i * 4] = color[0];
    im.data[i * 4 + 1] = color[1];
    im.data[i * 4 + 2] = color[2];
    im.data[i * 4 + 3] = color[3];
  }
  g.putImageData(im, 0, 0);
  return `<image data-widths="" x="${x0}" y="${z0}" width="${w * step}" height="${h * step}" preserveAspectRatio="none" pointer-events="none" href="${c.toDataURL()}"/>`;
}
// Keep only the most recent field. Undo history and saved scenes must
// never retain per-cell route buffers or the canvas image.
let recent;
export function clearanceMap(d) {
  if (recent?.design === d) return recent;
  const { width, band } = fieldFor(d);
  let img, paths, scope;
  return (recent = {
    design: d,
    band: (x, z) => band[index(x, z)],
    width: (x, z) => width[index(x, z)],
    image: () => (img ??= overlay(band)),
    route(target, plot = false) {
      if (!plot && !inside(houseBox, target.x, target.z))
        return { reason: 'Switch to Whole plot to check that destination' };
      if (!paths || scope !== plot) {
        paths = routes(width, plot, d.cfg);
        scope = plot;
      }
      return probe(width, paths, target, planFor(d.cfg).roomRects);
    },
  });
}

// Preserve the colour key when the couple send a plan as an image. Give
// the key its own strip so it never covers a zoomed-in part of the drawing.
export function planPicture(image, key = null) {
  const c = document.createElement('canvas'),
    g = c.getContext('2d');
  const scale = Math.min(2.5, image.width / 720);
  c.width = image.width;
  c.height = image.height + (key ? Math.ceil(scale * 92) : 0);
  g.fillStyle = '#f0f2ed';
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(image, 0, 0);
  if (key) {
    const base = key.label ? 'From entrance · Narrowest ' + key.label : 'Walking clearance';
    g.fillStyle = '#fdfefa';
    g.fillRect(0, image.height, c.width, c.height - image.height);
    g.translate((c.width - 720 * scale) / 2, image.height);
    g.scale(scale, scale);
    g.fillStyle = '#184537';
    g.font = '650 18px system-ui,sans-serif';
    g.fillText(base, 23, 36, 318);
    for (const [i, [x, name]] of [
      [365, 'Under 60'],
      [483, '60–79'],
      [583, '80+ cm'],
    ].entries()) {
      const [r, gc, b] = palette[i + 1];
      g.fillStyle = `rgb(${r},${gc},${b})`;
      g.beginPath();
      g.arc(x, 30, 7.5, 0, 2 * Math.PI);
      g.fill();
      g.fillStyle = '#294c3e';
      g.font = '600 17px system-ui,sans-serif';
      g.fillText(name, x + 15, 36);
    }
    g.fillStyle = '#54675d';
    g.font = '16px system-ui,sans-serif';
    g.fillText('Estimated clear floor width with doors open. Verify dimensions on site.', 23, 69, 672);
  }
  return c.toDataURL('image/png');
}
