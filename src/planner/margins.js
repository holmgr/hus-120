import { section, channel, bankLevel, basin } from '../house/terrain.js';
import * as T from 'three';
import { M, canvas, tex, material, rng } from '../rendering/materials.js';
import { group, mesh, memo, patch, disc, ring, box, shade } from '../rendering/geometry.js';
import { PI, deck, shed } from '../house/site.js';

// Small crushed stones. The repeating base supplies the detail at a
// distance. Individually shaded chips break the edge at walking height.
function aggregate() {
  return memo('washed shingle', () => {
    const r = rng(65018);
    const texture = tex(
      canvas(768, 768, (c, w, h) => {
        c.fillStyle = '#847868';
        c.fillRect(0, 0, w, h);
        const stone = (x, y, n, angle, size, axis, outline) => {
          c.beginPath();
          for (let i = 0; i < n; i++) {
            const a = angle + (2 * PI * i) / n,
              d = outline[i] * size;
            const X = x + d * Math.cos(a),
              Y = y + axis * d * Math.sin(a);
            if (i) c.lineTo(X, Y);
            else c.moveTo(X, Y);
          }
          c.closePath();
          c.fill();
          c.strokeStyle = '#36352988';
          c.lineWidth = 0.85;
          c.stroke();
        };
        for (let j = 0; j < 5580; j++) {
          const x = r() * w,
            y = r() * h,
            angle = r() * PI,
            n = 5 + Math.floor(4 * r());
          const size = 4.5 + r() ** 1.54 * 12.7,
            axis = 0.54 + 0.62 * r();
          const value = Math.floor(119 + 112 * r()),
            tone = 18 * (r() - 0.53);
          const grad = c.createLinearGradient(x - size * 0.32, y - size * 0.85, x + size * 0.49, y + size);
          grad.addColorStop(0, `rgb(${value + 11 + tone},${value + 9},${value - tone})`);
          grad.addColorStop(0.63, `rgb(${value + tone},${value - 6},${value - tone - 11})`);
          grad.addColorStop(1, `rgb(${value * 0.64},${value * 0.612},${value * 0.58})`);
          c.fillStyle = grad;
          const outline = Array.from({ length: n }, () => 0.64 + r() * 0.62);
          stone(x, y, n, angle, size, axis, outline);
          if (x < 22 || x > w - 22 || y < 22 || y > h - 22) {
            for (const [a, b] of [
              [-w, 0],
              [w, 0],
              [0, -h],
              [0, h],
            ]) {
              if (Math.abs(x + a - w * 0.5) > w * 0.5 + 22 || Math.abs(y + b - h * 0.5) > h * 0.5 + 22)
                continue;
              c.save();
              c.translate(a, b);
              stone(x, y, n, angle, size, axis, outline);
              c.restore();
            }
          }
        }
      }),
    );
    return material('fine gravel', {
      map: texture,
      bumpMap: texture,
      bumpScale: 0.006,
      roughness: 0.879,
      side: T.DoubleSide,
    });
  });
}

// +z in the strip's own coordinates faces the grass. The profile rises
// slightly from the bed, then feathers into irregular verge stones.
function band(g, base, x, z, X, Z, width, seed) {
  const len = Math.hypot(X - x, Z - z),
    a = (Math.atan2(z - Z, X - x) * 180) / PI;
  const r = rng(seed),
    p = group(g, x, base, z, a);
  const height = [0.008, 0.015, 0.017, 0.013, 0.004];
  const skin = patch(
    p,
    aggregate(),
    Math.ceil(len / 0.041),
    4,
    (u, v) => {
      const x = u * len,
        rough = 0.008 * Math.sin(x * 9.38 + seed) + 0.009 * Math.sin(x * 28.3) + (r() - 0.5) * 0.021;
      return [x, height[v * 4] + 0.004 * (r() - 0.5), -0.006 + v * (width + rough * v)];
    },
    [len / 0.71, width / 0.71],
    true,
  );
  skin.castShadow = false;
  const pos = [],
    col = [],
    idx = [],
    tint = new T.Color(),
    tones = [
      '#786f65',
      '#b0aaa3',
      '#a49480',
      '#9d8b7a',
      '#bcb7ad',
      '#ccccc5',
      '#a29b90',
      '#8d887e',
      '#786f62',
    ];
  for (let i = 0; i < Math.floor(len * 168); i++) {
    const sx = r() * len,
      v = r() < 0.475 ? 0.89 + 0.33 * r() : 0.961 * r();
    const sz = v * width,
      sy = v > 1.035 ? 0.002 : 0.014 + 0.002 * Math.sin(v * 3.1);
    const size = 0.004 + 0.012 * r(),
      ang = PI * 2 * r(),
      k = pos.length / 3;
    tint.set(tones[Math.floor(tones.length * r())]);
    pos.push(sx + size * 0.153, sy + size * (0.32 + 0.41 * r()), sz);
    col.push(tint.r, tint.g, tint.b);
    for (let j = 0; j < 5; j++) {
      const radius = size * (0.78 + 0.48 * r()),
        theta = ang + j * 1.256637;
      pos.push(sx + Math.cos(theta) * radius, sy - 0.002, sz + Math.sin(theta) * radius * 0.798);
      const mul = 0.536 + r() * 0.303;
      col.push(tint.r * mul, tint.g * mul, tint.b * mul);
      idx.push(k, k + 1 + ((j + 1) % 5), k + 1 + j);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  mesh(p, geo, material('loose chips', { vertexColors: true, roughness: 0.921 })).castShadow = false;
}
export function foundations(g, grade, { parking, frontPath }) {
  const runs = [
    [8.606, 11.39, 8.606, -0.345, 0.183],
    [0.006, 11.226, frontPath.x, 11.226, 0.164],
    [parking.X, 11.226, 8.606, 11.226, 0.164],
    [deck.X, deck.z + 0.004, deck.x, deck.z + 0.004, 0.145],
    [shed.X, shed.z + 0.004, shed.x, shed.z + 0.004, 0.119],
    [shed.x + 0.005, -0.336, shed.x + 0.005, shed.Z, 0.12],
    [shed.x - 0.115, shed.Z - 0.012, shed.X, shed.Z - 0.012, 0.116],
  ];
  for (const [i, s] of runs.entries()) band(g, grade, ...s, 6482 + 531 * i);
  // Drain shoes sit below the street-side outlets, in the stone bed.
  for (const x of [8.55, -0.048]) {
    const p = group(g, x, grade, 11.462);
    disc(p, M.render, 0, 0.026, 0, 0.126, 0.055, 24);
    disc(p, '#494c40', 0, 0.055, 0, 0.098, 0.005, 24);
    ring(p, M.steel, 0, 0.059, 0, 0.096, 0.008, false, 20);
    for (let i = -3; i <= 3; i++)
      box(p, '#7e7b73', i * 0.022, 0.06, 0, 0.009, 0.012, 2 * Math.sqrt(0.0088 - (i * 0.022) ** 2));
    shade(p, 0, 0, 0.43, 0.43, 0.019, 0.37);
  }
  // Narrow, dark expansion gaps between the pavers and blacktop.
  for (const [x, z, X, Z] of [
    [parking.x + 0.004, parking.z - 0.003, parking.x + 0.004, parking.Z - 0.001],
    [parking.x + 0.004, parking.z + 0.006, parking.X, parking.z + 0.006],
  ]) {
    box(g, '#57504a', (x + X) / 2, grade + 0.011, (z + Z) / 2, X - x + 0.013, 0.009, Z - z + 0.013);
  }
}
export function roadside(g, grade) {
  const m = aggregate();
  patch(
    g,
    m,
    48,
    1,
    (u, v) => [u * 17.24 - 13.84, grade - 0.011 - v * 0.006, 22.71 + v * (0.48 + 0.054 * Math.sin(91 * u))],
    [54.1, 0.704],
    true,
  );
  for (const s of [-1, 1])
    patch(
      g,
      m,
      86,
      1,
      (u, v) => [
        10.413 + u * 60 * 0.0775 + s * (2.76 + v * (0.53 + 0.066 * Math.sin(69 * u))),
        grade - 0.012 - v * 0.007,
        27 + 60 * u,
      ],
      [71, 0.691],
      s < 0,
    );
}

function waterSurface(r) {
  return tex(
    canvas(384, 192, (c, w, h) => {
      c.fillStyle = '#748277';
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 2350; i++) {
        const x = r() * w,
          y = r() * h;
        c.fillStyle = r() < 0.5 ? '#b9d1da4d' : '#2e4e4669';
        for (const dx of x < 18 ? [0, w] : x > w - 18 ? [0, -w] : [0]) {
          c.beginPath();
          c.ellipse(x + dx, y, 2 + r() * 13, 0.4 + r(), 0.04 - 0.08 * r(), 0, PI * 2);
          c.fill();
        }
      }
    }),
  );
}

// The plotted drainage line is east of the garden. Its exact cross
// section, water level and low planting are illustrative. Keep both
// edges level with the adjoining land, even where the bank varies.
export function bank(g, grade, tuft) {
  const count = 920,
    position = (u) => u * (channel[1] - channel[0]) + channel[0];
  const columns = Array.from({ length: count + 1 }, (_, i) => section(position(i / count)));
  const rows = columns[0].zs.length - 1;
  const strip = patch(
    g,
    M.lawn,
    count,
    rows,
    (u, v) => {
      const { zs, ys } = columns[Math.round(u * count)];
      const i = Math.round(v * rows);
      return [position(u), ys[i], zs[i]];
    },
    [80.01, 6.73],
  );
  const nd = strip.geometry.attributes.position,
    tones = [];
  for (let i = 0; i < nd.count; i++) {
    const t = Math.max(0, grade - nd.getY(i) - 0.31);
    tones.push(1 - 1.09 * t, 1 - 1.3 * t, 1 - 0.94 * t);
  }
  strip.geometry.setAttribute('color', new T.Float32BufferAttribute(tones, 3));

  const r = rng(31732);
  const surface = waterSurface(r);
  const water = material('ditch', {
    map: surface,
    bumpMap: surface,
    bumpScale: 0.0018,
    color: '#a2bbc1',
    roughness: 0.27,
    metalness: 0.1,
  });
  patch(
    g,
    water,
    count,
    1,
    (u, v) => {
      const x = position(u),
        { mid } = columns[Math.round(u * count)];
      return [x, grade - 0.825, mid + 1.46 - 2.92 * v];
    },
    [162, 2.48],
  ).castShadow = false;
  for (let i = 0; i < 444; i++) {
    const x = -85 + r() * 173,
      sign = i % 2 ? 1 : -1,
      z = section(x).mid + sign * (0.58 + r() * 0.685 + 0.183 * Math.sin(x));
    const extent = 0.162 + 0.432 * r();
    for (let j = 0; j < 4; j++) {
      const X = x + (r() - 0.5) * 0.728,
        Z = z + (r() - 0.5) * 0.54;
      tuft(g, X, bankLevel(X, Z) - 0.016, Z, extent * (0.61 + 0.56 * r()), r, j === 0);
    }
  }
  return bankLevel;
}

// A sloping shore, with shallow water where sedges gather. Keep the
// planted groups below the eye line on the path side of the basin.
export function retentionPond(root, outline, tuft, shrub) {
  const { rim, water, centre } = basin(outline),
    n = rim.length;
  const r = rng(3651),
    waves = waterSurface(rng(21744));
  const runAt = (u) => rim[Math.round(u * n) % n];
  const bank = patch(root, M.lawn, n, 5, (u, v) => runAt(u)[Math.round(v * 5)], [24, 1], true);
  const surface = material('pond', {
    map: waves,
    bumpMap: waves,
    bumpScale: 0.0018,
    color: '#cae4ed',
    roughness: 0.201,
    metalness: 0.163,
  });
  const lake = patch(
    root,
    surface,
    n,
    8,
    (u, v) => {
      const [x, , z] = runAt(u)[2];
      return [x + (centre[0] - x) * v, water, z + (centre[1] - z) * v];
    },
    [1, 1],
    true,
  );
  lake.castShadow = false;
  for (const [i, object] of [bank, lake].entries()) {
    const geometry = object.geometry,
      { position, uv } = geometry.attributes,
      colours = [];
    for (let j = 0; j < position.count; j++) {
      const x = position.getX(j),
        z = position.getZ(j),
        depth = -position.getY(j) - 0.25;
      const a = i ? Math.min(1, uv.getY(j) * 3.94) : Math.min(1, Math.max(0, depth * 2.52));
      if (i) {
        uv.setXY(j, -z / 4.074, x / 1.53);
        const value = 0.93 + 0.107 * Math.sin(1.3 * x + 0.436 * z) * Math.cos(1.578 * z + x * 0.623);
        colours.push(value * (0.49 + 0.473 * a), value * (0.572 + 0.65 * a), value * (0.534 + 1.147 * a));
      } else {
        uv.setXY(j, x / 2.535, -z / 2.535);
        colours.push(1 - a * 0.47, 1 - a * 0.764, 1 - a * 0.546);
      }
    }
    geometry.setAttribute('color', new T.Float32BufferAttribute(colours, 3));
  }
  for (const [i, run] of rim.entries()) {
    const [x, , z] = run[0],
      near = x > -68.7;
    const density = 0.514 + 0.351 * Math.sin(i * 0.153) + 0.183 * Math.cos(i * 0.64);
    if (!near && density > 0.61 && i % 3 === 0) {
      const [x, y, z] = run[1];
      shrub(root, x, y - 0.083, z, 1.15 + 0.73 * r(), 0.36 + 0.84 * r(), r, null, true);
    }
    for (let j = 0; j < 1 + 6 * density; j++) {
      const [a, y, b] = run[Math.floor(1 + r() * 4)];
      const h = (0.198 + 0.422 * r()) * (near ? 0.592 : 1) * (0.46 + density);
      tuft(root, a + r() * 0.36 - 0.18, y - 0.047, b + r() * 0.36 - 0.18, h, r, j === 2);
    }
  }
}
