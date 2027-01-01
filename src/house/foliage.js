import * as T from 'three';
import { rng, canvas, tex, material } from '../rendering/materials.js';
import { mesh, memo } from '../rendering/geometry.js';
import { hedgeShape } from './canopy.js';
import { sidePath } from './site.js';
const PI = Math.PI;
const v = new T.Vector3(),
  w = new T.Vector3(),
  n = new T.Vector3(),
  tint = new T.Color();
const colours = [
  '#455c35',
  '#476636',
  '#486631',
  '#5b7439',
  '#577439',
  '#516d3a',
  '#7f9144',
  '#6c8139',
  '#768945',
  '#829648',
];
function foliageMap() {
  return memo('leaf-veins', () =>
    tex(
      canvas(128, 128, (c, width, height) => {
        const rand = rng(286),
          body = c.createLinearGradient(0, 0, width, height);
        body.addColorStop(0, '#a5a792');
        body.addColorStop(0.6, '#eff3dc');
        body.addColorStop(1, '#c7cdbc');
        c.fillStyle = body;
        c.fillRect(0, 0, width, height);
        for (const s of [-1, 1]) {
          c.fillStyle = s === 1 ? '#5c693425' : '#ffffff09';
          c.fillRect(0, 64, width, 64 * s);
          for (let j = 0; j < 13; j++) {
            const x = j * 10;
            c.strokeStyle = '#76774c3d';
            c.lineWidth = 0.73 + rand() * 1.28;
            c.beginPath();
            c.moveTo(x, 64);
            c.bezierCurveTo(x + 7, 64 + s * 10, x + 12, 64 + s * 31, x + 13 + rand() * 10, 64 + s * 64);
            c.stroke();
          }
        }
        c.fillStyle = '#fffecd9c';
        c.fillRect(0, 63, 128, 2);
      }),
      false,
    ),
  );
}
// A scalloped, folded leaf with a central crease. Build each run directly
// in a coloured vertex buffer instead of issuing a draw call per leaf.
function branches(parent, seed, palette = colours, layer = 'hedge') {
  const pos = [],
    uv = [],
    color = [],
    normal = [],
    index = [],
    rand = rng(seed);
  const c = new T.Color();
  function add(x, y, z, azimuth, elevation, roll, length, breadth, amount) {
    const at = pos.length / 3,
      ac = Math.cos(azimuth),
      as = Math.sin(azimuth),
      ec = Math.cos(elevation),
      es = Math.sin(elevation);
    v.set(ac * ec, es, as * ec);
    w.set(-as, 0, ac).applyAxisAngle(v, roll);
    n.crossVectors(w, v);
    if (n.y < 0) n.negate();
    tint.set(palette[Math.floor(rand() * palette.length)]).multiplyScalar(amount * (0.86 + 0.25 * rand()));
    for (let i = 0; i < 6; i++) {
      const u = [0, 0.37, 0.693, 1, 0.693, 0.37][i],
        s = [0, 1, 0.748, 0, -0.748, -1][i],
        a = length * (u - 0.5),
        b = breadth * s;
      const curl = (0.035 * Math.abs(s) + 0.101 * Math.sin(u * PI)) * length;
      pos.push(
        x + a * v.x + b * w.x + curl * n.x,
        y + a * v.y + b * w.y + curl * n.y,
        z + a * v.z + b * w.z + curl * n.z,
      );
      normal.push(n.x + w.x * s * 0.33, n.y + w.y * s * 0.33, n.z + w.z * s * 0.33);
      c.copy(tint).multiplyScalar(0.78 + 0.36 * u);
      uv.push(u, s * 0.5 + 0.5);
      color.push(c.r, c.g, c.b);
    }
    index.push(at, at + 5, at + 1, at + 1, at + 5, at + 2, at + 2, at + 5, at + 4, at + 2, at + 4, at + 3);
  }
  function finish() {
    const geo = new T.BufferGeometry();
    for (const [key, a, d] of [
      ['position', pos, 3],
      ['uv', uv, 2],
      ['normal', normal, 3],
      ['color', color, 3],
    ])
      geo.setAttribute(key, new T.Float32BufferAttribute(a, d));
    geo.setIndex(index);
    const m = material('leaf tint ' + layer, {
      map: foliageMap(),
      side: T.DoubleSide,
      roughness: 0.65,
      vertexColors: true,
    });
    m.userData.custom = layer;
    return mesh(parent, geo, m);
  }
  return { add, finish, rand };
}
export function leafyEdge(p, length, width, height, seed) {
  const { add, finish, rand } = branches(p, seed);
  // Dense at the cut ends and along the verge. Vary tip height slightly
  // with each root to keep a clipped hedge without a razor-straight seam.
  for (let face = 0; face < 5; face++) {
    const end = face > 2,
      top = face === 2;
    const sign = face === 1 || face === 4 ? -1 : 1;
    const a = end ? width : length,
      b = top ? width : height;
    const clusters = Math.ceil(a * b * (end ? 95 : top ? 65 : 46));
    const az = end ? (sign > 0 ? 0 : PI) : sign * PI * 0.5;
    for (let i = 0; i < clusters; i++) {
      const along = (rand() - 0.5) * a,
        rank = rand(),
        far = (rand() - 0.5) * 0.043;
      const jitter = Math.sin(along * 19 + seed) * 0.009 + Math.cos(along * 7) * 0.011;
      const x = end ? sign * (length / 2 + far) : along;
      const { crest, spread, drift } = hedgeShape(x, seed, length);
      const y = top
        ? height * crest * (0.947 - 0.201 * (rank - 0.5) ** 2) + jitter + far
        : height * crest * (0.092 + 0.825 * rank) + jitter;
      const z =
        drift +
        spread *
          (top
            ? (rank - 0.5) * width * 0.927
            : end
              ? along
              : sign * (width * (0.475 - 0.044 * rank ** 4) + far + jitter));
      const leaves = 3 + Math.floor(rand() * 3);
      for (let j = 0; j < leaves; j++) {
        const angle = top ? rand() * PI * 2 : az + (rand() - 0.5) * 2.89,
          off = Math.sin(j * 2.39) * 0.043;
        const size = 0.038 + 0.046 * rand(),
          l = top ? 0.91 : 0.17;
        const elevation = l + (rand() - 0.5) * 1.69;
        add(
          x + off * Math.cos(az + 1.57) + 0.036 * Math.cos(angle),
          y + 0.066 * (rand() - 0.5),
          z + off * Math.sin(az + 1.57) + 0.036 * Math.sin(angle),
          angle,
          elevation,
          (rand() - 0.5) * 2.52,
          size,
          size * (0.21 + 0.079 * rand()),
          top ? 1.12 : 0.59 + 0.48 * rank,
        );
      }
    }
  }
  // A few of the spring shoots rise above the clipping line. Use a slow
  // wave along a row to avoid the silhouette of a perfectly level slab.
  for (let i = 0; i < Math.ceil(length * 34); i++) {
    const x = (rand() - 0.5) * length;
    const { crest, spread, drift } = hedgeShape(x, seed, length);
    const z = drift + (rand() - 0.5) * width * spread * 0.885;
    const rise = Math.sin(x * 5.25 + seed) * 0.021 + Math.sin(x * 12.23) * 0.012;
    const h = height * (0.922 - 0.197 * (z / width) ** 2) * crest + rise + rand() ** 3 * 0.096;
    const phase = rand() * 6.28,
      splay = 0.019 + rand() * 0.024;
    for (let j = 0; j < 5; j++) {
      const a = phase + j * 2.39,
        y = h + 0.015 * j,
        len = 0.031 + 0.035 * rand();
      add(
        x + splay * Math.sin(a),
        y,
        z + splay * Math.cos(a),
        1.57 - a,
        0.32 + 0.77 * rand(),
        0.63 - rand(),
        len,
        len * 0.253,
        1.23 + j * 0.122,
      );
    }
  }
  finish();
}
// Fine lawn edge near the deck and gable. Only the near-field ground
// gets actual blades. The lawn's woven albedo continues into the distance.
export function grass(g, base) {
  const v = [],
    n = [],
    uv = [],
    col = [],
    idx = [],
    r = rng(9881);
  function patch(x, z, X, Z, rate) {
    const count = Math.floor(rate * (X - x) * (Z - z));
    for (let i = 0; i < count; i++) {
      const px = x + r() * (X - x),
        pz = z + r() * (Z - z),
        a = r() * PI * 2;
      if (
        px > 11.06 - Math.max(0, pz - 11.13) * 0.71 ||
        (px > 9.92 && pz < 0.49 && pz > -3.37) ||
        (pz > 11.23 && px > 2.094 && px < 7.127)
      )
        continue;
      if (
        (pz < 0 && pz > -3.461) ||
        (pz > 0.49 && pz < 11.38 && px > 8.61 && px < 8.777) ||
        (pz < 0.594 && pz > 0 && px > 9.795) ||
        (pz > 11.226 && pz < 11.393)
      )
        continue;
      if (px > 7 && sidePath.some(([x, z]) => Math.abs(x - px) < 0.263 && Math.abs(z - pz) < 0.217)) continue;
      const h = (0.016 + r() ** 1.33 * 0.035) * (1 + 0.24 * Math.cos(px * 11 + pz * 6));
      tint.set(r() > 0.65 ? '#879644' : r() > 0.5 ? '#637f38' : '#758d3f').multiplyScalar(0.83 + r() * 0.55);
      for (let j = 0; j < 3; j++) {
        const t = a + 2.35 * j + 0.24 * r(),
          dx = Math.cos(t),
          dz = Math.sin(t),
          s = 0.0015 + r() * 0.0021;
        const k = v.length / 3,
          u = px + 0.012 * dx,
          w = pz + 0.012 * dz,
          len = h * (0.51 + r() * 0.52);
        v.push(
          u - s * dz,
          base,
          w + s * dx,
          u + s * dz,
          base,
          w - s * dx,
          u + 0.73 * len * dx,
          base + len,
          w + 0.78 * len * dz,
        );
        uv.push(0, 0, 1, 0, 0.5, 1);
        idx.push(k, k + 1, k + 2);
        for (let l = 0; l < 3; l++) {
          const value = l === 2 ? 1.41 : 0.714;
          n.push(dx * 0.35, 0.92, dz * 0.35);
          col.push(tint.r * value, tint.g * value, tint.b * value);
        }
      }
    }
  }
  patch(0.21, -5.42, 11.06, -3.36, 301);
  patch(8.636, 0.48, 11.062, 11.24, 228);
  patch(7.14, 11.243, 11.09, 16.58, 171);
  patch(0.26, 11.29, 2.088, 16.4, 205);
  const geo = new T.BufferGeometry();
  for (const [key, a, d] of [
    ['position', v, 3],
    ['normal', n, 3],
    ['uv', uv, 2],
    ['color', col, 3],
  ])
    geo.setAttribute(key, new T.Float32BufferAttribute(a, d));
  geo.setIndex(idx);
  const mat = material('grass blades', { roughness: 0.91, vertexColors: true, side: T.DoubleSide });
  mat.userData.custom = 'blades';
  mesh(g, geo, mat).castShadow = false;
}

// Garden clusters: curved five-petal flowers, small yellow centres, stems
// and irregular leaf sets share one buffer per bed after scene batching.
export function flowersInBed(parent, x, y, z, width, height, seed, colour, count, tips = null) {
  const pos = [],
    uv = [],
    col = [],
    idx = [],
    r = rng(seed);
  const dir = new T.Vector3(),
    a = new T.Vector3(),
    b = new T.Vector3();
  const petal = new T.Color(colour),
    green = new T.Color('#4e652d'),
    gold = new T.Color('#e6ad48');
  const leaves = branches(parent, seed + 835);
  const vertex = (x, y, z, colour, intensity) => {
    pos.push(x, y, z);
    uv.push(0, 0);
    col.push(colour.r * intensity, colour.g * intensity, colour.b * intensity);
    return pos.length / 3 - 1;
  };
  function bloom(x, y, z, phase, radius, light) {
    dir.set(0.75 * Math.sin(phase), 0.34 + r() * 0.65, 0.75 * Math.cos(phase)).normalize();
    a.set(dir.z, 0, -dir.x).normalize();
    b.crossVectors(dir, a);
    const v = (u, w, h, shade, s = 1) =>
      vertex(
        x + radius * (a.x * u + b.x * w + dir.x * h),
        y + radius * (a.y * u + b.y * w + dir.y * h),
        z + radius * (a.z * u + b.z * w + dir.z * h),
        shade,
        s,
      );
    const heart = v(0, 0, 0.103, gold, 1.06);
    for (let j = 0; j < 5; j++) {
      const theta = phase + (j * 2 * Math.PI) / 5;
      const shape = (d, add, h, tone) =>
        v(d * Math.cos(theta + add), d * Math.sin(theta + add), h, petal, tone * light);
      const root = shape(0.097, 0, 0, 0.54),
        left = shape(0.67, -0.526, 0.246, 0.89);
      const top = shape(1 + r() * 0.17, -0.27, 0.254, 1.12),
        right = shape(0.99, 0.33, 0.23, 1.27),
        tail = shape(0.69, 0.533, 0.192, 0.945);
      const edge = shape(0.157, 0.59, 0.056, 0.712);
      idx.push(root, left, top, root, top, right, root, right, tail, heart, root, edge);
    }
  }
  if (tips) {
    for (const [x, y, z] of tips) {
      for (let j = 0; j < 6; j++) {
        const angle = j * 2.399 + seed + y,
          d = 0.013 + 0.048 * r();
        bloom(
          x + Math.cos(angle) * d,
          y - 0.014 + 0.046 * r(),
          z + Math.sin(angle) * d,
          angle,
          0.017 + 0.013 * r(),
          0.87 + 0.38 * r(),
        );
      }
    }
  } else
    for (let j = 0; j < count; j++) {
      const theta = j * 2.399 + seed,
        d = width * r() * 0.37;
      const X = x + d * Math.sin(theta),
        Z = z + d * Math.cos(theta),
        Y = y + height * (0.73 + r() * 0.33),
        sz = Math.min(0.025, width * 0.047);
      const stem = vertex(X - 0.0016, Y - 0.24, Z, green, 0.72);
      vertex(X + 0.0016, Y - 0.24, Z, green, 0.6);
      vertex(X + 0.0015, Y, Z, green, 0.98);
      vertex(X - 0.0015, Y, Z, green, 1);
      idx.push(stem, stem + 1, stem + 2, stem, stem + 2, stem + 3);
      for (let k = 0; k < 8; k++) {
        const ph = theta + k * 2.399 + (0.5 - r()) * 0.32;
        const t = sz * (0.27 + 1.53 * Math.sqrt(k / 7));
        const l = 0.036 + 0.034 * r(),
          offset = 0.022 + r() * 0.026;
        leaves.add(
          X + Math.sin(ph) * offset,
          Y - 0.033 - k * 0.015,
          Z + Math.cos(ph) * offset,
          1.57 - ph,
          r() * 0.51,
          0.43 - r(),
          l,
          l * 0.29,
          0.94 + r() * 0.46,
        );
        bloom(
          X + t * Math.sin(ph),
          Y + 0.024 - (0.031 * k) / 8,
          Z + t * Math.cos(ph),
          ph,
          sz * (0.66 + r() * 0.49),
          0.79 + 0.5 * r(),
        );
      }
    }
  if (!tips) leaves.finish();
  const geo = new T.BufferGeometry();
  for (const [key, arr, n] of [
    ['position', pos, 3],
    ['uv', uv, 2],
    ['color', col, 3],
  ])
    geo.setAttribute(key, new T.Float32BufferAttribute(arr, n));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mat = material(tips ? 'apple blossom' : 'meadow petals', {
    side: T.DoubleSide,
    roughness: 0.72,
    vertexColors: true,
  });
  mat.userData.custom = tips ? 'blossom' : 'bloom';
  mesh(parent, geo, mat);
}

// Separate the first few dropped leaves from the denser late autumn
// cover. Keep the deck at its own elevation and the lawn walkable.
export function windfall(parent, grade, fruitTree) {
  const palette = ['#bda03c', '#977037', '#b77832', '#985036', '#987440', '#b9a146', '#ac7b29', '#936b37'];
  for (const [key, seed, rate] of [
    ['fallen', 42871, 0.39],
    ['carpet', 65547, 1],
  ]) {
    const { add, finish, rand } = branches(parent, seed, palette, key);
    function spread(x, z, w, d, count, deck = false) {
      const size = Math.round(count * rate);
      for (let i = 0; i < size; i++) {
        const a = rand() * 6.283,
          off = Math.sqrt(rand());
        const px = x + Math.sin(a) * off * w,
          pz = z + Math.cos(a) * off * d;
        if (deck) {
          if (px < 0.11 || px > 9.87 || pz < -3.3 || pz > -0.49) continue;
        } else if (pz < -5.71 || px < 0.21 || px > 11.76 || (pz < 0.5 && px > 9.9 && pz > -3.4)) continue;
        const height = deck ? -0.04 : grade + 0.008 + rand() * 0.006;
        const l = 0.044 + 0.055 * rand(),
          turn = rand() * Math.PI * 2;
        add(
          px,
          height,
          pz,
          turn,
          (rand() - 0.5) * 0.11,
          0.42 * (rand() - 0.5),
          l,
          l * (0.221 + 0.161 * rand()),
          0.67 + 0.67 * rand(),
        );
      }
    }
    spread(5.2, -5.24, 4.62, 0.39, 178);
    spread(10.73, 5.75, 0.41, 5.1, 83);
    spread(9.27, 1.08, 0.597, 0.47, 21);
    spread(1.84, 15.95, 0.31, 0.32, 34);
    spread(0.538, 12.21, 0.31, 0.902, 29);
    spread(8.66, -3.22, 0.714, 0.29, 49, true);
    if (fruitTree) {
      spread(1.85, -4.55, 1.521, 1.068, 183);
      spread(1.362, -3.159, 1.44, 0.38, 93, true);
      spread(0.312, -2.373, 0.18, 1.367, 46, true);
      spread(2.85, -2.88, 1.868, 1.21, 9, true);
    }
    finish().castShadow = false;
  }
}

// Draw whole swathes as a single folded grass mesh. Denser ribbons follow
// patches of damp ground, with pale seed heads only on the taller stems.
// Height is encoded in the second UV for the anchored wind deformation.
export function meadow(parent, base, level, seed = 87863) {
  const pos = [],
    uv = [],
    col = [],
    nor = [],
    idx = [],
    r = rng(seed);
  const t = new T.Color(),
    straw = new T.Color('#cab676');
  function scatter(samples, x0, z0, breadth, depth, bank) {
    for (let i = 0; i < samples; i++) {
      const x = x0 + breadth * r(),
        z = z0 + depth * r();
      if (!bank && ((x > 3.32 && z < 26) || (x > 4.86 && z < 28) || (x < -12.06 && z > 42.5))) continue;
      const rise = bank ? level(x, z) : base;
      if (rise < base - 0.772) continue;
      const ribbon =
        0.51 +
        0.247 * Math.cos(x * 1.823 + z * 0.87 + Math.sin(z * 1.48)) +
        0.18 * Math.cos(z * 2.39 - x * 0.984) +
        0.14 * Math.sin(z * 4.1 + x * 2.84);
      if (ribbon < 0.45 * r()) continue;
      const length =
        (0.061 + 0.191 * r() + 0.18 * ribbon * ribbon) * Math.min(1, bank ? 1.13 : (z - 22.71) * 1.51);
      const colour = 0.52 + 0.36 * Math.sin(x * 1.22 + z * 0.425) + 0.17 * r();
      t.set('#72883c').lerp(straw, 0.066 + 0.324 * colour);
      t.multiplyScalar(0.739 + 0.527 * r());
      for (let j = 0; j < 4; j++) {
        const a = 6.28 * r(),
          dx = Math.cos(a),
          dz = Math.sin(a);
        const X = x + dx * 0.056,
          Z = z + dz * 0.054,
          y = rise - 0.012;
        const strawHead = j === 0 && length > 0.236 && r() > 0.72;
        const l = length * (strawHead ? 1.28 : 0.435 + 0.636 * r());
        const w = 0.0038 + 0.0047 * r(),
          lift = 0.22 + 0.219 * r();
        const n = pos.length / 3,
          lean = dx * lift + 0.156,
          across = dz * lift + 0.047;
        // A narrow bend changes both the silhouette and the direction of
        // the coloured highlight, even when the wind is turned off.
        for (const [u, v] of [
          [-1, 0],
          [1, 0],
          [-0.65, 0.61],
          [0.65, 0.61],
          [0, 1],
        ]) {
          const k = l * (0.596 * v * v + 0.404 * v),
            lit = (0.547 + v * 0.831) * (strawHead ? 1.19 : 1);
          pos.push(X + k * lean + dz * w * u, y + l * v, Z + k * across - dx * w * u);
          nor.push(dx * (0.16 + 0.38 * v), 0.938 - 0.19 * v, dz * (0.16 + 0.38 * v));
          uv.push(0.5 + 0.5 * u, v);
          col.push((t.r + (strawHead ? 0.144 * v : 0)) * lit, t.g * lit, t.b * lit);
        }
        idx.push(n, n + 1, n + 2, n + 2, n + 1, n + 3, n + 2, n + 3, n + 4);
      }
    }
  }
  scatter(5850, -7.77, -13.68, 22.94, 6.35, true);
  scatter(4300, -5.27, -21.76, 21.34, 3.98, true);
  scatter(5400, -9.6, 22.86, 16.75, 12.19, false);
  const geo = new T.BufferGeometry();
  for (const [key, a, d] of [
    ['position', pos, 3],
    ['uv', uv, 2],
    ['normal', nor, 3],
    ['color', col, 3],
  ])
    geo.setAttribute(key, new T.Float32BufferAttribute(a, d));
  geo.setIndex(idx);
  const m = material('meadow stems', { vertexColors: true, side: T.DoubleSide, roughness: 0.892 });
  m.userData.custom = 'meadow';
  mesh(parent, geo, m).castShadow = false;
}
