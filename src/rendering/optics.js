import * as T from 'three';

const origin = new T.Vector3(),
  eye = new T.Vector3(),
  scale = new T.Vector3();
const opposite = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI);
const transform = new T.Matrix4();
// An off-axis frustum through the corners of the glass, in world metres.
// Distances cannot be taken from local space alone, as furniture may have
// been scaled. Clip just beyond the reflective surface to avoid feedback.
export function reflectionFrame(o, position, camera) {
  const spec = o.userData.reflect;
  o.matrixWorld.decompose(origin, camera.quaternion, scale);
  eye.copy(position).sub(origin).applyQuaternion(camera.quaternion.clone().invert());
  const { x, y, z } = eye;
  if (z < 0.032) return false;
  const near = z + 0.003,
    w = spec.w * scale.x,
    h = spec.h * scale.y,
    k = near / z;
  camera.position.copy(eye.set(x, y, -z).applyQuaternion(camera.quaternion)).add(origin);
  camera.quaternion.multiply(opposite);
  camera.near = near;
  camera.far = near + 162;
  camera.projectionMatrix.makePerspective(
    (x - w * 0.5) * k,
    (x + w * 0.5) * k,
    (h * 0.5 - y) * k,
    (-h * 0.5 - y) * k,
    near,
    camera.far,
  );
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  camera.updateMatrixWorld(true);
  return true;
}
// Clip in homogeneous coordinates first. Walking across a mirror's edge
// can put two corners behind the lens. Projecting before clipping would
// make its apparent area jump from a thin sliver to the whole frame.
function clipped(points, k, sign) {
  const out = [];
  let a = points.at(-1),
    d = a.w + sign * a[k];
  for (const b of points) {
    const t = b.w + sign * b[k];
    if (d >= 0 !== t >= 0) out.push(a.clone().lerp(b, d / (d - t)));
    if (t >= 0) out.push(b);
    a = b;
    d = t;
  }
  return out;
}
export function projectedArea(o, camera) {
  const { w, h } = o.userData.reflect;
  const e = o.matrixWorld.elements,
    p = camera.position;
  if ((p.x - e[12]) * e[8] + (p.y - e[13]) * e[9] + (p.z - e[14]) * e[10] <= 0) return 0;
  transform.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(o.matrixWorld);
  const corners = [
    [-0.5, -0.5],
    [0.5, -0.5],
    [0.5, 0.5],
    [-0.5, 0.5],
  ];
  let points = corners.map(([x, y]) => new T.Vector4(x * w, y * h, 0, 1).applyMatrix4(transform));
  for (const k of ['z', 'x', 'y'])
    for (const sign of [1, -1]) {
      points = clipped(points, k, sign);
      if (points.length < 3) return 0;
    }
  let a = points.at(-1),
    twice = 0;
  for (const b of points) {
    twice += (a.x * b.y - b.x * a.y) / (a.w * b.w);
    a = b;
  }
  return Math.min(1, Math.abs(twice) * 0.125);
}
export function prioritise(kind, area) {
  const weight = {
    vanity: 7,
    round: 6,
    tv: 0.77,
    appliance: 1.9,
    steel: 0.69,
    laundry: 1.31,
    shower: 0.68,
    innerPane: 1.22,
    next: 0.065,
  };
  return (weight[kind] ?? 1) * Math.sqrt(area);
}
