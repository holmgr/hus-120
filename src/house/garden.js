import * as T from 'three';
import { plantingAt, deckPalettes } from './outdoors.js';
import { foundations, roadside, bank, retentionPond } from '../planner/margins.js';
import { leafyCore, leafSpray, hedgeShape } from './canopy.js';
import { channel } from './terrain.js';
import { pond, contains, existing, approach, perimeterPaths } from './neighbourhood.js';
import { hedgeHeight, edgeHeight, grade, bankShrubs } from '../planner/sightlines.js';
import { quarter } from './streetscape.js';
import { leafyEdge, grass, meadow, flowersInBed, windfall } from './foliage.js';
import { M, cloth, canvas, tex, material, wood, rng } from '../rendering/materials.js';
import {
  group,
  mesh,
  memo,
  box,
  block,
  cyl,
  disc,
  rod,
  ring,
  curve,
  ball,
  shade,
  seam,
  floor,
  polygonSlab,
} from '../rendering/geometry.js';
import { PI, deck, extHedges, visibleHedge, sidePath, terraceScreen } from './site.js';

export { grade };
const greens = [
  '#718743',
  '#7d9849',
  '#91aa55',
  '#536e39',
  '#79904b',
  '#98a964',
  '#537645',
  '#496435',
  '#90a45c',
];
const flowers = ['#dc99a1', '#fffaec', '#a085be'];
function spray(style) {
  return memo('spray' + style, () => {
    if (style <= 2) return leafSpray(style);
    const r = rng(style * 643 + 774);
    return tex(
      canvas(320, 320, (g, w, h) => {
        // A few long stems break the outline. Feather both ends of a
        // spray, so successive tufts meet without a square dark edge.
        for (let i = 0; i < 58; i++) {
          const spread = r() + r() - 1;
          const x = (0.5 + spread * 0.423) * w,
            l = (0.26 + 0.73 * r()) * (1 - 0.566 * Math.abs(spread)),
            y = h * (1 - l);
          const mx = (r() - 0.47) * 136 + spread * 113,
            tip = y + Math.abs(mx) * 0.153;
          g.beginPath();
          g.moveTo(x, 321);
          g.bezierCurveTo(x + 0.079 * mx, 241, x + 0.482 * mx, y + 5, x + mx, tip);
          g.bezierCurveTo(x + 0.512 * mx + 4, y + 12, x + 0.079 * mx + 4.2, 241, x + 2.7, 321);
          const tone = ~~(160 + r() * 90),
            grad = g.createLinearGradient(0, h, 0, y);
          grad.addColorStop(0, '#939676');
          grad.addColorStop(0.64, 'rgb(' + tone + ',' + tone + ',' + tone + ')');
          grad.addColorStop(1, '#faf2d1');
          g.fillStyle = grad;
          g.fill();
          if (style === 4 && r() < 0.21) {
            g.beginPath();
            g.ellipse(x + mx, tip, 1.9 + r() * 0.9, 8 + r() * 12, mx / 151, 0, PI * 2);
            g.fillStyle = '#ffe9b7';
            g.fill();
          }
        }
      }),
      false,
    );
  });
}
export function crownTexture(index, stage = 6) {
  if (stage === 6) return spray(index);
  return memo('crown ' + index + ' ' + stage, () => leafSpray(index, stage / 6));
}
function sprite(g, x, y, z, w, h, c, mode, a = 0, b = 0, crown = '') {
  const m = material('brush' + mode + c + crown, {
    map: spray(mode),
    color: c,
    side: T.DoubleSide,
    alphaTest: 0.47,
    roughness: 0.97,
  });
  m.userData.custom = mode < 2 ? 'leaves' : mode === 2 ? 'hedge' : 'meadow';
  if (mode < 2) {
    m.userData.crown = mode;
    m.userData.branch = crown;
  }
  const foliage = mode < 3;
  const geo = memo(foliage ? 'leaf cluster' : 'leafplane', () => {
    if (!foliage) return new T.PlaneGeometry(1, 1);
    // Fold each spray around its twig, giving the canopy a round profile
    // and continuously changing light at grazing angles.
    const surface = new T.PlaneGeometry(1, 1, 2, 2);
    const pos = surface.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setZ(i, 0.085 - 0.319 * (pos.getX(i) ** 2 + pos.getY(i) ** 2));
    surface.computeVertexNormals();
    return surface;
  });
  const o = mesh(g, geo, m, x, y, z);
  o.scale.set(w, h, foliage ? w : 1);
  o.rotation.order = 'YXZ';
  o.rotation.y = a;
  o.rotation.x = b;
  return o;
}
export function tuft(g, x, y, z, h, r, flower = false) {
  const tint = ['#97ab57', '#a6b55e', '#9baa58', '#a2b36e', '#c7b967', '#8c9f49'][~~(r() * 6)];
  for (let i = 0; i < 3; i++) {
    const s = h * (0.865 + 0.167 * Math.sin(i * 2.381 + x * 8.01 + z * 2.89));
    const o = sprite(
      g,
      x,
      y + s * 0.471,
      z,
      h * 1.587,
      s,
      tint,
      flower ? 4 : 3,
      r() * 0.3 + (i * PI) / 3,
      (r() - 0.5) * 0.29,
    );
    o.castShadow = false;
  }
}
function shrub(g, x, y, z, w, h, r, flower = null, short = false) {
  const n = short ? 4 : 8;
  const seed = Math.floor(r() * 2.9);
  for (let i = 0; i < n; i++) {
    const a = PI * i * 2.399,
      b = 1 - i / n,
      k = greens[(i + seed) % 7];
    sprite(
      g,
      x + Math.cos(a) * w * 0.16,
      y + h * (0.37 + 0.19 * b),
      z + Math.sin(a) * w * 0.16,
      w * (0.77 + 0.34 * r()),
      h * (0.88 + 0.15 * r()),
      k,
      2,
      a,
      (r() - 0.5) * 0.62,
    );
  }
  if (w > 0.26) {
    const stalks = rng(317 + Math.floor(Math.abs(107 * x + 152 * z + 78 * h)));
    const twigs = w > 0.93 ? 6 : 3;
    for (let i = 0; i < twigs; i++) {
      const a = i * 2.399,
        d = w * (0.14 + 0.15 * stalks());
      const base = [x + Math.sin(a) * 0.143 * d, y - 0.022, z + Math.cos(a) * 0.19 * d];
      const tip = [x + Math.sin(a) * d, y + h * (0.333 + 0.33 * stalks()), z + Math.cos(a) * d];
      rod(g, M.bark, base, tip, Math.min(0.025, w * 0.016), 0.0025, 4);
    }
    if (y < grade + 0.01 && w > 0.81) shade(g, x, z, w * 1.52, w * 1.28, y + 0.009, 0.316);
  }
  if (flower) flowersInBed(g, x, y, z, w, h, Math.floor(r() * 78219), flower, short ? 6 : 14);
}
function tree(g, x, z, h, seed, y = grade, nearby = false, birch = false, fruit = false) {
  const r = rng(seed),
    p = group(g, x, y, z),
    fork = rng(seed + 852),
    tips = [];
  const bark = birch ? M.birch : M.bark,
    width = h * (birch ? 0.0124 : 0.0179);
  const tilt = (fork() - 0.5) * 0.056,
    lean = (fork() - 0.5) * 0.041;
  function stem(t) {
    return [h * (tilt * t + 0.012 * Math.sin(10 * t)), h * t, h * (lean * t + 0.008 * Math.sin(19 * t))];
  }
  const spans = nearby ? 8 : 3;
  for (let i = 0; i < spans; i++) {
    const from = (0.738 * i) / spans,
      to = (0.738 * (i + 1)) / spans;
    rod(
      p,
      bark,
      stem(from),
      stem(to),
      width * (i ? 1.02 - 0.88 * from : 1.324),
      width * (1.015 - 0.88 * to),
      nearby ? 12 : 7,
    );
  }
  if (nearby) {
    for (let i = 0; i < 6; i++) {
      const a = i * 2.399 + fork() * 0.42,
        length = width * (1.88 + fork() * 1.34);
      rod(
        p,
        bark,
        stem(0.041),
        [Math.sin(a) * length, -0.018, Math.cos(a) * length],
        width * 0.59,
        width * 0.13,
        6,
      );
    }
    const root = width * 3.93;
    cyl(p, '#493522', 0, 0.007, 0, root * 0.674, root, 0.022, 31);
    shade(p, 0, 0, root * 3.24, root * 3.01, 0.021, 0.39);
    for (let j = 0; j < 39; j++) {
      const a = j * 2.399,
        d = (0.72 + fork() * 0.311) * root;
      const X = Math.cos(a) * d,
        Z = Math.sin(a) * d,
        l = fork() * 0.038;
      rod(
        p,
        j % 2 ? '#657d37' : '#7a8a43',
        [X, 0.002, Z],
        [X + Math.cos(a) * l, 0.023 + fork() * 0.039, Z + Math.sin(a) * l],
        0.004,
        0.0002,
        3,
      );
    }
  }
  if (birch)
    for (let i = 0; i < 13; i++) {
      const t = 0.04 + r() * 0.4,
        f = stem(t),
        a = i * 2.399;
      const d = width * (1.006 - 0.793 * t);
      const scar = ball(
        p,
        '#645943',
        f[0] + Math.cos(a) * d,
        f[1],
        f[2] + Math.sin(a) * d,
        width * (0.31 + r() * 0.63),
        0.004 + r() * 0.012,
        0.008,
        6,
      );
      scar.rotation.y = 1.57 - a;
    }
  const twig = rng(seed * 455 + 83);
  const count = nearby ? 15 : 10;
  for (let i = 0; i < count; i++) {
    const a = i * 2.399 + seed,
      progress = i / count,
      reach = h * (0.09 + 0.102 * r() + 0.04 * (1 - progress)),
      startY = h * (0.3 + progress * 0.423);
    const X = Math.cos(a) * reach,
      Z = Math.sin(a) * reach,
      Y = startY + h * (0.15 + 0.081 * r());
    const end = [X, Y, Z],
      bend = [
        X * 0.66 + 0.018 * h * Math.cos(a * 2),
        startY + h * (0.067 + 0.036 * fork()),
        Z * 0.66 + 0.017 * h * Math.sin(a),
      ];
    const root = stem(startY / h);
    if (nearby) {
      const arc = root.map((v, k) => (v + bend[k]) * 0.5);
      arc[1] -= 0.022 * h;
      rod(p, bark, root, arc, width * 0.53, width * 0.42, 9);
      rod(p, bark, arc, bend, width * 0.424, width * 0.291, 8);
    } else rod(p, bark, root, bend, width * 0.46, width * 0.26, 5);
    rod(p, bark, bend, end, width * 0.29, width * 0.105, nearby ? 6 : 5);
    const rad = h * (0.111 + r() * 0.079);
    for (let j = 0; j < (nearby ? 13 : 7); j++) {
      const b = j * 2.399 + seed,
        dx = Math.sin(b) * rad * 0.726 * r(),
        dz = Math.cos(b) * rad * 0.726 * r(),
        dy = rad * (r() - 0.423);
      const tint = greens[(i * 3 + j + (seed % 7)) % greens.length];
      const attached = j % (nearby ? 3 : 5) === 0;
      const branch = (fruit ? 'fruit' : 'tree') + (attached ? 'Fork' : 'Spray');
      sprite(
        p,
        X + dx,
        Y + dy,
        Z + dz,
        rad * (1.07 + r() * 0.58),
        rad * (0.87 + 0.84 * r()),
        tint,
        (i + j) % 2,
        b,
        1.215 * (r() - 0.5),
        branch,
      );
      if (attached) {
        const position = [X + dx, Y + dy, Z + dz];
        const from = nearby && j > 3 ? end : bend;
        rod(p, bark, from, position, width * 0.164, width * 0.034, nearby ? 5 : 3);
        if (nearby) {
          const tip = [
            X + dx + 0.065 * h * Math.cos(b),
            Y + dy + 0.031 * h,
            Z + dz + 0.065 * h * Math.sin(b),
          ];
          rod(p, bark, position, tip, width * 0.073, width * 0.021, 4);
          tips.push(tip);
          // Independent fork angles break up the bare tree silhouette.
          for (const s of [-1, 1]) {
            const a = b + s * (0.42 + 0.9 * twig()),
              e = h * (0.022 + 0.051 * twig());
            const node = tip.map((value, k) => 0.59 * value + 0.41 * position[k]);
            const point = [
              node[0] + Math.cos(a) * e,
              node[1] + h * (0.013 + 0.042 * twig()),
              node[2] + Math.sin(a) * e,
            ];
            rod(p, bark, node, point, width * 0.049, width * 0.009, 4);
            const spur = point.map((value, k) => 0.48 * value + 0.52 * node[k]);
            rod(
              p,
              bark,
              spur,
              [point[0] + e * 0.51 * Math.sin(a), point[1] + 0.014 * h, point[2] - e * 0.37 * Math.cos(a)],
              width * 0.028,
              width * 0.006,
              3,
            );
          }
        }
      }
    }
  }
  shade(p, 0, 0, h * 0.89, h * 0.7, 0.011, 0.28);
  return { p, tips };
}

// In the outlook beyond the surveyed streets, stagger successive copses
// in depth. Silhouettes remain world-anchored when walking or orbiting.
// Distant trees only need a handful of sprays, and keep their winter state.
function fitsBackground(x, z) {
  const route = ([dx, dz]) =>
    contains(approach, x + dx, z + dz) || perimeterPaths.some((run) => contains(run, x + dx, z + dz));
  if (
    [
      [0, 0],
      [-1.45, 0],
      [1.45, 0],
      [0, -1.45],
      [0, 1.45],
    ].some(route)
  )
    return false;
  return !existing.some(([xx, zz, w, d]) => Math.hypot(x - xx, z - zz) < Math.hypot(w, d) * 0.5 + 1.9);
}
function treeLine(g) {
  const r = rng(30743);
  for (let i = 0; i < 128; i++) {
    const t = i * 2.39996323,
      radius = 111 + 24 * r(),
      x = -19 + radius * Math.cos(t),
      z = 23 + radius * Math.sin(t);
    if ((z > 80 && x > -65 && x < 43) || !fitsBackground(x, z)) continue;
    const y = grade - 0.037,
      h = 4.4 + r() * 7.81 + 0.96 * Math.cos(t * 7.4),
      breadth = h * (0.207 + 0.214 * r());
    const trunk = rod(g, M.bark, [x, y, z], [x + 0.07, y + h * 0.7, z + 0.02], h * 0.016, h * 0.006, 4);
    trunk.castShadow = false;
    for (let k = 0; k < 8; k++) {
      const a = k * 2.399 + t,
        spread = breadth * (0.639 - (0.53 * k) / 8);
      const height = h * (0.321 + (0.521 * k) / 8),
        width = breadth * (1.56 - (0.361 * k) / 8);
      const o = sprite(
        g,
        x + Math.cos(a) * spread,
        y + height,
        z + Math.sin(a) * spread,
        width,
        h * 0.5,
        greens[(i * 3 + k) % greens.length],
        (i + k) % 2,
        a,
        0.64 * r() - 0.32,
      );
      o.castShadow = false;
    }
  }
  // Low, irregular treetops beyond the last plotted road. Seen down
  // the access road as an edge to the field, not a row along the loop.
  for (let i = 0; i < 56; i++) {
    const x = -54 + r() * 112,
      z = 132 + r() * 14 + Math.min(0, x) * 0.322;
    const h = 7.1 + r() * 7.8 + 1.18 * Math.sin(x * 0.483);
    if (!fitsBackground(x, z)) continue;
    for (let j = 0; j < 7; j++) {
      const a = i + j * 2.39;
      const o = sprite(
        g,
        x + Math.cos(a) * h * 0.19,
        grade + h * (0.337 + j * 0.066),
        z + Math.sin(a) * h * 0.19,
        h * 0.75,
        h * 0.535,
        greens[(i * 3 + j) % 7],
        j % 2,
        a * 0.831,
        (r() - 0.5) * 0.77,
      );
      o.castShadow = false;
    }
  }
  // Across the ditch and beyond the plotted area only the distant
  // silhouettes are inferred. Leave the low foreground visibly open.
  for (let i = 0; i < 38; i++) {
    const x = -76 + i * 3.65,
      z = -44 - r() * 22;
    tree(g, x, z, 5 + r() * 6, 2845 + i, grade - 0.023, false, i % 4 === 0);
    if (i % 3) shrub(g, x, grade - 0.03, z + 0.8, 3.8, 2.1 + r(), r, null, true);
  }
}
// A continuous planted centre line gives clipped foliage a soft edge. Use
// the same mitred corners as the site drawing, including the short return.
function hedgeRun(g, points, width, r, height = 0.88, young = false) {
  const variations = ['#4f6837', '#577039', '#69813f', '#5b7136', '#506633', '#5e783d', '#758d46'];
  const w = young ? width * 0.72 : width;
  for (let j = 1; j < points.length; j++) {
    const [x, z] = points[j - 1],
      [X, Z] = points[j];
    const len = Math.hypot(X - x, Z - z),
      angle = (Math.atan2(z - Z, X - x) * 180) / PI;
    const p = group(g, (x + X) / 2, grade, (z + Z) / 2, angle);
    if (!young && j > 1) {
      // Fill the small wedge between the two runs with live foliage.
      shrub(g, x, grade, z, width * 1.094, height * 0.931, r, null, false);
      for (let k = 0; k < 8; k++) {
        const a = (k * PI) / 4;
        sprite(
          g,
          x + 0.46 * width * Math.sin(a),
          grade + 0.459 * height,
          z + 0.46 * width * Math.cos(a),
          0.413,
          0.918 * height,
          variations[k % 6],
          2,
          a,
          -0.061,
        );
      }
    }
    const y = young ? 0.476 : height,
      pitch = young ? 0.382 : 0.173;
    const count = Math.ceil(len / pitch);
    shade(p, 0, 0, len * 1.49 + 0.26, w * 2.15, 0.009, 0.32);
    const base = ~~(x * 1527 + z * 381 + X * 120);
    const woodRand = rng(Math.abs(base) + 503);
    if (!young) {
      leafyCore(p, len, w, y, base);
      box(p, M.bark, 0, 0.009, 0, len - 0.046, 0.022, w * 0.725, 0.01);
      for (let j = 0; j < len / 0.314; j++) {
        const along = ((j + 0.5) / Math.ceil(len / 0.314) - 0.5) * len;
        const dz = (woodRand() - 0.5) * w * 0.421;
        const fork = [along + 0.031 * (woodRand() - 0.5), 0.115 + 0.084 * woodRand(), dz];
        rod(p, M.bark, [along, 0.012, dz], fork, 0.021, 0.014, 5);
        for (const s of [-1, 1]) {
          const tip = [along + s * 0.116, 0.274 + woodRand() * 0.21, s * w * (0.249 + 0.242 * woodRand())];
          rod(p, M.bark, fork, tip, 0.01, 0.004, 4);
        }
      }
      leafyEdge(p, len, w, y, base);
    }
    for (let i = 0; i < count; i++) {
      const u = ((i + 0.5) / count - 0.5) * len;
      const { crest, spread, drift } = hedgeShape(u, base, len);
      const h = y * crest * (young ? 0.731 + 0.38 * r() : 0.95 + 0.082 * r());
      if (young) {
        shrub(p, u, 0, 0, w * 0.84, h, r);
        rod(p, '#685740', [u, 0, 0], [u + 0.023, h * 0.72, 0], 0.022, 0.009, 5);
      } else {
        for (const s of [-1, 1]) {
          const v = w * s * spread * (0.449 + 0.029 * r());
          sprite(
            p,
            u,
            0.386 * h,
            v + drift,
            0.485,
            0.736 * h,
            variations[~~(r() * 6)],
            2,
            r() * 0.58 - 0.29,
            0.16 * s,
          );
          sprite(
            p,
            u,
            0.694 * h,
            0.934 * v + drift,
            0.431,
            0.55 * h,
            variations[1 + ~~(r() * 6)],
            2,
            r() * 0.72 - 0.36,
            -0.23 * s,
          );
          sprite(
            p,
            u,
            0.901 * h,
            v * 0.62 + drift,
            0.484,
            Math.min(0.57, w * 0.806),
            variations[1 + ~~(r() * 6)],
            2,
            r() * 1.8 - 0.9,
            s * (1.12 + r() * 0.292),
          );
        }
        const span = Math.min(w * 1.08, len - 2 * Math.abs(u) + 0.14);
        const angle = (r() - 0.5) * Math.min(1, span / w) * 0.857;
        sprite(
          p,
          u,
          h * 0.937 + Math.sin(u * 5.25) * 0.017,
          drift,
          span,
          w * spread * 0.95,
          variations[1 + ~~(r() * 6)],
          2,
          angle,
          PI / 2 - 0.117,
        );
      }
    }
    if (!young)
      for (const s of [-1, 1]) {
        for (let j = 0; j < 5; j++) {
          const a = j * 2.399;
          const { crest } = hedgeShape(s * len * 0.5, base, len);
          sprite(
            p,
            s * (len * 0.5 + 0.016 + 0.019 * Math.cos(a)),
            y * crest * (0.483 + 0.22 * Math.sin(a)),
            0.203 * w * Math.cos(a),
            w * 0.848,
            y * crest * 0.816,
            variations[(j + 1) % 6],
            2,
            PI / 2 + 0.24 * Math.cos(a),
            0.16 * Math.sin(a),
          );
        }
      }
  }
}
function pavers(g, b, n, m) {
  const w = (b.X - b.x) / n,
    d = (b.Z - b.z) / m,
    r = rng(33193);
  block(g, '#787066', b.x, b.z, b.X, b.Z, grade - 0.016, grade + 0.026);
  const tones = ['#d0cdc5', '#d6d2c9', '#cecac2', '#d3cfc6', '#cdcac0'].map((c) =>
    material(
      'paving' + c,
      { color: c, map: M.render.map, roughness: 0.79, bumpMap: M.render.map, bumpScale: 0.0054 },
      [0.62, 0.692],
    ),
  );
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) {
      const slab = box(
        g,
        tones[Math.floor(tones.length * r())],
        b.x + (i + 0.5) * w,
        grade + 0.002 + r() * 0.0014,
        b.z + (j + 0.5) * d,
        w - 0.005,
        0.064,
        d - 0.005,
        0.005,
        2,
      );
      slab.userData.grainOffset = { x: r(), y: r() };
    }
}
export function drive(g, { parking, frontPath, apron }) {
  foundations(g, grade, { parking, frontPath });
  block(g, M.asphalt, parking.x, parking.z, parking.X, parking.Z, grade - 0.062, grade + 0.008);
  pavers(g, frontPath, 4, 13);
  pavers(g, apron, 7, 2);
  box(g, M.render, 3.051, -0.131, 11.514, 1.674, 0.197, 0.604, 0.014, 2);
  box(g, M.render, 3.053, -0.129, 11.958, 1.688, 0.107, 0.296, 0.009, 2);
  const coir = material(
    'coir mat',
    { map: cloth('#a88b67', true).map, color: '#a88259', roughness: 0.976 },
    [0.085, 0.102],
  );
  box(g, M.blackMetal, 3.055, -0.029, 11.558, 0.935, 0.007, 0.413, 0.003);
  box(g, coir, 3.055, -0.019, 11.558, 0.924, 0.018, 0.4, 0.006);
  for (let i = 0; i < 20; i++)
    box(g, cloth('#836444', true), 2.621 + i * 0.046, -0.009, 11.558, 0.009, 0.006, 0.374, 0.002);
  seam(g, cloth('#765739', true), 3.055, -0.01, 11.558, 0.906, 0.382, 0.012, 0.004);
  for (const z of [11.799, 12.096])
    box(g, '#827e75', 3.051, z > 12 ? -0.095 : -0.055, z, 1.652, 0.008, 0.006, 0.002);
}
function streetside(g, near, back) {
  const r = rng(60921);
  const compact = (x, z, w, h) => shrub(g, x, grade - 0.023, z, w, h, r, null, true);
  // A low verge follows the outside of the parking bays. Varied gaps
  // preserve a sightline from the living room across to the tree line.
  for (let i = 0; i < 26; i++) {
    const u = i / 25,
      x = 34.42 + u * 1.351 + 0.18 * r(),
      z = -5.94 + u * 17.27;
    compact(x, z, 1.138 + r() * 0.557, 0.968 + 0.21 * Math.sin(5.3 * z) + 0.373 * r());
  }
  for (let i = 0; i < 26; i++) {
    const x = 12.32 + i * 0.847;
    compact(x, -6.268 - r() * 0.11, 1.382, 0.792 + r() * 0.54);
  }
  for (let i = 0; i < 4; i++) shrub(g, -2.015 + i * 0.534, grade, 16.804, 0.879, 0.662 + 0.13 * r(), r);
  for (const x of [-24.2, -48.245]) {
    for (let j = 0; j < 10; j++)
      shrub(g, x, grade, 11.637 + 0.56 * j, 0.885, 0.64 + 0.179 * r(), r, null, true);
    for (const dir of [-1, 1])
      for (let j = 0; j < 4; j++)
        shrub(g, x + dir * (0.438 + j * 0.496), grade, 16.85, 0.878, 0.78 + 0.095 * r(), r, null, true);
  }
  for (let j = 0; j < 54; j++)
    shrub(
      g,
      -14.78 + r() * 5.13,
      grade + 0.058,
      17.33 + r() * 1.34,
      0.53 + r() * 0.27,
      0.133 + r() * 0.179,
      r,
      null,
      true,
    );
  // Individual street trees and planted noses on the drawing.
  tree(g, -12.18, 18.085, 5.86, 617, grade + 0.065, true);
  for (const [i, [x, z]] of [
    [-9.83, 15.48],
    [-14.43, 15.62],
    [-33.83, 15.42],
    [-38.47, 15.37],
    [-57.77, 15.63],
    [-64.41, 67.1],
    [-51.35, 56.67],
    [-44.27, 68.79],
    [12.68, 74.55],
    [2.28, 90.68],
  ].entries())
    tree(g, x, z, 4.14 + 0.92 * r(), 811 + i, grade + (i >= 7 ? 0.065 : 0), i === 0);
  // Low grasses in the undeveloped field. Keep the mouths of all
  // driveways clear. No planting belt or houses across from this plot.
  for (let i = 0; i < 930; i++) {
    const x = -12.69 + r() * 19.17,
      z = 23.43 + r() * 39.86;
    if ((z < 27 && x > 2.91) || (x > 4.65 && z < 32)) continue;
    const clump = 0.67 + 0.29 * Math.sin(x * 1.29 + z * 0.236) + 0.27 * Math.cos(z * 1.81 - x * 0.359);
    tuft(back, x, grade - 0.028, z, (0.087 + r() * 0.198) * clump, r, i % 4 === 0);
  }
}
export function setting(g, near = g, back = g) {
  const r = rng(981);
  grass(near, grade - 0.003);
  roadside(g, grade);
  streetside(g, near, back);
  treeLine(back);
  floor(g, M.lawn, -340, -340, 340, 340, grade - 1.42).castShadow = false;
  polygonSlab(
    g,
    M.lawn,
    [
      [-230, -5.81],
      [230, -5.81],
      [230, 260],
      [-230, 260],
    ],
    grade - 0.092,
    grade - 0.022,
    [pond],
  ).castShadow = false;
  retentionPond(back, pond, tuft, shrub);
  floor(g, M.lawn, -61.77, -5.81, 12.42, 17.21, grade);
  floor(g, M.lawn, -230, -260, 230, -22.84, grade - 0.022);
  floor(g, M.lawn, -230, -22.84, channel[0], -5.81, grade - 0.022);
  floor(g, M.lawn, channel[1], -22.84, 230, -5.81, grade - 0.022);
  quarter(g, back, grade, shrub);
  // Chamfer at 120, then a short radius into the access loop.
  function kerb(x, z, X, Z) {
    const len = Math.hypot(X - x, Z - z),
      p = group(g, (x + X) / 2, grade, (z + Z) / 2, (Math.atan2(z - Z, X - x) * 180) / PI);
    const n = Math.ceil(len / 1.26),
      w = len / n;
    for (let j = 0; j < n; j++)
      box(p, M.render, (j + 0.5 - n * 0.5) * w, 0.027, 0, w - 0.006, 0.096, 0.109, 0.009);
  }
  kerb(7.86, 17.239, 11.912, 11.49);
  kerb(11.912, 11.49, 11.912, -5.81);
  const level = bank(g, grade, tuft);
  meadow(near, grade - 0.022, level);
  for (let i = 0; i < 298; i++) {
    const x = -49 + r() * 82,
      z = -7.55 - r() * 13.84;
    if (Math.abs(z + 15.34) < 0.72) continue;
    tuft(back, x, level(x, z) - 0.017, z, 0.116 + r() * 0.291, r, i % 3 === 0);
  }
  // The garden plots have a planted strip on the descending bank,
  // beyond the level lawn. The broad swale lies well behind that strip.
  for (let i = 0; i < 77; i++) {
    const x = -59.27 + i * 0.911;
    const { z, spread, h } = bankShrubs;
    shrub(g, x, level(x, z) - 0.042, z + r() * 0.066, spread, h + 0.172 * (r() - 0.5), r, null, true);
  }
  // Soft, irregular copse beyond the far bank. Its location and species
  // illustrate a possible backdrop without filling the open land.
  for (let j = 0; j < 13; j++) {
    const x = -32 + j * 5.41 + r() * 1.41,
      z = -25 - r() * 6;
    if (!(x > -3 && x < 10)) tree(back, x, z, 4.13 + 3.99 * r(), 439 + j, grade - 0.022, false, j % 3 === 0);
  }
  for (let j = 0; j < 21; j++)
    tree(
      back,
      44.88 + r() * 1.69 + 0.077 * j * 4.68,
      -4 + j * 4.68,
      5.72 + 3.19 * r(),
      354 + j,
      grade - 0.022,
    );
}
export function yard(g, c) {
  const stage = plantingAt(c);
  // An edit on one edge should leave all the other beds unchanged.
  for (const [j, b] of extHedges.entries()) {
    if (!visibleHedge(b, c)) continue;
    const x = (b.x + b.X) / 2,
      z = (b.z + b.Z) / 2,
      w = b.X - b.x,
      d = b.Z - b.z;
    hedgeRun(
      g,
      w > d
        ? [
            [b.x, z],
            [b.X, z],
          ]
        : [
            [x, b.z],
            [x, b.Z],
          ],
      Math.min(w, d),
      rng(9475 + 173 * j),
      edgeHeight(b, c),
      edgeHeight(b, c) === 0.476,
    );
  }
  if (c.southHedge !== 2)
    hedgeRun(
      g,
      [
        [7.1, 16.81],
        [7.61, 16.81],
        [11.465, 11.34],
        [11.465, 0.59],
      ],
      0.79,
      rng(8254),
      hedgeHeight(c),
      hedgeHeight(c) === 0.476,
    );
  if (c.path) for (const [x, z] of sidePath) box(g, M.render, x, grade + 0.005, z, 0.52, 0.049, 0.42, 0.023);
  if (c.sideBed) {
    const r = rng(3142);
    block(g, '#665239', 10.49, 0.95, 11.07, 10.89, grade - 0.023, grade + 0.024, 0.017);
    for (let i = 0; i < 24; i++) {
      const z = 1.18 + 0.41 * i;
      if (c.sideBed === 1 && i % 2 === 0)
        shrub(
          g,
          10.77,
          grade,
          z,
          0.56 * Math.min(1, stage.spread),
          0.642 * stage.bed,
          r,
          flowers[c.green],
          true,
        );
      tuft(g, 10.694 + r() * 0.168, grade, z - 0.086, (0.35 + r() * 0.32) * stage.bed, r, c.sideBed === 2);
    }
  }
  windfall(g, grade, c.tree);
  if (c.tree) {
    const { p, tips } = tree(g, 1.481, -4.692, 3.496 * stage.tree, 682, grade, true, false, true);
    if (c.maturity === 0) {
      for (const s of [-1, 1]) {
        const stake = wood('#987751', true);
        disc(g, stake, 1.481 + s * 0.219, grade + 0.537, -4.692, 0.023, 1.11, 14);
        curve(
          g,
          '#6d6c49',
          [
            [1.481 + s * 0.219, grade + 0.968, -4.692],
            [1.511 + s * 0.131, grade + 0.933, -4.712],
            [1.508, grade + 0.948, -4.687],
          ],
          0.007,
          10,
          5,
        );
      }
    }
    const buds = rng(7927),
      clusters = [...tips];
    for (const tip of tips) {
      const [x, y, z] = tip,
        az = Math.atan2(z, x);
      for (const s of [-1, 1]) {
        const a = az + s * (0.39 + buds() * 0.81),
          d = 0.101 + buds() * 0.17;
        const end = [x + d * Math.cos(a), y + buds() * 0.19 - 0.057, z + d * Math.sin(a)];
        rod(p, M.bark, tip, end, 0.0047, 0.00166, 4);
        clusters.push(end);
      }
    }
    flowersInBed(p, 0, 0, 0, 0, 0, 463, '#ffe7e5', 0, clusters);
    const fruitFinish = (color) => {
      const m = material('apple tree ' + color, { color, roughness: 0.65 });
      m.userData.custom = 'harvest';
      return m;
    };
    const red = fruitFinish('#b8543e'),
      gold = fruitFinish('#c59533'),
      twig = fruitFinish('#664328');
    const seed = rng(245);
    for (let i = 0; i < stage.fruit; i++) {
      const [x, y, z] = tips[(13 * i + 9) % tips.length],
        l = 0.057 + seed() * 0.079;
      const apple = ball(p, i % 4 ? red : gold, x + 0.009, y - l, z, 0.034, 0.035, 0.034, 10);
      apple.rotation.z = seed() * 0.61;
      rod(p, twig, [x + 0.009, y - l + 0.023, z], [x, y, z], 0.0024, 0.0018, 5);
    }
  }
  if (c.growth === 0) {
    const r = rng(349);
    for (let i = 0; i < 18; i++) {
      const x = 3.032 + i * 0.331;
      const tint = flowers[c.green];
      shrub(
        g,
        x,
        grade,
        -5.1 + r() * 0.09,
        0.645 * stage.spread,
        (0.516 + r() * 0.433) * stage.bed,
        r,
        i % 3 ? tint : null,
        true,
      );
      tuft(g, x + 0.12, grade, -4.815, (0.428 + r() * 0.22) * stage.bed, r);
    }
  }
}
export function deckBoards(g, c) {
  const r = rng(81);
  block(g, '#71543b', deck.x, deck.z, deck.X, deck.Z, -0.174, -0.094);
  const width = deck.Z - deck.z;
  const screw = material('deck screws', { color: '#777468', metalness: 0.478, roughness: 0.48 });
  const board = deckPalettes[c.deckFinish];
  for (let i = 0; i < 24; i++) {
    const d = width / 24,
      z = deck.z + d * (i + 0.5);
    let x = deck.x;
    const lens = i % 2 ? [2.94, 3.54, 4] : [4.12, 3.54, 3.1];
    for (const len of lens) {
      const X = Math.min(deck.X, x + len);
      const tone = board[Math.floor(r() * board.length)];
      const plank = block(
        g,
        wood(tone, false, 'deck'),
        x + 0.003,
        deck.z + d * i + 0.0025,
        X - 0.002,
        deck.z + d * (i + 1) - 0.0025,
        -0.101,
        -0.044,
        0.0031,
      );
      plank.userData.pick = 'f:deckFinish';
      plank.userData.grainOffset = { x: r(), y: r() };
      x = X;
    }
    // Twin flush screw heads pick out the joists, including each end.
    for (let j = 0; j <= 17; j++)
      for (const s of [-1, 1]) {
        const x = deck.x + 0.027 + ((deck.X - deck.x - 0.054) * j) / 17;
        disc(g, screw, x + (r() - 0.5) * 0.004, -0.0439, z + s * 0.037, 0.00355, 0.0008, 6).castShadow =
          false;
      }
  }
  for (const z of [deck.z + 0.012, deck.Z - 0.014]) {
    box(
      g,
      wood(board[3], false, 'deck'),
      (deck.x + deck.X) * 0.5,
      -0.151,
      z,
      deck.X - deck.x,
      0.108,
      0.023,
      0.003,
    );
  }
  box(
    g,
    wood(board[0], false, 'deck'),
    deck.X - 0.012,
    -0.151,
    (deck.z + deck.Z) * 0.5,
    0.024,
    0.108,
    width,
    0.003,
  );
  for (const timber of terraceScreen) box(g, M.screen, ...timber);
}
export function stringLights(g, c) {
  if (!c.lights) return;
  const bulb = material('opal festoon', {
    color: '#eee9d9',
    emissive: '#ffce88',
    emissiveIntensity: 1.55,
    roughness: 0.212,
  });
  bulb.userData.custom = 'festoon';
  for (let i = 0; i < 3; i++) {
    const x = 0.14 + 4.817 * i;
    disc(g, M.blackMetal, x, 1.186, -3.235, 0.022, 2.411, 12);
    if (i === 2) continue;
    const pt = (t) => [x + t * 4.817, 2.37 - 0.252 * Math.sin(t * PI), -3.235];
    curve(g, M.blackMetal, [pt(0), pt(0.25), pt(0.5), pt(0.75), pt(1)], 0.006, 20, 5);
    for (let j = 0; j < 9; j++) {
      const [x, y, z] = pt((j + 0.5) / 9);
      disc(g, M.black, x, y - 0.029, z, 0.013, 0.067, 10);
      disc(g, M.blackMetal, x, y - 0.054, z, 0.021, 0.024, 12);
      ring(g, M.black, x, y - 0.064, z, 0.019, 0.0028, false, 12);
      ball(g, bulb, x, y - 0.094, z, 0.035, 0.043, 0.035, 13);
    }
  }
}
export function raised(g, p, c) {
  const { w, d } = p;
  const stage = plantingAt(c);
  const veg = p.k === 'veg',
    h = veg ? 0.425 : 0.394,
    r = rng(Math.abs(p.id.length * 77));
  for (let i = 0; i < 4; i++) {
    box(g, i % 2 === 0 ? M.screen : M.ash, 0, (h / 4) * (i + 0.5), 0, w, h / 4 - 0.006, d, 0.006);
  }
  box(g, '#554234', 0, h, 0, w - 0.074, 0.013, d - 0.063);
  shade(g, 0, 0, w * 1.49, d * 1.41, 0.006, 0.326);
  for (let i = 0; i < 6; i++) {
    const x = (i / 5 - 0.5) * w * 0.813;
    if (veg) {
      for (const s of [-1, 1])
        shrub(
          g,
          x,
          h,
          d * 0.191 * s,
          w * 0.266 * stage.spread,
          (0.233 + r() * 0.266) * stage.bed,
          r,
          i % 3 === 0 && s === 1 ? flowers[c.green] : null,
          true,
        );
    } else if (p.id === 'herbs') tuft(g, x, h, 0, (0.285 + r() * 0.273) * stage.bed, r, true);
    else
      shrub(g, x, h, 0, 0.354 * stage.spread, (0.234 + r() * 0.185) * stage.bed, r, flowers[c.green], true);
  }
}
