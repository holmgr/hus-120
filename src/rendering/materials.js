import * as T from 'three';
import { decodeObjects } from '../furniture/objects.js';
import { decodeMaps, textureDetail } from './surfaces.js';
import { rng } from './random.js';
export { rng };
export function canvas(w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { alpha: true });
  paint(g, w, h);
  return c;
}
export function tex(c, rep = true, linear = false) {
  const t = new T.CanvasTexture(c);
  if (rep) t.wrapS = t.wrapT = T.RepeatWrapping;
  t.colorSpace = linear ? T.NoColorSpace : T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const load = (u) =>
  new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = u;
  });
function grain(g, w, h, strength, rand) {
  const pixels = g.getImageData(0, 0, w, h),
    a = pixels.data;
  for (let i = 0; i < a.length; i += 4) {
    const k = (rand() - 0.5) * strength;
    a[i] += k;
    a[i + 1] += k;
    a[i + 2] += k;
  }
  g.putImageData(pixels, 0, 0);
}
// A tileable set of aggregates. Coarse variations are shared between the
// colour and relief so highlights follow the stone rather than sliding over it.
function mineral(kind) {
  const road = kind === 'asphalt',
    plaster = kind === 'plaster',
    size = road ? 768 : 512;
  const rand = rng(road ? 719 : plaster ? 482 : 316);
  return canvas(size, size, (g, w, h) => {
    const im = g.createImageData(w, h),
      a = im.data;
    const field = new Float32Array(w * h);
    for (const [count, spread] of road
      ? [
          [5, 18],
          [19, 15],
          [51, 19],
          [109, 38],
          [307, 72],
        ]
      : plaster
        ? [
            [7, 4],
            [33, 2],
            [235, 6],
          ]
        : [
            [5, 12],
            [23, 14],
            [94, 21],
            [220, 28],
          ]) {
      const samples = Float32Array.from({ length: count * count }, () => spread * (rand() - 0.5));
      for (let y = 0; y < h; y++) {
        const fy = (y * count) / h,
          yy = fy | 0,
          oy = fy - yy,
          ry = oy * oy * (3 - 2 * oy),
          low = yy * count,
          top = ((yy + 1) % count) * count;
        for (let x = 0; x < w; x++) {
          const fx = (x * count) / w,
            xx = fx | 0,
            ox = fx - xx,
            rx = ox * ox * (3 - 2 * ox),
            nx = (xx + 1) % count;
          field[x + y * w] +=
            (samples[low + xx] * (1 - rx) + samples[low + nx] * rx) * (1 - ry) +
            (samples[top + xx] * (1 - rx) + samples[top + nx] * rx) * ry;
        }
      }
    }
    for (let i = 0; i < field.length; i++) {
      const n =
          (road ? 155 : plaster ? 249 : 219) + field[i] + (rand() - 0.5) * (road ? 74 : plaster ? 8 : 42),
        j = i * 4;
      a[j] = n;
      a[j + 1] = n + (road ? 1 : 0);
      a[j + 2] = n + (road ? 3 : -2);
      a[j + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    if (!plaster)
      for (let i = 0; i < (road ? 38400 : 8450); i++) {
        const x = rand() * w,
          y = rand() * h,
          r = 0.4 + rand() ** 3 * (road ? 2.16 : 1.04);
        g.fillStyle = rand() < 0.56 ? (road ? '#17232b7e' : '#634d4023') : road ? '#fbf8ee88' : '#fff8';
        g.beginPath();
        g.ellipse(x, y, r, 0.66 * r, rand() * 3.14, 0, Math.PI * 2);
        g.fill();
      }
  });
}
// The new deck and the oiled dining set use different grain scales.
// Fine saw marks, small surface checks and mineral streaks on the boards
// break up the warm plank colour without simulating years of weathering.
function decking(scan, oak) {
  const r = rng(35073),
    n = 768;
  return canvas(n, n, (c, w, h) => {
    c.drawImage(scan, 0, 0, w, h);
    c.globalCompositeOperation = 'overlay';
    c.globalAlpha = 0.44;
    c.drawImage(oak, 0, 0, w, h);
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    for (let i = 0; i < 1320; i++) {
      const length = 11 + r() ** 3 * 370,
        x = r() * w,
        y = r() * h,
        delta = (r() - 0.5) * 8;
      c.strokeStyle = r() < 0.44 ? '#49352912' : '#fffff036';
      c.lineWidth = 0.21 + r() * 0.72;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x - length * 0.48, y + delta * 0.22, x - length, y + delta);
      c.stroke();
    }
    for (let i = 0; i < 36; i++) {
      const x = r() * w,
        y = r() * h;
      const span = 32 + r() * 144;
      c.fillStyle = '#50433630';
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + span * 0.43, y + 1.5);
      c.lineTo(x + span, y + 0.64);
      c.lineTo(x + span * 0.46, y - 0.03);
      c.fill();
    }
    grain(c, w, h, 14, r);
  });
}
function surface(kind) {
  const rand = rng(311);
  const thick = kind === 'wool';
  return canvas(512, 512, (g, w, h) => {
    g.fillStyle = '#f0ede8';
    g.fillRect(0, 0, w, h);
    const size = thick ? 4 : 3;
    for (let i = 0; i < 514; i += size) {
      g.fillStyle = 'rgba(40,34,32,' + (0.035 + rand() * 0.17) + ')';
      g.fillRect(i, 0, 1.3, 512);
      g.fillStyle = 'rgba(82,71,55,' + (0.04 + rand() * 0.13) + ')';
      g.fillRect(0, i, 512, 1.1);
      for (let j = 0; j < 514; j += size * 2) {
        g.fillStyle = 'rgba(255,255,255,' + rand() * 0.8 + ')';
        g.fillRect(i, j + (i % 2 === 0 ? 0 : size) + rand(), size - 1, size - 1);
      }
    }
    // Broken chevrons in the heavier upholstery follow the weft.
    if (thick)
      for (let x = 0; x < w; x += 4)
        for (let y = 0; y < h; y += 4) {
          const offset = x % 64 < 32 ? x : 64 - (x % 64);
          g.fillStyle = (y + offset) % 16 < 8 ? '#faf5e961' : '#4330222d';
          g.fillRect(x + rand() * 0.86, y, 3.54, 2.1);
        }
    if (thick)
      for (let i = 0; i < 15000; i++) {
        g.fillStyle = rand() > 0.5 ? '#42322323' : '#fff8';
        g.fillRect(rand() * w, rand() * h, rand() * 4 + 1, 1 + rand() * 2);
      }
    // A few irregular, twisted fibres in each warp avoid a screen-door
    // pattern at close range. The millimetre-scale relief survives zooming.
    for (let i = 0; i < (thick ? 25270 : 14813); i++) {
      const x = rand() * w,
        y = rand() * h,
        t = rand() * (Math.PI * 2);
      const rad = 1 + rand() * (thick ? 3.5 : 2.6);
      g.strokeStyle = rand() < 0.51 ? '#5c453b40' : '#fff9';
      g.lineWidth = 0.5 + rand() * 1.23;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(
        x + Math.sin(t) * rad,
        y + Math.cos(t) * rad,
        x + Math.sin(t + 0.72) * rad * 2,
        y + Math.cos(t + 0.72) * rad * 2,
      );
      g.stroke();
    }
    grain(g, w, h, thick ? 48 : 41, rand);
  });
}
function parquet(image, pore) {
  const rand = rng(1387);
  const strips = [
    [2, 3, 54, 204],
    [62, 21, 34, 113],
    [103, 4, 34, 89],
    [142, 4, 36, 171],
    [182, 3, 36, 116],
    [182, 128, 36, 107],
    [62, 145, 35, 90],
    [101, 103, 36, 125],
  ];
  const tile = canvas(1536, 1536, (g, w, h) => {
    // Eleven 3-strip boards in the 2.269 m repeat. Break joints between
    // adjacent staves, keeping the cut, pores and varnish together at wraps.
    const n = 33;
    for (let i = 0; i < n; i++) {
      const left = Math.round((i * w) / n),
        width = Math.round(((i + 1) * w) / n) - left;
      const count = 4 + ((rand() * 3) | 0),
        lengths = Array.from({ length: count }, () => 0.64 + rand() * 0.82);
      const total = lengths.reduce((a, b) => a + b),
        start = rand() * h;
      let y = start,
        prev = -1;
      for (const size of lengths) {
        const len = (size * h) / total;
        let strip = (rand() * strips.length) | 0;
        if (prev === strip) strip = (strip + 3) % strips.length;
        const [u, v, sw, sh] = strips[(prev = strip)];
        const sx = rand() > 0.5 ? 1 : -1,
          sy = rand() > 0.5 ? 1 : -1;
        const l = Math.round(y + len) - Math.round(y);
        const px = rand() * 0.132,
          py = rand() * 0.873,
          bleach = rand(),
          tone = rand();
        for (const z of [Math.round(y) - h, Math.round(y)]) {
          if (z >= h || z + l <= 0) continue;
          g.save();
          g.translate(left + (sx > 0 ? 0 : width), z + (sy > 0 ? 0 : l));
          g.scale(sx, sy);
          g.drawImage(image, u, v, sw, sh, 0, 0, width, l);
          g.fillStyle = bleach < 0.22 ? '#a598881e' : 'rgba(246,236,217,' + (0.065 + bleach * 0.186) + ')';
          g.fillRect(0, 0, width, l);
          g.globalCompositeOperation = 'overlay';
          g.globalAlpha = 0.575 + 0.31 * tone;
          g.translate(width, 0);
          g.rotate(Math.PI * 0.5);
          g.drawImage(
            pore,
            px * pore.width,
            py * pore.height,
            Math.min(0.86, l / 745) * pore.width,
            (width * pore.height) / 727,
            0,
            0,
            l,
            width,
          );
          g.restore();
          g.fillStyle = '#695b4a47';
          g.fillRect(left, z, width, 1);
          g.fillStyle = '#fff7e235';
          g.fillRect(left, z + 1, width, 0.73);
        }
        y += len;
      }
      g.fillStyle = i % 3 === 0 ? '#52331c63' : '#614f3f2a';
      g.fillRect(left, 0, i % 3 === 0 ? 1 : 0.83, h);
      g.fillStyle = i % 3 === 0 ? '#fffbec61' : '#fffbec2a';
      g.fillRect(left + 1, 0, 0.86, h);
    }
    grain(g, w, h, 7, rand);
  });
  return tile;
}
const tileSizes = {
  norr: [4, 4, 0],
  entry: [3, 8, 0.75],
  mosaic: [8, 8, 0],
  wall: [3, 6, 0],
  white: [4, 8, 0.5],
};
function tiles(img, type) {
  const [nx, ny, shift] = tileSizes[type];
  const rand = rng(nx * 22 + ny);
  return canvas(768, 768, (g, w, h) => {
    g.fillStyle = type === 'white' ? '#c2bbb2' : '#bcbab5';
    g.fillRect(0, 0, w, h);
    const a = w / nx,
      b = h / ny,
      edge = type === 'mosaic' ? 3 : type === 'white' ? 3 : 1.75;
    for (let y = 0; y < ny; y++)
      for (let x = -1; x < nx; x++) {
        const xx = (x + ((y * shift) % 1)) * a,
          yy = y * b;
        g.save();
        g.translate(xx + a / 2, yy + b / 2);
        if (rand() > 0.5) g.rotate(Math.PI);
        const left = -a / 2 + edge / 2,
          top = -b / 2 + edge / 2;
        if (type === 'white') {
          // Vary the face of each ceramic tile. Reflections should
          // travel across the glaze with the window and the viewer.
          g.drawImage(img, 2, 36 + 41 * Math.floor(rand() * 4), 112, 34, left, top, a - edge, b - edge);
          g.fillStyle = 'rgba(255,255,255,' + (0.58 + rand() * 0.22) + ')';
        } else {
          // Vary the sampled part of the aggregate across adjacent tiles.
          const size = type === 'mosaic' ? 19 : type === 'norr' ? 56 : 78 + rand() * 16;
          const lower = a / b === 1 && rand() > 0.51;
          const fromX = lower ? 111 : 42,
            fromY = lower ? 126 : 3;
          const sx = fromX + rand() * (236 - fromX - (size * a) / b),
            sy = fromY + rand() * (110 - size);
          if (rand() > 0.5) g.scale(-1, 1);
          if (a === b && rand() > 0.5) g.rotate(Math.PI * 0.5);
          g.drawImage(img, sx, sy, (size * a) / b, size, left, top, a - edge, b - edge);
          g.fillStyle = 'rgba(249,249,247,' + (0.331 + 0.085 * rand()) + ')';
        }
        g.fillRect(left, top, a - edge, b - edge);
        g.lineWidth = type === 'white' ? 1.5 : 1;
        g.strokeStyle = type === 'white' ? '#564e4626' : '#82787436';
        g.strokeRect(left, top, a - edge, b - edge);
        g.restore();
      }
  });
}
// One linear texture carries height in red and roughness in green. Recess
// grout along the actual joints, including staggered rows. Interior stone
// flecks affect the glaze only slightly, avoiding deep relief on a flat tile.
function finishMap(source, kind) {
  const grid = tileSizes[kind],
    ceramic = kind === 'white',
    oak = kind === 'oak';
  const n = grid ? 512 : oak ? 768 : 384;
  const [nx, ny, shift] = grid || [1, 1, 0];
  const edge = ((ceramic || kind === 'mosaic' ? 3 : 1.75) * n) / 1536;
  const rnd = rng(481 + nx * 67);
  const gloss = Array.from({ length: oak ? 33 : nx * ny }, () => rnd() - 0.5);
  return tex(
    canvas(n, n, (g, w, h) => {
      g.drawImage(source, 0, 0, w, h);
      const im = g.getImageData(0, 0, w, h),
        a = im.data;
      let sum = 0;
      for (let i = 0; i < a.length; i += 4) sum += a[i + 1];
      const mean = sum / (w * h);
      for (let y = 0; y < h; y++) {
        const row = Math.floor(((y + 0.5) * ny) / h);
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4,
            t = a[i + 1] - mean;
          let elevation = 138 + t * (oak ? 0.91 : 0.58),
            rough = (oak ? 205 : 184) - t * 0.91;
          if (oak) {
            const board = ((x + 0.5) * 33) / w,
              edge = (Math.abs(board - Math.round(board)) * w) / 33;
            const shine = gloss[board | 0];
            const before = x ? i - 4 : i + w * 4 - 4,
              after = x + 1 < w ? i + 4 : i - w * 4 + 4;
            const ring = t + mean - (a[before + 1] + a[after + 1]) * 0.5;
            elevation += ring * 0.54 - 61 * Math.max(0, 1 - edge / 0.85);
            rough += 28 * shine - 0.53 * ring + Math.max(0, 1 - edge / 1.53) * 28;
          }
          if (grid) {
            const u = ((x + 0.5) * nx) / w - shift * row;
            const dx = (Math.abs(u - Math.round(u)) * w) / nx;
            const dy = Math.abs(((y + 0.5) * ny) / h - row - 0.5);
            const joint = Math.min(dx, ((0.5 - dy) * h) / ny);
            const f = Math.max(0, Math.min(1, (joint - edge * 0.61) / (ceramic ? 2.36 : 1.35)));
            const face = f * f * (3 - 2 * f);
            const scatter = gloss[row * nx + ((Math.floor(u) + nx * ny) % nx)];
            const wave = ceramic
              ? 10 * Math.sin(0.124 * x + 0.057 * y) * Math.cos(0.18 * y + scatter) +
                7 * Math.cos(0.31 * x + 0.14 * y) +
                5 * Math.sin(0.41 * x - 0.22 * y + 2 * scatter)
              : 0;
            elevation = 38 + face * (134 + wave + t * 0.39 + scatter * 5);
            rough = 251 - face * ((ceramic ? 119 : 58) + t * 0.25 + scatter * 21);
          }
          a[i] = elevation;
          a[i + 1] = rough;
          a[i + 2] = 0;
          a[i + 3] = 255;
        }
      }
      g.putImageData(im, 0, 0);
    }),
    true,
    true,
  );
}
function makeLawn(scan) {
  const rand = rng(225);
  return canvas(768, 768, (g, w, h) => {
    g.drawImage(scan, 0, 0, w, h);
    for (let i = 0; i < 850; i++) {
      g.fillStyle = rand() < 0.5 ? '#38591d15' : '#bcc15811';
      g.beginPath();
      g.ellipse(rand() * w, rand() * h, rand() * 87, rand() * 66, 0, 0, 2 * Math.PI);
      g.fill();
    }
    for (let j = 0; j < 85500; j++) {
      const x = rand() * w,
        y = rand() * h;
      g.strokeStyle = ['#2e451a8b', '#c1cc7d86', '#b8a96e78', '#4c702ab0'][~~(rand() * 4)];
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (rand() - 0.5) * 7.4, y - 2 - rand() * 6);
      g.lineWidth = 0.37 + rand() * 1.1;
      g.stroke();
    }
  });
}
function composite(stone) {
  // One continuous slab UV across the sink cutout, including the narrow
  // strips front and back. Cross-fade neighbouring cuts without repeating
  // a distinctive vein at each cabinet boundary.
  return canvas(1088, 240, (g, w, h) => {
    const rand = rng(843);
    for (let i = 0; i < 5; i++) {
      const section = canvas(256, 240, (c) => {
        c.translate(128, 120);
        c.rotate(i * Math.PI * 0.5);
        c.drawImage(stone, -144, -141, 288, 282);
        if (i) {
          c.resetTransform();
          c.translate(128, 120);
          const blend = c.createLinearGradient(-128, 0, -91, 0);
          blend.addColorStop(0, '#000');
          blend.addColorStop(1, '#0000');
          c.globalCompositeOperation = 'destination-out';
          c.fillStyle = blend;
          c.fillRect(-128, -120, 38, 240);
        }
      });
      g.drawImage(section, i * 216, 0);
    }
    for (let i = 0; i < 14672; i++) {
      g.fillStyle = rand() < 0.75 ? '#09080815' : '#ffe6c127';
      g.fillRect(w * rand(), h * rand(), 0.28 + rand() * 0.68, 0.34 + rand() * 0.56);
    }
  });
}
function steel() {
  return canvas(384, 768, (g, w, h) => {
    g.fillStyle = '#e0dfd9';
    g.fillRect(0, 0, w, h);
    const rand = rng(51);
    // Fine grain in the finish, with all broad highlights supplied by
    // the actual room probe and its moving window reflections.
    for (let i = 0; i < 7200; i++) {
      g.fillStyle = rand() < 0.62 ? '#6a65600e' : '#fffbf626';
      g.fillRect(rand() * w - 84, rand() * h, rand() * 211, 0.25 + rand() * 0.58);
    }
  });
}
const library = new Map(),
  paintCache = new Map();
export const M = {};
export function material(name, options = {}, period = null) {
  if (library.has(name)) return library.get(name);
  const o = { roughness: 0.83, metalness: 0, ...options };
  const m = new T.MeshStandardMaterial(o);
  m.name = name;
  if (['taranto', 'tile_norr', 'tile_entry', 'tile_mosaic'].includes(name)) m.userData.custom = 'floor';
  if (name === 'road') m.userData.custom = 'asphalt';
  if (name === 'steel') m.userData.custom = 'stainless';
  if (name === 'tile_white') m.userData.custom = 'glazeWhite';
  if (name === 'noir' || name === 'hob') m.userData.custom = 'counter';
  if (m.map) {
    const fabric = m.map === textures.fabric || m.map === textures.wool;
    const timber =
      m.map === textures.wood ||
      m.map === textures.walnut ||
      m.map === textures.teak ||
      m.map === textures.decking;
    const relief = timber
      ? 0.00166
      : name === 'bark'
        ? 0.012
        : name === 'lawn'
          ? 0.0092
          : name === 'concrete'
            ? 0.0045
            : name === 'taranto'
              ? 0.00107
              : name === 'whitewash'
                ? 0.00066
                : name === 'roof'
                  ? 0.0024
                  : name.startsWith('tile_')
                    ? 0.0021
                    : 0;
    if (relief > 0 && !m.bumpMap) {
      m.bumpMap = m.map;
      m.bumpScale = relief;
    }
    if (fabric) {
      const wool = m.map === textures.wool;
      m.normalMap = wool ? textures.woolRelief : textures.linenRelief;
      m.normalScale.setScalar(wool ? 0.69 : 0.64);
      m.userData.custom = 'weave';
    }
    m.userData.vary = timber || fabric || name === 'concrete' || name === 'whitewash';
  }
  m.userData.period = period;
  library.set(name, m);
  return m;
}
export function paint(value = '#ffffff') {
  if (value?.isMaterial) return value;
  if (!paintCache.has(value)) paintCache.set(value, material('paint' + value, { color: value }));
  return paintCache.get(value);
}
const textures = {};
export function wood(color = '#e1bb8f', vertical = false, kind = '') {
  const c = new T.Color(color);
  const walnut = kind === 'walnut' || (!kind && c.r > c.g * 1.48 && c.r < 0.515);
  const deck = kind === 'teak',
    plank = kind === 'deck';
  const painted = c.g > c.r || c.r < 0.057;
  const map = plank ? textures.decking : deck ? textures.teak : walnut ? textures.walnut : textures.wood;
  const wax = !plank && !deck && !walnut && !painted;
  const size = plank ? [1.873, 0.918] : deck ? [1.54, 0.858] : painted ? [1.24, 0.736] : [1.16, 0.96];
  const m = material(
    'wood' + color + vertical + kind,
    {
      color,
      map,
      roughnessMap: wax ? textures.finish : null,
      roughness: plank ? 0.748 : painted ? 0.658 : deck ? 0.529 : wax ? 0.632 : 0.492,
    },
    [vertical ? -size[0] : size[0], size[1]],
  );
  if (plank || deck || painted) m.bumpScale = plank ? 0.0051 : painted ? 0.0037 : 0.0025;
  return m;
}
export function cloth(color = '#ede2d3', rough = false) {
  return material(
    (rough ? 'wool' : 'linen') + color,
    { color, map: rough ? textures.wool : textures.fabric, roughness: 0.96 },
    rough ? [0.48, 0.48] : [0.3, 0.3],
  );
}
// A wale is one rounded cord in the pile. Keep the colour and normal
// maps in register as the cloth passes over a seam or folds down a front.
function cordMaps(fine) {
  const n = 512,
    random = rng(474),
    k = (Math.PI * 2) / n,
    count = fine ? 47 : 15;
  const make = () => canvas(n, n, () => {}).getContext('2d');
  const g = make(),
    h = make(),
    pigment = g.createImageData(n, n),
    relief = h.createImageData(n, n);
  const a = pigment.data,
    b = relief.data;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = 4 * (y * n + x),
        u = k * x,
        v = k * y;
      const fuzz = random() - 0.5,
        twist = 0.032 * Math.sin(7 * v + 3 * u) + 0.07 * Math.cos(4 * v - u) + 0.064 * Math.sin(5 * u + v);
      const t = u * count + twist + 0.095 * fuzz,
        cos = Math.cos(t);
      const crown = Math.sqrt(Math.max(0, 0.5 + 0.5 * cos)),
        valley = (1 - crown) ** 4;
      const pile =
        3.45 * Math.cos(14 * u + 9 * v) * Math.sin(11 * u - 2 * v) +
        2.4 * Math.cos(23 * u - 42 * v) +
        2.8 * Math.sin(18 * v + 0.74 * Math.cos(33 * u));
      const nap = 4.52 * Math.cos(4 * u - 2 * v + 1.6 * Math.sin(v * 3 + u)) + 3.55 * Math.cos(3 * v + 2 * u);
      const highlight = 222 + 28 * crown - (fine ? 39 : 55) * valley + pile + fuzz * 24 + nap;
      a[i] = highlight;
      a[i + 1] = highlight - 1;
      a[i + 2] = highlight - 2;
      a[i + 3] = 255;
      const slope = ((fine ? 0.62 : 0.87) * Math.sin(t)) / (0.28 + crown) + 0.25 * fuzz;
      const lint = (random() - 0.5) * 0.24 + 0.04 * Math.cos(56 * u - 33 * v),
        s = 127 / Math.hypot(slope, lint, 1);
      b[i] = 128 + s * slope;
      b[i + 1] = 128 + s * lint;
      b[i + 2] = 128 + s;
      b[i + 3] = 255;
    }
  g.putImageData(pigment, 0, 0);
  h.putImageData(relief, 0, 0);
  return { map: tex(g.canvas), normalMap: tex(h.canvas, true, true) };
}
export function corduroy(tint, fine = false) {
  const maps = (textures[fine ? 'fineCord' : 'wideCord'] ??= cordMaps(fine));
  const m = material('cord' + fine + tint, { color: tint, ...maps, roughness: 0.942 }, [0.48, 0.48]);
  m.userData.custom = 'weave';
  m.userData.cord = true;
  m.normalScale.setScalar(0.81);
  return m;
}
// Alternating warp faces in the bedding reflect the same window with
// different gloss. The two maps share a slightly puckered stripe edge.
function satinRelief(n) {
  // Fine, broken compression lines on a 48 cm repeat. Accumulate height
  // before differentiating it, so crossed threads wrap without a seam.
  const rand = rng(27685),
    heights = new Float32Array(n * n);
  for (let i = 0; i < 64; i++) {
    const x = rand() * n,
      y = rand() * n,
      theta = rand() * Math.PI,
      s = Math.sin(theta),
      c = Math.cos(theta);
    const length = 24 + rand() * 123,
      width = 3 + rand() * 9,
      high = (rand() - 0.44) * width * 0.206;
    const bend = (rand() - 0.5) * 5,
      radius = Math.ceil(length + width * 2.7);
    for (let j = -radius; j <= radius; j++)
      for (let k = -radius; k <= radius; k++) {
        const v = (j * s + k * c) / length;
        if (Math.abs(v) > 1) continue;
        const a = (j * c - k * s) / width + bend * v * v;
        if (Math.abs(a) > 2.8) continue;
        const at = ((x + k + n) % n | 0) + n * ((y + j + n) % n | 0);
        heights[at] += high * (1 - v * v) ** 2 * (1 - 2 * a * a) * Math.exp(-1.6 * a * a);
      }
  }
  return tex(
    canvas(n, n, (g) => {
      const image = g.createImageData(n, n),
        a = image.data;
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          const dx =
            (heights[n * y + ((x + n - 1) % n)] - heights[n * y + ((x + 1) % n)]) * 0.5 +
            0.106 * (rand() - 0.5);
          const dy =
            (heights[n * ((y + 1) % n) + x] - heights[n * ((y + n - 1) % n) + x]) * 0.5 +
            0.098 * (rand() - 0.5);
          const i = 4 * (n * y + x),
            s = 127 / Math.hypot(dx, dy, 1);
          a[i] = 128 + s * dx;
          a[i + 1] = 128 + s * dy;
          a[i + 2] = 128 + s;
          a[i + 3] = 255;
        }
      g.putImageData(image, 0, 0);
    }),
    true,
    true,
  );
}
function stripedCotton() {
  const n = 512,
    rand = rng(1857);
  const c = canvas(n, n, () => {}),
    r = canvas(n, n, () => {});
  const g = c.getContext('2d'),
    h = r.getContext('2d');
  const paint = g.createImageData(n, n),
    satin = h.createImageData(n, n);
  const a = paint.data,
    b = satin.data,
    k = (2 * Math.PI) / n;
  for (let y = 0; y < n; y++) {
    const wave = 1.48 * Math.sin(y * k * 2) + 0.534 * Math.cos(y * k * 5) + 0.57 * Math.sin(y * k * 9);
    const weft = 0.28 * Math.cos(y * k * 154);
    for (let x = 0; x < n; x++) {
      const i = 4 * (x + y * n);
      const warp = 0.41 * Math.cos(x * k * 155);
      const hi = Math.sin((x + wave + 0.61 * Math.sin((x * 3 + y * 2) * k)) * 4 * k) > 0;
      const grain = (rand() - 0.5) * 23 + (hi ? warp : weft) * 27;
      const v = (hi ? 249 : 222) + grain;
      a[i] = v - 5;
      a[i + 1] = v - 3;
      a[i + 2] = v + 2;
      a[i + 3] = 255;
      b[i] = b[i + 1] = b[i + 2] = (hi ? 147 : 191) + grain * 0.66;
      b[i + 3] = 255;
    }
  }
  g.putImageData(paint, 0, 0);
  h.putImageData(satin, 0, 0);
  return { map: tex(c), roughnessMap: tex(r, true, true), normalMap: satinRelief(n) };
}
export function sateen(color) {
  const stripes = (textures.stripes ??= stripedCotton());
  const m = material('sateen' + color, { color, ...stripes, roughness: 0.977, side: T.DoubleSide });
  m.color.set(color).lerp(new T.Color('#c6b8af'), 0.045);
  m.userData.custom = 'satin';
  return m;
}
export function ceramic(c) {
  return material('glaze' + c, { color: c, roughness: 0.27 });
}
export function glow(c, intensity = 1) {
  const luminous = material('lamp' + c + intensity, {
    color: c,
    emissive: c,
    emissiveIntensity: intensity,
    roughness: 0.6,
  });
  luminous.userData.custom = 'luminaire';
  return luminous;
}
export function picture(k, paint, w = 480, h = 650) {
  if (library.has('pic' + k)) return library.get('pic' + k);
  return material('pic' + k, { map: tex(canvas(w, h, paint), false), roughness: 0.78 });
}
export function applianceTime(value) {
  const display = M.applianceScreen;
  if (!display || display.userData.time === value) return;
  const c = display.map.image,
    g = c.getContext('2d');
  g.fillStyle = '#141617';
  g.fillRect(0, 0, c.width, c.height);
  g.font = '42px monospace';
  g.fillStyle = '#e7e2d6';
  g.textAlign = 'center';
  g.fillText(value, c.width / 2, 52);
  display.map.needsUpdate = true;
  display.userData.time = value;
}
export async function makeMaterials() {
  const [s] = await Promise.all([decodeMaps(load), decodeObjects(load)]);
  const floor = canvas(240, 240, (g, w, h) =>
    g.drawImage(textureDetail(s.oak, 199, 1.14, [1.08, 1, 0.87]), 0, 0, w, h),
  );
  const white = mineral('plaster');
  const tileset = mineral('concrete');
  const stone = canvas(288, 288, (g, w, h) => {
    const rand = rng(219);
    g.fillStyle = '#252427';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) {
      g.beginPath();
      g.moveTo(-20, rand() * h);
      g.bezierCurveTo(w * 0.25, rand() * h, w * 0.75, rand() * h, w + 20, rand() * h);
      g.strokeStyle = i % 3 === 0 ? '#aaa69c80' : '#827d7560';
      g.lineWidth = 0.2 + rand() * 1.7;
      g.stroke();
    }
    grain(g, w, h, 18, rand);
  });
  textures.wood = tex(textureDetail(s.oak, 231, 1.98, [1, 0.985, 0.968]));
  textures.finish = finishMap(textures.wood.image, 'hardwax');
  textures.walnut = tex(textureDetail(s.walnut, 229, 0.89, [1, 0.984, 0.96]));
  textures.teak = tex(textureDetail(s.teak, 227, 1.37, [1, 0.982, 0.945]));
  textures.decking = tex(
    decking(textureDetail(s.teak, 218, 1.27, [1, 0.984, 0.96]), textureDetail(s.oak, 126, 1.04)),
  );
  textures.linenRelief = tex(s.linenRelief, true, true);
  textures.woolRelief = tex(s.woolRelief, true, true);
  textures.fabric = tex(surface('cloth'));
  textures.wool = tex(surface('wool'));
  const whiteP = paint('#fcfaf6'),
    concrete = tex(mineral('concrete')),
    plaster = tex(mineral('plaster'));
  const aggregate = mineral('asphalt'),
    bitumen = aggregate.getContext('2d');
  bitumen.globalAlpha = 0.38;
  bitumen.drawImage(
    textureDetail(s.tarmac, 139, 2.18, [0.975, 0.986, 1]),
    0,
    0,
    aggregate.width,
    aggregate.height,
  );
  const road = tex(aggregate);
  const natural = textureDetail(s.turf, 119, 1.31, [0.771, 1.012, 0.548]);
  const pore = textureDetail(s.oak, 126, 1.26);
  const boards = parquet(floor, pore),
    lacquer = finishMap(boards, 'oak'),
    slab = composite(stone),
    polish = finishMap(slab, 'stone');
  M.sky = [s.daylight, s.morning, s.sunset, s.dusk].map((image) => {
    const t = tex(image, false);
    t.wrapS = T.RepeatWrapping;
    t.anisotropy = 2;
    return t;
  });
  Object.assign(M, {
    wall: material('whitewash', { color: '#faf9f6', map: plaster, roughness: 0.88 }, [1.09, 1.09]),
    trim: whiteP,
    ceiling: material(
      'ceiling',
      { color: '#fffefc', map: plaster, bumpMap: plaster, bumpScale: 0.00043, roughness: 0.96 },
      [0.895, 0.895],
    ),
    porcelain: ceramic('#f9faf7'),
    base: paint('#e9e9e6'),
    oak: wood('#e3ba8e'),
    pale: wood('#efd3ad'),
    ash: wood('#d3aa7f'),
    teak: wood('#a47a55', false, 'teak'),
    walnut: wood('#8b593b', false, 'walnut'),
    black: material('black', { color: '#242322', roughness: 0.52 }),
    blackMetal: material('blackmetal', { color: '#282726', metalness: 0.47, roughness: 0.38 }),
    brass: material('brass', { color: '#d9a361', metalness: 0.73, roughness: 0.28 }),
    chrome: material('chrome', { color: '#dfe4e6', metalness: 0.9, roughness: 0.19 }),
    steel: material('steel', { color: '#c4c6c4', map: tex(steel()), metalness: 0.688, roughness: 0.368 }),
    brushed: material('brushed', { color: '#b9b8b2', metalness: 0.74, roughness: 0.36 }),
    dim: material(
      'maja',
      { color: '#8d947f', roughness: 0.53, map: plaster, bumpMap: plaster, bumpScale: 0.00031 },
      [0.62, 0.76],
    ),
    stone: material(
      'noir',
      { map: tex(slab), bumpMap: polish, bumpScale: 0.00028, roughnessMap: polish, roughness: 0.345 },
      [3.434, 0.734],
    ),
    floor: material(
      'taranto',
      { map: tex(boards), bumpMap: lacquer, bumpScale: 0.0018, roughnessMap: lacquer, roughness: 0.488 },
      [2.269, 2.449],
    ),
    glass: material('glass', {
      color: '#d5eef1',
      transparent: true,
      opacity: 0.115,
      roughness: 0.13,
      metalness: 0.25,
      depthWrite: false,
      side: T.DoubleSide,
    }),
    exteriorGlass: material('glazing', {
      color: '#cadae2',
      transparent: true,
      opacity: 0.026,
      roughness: 0.1,
      metalness: 0.15,
      depthWrite: false,
      side: T.DoubleSide,
    }),
    smoked: material('smoked', { color: '#20242a', metalness: 0.4, roughness: 0.17 }),
    hob: material('hob', { color: '#13171a', roughness: 0.141, metalness: 0.18 }),
    tv: material('tv', { color: '#10141c', roughness: 0.21, metalness: 0.24 }),
    lawn: material('lawn', { map: tex(makeLawn(natural)), roughness: 1 }, [2.535, 2.535]),
    bark: material('bark', { map: tex(s.bark), roughness: 0.87 }),
    birch: material('birch', {
      map: tex(textureDetail(s.bark, 195, 0.84, [1, 0.98, 0.897])),
      roughness: 0.88,
    }),
    render: material('concrete', { color: '#d2cec5', map: concrete, roughness: 0.76 }, [0.895, 0.895]),
    roof: material('roof', { color: '#423f44', map: concrete, roughness: 0.89 }, [0.96, 0.96]),
    fascia: wood('#65735d', true),
    clad: wood('#78846c', true),
    asphalt: material(
      'road',
      {
        color: '#9e9d9a',
        map: road,
        normalMap: tex(s.tarmacRelief, true, true),
        normalScale: new T.Vector2(2.35, 2.35),
        roughness: 0.82,
      },
      [2.17, 2.17],
    ),
    applianceScreen: picture('appliance-clock', () => {}, 212, 82),
    screen: wood('#bb9970'),
    light: glow('#fff2d6', 0.82),
    bulb: glow('#ffe3b0', 1.45),
  });
  for (const [k, p] of Object.entries({
    norr: [0.6, 0.6],
    entry: [1.8, 2.4],
    mosaic: [0.4, 0.4],
    wall: [1.8, 1.8],
    white: [0.8, 0.52],
  })) {
    const base = tiles(k === 'white' ? white : tileset, k),
      grout = finishMap(base, k);
    M['tile_' + k] = material(
      'tile_' + k,
      {
        map: tex(base),
        bumpMap: grout,
        bumpScale: k === 'white' ? 0.00297 : 0.00263,
        roughnessMap: grout,
        roughness: k === 'white' ? 0.481 : k === 'wall' ? 0.68 : 0.813,
      },
      p,
    );
  }
  return M;
}

// A tile of curled, irregular loops for the pair of nubby sofa cushions.
// Shade the gaps and differentiate the same yarn height field, keeping
// thread edges aligned when seen in raking light or after mip filtering.
function loopedYarn() {
  const n = 384,
    random = rng(641881),
    height = new Float32Array(n * n);
  const twist = new Float32Array(n * n);
  const idx = (x, y) => ((x + n) % n) + ((y + n) % n) * n;
  for (let j = 0; j < 3900; j++) {
    const x = Math.floor(random() * n),
      y = Math.floor(random() * n);
    const a = 6.28 * random(),
      s = Math.sin(a),
      c = Math.cos(a);
    const w = 2.04 + random() * 1.97,
      h = w * (0.46 + 0.362 * random());
    const lift = 0.56 + random() * 0.61,
      light = random() - 0.53;
    for (let i = -6; i <= 6; i++)
      for (let k = -6; k <= 6; k++) {
        const u = (i * c + k * s) / w,
          v = (k * c - i * s) / h;
        const r = Math.sqrt(u * u + v * v);
        if (r > 1.92) continue;
        const z = lift * Math.exp(-3.33 * (r - 0.79) ** 2) * (0.91 + 0.139 * Math.sin(i + 3 * k));
        const b = idx(x + i, y + k);
        if (z > height[b]) {
          height[b] = z;
          twist[b] = light;
        }
      }
  }
  const albedo = canvas(n, n, () => {}),
    normal = canvas(n, n, () => {});
  const g = albedo.getContext('2d'),
    h = normal.getContext('2d');
  const paint = g.createImageData(n, n),
    relief = h.createImageData(n, n);
  for (let i = 0; i < n * n; i++) {
    const x = i % n,
      y = Math.floor(i / n),
      k = i * 4;
    const dx = 0.789 * (height[idx(x - 1, y)] - height[idx(x + 1, y)]),
      dy = 0.789 * (height[idx(x, y + 1)] - height[idx(x, y - 1)]);
    const scale = 127 / Math.hypot(dx, dy, 1);
    const shade = 121 + 103 * height[i] + 134 * twist[i] + (random() - 0.5) * 36;
    paint.data.set([shade + 5, shade, shade - 5, 255], k);
    relief.data.set([128 + scale * dx, 128 + scale * dy, 128 + scale, 255], k);
  }
  g.putImageData(paint, 0, 0);
  h.putImageData(relief, 0, 0);
  return { map: tex(albedo), normalMap: tex(normal, true, true) };
}
export function boucle(color) {
  const maps = (textures.boucle ??= loopedYarn());
  const m = material('boucle' + color, { color, ...maps, roughness: 0.982, side: T.DoubleSide });
  m.userData.custom = 'weave';
  m.userData.boucle = true;
  return m;
}
