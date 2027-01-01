import * as T from 'three';
import { rng } from '../rendering/random.js';
import { clamp } from '../house/site.js';

// Short arcing creases, measured in metres. A ridge has a neighbouring
// trough and tapers at both ends. Use a little spatial index here as the
// fabric is sampled again for rolled trims, stitches and layered covers.
export function creases(width, height, seed, groups) {
  const random = rng(seed),
    bins = new Map(),
    dx = 16;
  const key = (x, y) => x + 512 * y;
  for (const [count, len, spread, heightScale, bias] of groups) {
    for (let i = 0; i < count; i++) {
      const x = random() * width,
        y = random() * height;
      const a = bias == null ? random() * Math.PI : bias + (random() - 0.5) * 1.1;
      const l = len * (0.52 + 0.69 * random()),
        r = spread * (0.59 + 0.69 * random());
      const fold = {
        x,
        y,
        cs: Math.cos(a),
        sn: Math.sin(a),
        l: 1 / l,
        r: 1 / r,
        lift: heightScale * (random() > 0.32 ? 1 : -1) * (0.46 + 0.54 * random()),
        bend: (random() - 0.5) * 3.1,
      };
      const cross = 4 * r;
      const bx = Math.abs(fold.cs) * l + Math.abs(fold.sn) * cross,
        by = Math.abs(fold.sn) * l + Math.abs(fold.cs) * cross;
      for (let j = Math.floor(dx * (y - by)); j <= Math.floor(dx * (y + by)); j++) {
        for (let k = Math.floor(dx * (x - bx)); k <= Math.floor(dx * (x + bx)); k++) {
          const cell = key(k, j);
          if (!bins.has(cell)) bins.set(cell, []);
          bins.get(cell).push(fold);
        }
      }
    }
  }
  return (u, v) => {
    const x = u * width,
      y = v * height;
    let delta = 0;
    const bin = bins.get(key(Math.floor(x * dx), Math.floor(y * dx)));
    if (bin)
      for (const f of bin) {
        const X = x - f.x,
          Y = y - f.y,
          q = (X * f.cs + Y * f.sn) * f.l;
        if (Math.abs(q) > 1) continue;
        const t = (Y * f.cs - X * f.sn) * f.r + f.bend * q * q;
        if (Math.abs(t) > 2.5) continue;
        const envelope = 1 - q * q;
        delta += f.lift * envelope * envelope * ((1 - 1.6 * t * t) * Math.exp(-1.6 * t * t));
      }
    return delta;
  };
}

// A sewn seam draws the cloth inward, with creases radiating from
// individual tension points. They die out toward the centre of a cushion.
export function gathers(width, depth, seed, count = Math.round(width / 0.043)) {
  const random = rng(seed);
  const darts = Array.from({ length: count }, (_, i) => ({
    x: ((i + 0.12 + 0.76 * random()) * width) / count,
    slope: (random() - 0.5) * 0.81,
    l: depth * (0.34 + 0.87 * random()),
    w: 0.008 + random() * 0.016,
    a: (random() - 0.38) * 0.022,
  }));
  return (u, d) => {
    if (d > depth * 1.22) return 0;
    let height = 0;
    for (const f of darts) {
      if (d > f.l) continue;
      const t = (u * width - f.x - d * f.slope) / (f.w + 0.092 * d);
      if (Math.abs(t) < 2.45)
        height += f.a * (1 - d / f.l) ** 1.35 * (1 - 2 * t * t) * Math.exp(-1.5 * t * t);
    }
    return height;
  };
}

export function stitched(geometry, nx, ny, value) {
  const color = new Float32Array((nx + 1) * (ny + 1) * 3);
  let i = 0;
  for (let y = 0; y <= ny; y++)
    for (let x = 0; x <= nx; x++) {
      const c = clamp(value(x / nx, y / ny), 0.3, 1.3);
      color[i++] = c;
      color[i++] = c;
      color[i++] = c;
    }
  geometry.setAttribute('color', new T.BufferAttribute(color, 3));
}

// Map a material-space rectangle onto a rounded mattress. The head turn,
// folded blanket and piping all use this same surface, including the drop
// at the two bottom corners. A sofa bed has a boxed-in, shorter cover.
export function coverShape(w, d, tucked = false, relaxed = false) {
  const width = w + (tucked ? -0.052 : relaxed ? 0.402 : 0.277);
  const length = d - (tucked ? 0.663 : relaxed ? 0.418 : 0.481);
  const rumple = creases(width, length, 516, [
    [14, 0.486, 0.106, 0.0095],
    [43, 0.292, 0.049, 0.0089],
    [72, 0.197, 0.021, 0.00561],
  ]);
  const sideTuck = gathers(length, 0.227, 1224),
    footTuck = gathers(width, 0.242, 147);
  const roll = (x, lip, r) => {
    if (tucked) return [x, 0, 0];
    const over = Math.max(0, x - lip),
      angle = Math.min(Math.PI * 0.5, over / r),
      hang = Math.max(0, over - r * Math.PI * 0.5);
    return [
      Math.min(x, lip) + Math.sin(angle) * r + hang * 0.036,
      r * (1 - Math.cos(angle)) + hang,
      Math.sin(angle),
    ];
  };
  const bend = (x, w) => Math.exp(-((x / w) ** 2));
  function path(u, v, inset = 0) {
    const a = 2 * u - 1,
      sign = Math.sign(a);
    const ex = Math.min(u, 1 - u) * width,
      ez = (1 - v) * length;
    const lip = Math.min(ex, ez, v * length);
    const x = (u - 0.5) * width + 0.01 * Math.sin(12 * v + u * 5) + 0.004 * Math.sin(27 * v - 8 * u);
    const z =
      -d * 0.5 +
      0.595 +
      length * v +
      (0.014 * Math.cos(u * 11 - 0.8) + 0.008 * Math.sin(u * 19 - v * 2)) * (tucked ? 0.35 : 1) +
      0.033 * Math.sin(u * 6 + 0.5) * Math.exp(-7 * v);
    const edge = roll(Math.abs(x), w / 2 - 0.075, 0.101),
      foot = roll(z, d / 2 - 0.075, 0.108);
    const hang = Math.hypot(edge[1], foot[1]);
    const gather = sideTuck(a > 0 ? v : 1 - v, ex) + footTuck(u, ez);
    const broad =
      0.007 * Math.sin(11 * u + 5 * v + 0.63) * Math.cos(6 * v + 1.6) + 0.0065 * Math.cos(8 * v - 7 * u);
    const pinch = 0.008 * bend(a + 0.041 * Math.sin(4 * v) - 0.04, 0.126);
    const top = 0.021 * bend(v - 0.029 - 0.022 * Math.sin(u * 6), 0.072) - 0.013 * Math.exp(-lip * 33);
    // Folds fan out of a tucked corner. Long shallow channels give way
    // to shorter, stronger pleats as the duvet hangs past the support.
    const tension = ex - ez * (1.02 + 0.246 * sign) + 0.025 * Math.cos(8 * ez);
    const fan =
      (0.021 * bend(tension, 0.068) -
        0.014 * bend(tension - 0.054, 0.041) +
        0.009 * bend(tension + 0.124, 0.034)) *
      bend(ex + ez, 0.69);
    const corner = edge[2] * foot[2],
      dogEar = corner * (0.003 + 0.015 * bend(ex - ez, 0.082));
    const fill =
      clamp((relaxed ? 1.27 : 0.902) * (broad + rumple(u, v) + gather + fan) + top - pinch, -0.037, 0.066) -
      inset;
    const nose = 0.011 * Math.cos(29 * v + 3 * a + Math.sin(13 * v)) + 0.006 * Math.sin(61 * v + 2 * u);
    const end = 0.009 * Math.cos(29 * u + 6 * v) + 0.005 * Math.sin(53 * u - 2 * v);
    const y = 0.656 - hang + fill * (1 - 0.83 * Math.max(edge[2], foot[2])) - 0.016 * corner;
    return [
      sign * (edge[0] + edge[2] * (0.61 * nose + 0.51 * fill - inset * 0.43) + dogEar),
      y,
      foot[0] + foot[2] * (0.68 * end + 0.48 * fill - inset * 0.46) + dogEar * 0.84,
    ];
  }
  return { width, length, path };
}

// Each button gathers two diagonals. The pinch narrows between buttons,
// with a slight roll of cloth either side of the drawn-in thread.
export function tuftRelief(u, v) {
  const y = (v + 0.172) / 0.528,
    x = u * 4.5;
  const edge = clamp((1 - Math.abs(u)) * 10, 0, 1) * clamp((1 - Math.abs(v)) * 12, 0, 1);
  const dx = x - 0.5 * Math.round(y),
    dy = y - Math.round(y);
  const dist = (t) => Math.abs(t - Math.round(t));
  const hollow = Math.exp(-63 * dist(dx) ** 2 - 84 * dy * dy);
  const lip = Math.exp(-16 * dist(dx) ** 2 - 27 * dy * dy);
  function seam(t) {
    const d = dist(t),
      strength = 0.46 + 0.54 * lip;
    return strength * (Math.exp(-420 * d * d) - 0.27 * Math.exp(-1250 * (d - 0.073) ** 2));
  }
  const kink = 0.016 * Math.sin(6.283 * y) * Math.sin(1.71 * x + 0.87 * y);
  const crease = seam(x + y * 0.5 + kink) + seam(x - y * 0.5 - kink);
  const puff = Math.sin(Math.PI * (x + y * 0.5)) ** 2 * Math.sin(Math.PI * (x - y * 0.5)) ** 2;
  return {
    offset: edge * (0.011 + 0.008 * puff - 0.01 * crease - 0.017 * hollow - 0.008 * lip),
    light: 1 - edge * (0.161 * crease + 0.129 * hollow + 0.033 * lip),
  };
}
