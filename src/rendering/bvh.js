import * as T from 'three';
import { reflectance } from './volume.js';

// Only the still renderer builds these buffers. Keep the much larger
// photographic mesh for primary visibility. Prioritise solid surfaces
// by apparent area for short, secondary rays and retain an off-camera
// margin at least as large as their reach.
export const traceReach = 1.36;
export const rowWidth = 2048;
const interleaved = 12,
  leafSize = 6;
function sheets(n) {
  return new Float32Array(rowWidth * 4 * Math.max(1, Math.ceil(n / (rowWidth * 4))));
}
function xyz(o) {
  const pos = o.geometry.attributes.position,
    f = o.matrixWorld.elements,
    src = pos.array;
  if (o.matrixWorld.equals(identity)) return src;
  const p = new Float32Array(src.length);
  for (let i = 0; i < p.length; i += 3) {
    const x = src[i],
      y = src[i + 1],
      z = src[i + 2];
    p[i] = f[0] * x + f[4] * y + f[8] * z + f[12];
    p[i + 1] = f[1] * x + f[5] * y + f[9] * z + f[13];
    p[i + 2] = f[2] * x + f[6] * y + f[10] * z + f[14];
  }
  return p;
}
const identity = new T.Matrix4();
const omitted = new Set(['occupiedGlass', 'vehicleWindow', 'blades', 'bloom', 'fallen', 'carpet']);
function eligible(o) {
  const m = o.material;
  return !!(
    o.isMesh &&
    m?.isMeshStandardMaterial &&
    m.visible &&
    !m.transparent &&
    m.depthWrite &&
    !m.alphaTest &&
    !m.userData.branch &&
    !omitted.has(m.userData.custom)
  );
}
export function collectSurfaces(scene, camera, limit = 432000) {
  camera.updateMatrixWorld(true);
  scene.updateMatrixWorld(true);
  const lens = new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  const planes = new T.Frustum().setFromProjectionMatrix(lens).planes;
  const histogram = new Int32Array(256),
    parts = [],
    eye = camera.position;
  scene.traverseVisible((o) => {
    if (!eligible(o)) return;
    const g = o.geometry,
      m = o.material,
      index = g.index?.array;
    const n = (index?.length || g.attributes.position.count) / 3;
    const keys = new Uint8Array(n),
      p = xyz(o);
    const mapped = reflectance(m);
    let any = false;
    for (let i = 0; i < n; i++) {
      const j = i * 3,
        a = index ? index[j] * 3 : j * 3,
        b = index ? index[j + 1] * 3 : j * 3 + 3,
        c = index ? index[j + 2] * 3 : j * 3 + 6;
      const x = p[a],
        y = p[a + 1],
        z = p[a + 2],
        x1 = p[b] - x,
        y1 = p[b + 1] - y,
        z1 = p[b + 2] - z,
        x2 = p[c] - x,
        y2 = p[c + 1] - y,
        z2 = p[c + 2] - z;
      const area = (y1 * z2 - z1 * y2) ** 2 + (z1 * x2 - x1 * z2) ** 2 + (x1 * y2 - y1 * x2) ** 2;
      if (!(area > 1e-11)) continue;
      const cx = x + (x1 + x2) / 3,
        cy = y + (y1 + y2) / 3,
        cz = z + (z1 + z2) / 3;
      const distance2 = (cx - eye.x) ** 2 + (cy - eye.y) ** 2 + (cz - eye.z) ** 2;
      if (area < 1e-8 && distance2 > 39) continue;
      const bound = Math.max(x1 * x1 + y1 * y1 + z1 * z1, x2 * x2 + y2 * y2 + z2 * z2);
      const margin = bound < 0.01 ? traceReach + 0.15 : traceReach + Math.sqrt(bound) * 1.4;
      let edge = 1;
      for (let j = 0; j < 6; j++) {
        const f = planes[j],
          q = f.normal,
          d = q.x * cx + q.y * cy + q.z * cz + f.constant;
        if (d < -margin) {
          edge = 0;
          break;
        }
        if (d < 0) edge = 0.435;
      }
      if (!edge) continue;
      const areaRatio = (area * edge) / (distance2 + 1.6) ** 2;
      const score = Math.max(1, Math.min(255, Math.floor(203 + 4.4 * Math.log2(areaRatio))));
      histogram[score]++;
      keys[i] = score;
      any = true;
    }
    if (any)
      parts.push({
        keys,
        p,
        index,
        color: g.attributes.color?.array,
        tint: [m.color.r * mapped[0], m.color.g * mapped[1], m.color.b * mapped[2]],
      });
  });
  let cut = 1,
    count = 0,
    quota = limit;
  for (let k = 255; k > 0; k--) {
    if (count + histogram[k] >= limit) {
      cut = k;
      quota = limit - count;
      count = limit;
      break;
    }
    count += histogram[k];
  }
  const input = new Float32Array(count * interleaved);
  let offset = 0;
  for (const { keys, p, index, color, tint } of parts)
    for (let i = 0; i < keys.length; i++) {
      if (keys[i] < cut || (keys[i] === cut && quota-- <= 0)) continue;
      const j = i * 3,
        a = index ? index[j] * 3 : j * 3,
        b = index ? index[j + 1] * 3 : j * 3 + 3,
        c = index ? index[j + 2] * 3 : j * 3 + 6;
      for (let d = 0; d < 3; d++) {
        input[offset + d] = p[a + d];
        input[offset + 4 + d] = p[b + d];
        input[offset + 8 + d] = p[c + d];
        input[offset + d * 4 + 3] = tint[d] * (color ? (color[a + d] + color[b + d] + color[c + d]) / 3 : 1);
      }
      offset += interleaved;
    }
  return input;
}

// A depth-first, threaded tree needs no stack in the fragment shader.
// Two RGBA texels hold a node. A branch points past its entire subtree
// on a miss. A leaf stores a consecutive triangle range. Each triangle
// is an origin, its two edges and linear RGB in the three spare channels.
export function buildTree(input) {
  const count = input.length / interleaved;
  if (!Number.isInteger(count) || !count) throw Error('No solid surfaces in this view.');
  const order = new Uint32Array(count),
    centres = new Float32Array(count * 3);
  const triangles = sheets(count * interleaved);
  for (let i = 0; i < count; i++) {
    const j = i * interleaved;
    order[i] = i;
    for (let d = 0; d < 3; d++) centres[3 * i + d] = (input[j + d] + input[j + 4 + d] + input[j + 8 + d]) / 3;
  }
  const nodes = sheets((count * 2 + 1) * 8);
  let used = 0;
  function branch(start, end, depth) {
    const here = used++,
      node = here * 8,
      size = end - start;
    let x = Infinity,
      y = Infinity,
      z = Infinity,
      X = -Infinity,
      Y = -Infinity,
      Z = -Infinity;
    let cx = x,
      cy = y,
      cz = z,
      u = X,
      v = Y,
      w = Z;
    for (let j = start; j < end; j++) {
      const id = order[j],
        p = id * interleaved,
        t = id * 3;
      x = Math.min(x, input[p], input[p + 4], input[p + 8]);
      X = Math.max(X, input[p], input[p + 4], input[p + 8]);
      y = Math.min(y, input[p + 1], input[p + 5], input[p + 9]);
      Y = Math.max(Y, input[p + 1], input[p + 5], input[p + 9]);
      z = Math.min(z, input[p + 2], input[p + 6], input[p + 10]);
      Z = Math.max(Z, input[p + 2], input[p + 6], input[p + 10]);
      cx = Math.min(cx, centres[t]);
      cy = Math.min(cy, centres[t + 1]);
      cz = Math.min(cz, centres[t + 2]);
      u = Math.max(u, centres[t]);
      v = Math.max(v, centres[t + 1]);
      w = Math.max(w, centres[t + 2]);
    }
    nodes[node] = x - 0.00001;
    nodes[node + 1] = y - 0.00001;
    nodes[node + 2] = z - 0.00001;
    nodes[node + 4] = X + 0.00001;
    nodes[node + 5] = Y + 0.00001;
    nodes[node + 6] = Z + 0.00001;
    if (size <= leafSize) {
      nodes[node + 3] = start;
      nodes[node + 7] = size;
      for (let i = start; i < end; i++) {
        const p = order[i] * interleaved,
          r = i * interleaved;
        for (let d = 0; d < 3; d++) {
          triangles[r + d] = input[p + d];
          triangles[r + 4 + d] = input[p + 4 + d] - input[p + d];
          triangles[r + 8 + d] = input[p + 8 + d] - input[p + d];
          triangles[r + 4 * d + 3] = input[p + 4 * d + 3];
        }
      }
      return;
    }
    const a = u - cx,
      b = v - cy,
      c = w - cz,
      k = a >= b && a >= c ? 0 : b >= c ? 1 : 2;
    const mid = k === 0 ? (cx + u) * 0.5 : k === 1 ? (cy + v) * 0.5 : (cz + w) * 0.5;
    let lo = start,
      hi = end - 1;
    while (lo <= hi) {
      if (centres[order[lo] * 3 + k] < mid) {
        lo++;
        continue;
      }
      const swap = order[lo];
      order[lo] = order[hi];
      order[hi--] = swap;
    }
    if (lo === start || lo === end || depth > 32) lo = (start + end) >>> 1;
    branch(start, lo, depth + 1);
    branch(lo, end, depth + 1);
    nodes[node + 3] = used;
    nodes[node + 7] = 0;
  }
  branch(0, count, 0);
  const packed = nodes.slice(0, Math.ceil((used * 2) / rowWidth) * rowWidth * 4);
  return { nodes: packed, triangles, used, count };
}
