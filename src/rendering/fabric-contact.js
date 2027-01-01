import * as T from 'three';

// Cushion seams, layered bedding and throws can be only a centimetre
// apart. The room's diffuse light grid is coarser than this. Integrate the
// occluded solid angle on the dense fabric meshes at assembly time, using
// short-range orthographic depth fields in the furniture's own coordinates.
// This also works when the joint is hidden from the camera. Never mutate
// cached geometry, another copy of a chair may have different cushions.
export function fabricContact(root) {
  root.updateWorldMatrix(true, true);
  const inverse = root.matrixWorld.clone().invert();
  const parts = [];
  let count = 0;
  root.traverseVisible((o) => {
    if (!o.isMesh || !['weave', 'satin'].includes(o.material.userData.custom)) return;
    const g = o.geometry,
      position = g.attributes.position;
    if (position.count < 92) return;
    const transform = inverse.clone().multiply(o.matrixWorld);
    parts.push({ o, transform, start: count });
    count += position.count;
  });
  if (!count) return;
  const xyz = new Float32Array(count * 3),
    normal = new Float32Array(count * 3);
  const point = new T.Vector3(),
    span = new T.Box3();
  for (const { o, transform, start } of parts) {
    const attrs = o.geometry.attributes,
      rot = new T.Matrix3().getNormalMatrix(transform);
    for (let i = 0; i < attrs.position.count; i++) {
      point
        .fromBufferAttribute(attrs.position, i)
        .applyMatrix4(transform)
        .toArray(xyz, (i + start) * 3);
      span.expandByPoint(point);
      point
        .fromBufferAttribute(attrs.normal, i)
        .applyNormalMatrix(rot)
        .normalize()
        .toArray(normal, (i + start) * 3);
    }
  }
  const pitch = 0.021,
    origin = span.getCenter(point);
  const width = Math.min(286, Math.ceil(span.getSize(new T.Vector3()).length() / pitch) + 6);
  const scale = (width - 4) / Math.max(span.min.distanceTo(span.max), pitch);
  const depth = new Float32Array(width * width),
    bucket = new Uint32Array(count),
    z = new Float32Array(count);
  const shade = new Float32Array(count),
    weight = new Float32Array(count);
  const rays = 21;
  for (let i = 0; i < rays; i++) {
    const y = 1 - (2 * (i + 0.5)) / rays,
      theta = i * 2.39996323 + 0.16,
      r = Math.sqrt(1 - y * y);
    const x = r * Math.cos(theta),
      t = r * Math.sin(theta);
    const ax = Math.sin(theta),
      az = -Math.cos(theta),
      bx = -y * az,
      by = az * x - ax * t,
      bz = y * ax;
    depth.fill(-20);
    for (let j = 0, k = 0; j < count; j++, k += 3) {
      const X = xyz[k] - origin.x,
        Y = xyz[k + 1] - origin.y,
        Z = xyz[k + 2] - origin.z;
      const u = (width * 0.5 + scale * (X * ax + Z * az)) | 0,
        v = (width * 0.5 + scale * (X * bx + Y * by + Z * bz)) | 0;
      const ix = u + width * v,
        d = X * x + Y * y + Z * t;
      z[j] = d;
      bucket[j] = ix;
      if (d > depth[ix]) depth[ix] = d;
    }
    for (let j = 0, k = 0; j < count; j++, k += 3) {
      const cosine = normal[k] * x + normal[k + 1] * y + normal[k + 2] * t;
      if (cosine < 0.14) continue;
      weight[j] += cosine;
      const gap = depth[bucket[j]] - z[j];
      if (gap * cosine < 0.011 || gap > 0.39) continue;
      shade[j] += cosine * (1 - gap / 0.39) ** 2;
    }
  }
  // Diffuse the samples across connected triangles only. Avoid filtering
  // a contact shadow onto the front face of the other pillow.
  const next = new Float32Array(count),
    weights = new Float32Array(count);
  for (let i = 0; i < count; i++) shade[i] /= Math.max(1, weight[i]);
  for (const { o, start } of parts) {
    const g = o.geometry,
      ix = g.index?.array,
      n = g.attributes.position.count;
    if (ix) {
      for (let j = 0; j < ix.length; j += 3) {
        const a = ix[j] + start,
          b = ix[j + 1] + start,
          c = ix[j + 2] + start;
        next[a] += shade[b] + shade[c];
        next[b] += shade[c] + shade[a];
        next[c] += shade[a] + shade[b];
        weights[a] += 2;
        weights[b] += 2;
        weights[c] += 2;
      }
    }
    const factors = (o.userData.clothLight = new Float32Array(n));
    for (let i = 0; i < n; i++) {
      const k = start + i,
        shadow = (next[k] + 3 * shade[k]) / (weights[k] + 3);
      factors[i] = Math.exp(-1.51 * shadow);
    }
  }
}
