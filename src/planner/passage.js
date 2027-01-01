import { dist, clamp, footprint, rad, translate } from '../house/site.js';
import { changeOption, conflict } from './design.js';
import { sleepers, isSleeper, pullNames, optionFor, tableGap } from '../furniture/sweef.js';
import { roomBlocks, cmText } from './movement.js';
import { escape } from '../ui/icons.js';

// Restrict the test to the lounge, from the kitchen end to the landing.
// Use the actual turned sofa, each pull-out, table, shelving and chair.
// Here we bound the round ends of the table by its full footprint so
// the measured path will also work with the collision-aware walker.
const x0 = 4.62,
  z0 = 4.075,
  step = 0.0125,
  nx = 289,
  nz = 324,
  N = nx * nz;
const point = (i) => ({ x: x0 + (i % nx) * step, z: z0 + Math.floor(i / nx) * step });
const index = (x, z) => Math.round((z - z0) / step) * nx + Math.round((x - x0) / step);
const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
const within = (b) => {
  const p = footprint(b);
  return p.X > 3.74 && p.x < 9 && p.Z > 3.14 && p.z < 9.065;
};
function localFloor(d) {
  const blocks = roomBlocks(d).filter(within);
  const shapes = blocks.map((b) => ({
    ...b,
    u: b.w * 0.5,
    v: b.d * 0.5,
    c: Math.cos(rad(b.a)),
    s: Math.sin(rad(b.a)),
  }));
  function width(x, z) {
    let best = 1.44;
    for (const b of shapes) {
      const dx = x - b.x,
        dz = z - b.z;
      const l = Math.max(0, Math.abs(dx * b.c - dz * b.s) - b.u),
        r = Math.max(0, Math.abs(dx * b.s + dz * b.c) - b.v);
      const n = l * l + r * r;
      if (n < best) {
        best = n;
        if (best === 0) break;
      }
    }
    return Math.sqrt(best) * 200;
  }
  return { blocks, width };
}
export function passage(d) {
  const { blocks, width } = localFloor(d);
  const radius = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const p = point(i);
    radius[i] = Math.max(0, Math.floor(width(p.x, p.z) + 1e-5));
  }
  // Start and finish in the open floor, with a little freedom for
  // arrangements that shift a chair into the usual starting spot.
  function bestNear(x, z, r) {
    let at = -1,
      h = -Infinity;
    for (let i = -r; i <= r; i++) {
      const n = index(x + i * step, z),
        score = Math.min(110, radius[n]) - Math.abs(i) * 0.45;
      if (radius[n] > 0 && score > h) {
        at = n;
        h = score;
      }
    }
    return at;
  }
  const start = bestNear(5.89, z0, 56),
    end = bestNear(5.148, 8.05, 29);
  const empty = { blocks, width, cm: 0, points: [], length: 0 };
  if (start < 0 || end < 0) return empty;
  const prev = new Int32Array(N),
    next = new Int32Array(N),
    head = new Int32Array(241),
    tail = new Int32Array(241);
  function offer(i, parent, k) {
    if (prev[i] || !radius[i]) return;
    const cost = Math.min(k, radius[i]);
    prev[i] = parent;
    if (head[cost]) next[tail[cost] - 1] = i + 1;
    else head[cost] = i + 1;
    tail[cost] = i + 1;
  }
  offer(start, -1, 240);
  let min = 0;
  outer: for (let k = 240; k > 0; k--)
    while (head[k]) {
      const i = head[k] - 1;
      if (i === end) {
        min = k;
        break outer;
      }
      head[k] = next[i];
      const x = i % nx;
      if (i + nx < N) offer(i + nx, i + 1, k);
      if (x > 0) offer(i - 1, i + 1, k);
      if (x < nx - 1) offer(i + 1, i + 1, k);
      if (i >= nx) offer(i - nx, i + 1, k);
    }
  if (!min) return empty;
  const route = [];
  for (let i = end; i >= 0; i = prev[i] - 1) route.push(point(i));
  route.reverse();
  const points = [route[0]];
  // Shortcuts must pass the same width test all the way along the line.
  for (let i = 0; i < route.length - 1; ) {
    const from = route[i];
    let j = route.length - 1;
    for (; j > i + 1; j--) {
      const to = route[j],
        n = Math.ceil(dist(from, to) / 0.01);
      let good = true;
      for (let f = 1; f < n; f++) {
        const p = lerp(from, to, f / n);
        if (width(p.x, p.z) < min - 0.001) {
          good = false;
          break;
        }
      }
      if (good) break;
    }
    points.push(route[j]);
    i = j;
  }
  let pinch,
    diameter = Infinity,
    length = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i],
      len = dist(a, b),
      n = Math.ceil(len / 0.003);
    for (let j = 0; j <= n; j++) {
      const p = lerp(a, b, j / n),
        size = width(p.x, p.z);
      if (size < diameter) {
        pinch = p;
        diameter = size;
      }
    }
    length += len;
  }
  return { points, blocks, width, pinch, cm: Math.max(0, Math.floor(diameter + 0.001)), length };
}
export function walkable(track, width) {
  if (track.cm >= width) return track.points;
  const route = [];
  for (const p of track.points) {
    const a = route.at(-1) || p,
      n = Math.max(1, Math.ceil(dist(a, p) / 0.008));
    for (let j = 0; j <= n; j++) {
      const pt = lerp(a, p, j / n);
      if (track.width(pt.x, pt.z) < width) {
        if (j > 2) route.push(lerp(a, p, (j - 2) / n));
        return route;
      }
    }
    route.push(p);
  }
  return route;
}
const item = (d, id) => d.pieces.find((p) => p.id === id);
export function previewSofa(base, model, pull, removeTable) {
  let d = base;
  if (model !== d.cfg.sofaModel || !item(d, 'sofa')) d = changeOption(d, 'sofaModel', model);
  const sofa = item(d, 'sofa');
  if (model && pull !== sofa?.pull) d = changeOption(d, optionFor(sofa), pull);
  if (removeTable) d = { ...d, pieces: d.pieces.filter((p) => p.id !== 'coffee') };
  const moved = [item(d, 'sofa'), item(d, 'coffee')].filter(Boolean);
  for (const p of moved) {
    const err = conflict(p, d);
    if (err)
      return {
        d,
        issue: (p.id === 'coffee' ? 'Coffee table' : 'Sofa') + ' ' + err[0].toLowerCase() + err.slice(1),
      };
  }
  return { d, issue: '' };
}
function routeDiagram(result, width, plan) {
  const ok = result.cm >= width,
    ink = ok ? '#1a5b44' : '#a65329';
  const pin = result.pinch;
  const line = (pts) => pts.map((p) => p.x.toFixed(3) + ',' + p.z.toFixed(3)).join(' ');
  return `<svg aria-label="View from above, from kitchen to hall" viewBox="4.28 3.64 4.32 5.26" role="img">
    <g fill="#69796f" font-size=".168" font-weight="680" text-anchor="middle">
      <text x="5.9" y="3.879">Kitchen</text><text x="4.62" y="8.272">Hall</text>
    </g>
    ${result.blocks.map((b) => `<rect x="${b.x - b.w * 0.5}" y="${b.z - b.d * 0.5}" width="${b.w}" height="${b.d}" rx="${b.fixed ? 0.012 : 0.045}" fill="${b.fixed ? '#cdd5c9' : b.id === 'sofa' ? '#86a493' : b.id === 'coffee' ? '#b49069' : '#dbd2c2'}" stroke="#fcfcfa" stroke-width=".012" transform="rotate(${-b.a} ${b.x} ${b.z})"/>`).join('')}
    ${
      result.points.length
        ? `<polyline points="${line(plan)}" stroke="#8eb4a0" opacity=".29" stroke-linecap="round" fill="none" stroke-width="${width / 100}" stroke-linejoin="round"/>
    <polyline points="${line(result.points)}" stroke="${ink}" stroke-width=".032" stroke-dasharray=".076 .062" fill="none"/>
    <polyline points="${line(plan)}" stroke="#205541" stroke-width=".041" fill="none"/>
    <circle cx="${pin.x}" cy="${pin.z}" r="${width / 200}" fill="${ink}" fill-opacity=".09" stroke="${ink}" stroke-width=".022"/>
    <circle data-location cx="${result.points[0].x}" cy="${result.points[0].z}" r=".088" fill="#204e40" stroke="#fff" stroke-width=".03"/>
    <circle cx="${pin.x}" cy="${pin.z}" r=".058" fill="${ink}"/>`
        : ''
    }
  </svg>`;
}
const segments = (key, title, values, i) =>
  `<div role="group" class="options segment categories" aria-label="${title}">${values.map((name, j) => `<button data-${key}="${j}" aria-pressed="${i === j}">${name}</button>`).join('')}</div>`;
export function sofaCheck({ s, view, panel, show, render, expand }) {
  let model,
    pull,
    removeTable,
    track,
    d,
    width = 60,
    warning = '',
    walk = [],
    running = false;
  function overview() {
    const a = item(d, 'sofa');
    const station = [
      [5.247, 4.135],
      [5.23, 7.987],
      [5.449, 4.176],
    ][d.cfg.seating];
    const at = a ? translate(a, 0, 0.39) : { x: 6.5, z: 6.6 };
    show(['living', ...station, at.x, at.z, 0.724, 1.426, 73]);
  }
  function preview(k, v, table, initial = false) {
    const next = previewSofa(s.d, k, v, table);
    if (next.issue && !initial) {
      warning = next.issue + '. Try the test without the coffee table, or move furniture in Floor plan.';
      refresh();
      return;
    }
    if (initial && next.issue) {
      model = s.d.cfg.sofaModel;
      pull = item(s.d, 'sofa')?.pull || 0;
      removeTable = false;
      d = s.d;
      warning = next.issue + '. Showing your existing layout.';
    } else {
      d = next.d;
      model = k;
      pull = v;
      removeTable = table;
      warning = '';
    }
    view.stop();
    track = passage(d);
    view.update(d, { slide: !initial });
    overview();
    render();
  }
  function start() {
    width = 60;
    const k = s.d.cfg.sofaModel || 2;
    preview(k, item(s.d, 'sofa')?.pull || 0, false, true);
  }
  function html() {
    const sofa = item(d, 'sofa'),
      sleeper = isSleeper(sofa);
    return `<div class="test-options">
      ${segments('model', 'Sofa', ['Our sofa', 'Gorillan', 'Björnen 2.0'], model)}
      ${sleeper ? segments('extension', 'Pull out', pullNames(sofa), pull) : ''}
      </div>
      <section class="motion-control">
        <div data-readout><b>Walking width</b><output></output></div>
        <input data-width-test type="range" min="40" max="100" step="5" aria-label="Walking width" value="${width}">
        <div class="check-actions">
          <button data-overview class="wide secondary">Overview</button>
          <button data-walk-test class="wide primary">Walk through</button>
        </div>
        <p data-detail role="status"></p>
        <p data-warning role="alert"></p>
      </section>
      ${item(s.d, 'coffee') ? segments('table', 'Coffee table', ['With table', 'Without table'], +removeTable) : ''}
      <figure class="sweep route-test"><div data-sketch></div><figcaption>Kitchen to hall · estimated floor clearance</figcaption></figure>
      <p class="fine check-note">${sleeper ? escape(sleepers[sofa.k].name) + ' · ' + cmText(sofa.pull ? sleepers[sofa.k].open : sofa.d) + ' deep. ' : ''}${item(d, 'coffee') && !item(d, 'coffee').edited && sleeper ? 'The table follows the pull-out. ' : ''}This test resets when you leave.</p>`;
  }
  function progress(p) {
    const marker = panel.querySelector('[data-location]');
    if (marker && p) {
      marker.setAttribute('cx', p.x);
      marker.setAttribute('cy', p.z);
    }
    if (!p) {
      running = false;
      const button = panel.querySelector('[data-walk-test]');
      if (button) button.textContent = track.cm >= width ? 'Walk through' : 'Walk to gap';
    }
  }
  function refresh() {
    walk = walkable(track, width);
    const ok = track.cm >= width;
    const status = panel.querySelector('[data-detail]');
    if (!status) return;
    const table = tableGap(item(d, 'sofa'), item(d, 'coffee'));
    const info = track.cm
      ? track.cm +
        ' cm at the narrowest point. ' +
        (ok ? 'Your chosen width fits.' : 'You need ' + (width - track.cm) + ' cm more.')
      : 'No clear route through the room.';
    status.textContent = info + (table != null ? ' Sofa to table · ' + cmText(table) + '.' : '');
    status.classList.toggle('tight', !ok);
    panel.querySelector('[data-warning]').textContent = warning;
    panel.querySelector('[data-sketch]').innerHTML = routeDiagram(track, width, walk);
    panel.querySelector('[data-readout] output').textContent = width + ' cm';
    panel.querySelector('[data-width-test]').setAttribute('aria-valuetext', width + ' cm');
    const button = panel.querySelector('[data-walk-test]');
    button.disabled = walk.length < 2;
    button.textContent = running ? 'Stop' : ok ? 'Walk through' : 'Walk to gap';
  }
  function input(n) {
    if (!n.hasAttribute('data-width-test')) return;
    view.stop();
    width = clamp(+n.value, 40, 100);
    refresh();
  }
  function button(n) {
    const a = n.dataset;
    if ('resetCheck' in a) start();
    else if ('overview' in a) {
      overview();
      refresh();
      expand(false);
    } else if ('model' in a) preview(+a.model, 0, removeTable);
    else if ('extension' in a) preview(model, +a.extension, removeTable);
    else if ('table' in a) preview(model, pull, !!+a.table);
    else if ('walkTest' in a) {
      if (running) {
        view.stop();
        return true;
      }
      expand(false);
      const [from, b] = walk;
      show(['living', from.x, from.z, b.x, b.z, 0.88, 1.427, 77]);
      running = true;
      refresh();
      if (!view.walkCourse(walk, progress)) {
        running = false;
        warning = 'Move the obstruction in Floor plan to walk this route.';
        refresh();
      }
    } else return false;
    return true;
  }
  return {
    start,
    html,
    refresh,
    button,
    input,
    get design() {
      return d;
    },
  };
}
