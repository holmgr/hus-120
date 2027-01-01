import * as T from 'three';
import { mirror } from '../rendering/reflections.js';
import { M, ceramic, material } from '../rendering/materials.js';
import {
  group,
  mesh,
  batch,
  box,
  block,
  plane,
  floor,
  disc,
  rod,
  ball,
  ring,
  curve,
} from '../rendering/geometry.js';
import { spots, windows, glazing, PI, W, D, rad, clamp } from './site.js';
import { doorMount } from '../planner/movement.js';
import { casing, windowFrame } from '../ui/profile.js';
const head = 2.13,
  sill = 0.6,
  cut = 0.92;
function opening(g, u, v, room, H) {
  const { sill: base, head: top, outer, inset } = casing;
  const hh = top - base,
    centre = (base + top) / 2;
  const limestone = material(
    'grey limestone',
    { map: M.render.map, color: '#cecac1', bumpMap: M.render.map, bumpScale: 0.0018, roughness: 0.58 },
    [0.48, 0.46],
  );
  box(g, M.wall, 0, sill / 2, 0, v, sill, 0.331);
  box(g, M.trim, 0, 0.048, 0.17, v, 0.082, 0.022, 0.003);
  box(g, limestone, 0, sill + 0.006, 0.081, v + 0.066, 0.031, 0.286, 0.003, 2);
  box(g, '#b3afa7', 0, sill - 0.003, 0.223, v + 0.063, 0.009, 0.005, 0.002);
  box(u, M.wall, 0, (H + head) / 2, 0, v, H - head, 0.331);
  const flashing = material('coated-aluminium', { color: '#707c6b', metalness: 0.22, roughness: 0.432 });
  const stop = material('frame channel', { color: '#4d544c', metalness: 0.134, roughness: 0.652 });
  const glassback = material('edge of glass', { color: '#424642', metalness: 0.384, roughness: 0.487 });
  const black = '#242928',
    half = v / 2;
  const { fixed, width: ff, bottom, upper } = windowFrame(room);
  for (const s of [-1, 1]) {
    // The full-depth return is visible from inside. A narrow, dark
    // aluminium rebate separates the outer skin from the light lining.
    const x = s * (half - ff / 2);
    box(u, M.trim, x, centre, -0.054, ff, hh, 0.123, 0.004);
    box(u, '#d7d9d4', s * (half - ff - 0.004), centre, 0.005, 0.013, hh, 0.019);
    box(u, M.trim, s * (half + 0.029), 1.375, 0.173, 0.062, 1.56, 0.022, 0.003);
    box(u, M.fascia, s * (half + outer * 0.5), centre, -0.194, outer + 0.005, hh + 0.14, 0.079, 0.003);
    box(u, stop, s * (half - 0.009), centre, -0.164, 0.018, hh, 0.111, 0.0015);
    box(u, flashing, x, centre, -0.123, ff - 0.009, hh, 0.028, 0.002);
    box(u, glassback, s * (half - ff), centre, -0.112, 0.011, hh - 0.075, 0.047);
    box(u, black, s * (half - ff - 0.004), centre, -0.103, 0.005, hh - 0.085, 0.012);
    box(u, '#c7c7c3', s * (half - ff + 0.004), centre, -0.033, 0.013, hh - 0.176, 0.023, 0.002);
    if (!fixed) box(u, stop, s * (half - inset * 0.5), centre, -0.138, 0.005, hh - 0.048, 0.003);
  }
  for (const [y, s, where] of [
    [bottom, -1, g],
    [upper, 1, u],
  ]) {
    box(where, M.trim, 0, y + 0.045 * s, -0.056, v - ff * 2 + 0.004, 0.092, 0.121, 0.005);
    box(where, '#dbdbd8', 0, y + 0.004 * s, 0.001, v - ff * 2, 0.015, 0.022);
    box(where, flashing, 0, y + 0.036 * s, -0.121, v - ff * 2, 0.073, 0.03, 0.002);
    box(where, glassback, 0, y, -0.114, v - ff * 2, 0.01, 0.042);
    box(where, black, 0, y, -0.103, v - ff * 2, 0.006, 0.012);
    if (!fixed) box(where, stop, 0, y + 0.048 * s, -0.137, v - ff * 2, 0.005, 0.003);
  }
  box(u, M.trim, 0, 2.159, 0.172, v + 0.12, 0.063, 0.023, 0.003);
  box(u, M.fascia, 0, top + 0.035, -0.194, v + 0.109, 0.068, 0.078, 0.002);
  box(u, flashing, 0, top + 0.063, -0.218, v + 0.141, 0.009, 0.085, 0.001);
  box(g, M.fascia, 0, base - 0.037, -0.194, v + 0.103, 0.073, 0.078, 0.002);
  // Bent sheet-metal drip, with turned ends and a short return at the lip.
  box(g, flashing, 0, base + 0.009, -0.187, v + 0.019, 0.011, 0.165, 0.002).rotation.x = -0.19;
  box(g, stop, 0, base - 0.018, -0.267, v + 0.024, 0.032, 0.011, 0.002);
  for (const s of [-1, 1]) {
    box(g, flashing, s * (half + 0.011), base + 0.015, -0.189, 0.007, 0.033, 0.151, 0.001).rotation.x = -0.19;
    box(g, '#282e2a', s * (half - 0.152), base + 0.045, -0.138, 0.023, 0.007, 0.004, 0.001);
    box(g, flashing, s * (half - 0.152), base + 0.05, -0.141, 0.03, 0.004, 0.01, 0.001);
  }
  const span = v - ff * 2 - 0.006,
    tall = upper - bottom,
    mid = (upper + bottom) * 0.5;
  plane(u, M.exteriorGlass, 0, mid, -0.09, span, tall);
  mirror(u, 0, mid, -0.097, span, tall, 'window');
  mirror(u, 0, mid, -0.074, span, tall, 'innerPane');
  if (fixed) return;
  const x = half - ff * 0.56;
  box(u, M.brushed, x, 1.25, 0.019, 0.027, 0.067, 0.028, 0.004);
  rod(u, M.chrome, [x, 1.27, 0.063], [x, 1.145, 0.063], 0.009);
  rod(u, M.chrome, [x, 1.27, 0.063], [x, 1.27, 0.014], 0.009);
  for (const y of [0.743, 1.984]) disc(u, M.trim, -half + 0.057, y, 0.011, 0.008, 0.075, 9);
}
export function shell(low, high, cap, roof, { H, doors, walls, roomRects }, floorTone = 0) {
  // Wood continuous across the open space. Separate, dimensioned stone fields.
  block(low, M.render, -0.16, -0.334, 8.624, 11.232, -0.255, -0.012);
  const oak = floorTone ? M.floor.clone() : M.floor;
  if (floorTone) oak.color.set(floorTone === 1 ? '#f2cea7' : '#aa856d');
  block(low, oak, 0, 0, W, D, -0.012, 0).userData.pick = 'f:floorTone';
  floor(low, M.tile_entry, roomRects.study.X + 0.099, 8.614, 4.496, D, 0.004);
  floor(low, M.tile_norr, 1.507, 3.196, 2.41, 4.987, 0.004);
  floor(low, M.tile_norr, 0, 5.1, 2.406, 7.54, 0.004);
  floor(low, M.tile_mosaic, 0, 6.736, 0.8, 7.536, 0.008);
  block(roof, M.ceiling, -0.155, -0.334, 8.624, 11.232, H, H + 0.154);
  for (const [i, w] of walls.entries()) {
    const { x, z, X, Z } = w;
    block(low, M.wall, x, z, X, Z, 0, cut);
    block(high, M.wall, x, z, X, Z, cut, H + 0.002);
    block(cap, '#777369', x - 0.004, z - 0.004, X + 0.004, Z + 0.004, cut - 0.005, cut + 0.009);
    // small reveals caused by the trim are visible in low, grazing light
    block(low, M.trim, x - 0.013, z - 0.014, X + 0.013, Z + 0.014, 0.008, 0.085, 0.003);
    block(low, '#e1dbd1', x - 0.012, z - 0.012, X + 0.012, Z + 0.012, 0.001, 0.012);
  }
  for (const [i, o] of windows.entries()) {
    const w = glazing[i],
      { x, z, X, Z } = w,
      v = o.end - o.start;
    const g = group(low, (x + X) / 2, 0, (z + Z) / 2, o.at === 'south' ? -90 : o.at === 'west' ? 180 : 0);
    const u = group(high, g.position.x, 0, g.position.z, o.at === 'south' ? -90 : o.at === 'west' ? 180 : 0);
    opening(g, u, v, o.room, H);
  }
  for (const d of doors) {
    const { x, z, X, Z, horiz, width: w, exterior } = d;
    const t = horiz ? Z - z : X - x,
      a = horiz ? 0 : 90;
    const u = group(high, (x + X) / 2, 0, (z + Z) / 2, a),
      l = group(low, (x + X) / 2, 0, (z + Z) / 2, a);
    box(u, M.wall, 0, (H + head) / 2, 0, w, H - head, t);
    box(l, exterior ? M.brushed : M.pale, 0, 0.012, 0, w, 0.024, t + 0.023, 0.003);
    for (const j of [-1, 1]) {
      const X = j * (w / 2 - 0.021);
      box(u, M.trim, X, (head + cut) / 2, 0, 0.042, head - cut, t + 0.006);
      box(l, M.trim, X, cut / 2, 0, 0.042, cut, t + 0.006);
      for (const k of [-1, 1]) {
        const trimMat =
          exterior && ((d.id === 'terrace' && k < 0) || (d.id === 'front' && k > 0)) ? M.fascia : M.trim;
        box(
          u,
          trimMat,
          X + j * 0.036,
          (head + cut) / 2,
          k * (t / 2 + 0.012),
          0.072,
          head - cut,
          0.026,
          0.004,
        );
        box(l, trimMat, X + j * 0.036, cut / 2, k * (t / 2 + 0.012), 0.072, cut, 0.026, 0.004);
      }
    }
    if (d.id === 'front') {
      box(l, M.brushed, 0, 0.026, t / 2 + 0.011, w, 0.014, 0.067, 0.002);
      for (let j = 0; j < 4; j++)
        box(l, M.steel, 0, 0.034, t / 2 - 0.015 + j * 0.011, w - 0.01, 0.003, 0.005);
      box(u, M.brushed, w / 2 + 0.034, 1.304, t / 2 + 0.094, 0.048, 0.095, 0.023, 0.005);
      disc(u, M.blackMetal, w / 2 + 0.034, 1.296, t / 2 + 0.109, 0.016, 0.009, 20).rotation.x = PI / 2;
      disc(u, M.trim, w / 2 + 0.034, 1.296, t / 2 + 0.115, 0.011, 0.004, 20).rotation.x = PI / 2;
    }
    box(u, M.trim, 0, head - 0.02, 0, w, 0.042, t + 0.016);
    for (const j of [-1, 1])
      box(u, M.trim, 0, head + 0.031, j * (t / 2 + 0.012), w + 0.102, 0.073, 0.026, 0.003);
  }
  // Tiled bathroom as ordered, and only a skirting of tile in the separate WC.
  const bath = doors.find((d) => d.id === 'bath');
  for (const [x, z, width, a] of [
    [1.201, 5.104, 2.405, 0],
    [1.201, 7.531, 2.405, 180],
    [0.004, 6.32, 2.436, 90],
    [2.397, (5.101 + bath.z) / 2, bath.z - 5.1, -90],
    [2.397, (bath.Z + 7.536) / 2, 7.537 - bath.Z, -90],
  ]) {
    plane(low, M.tile_wall, x, cut / 2, z, width, cut, 0, a);
    const panel = plane(high, M.tile_wall, x, (cut + H) / 2, z, width, H - cut, 0, a);
    offsetUV(panel, cut / 1.8);
  }
  plane(
    high,
    M.tile_wall,
    2.397,
    (2.175 + H) / 2,
    (bath.z + bath.Z) / 2,
    bath.width + 0.007,
    H - 2.175,
    0,
    -90,
  );
  box(low, M.tile_norr, 1.518, 0.08, 4.1, 0.027, 0.15, 1.78);
  for (const z of [3.212, 4.971]) box(low, M.tile_norr, 1.95, 0.08, z, 0.887, 0.15, 0.03);
  // Ceiling spots from the order, five by the galley, three in each of entry and bath.
  for (const [index, [x, z]] of spots.entries()) {
    disc(roof, M.trim, x, H - 0.003, z, 0.054, 0.007);
    disc(roof, '#c7c6c2', x, H - 0.006, z, 0.04, 0.004);
    ring(roof, M.brushed, x, H - 0.007, z, 0.036, 0.0025);
    disc(roof, M.light, x, H - 0.008, z, 0.033, 0.005).userData.socket = index;
  }
  for (const [x, z] of [
    [0.83, 4.14],
    [1.96, 4.08],
  ]) {
    disc(roof, M.base, x, H - 0.047, z, 0.16, 0.082);
    disc(roof, M.light, x, H - 0.09, z, 0.145, 0.028).userData.socket = x < 1 ? 11 : 12;
  }
  box(roof, '#e0dfd9', 3.09, H - 0.009, 5.51, 0.71, 0.023, 1.06);
  box(roof, M.trim, 3.09, H - 0.026, 5.51, 0.672, 0.017, 1.025);
  for (const [x, z, a] of [
    [3.87, 8.587, 180],
    [1.85, 7.651, 0],
    [4.609, 7.34, 90],
    [4.61, 8.94, 90],
    [4.481, 9.12, -90],
    [2.52, 6.98, 90],
    [1.81, 3.083, 180],
  ]) {
    const p = group(high, x, 0, z, a);
    box(p, M.trim, 0, 1.095, 0, 0.091, 0.091, 0.016, 0.004);
    box(p, '#ededea', 0, 1.095, 0.01, 0.067, 0.061, 0.008, 0.002);
  }
}
function offsetUV(o, t) {
  const g = (o.geometry = o.geometry.clone()),
    uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) + t);
}
function frontLeaf(p, w) {
  const center = 0.51 * w,
    bottom = 0.747,
    top = 1.905,
    hw = 0.069;
  const outline = new T.Shape();
  outline.moveTo(0.002, 0.023);
  outline.lineTo(w - 0.002, 0.023);
  outline.lineTo(w - 0.002, 2.083);
  outline.lineTo(0.002, 2.083);
  outline.closePath();
  const hole = new T.Path();
  hole.moveTo(center - hw, bottom);
  hole.lineTo(center - hw, top);
  hole.lineTo(center + hw, top);
  hole.lineTo(center + hw, bottom);
  hole.closePath();
  outline.holes.push(hole);
  const slab = new T.ExtrudeGeometry(outline, {
    depth: 0.074,
    bevelSegments: 2,
    bevelThickness: 0.002,
    bevelSize: 0.002,
  });
  mesh(p, slab, ceramic('#f6f7f5'), 0, 0, -0.037);
  const middle = (top + bottom) / 2,
    v = top - bottom;
  const strip = material('glaze-entry', {
    color: '#b8d2d7',
    opacity: 0.21,
    transparent: true,
    side: T.DoubleSide,
    roughness: 0.228,
    metalness: 0.245,
    depthWrite: false,
  });
  plane(p, strip, center, middle, 0, hw * 2, v);
  const pane = mirror(p, center, middle, 0.021, hw * 2 - 0.005, v - 0.012, 'window');
  pane.rotation.y = 0;
  mirror(p, center, middle, -0.021, hw * 2 - 0.005, v - 0.012, 'innerPane').rotation.y = PI;
  for (const s of [-1, 1]) {
    for (const a of [-1, 1]) {
      box(p, M.trim, center + a * (hw + 0.006), middle, s * 0.039, 0.016, v + 0.027, 0.014, 0.0025);
      box(p, '#494c4a', center + a * (hw - 0.003), middle, s * 0.025, 0.006, v - 0.002, 0.01);
      box(p, M.trim, center, middle + a * (v * 0.5 + 0.006), s * 0.039, hw * 2, 0.014, 0.014, 0.002);
    }
    box(p, M.brushed, w / 2, 0.081, s * 0.04, w - 0.017, 0.116, 0.005, 0.002);
    for (const a of [-1, 1])
      disc(p, M.steel, w / 2 + a * (w * 0.5 - 0.028), 0.113, s * 0.043, 0.003, 0.0015, 8).rotation.x = PI / 2;
  }
}
function handle(p, d, w) {
  for (const k of [-1, 1]) {
    const zz = k * (d.exterior ? 0.042 : 0.023);
    const q = group(p, w - 0.069, 1.014, zz);
    const rose = d.exterior ? M.brushed : M.chrome;
    for (const y of [0, -0.084]) {
      disc(q, M.blackMetal, 0, y, 0, 0.0275, 0.0025, 26).rotation.x = PI / 2;
      disc(q, rose, 0, y, k * 0.004, 0.027, 0.008, 26).rotation.x = PI / 2;
      ring(q, M.chrome, 0, y, k * 0.008, 0.0245, 0.0013, true, 26);
      for (const s of [-1, 1])
        disc(q, M.blackMetal, s * 0.02, y, k * 0.008, 0.0018, 0.0016, 7).rotation.x = PI / 2;
    }
    const end = k * 0.061;
    disc(q, M.brushed, 0, 0, k * 0.013, 0.016, 0.018, 22).rotation.x = PI / 2;
    curve(
      q,
      rose,
      [
        [0, 0, 0.012 * k],
        [0, 0, 0.043 * k],
        [-0.003, 0, 0.054 * k],
        [-0.014, 0, end],
        [-0.029, 0, end],
        [-0.103, 0, end],
        [-0.124, 0, 0.058 * k],
      ],
      0.0104,
      19,
      10,
    );
    ball(q, rose, -0.124, 0, 0.058 * k, 0.009, 0.0102, 0.0102, 12);
    if ((k < 0 && d.id === 'front') || (k === 1 && ['wc', 'bath'].includes(d.id))) {
      disc(q, M.chrome, 0, -0.084, k * 0.011, 0.014, 0.013, 24).rotation.x = PI / 2;
      box(q, rose, 0, -0.084, k * 0.024, 0.012, 0.042, 0.022, 0.005).rotation.z = 0.182;
    } else {
      disc(q, M.brushed, 0, -0.084, k * 0.009, 0.011, 0.007, 18).rotation.x = PI / 2;
      disc(q, M.black, 0, -0.08, k * 0.013, 0.004, 0.002, 10).rotation.x = PI / 2;
      box(q, M.black, 0, -0.086, k * 0.013, 0.0035, 0.013, 0.002);
    }
    for (const y of [0.301, 1.058, 1.796])
      if (k === 1 || d.exterior) {
        disc(p, rose, 0.002, y, zz, 0.008, 0.087, 12);
        for (const h of [-0.018, 0.018]) ring(p, M.blackMetal, 0.002, y + h, zz, 0.008, 0.00085, false, 12);
      }
  }
  box(p, M.brushed, w, 1.0, 0, 0.004, 0.194, d.exterior ? 0.035 : 0.024, 0.001);
  box(p, M.chrome, w + 0.004, 1.014, 0, 0.009, 0.024, 0.016, 0.003);
}
export function hinged(root, doors) {
  return doors.map((d) => {
    const { px, pz, w, start: degrees, arc: angle, midX, midZ } = doorMount(d);
    const start = rad(degrees),
      arc = rad(angle);
    const p = group(root, px, 0, pz);
    p.userData.openId = d.id;
    const material = M.trim;
    if (d.id === 'terrace') {
      for (const x of [0.054, w - 0.054]) box(p, material, x, 1.054, 0, 0.108, 2.062, 0.081, 0.006);
      for (const y of [0.11, 2.02])
        box(p, material, w / 2, y, 0, w - 0.2, y === 0.11 ? 0.18 : 0.128, 0.081, 0.004);
      // The reference door has a low horizontal rail at sill height.
      box(p, material, w / 2, 0.619, 0, w - 0.199, 0.056, 0.076, 0.003);
      for (const y of [0.584, 0.653]) box(p, '#3a403b', w / 2, y, 0, w - 0.219, 0.009, 0.027, 0.001);
      plane(p, M.glass, w / 2, 1.08, -0.012, w - 0.2, 1.776);
      const patio = mirror(p, w / 2, 1.08, 0.002, w - 0.218, 1.762, 'window');
      patio.rotation.y = 0;
      mirror(p, w / 2, 1.08, -0.021, w - 0.218, 1.762, 'innerPane').rotation.y = PI;
    } else if (d.id === 'front') frontLeaf(p, w);
    else box(p, material, w / 2, 1.053, 0, w, 2.064, 0.041, 0.004);
    handle(p, d, w);
    batch(p);
    p.rotation.y = start + arc;
    return { p, start, arc, midX, midZ, open: 1, ...d };
  });
}
export function moveDoors(entries, cam, dt, force = false, manual = null) {
  let dirty = false;
  for (const d of entries) {
    if (manual?.kind === 'doors' && manual.get(d.id)) continue;
    const dist = Math.hypot(d.midX - cam.x, d.midZ - cam.z);
    const target =
      manual?.kind === 'bike' && d.id === 'front'
        ? 1
        : manual?.kind === 'wardrobes' && d.id === 'bed'
          ? dist < 0.587
            ? 1
            : 0
          : d.exterior
            ? dist < 1.54
              ? 1
              : 0
            : d.id === 'closet'
              ? dist < 1.05 || (cam.x < 1.35 && cam.z > 3.1 && cam.z < 5)
                ? 1
                : 0
              : 1;
    const next = force ? target : d.open + clamp(target - d.open, -dt * 2, dt * 2);
    if (Math.abs(d.open - next) > 0.00001 || force) {
      d.open = next;
      d.p.rotation.y = d.start + d.arc * next * next * (3 - 2 * next);
      dirty = true;
    }
  }
  return dirty;
}
