import {
  windows,
  W,
  D,
  extHedges,
  visibleHedge,
  southHedge,
  shed,
  superb,
  parkedFootprint,
  terraceScreen,
} from '../house/site.js';
import { plantingAt } from '../house/outdoors.js';
import { seatViews } from './seats.js';
import { windowFrame } from '../ui/profile.js';
import { homes, at, footprintOf } from '../house/neighbourhood.js';

import { grade, bankLevel } from '../house/terrain.js';
export { grade };
export const blindBottom = [2.09, 1.37, 0.625];
export const blindOffset = 0.057;
export const bankShrubs = { z: -6.926, spread: 1.274, h: 0.909 };
export function hedgeHeight(c) {
  if (c.southHedge === 2) return 0;
  if (c.southHedge === 3) return 1.8;
  return c.southHedge === 1 || c.maturity === 0 ? 0.476 : 0.99 * plantingAt(c).hedge;
}
export function edgeHeight(b, c) {
  if (!visibleHedge(b, c)) return 0;
  if (b.zone === 'side') return hedgeHeight(c);
  return c.maturity === 0 ? 0.476 : (b.zone === 'front' ? 0.78 : 0.945) * plantingAt(c).hedge;
}
// The outside bedroom window of the end home faces the street. Offset
// the eye just beyond the trim, so it never sits inside the opaque shell.
const upstairs = homes.find((b) => b.ids.includes(114));
const [x114, z114] = at(upstairs, -4.24, upstairs.d / 2 + 0.28);
export const views = [
  {
    id: 'parking',
    name: 'South parking',
    room: 'living',
    from: [18.17, 6.052],
    to: [7.42, 6.052],
    title: 'Living room',
    side: true,
  },
  {
    id: 'street',
    name: 'Across the street',
    room: 'study',
    from: [1.145, 22.26],
    to: [1.145, 9.98],
    title: 'Bedroom 2',
  },
  {
    id: 'drive',
    name: 'Driveway bend',
    room: 'guest',
    from: [9.12, 19.92],
    to: [7.315, 10.06],
    title: 'Bedroom 3',
  },
  {
    id: 'terrace',
    name: 'Next-door terrace',
    room: 'deck',
    from: [-2.67, -2.16],
    to: [2.24, -2.08],
    title: 'Our terrace',
    deck: true,
  },
  {
    id: 'garden',
    name: 'Next-door lawn',
    room: 'bed',
    from: [-1.11, -4.97],
    to: [3.57, 0.45],
    title: 'Main bedroom',
  },
  {
    id: 'table',
    name: 'Beyond the garden',
    room: 'kitchen',
    from: [5.51, -20.4],
    to: [5.51, 1.29],
    title: 'Dining area',
  },
  {
    id: 'upstairs',
    name: 'Neighbouring upper window',
    room: 'study',
    from: [x114, z114],
    to: [1.72, 10.58],
    title: 'Bedroom 2',
    upper: true,
  },
];
// Resolve from the same furniture anchors as Sit down. A stored version
// carries the seat id, never a second set of potentially stale coordinates.
export function privacySeats(d, id) {
  const room = views.find((v) => v.id === id)?.room;
  return room ? seatViews(d).filter((a) => a.room === room) : [];
}
export const privacySeat = (d, id, seat) => seat && privacySeats(d, id).find((a) => a.id === seat);
const quad = (b) => [
  [b.x, b.z],
  [b.X, b.z],
  [b.X, b.Z],
  [b.x, b.Z],
];
// Compute crossings in the horizontal plane. Test elevation at BOTH faces
// of deep obstacles. A ray descending past the top can enter mid-span.
export function intersections(a, b, poly) {
  const dx = b[0] - a[0],
    dz = b[2] - a[2],
    ts = [];
  for (let i = 0; i < poly.length; i++) {
    const [x, z] = poly[i],
      [X, Z] = poly[(i + 1) % poly.length],
      u = X - x,
      v = Z - z;
    const det = dx * v - dz * u;
    if (Math.abs(det) < 1e-8) continue;
    const t = ((x - a[0]) * v - (z - a[2]) * u) / det,
      along = ((x - a[0]) * dz - (z - a[2]) * dx) / det;
    if (t > 0 && t < 1 && along >= 0 && along < 1) ts.push(t);
  }
  return ts.sort((l, r) => l - r);
}
export function sightline(d, id, eye = 1.65, level = 1.18, seat, curtainCrossings) {
  const ref = views.find((q) => q.id === id) || views[0],
    c = d.cfg;
  const anchor = privacySeat(d, ref.id, seat);
  const v = anchor ? { ...ref, to: [anchor.x, anchor.z], seat: anchor.id, seatTitle: anchor.title } : ref;
  if (anchor) level = anchor.eye;
  const [x, z] = v.from,
    [X, Z] = v.to;
  const source = [
      x,
      v.upper ? 4.12 : (v.deck ? -0.045 : v.id === 'table' ? bankLevel(x, z) : grade) + eye,
      z,
    ],
    target = [X, level - (v.deck ? 0.044 : 0), Z];
  const length = Math.hypot(X - x, Z - z),
    height = (t) => source[1] + (target[1] - source[1]) * t;
  let hit = null,
    fraction = 1,
    reverseHit = null,
    reverseFraction = 0,
    clearance = null,
    glazing = null;
  const spans = [],
    terrain = [[0, source[1] - (v.upper ? 4.12 : eye)]];
  function block(name, t) {
    if (t <= 0 || t >= 1) return;
    if (t < fraction) {
      hit = name;
      fraction = t;
    }
    if (t > reverseFraction) {
      reverseHit = name;
      reverseFraction = t;
    }
  }
  function barrier(name, poly, top, bottom = grade) {
    const ts = intersections(source, target, poly);
    let touched = false;
    for (let i = 0; i + 1 < ts.length; i += 2) {
      const start = ts[i],
        end = ts[i + 1];
      if (end - start < 0.000001) continue;
      spans.push({ name, start, end, top, bottom });
      const a = height(start) - top,
        b = height(end) - top;
      if (name === 'Hedge') clearance = Math.min(clearance ?? Infinity, a, b);
      // Clip the horizontal interval to both faces of the vertical slab.
      // Checking just the top would turn every horizontal slat into a wall.
      if (Math.min(a, b) > 0 || Math.max(a, b) < bottom - top) continue;
      let first = start,
        last = end;
      if (Math.abs(b - a) > 1e-10) {
        const at = (h) => start + ((end - start) * (h - top - a)) / (b - a),
          u = at(top),
          v = at(bottom);
        first = Math.max(first, Math.min(u, v));
        last = Math.min(last, Math.max(u, v));
      }
      if (first <= last) {
        block(name, first);
        block(name, last);
        touched = true;
      }
    }
    return touched;
  }
  if (v.id === 'table') {
    const { z: centre, spread, h } = bankShrubs,
      base = bankLevel(x, centre);
    barrier(
      'Shrubs',
      quad({ x: -59, X: 10, z: centre - spread * 0.5, Z: centre + spread * 0.5 }),
      base + h,
      base,
    );
    for (let j = 1; j <= 80; j++) {
      const t = j / 80,
        at = z + (Z - z) * t;
      if (at <= -5.81) terrain.push([t, bankLevel(x, at)]);
    }
    terrain.push([(-5.81 - z) / (Z - z), grade]);
  }
  if (hedgeHeight(c)) barrier('Hedge', southHedge, grade + hedgeHeight(c));
  for (const b of extHedges) if (edgeHeight(b, c)) barrier('Hedge', quad(b), grade + edgeHeight(b, c));
  let screenGap = false;
  if (x < 0.063 && X > -0.09 && Math.min(z, Z) < -0.32 && Math.max(z, Z) > -3.35) {
    let blocked = false;
    for (const [u, y, v, w, h, d] of terraceScreen) {
      const shape = quad({ x: u - w / 2, X: u + w / 2, z: v - d / 2, Z: v + d / 2 });
      if (barrier('Slatted screen', shape, y + h / 2, y - h / 2)) blocked = true;
    }
    screenGap = !blocked && spans.some((s) => s.name === 'Slatted screen' && height(s.start) < s.top);
  }
  barrier('Shed', quad(shed), 2.36);
  for (const b of parkedFootprint(c.park).slice(0, 1)) barrier('Parked car', quad(b), grade + superb.height);
  for (const b of homes) if (b.ids.includes(119)) barrier('Neighbouring house', footprintOf(b, 0), 3);
  const win = windows.find((w) => w.room === v.room);
  if (win) {
    const side = win.at === 'south',
      west = win.at === 'west';
    const cross = (axis) => (side ? (axis - x) / (X - x) : (axis - z) / (Z - z));
    const outer = side ? 8.624 : west ? 11.232 : -0.334,
      inner = side ? W : west ? D : 0;
    const span = (t) => (side ? z + (Z - z) * t : x + (X - x) * t);
    const fits = (t, margin = 0) => span(t) >= win.start + margin && span(t) <= win.end - margin;
    const atDepth = (depth) => cross((outer + inner) / 2 + (side || west ? -depth : depth));
    const { width, bottom, upper } = windowFrame(win.room);
    let wall = false,
      jamb = false;
    for (const t of [cross(outer), cross(inner)]) {
      if (!fits(t)) {
        wall = true;
        block('Exterior wall', t);
      } else if (height(t) < 0.6 || height(t) > 2.13) block('Window reveal', t);
    }
    // Test both faces of the glass stop and the inner trim. A single
    // generous inset incorrectly hid the reading chair on the south side.
    for (const [depth, edge] of [
      [-0.2195, 0.018],
      [-0.1355, width + 0.0055],
      [-0.0885, width + 0.0055],
      [-0.0045, width + 0.0105],
      [0.0145, width + 0.0105],
      [0.184, 0.002],
    ]) {
      const t = atDepth(depth);
      if (!fits(t)) continue;
      if (!fits(t, edge)) {
        jamb = true;
        block('Window reveal', t);
      } else if (
        depth >= -0.1355 &&
        depth <= 0.0145 &&
        (height(t) < bottom + 0.005 || height(t) > upper - 0.005)
      )
        block('Window reveal', t);
    }
    const blind = atDepth(blindOffset);
    const drop = fits(blind, 0.0495) && c[v.room + 'Blind'];
    glazing = {
      start: cross(outer),
      end: cross(inner),
      sill: 0.6,
      head: 2.13,
      wall,
      jamb,
      blind,
      drop: drop ? blindBottom[drop] : null,
    };
    if (drop && height(blind) >= blindBottom[drop] && height(blind) <= 2.044) block('Blind', blind);
    if (curtainCrossings) {
      const fabric = curtainCrossings(v.room, source, target).filter((t) => t >= glazing.end && t < 1);
      if (fabric.length) {
        const start = Math.min(...fabric),
          end = Math.max(...fabric);
        spans.push({ name: 'Curtain', start, end, top: 2.59, bottom: 0.02 });
        block('Curtain', start);
        block('Curtain', end);
      }
    }
    terrain.push([glazing.start, grade], [glazing.end, 0]);
  }
  terrain.push([1, v.deck ? -0.044 : 0]);
  return {
    ...v,
    source,
    target,
    hit,
    fraction,
    reverseHit,
    reverseFraction,
    length,
    clearance,
    spans,
    terrain,
    glazing,
    screenGap,
  };
}
export function lookAt(line, reverse) {
  return { from: reverse ? line.target : line.source, to: reverse ? line.source : line.target };
}
