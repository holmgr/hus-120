import { tagPart } from '../viewer/pick-geometry.js';
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { paint, tex, canvas } from './materials.js';
import { PI, rad } from '../house/site.js';
export const V = (...a) => new T.Vector3(...a);
export const sign = (i) => (i === 0 ? -1 : 1);
export function group(parent, x = 0, y = 0, z = 0, a = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  g.rotation.y = rad(a);
  parent?.add(g);
  return g;
}
export function mesh(parent, geo, m, x = 0, y = 0, z = 0) {
  const mat = paint(m),
    o = new T.Mesh(geo, mat);
  o.castShadow = !mat.transparent && !mat.isMeshBasicMaterial && !mat.userData.noCast;
  o.receiveShadow = !mat.isMeshBasicMaterial;
  o.position.set(x, y, z);
  parent.add(o);
  return o;
}
const unitBox = new T.BoxGeometry();
const cache = new Map();
export function memo(k, create) {
  if (!cache.has(k)) cache.set(k, create());
  return cache.get(k);
}
// UV scales are in metres, so small and large pieces of the same timber share a grain size.
function metricUV(geo, w, h, d, period) {
  const uv = geo.attributes.uv,
    v = period[0] < 0,
    sw = Math.abs(period[0]),
    sh = period[1];
  for (let i = 0; i < uv.count; i++) {
    const side = Math.floor((i * 6) / uv.count);
    const sx = side < 2 ? d : w,
      sy = side === 2 || side === 3 ? d : h;
    let u = uv.getX(i) * sx,
      t = uv.getY(i) * sy;
    if (v) [u, t] = [t, u];
    uv.setXY(i, u / sw, t / sh);
  }
  return geo;
}
export function box(p, m, x, y, z, w, h, d, r = 0, n = 1) {
  m = paint(m);
  const t = m.userData.period;
  if (!r && !t) {
    const o = mesh(p, unitBox, m, x, y, z);
    o.scale.set(w, h, d);
    return o;
  }
  const k = [w, h, d, r, n, t].join('|');
  const g = memo(k, () => {
    const geom = r ? new RoundedBoxGeometry(w, h, d, n, r) : new T.BoxGeometry(w, h, d);
    return t ? metricUV(geom, w, h, d, t) : geom;
  });
  const o = mesh(p, g, m, x, y, z);
  if (t && m.userData.vary) {
    o.userData.grainOffset = {
      x: (x * 3.794 + z * 2.455 - y * 4.29) % 1,
      y: (y * 3.497 - x * 7.347 + z * 3.321) % 1,
    };
  }
  return o;
}
export function block(p, m, x, z, X, Z, bottom, top, r = 0) {
  return box(p, m, (x + X) / 2, (bottom + top) / 2, (z + Z) / 2, X - x, top - bottom, Z - z, r);
}
export function polygonSlab(p, m, coords, bottom, top, holes = []) {
  const points = (ring) => ring.map(([x, z]) => new T.Vector2(x, -z));
  const shape = new T.Shape(points(coords));
  shape.holes = holes.map((ring) => new T.Path(points(ring)));
  const geo = new T.ExtrudeGeometry(shape, { depth: top - bottom, bevelEnabled: false });
  geo.rotateX(-PI / 2);
  const { position, uv } = geo.attributes,
    period = paint(m).userData.period;
  if (period)
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, position.getX(i) / Math.abs(period[0]), -position.getZ(i) / period[1]);
    }
  return mesh(p, geo, m, 0, bottom, 0);
}
export function cyl(p, m, x, y, z, rt, rb, h, segments = 24) {
  const twig = (m?.name === 'bark' || m?.name === 'birch') && Math.max(rt, rb) < 0.035;
  // Face grain along a turned piece, end grain across its sawn ends.
  // Only rods and legs need this mapping. Other cylinders share a unit mesh.
  const grain = m?.userData?.vary && m.userData.period;
  if (grain) {
    const geo = memo('turned' + [rt, rb, h, segments, grain], () => {
      const geom = new T.CylinderGeometry(rt, rb, h, segments);
      const { uv, position: v, normal } = geom.attributes;
      for (let j = 0; j < v.count; j++) {
        const side = Math.abs(normal.getY(j)) < 0.97;
        const u = side ? v.getY(j) : v.getX(j),
          q = side ? uv.getX(j) * PI * (rt + rb) : v.getZ(j);
        uv.setXY(j, u / Math.abs(grain[0]), q / grain[1]);
      }
      return geom;
    });
    const o = mesh(p, geo, m, x, y, z);
    o.userData.grainOffset = {
      x: (x * 3.794 + z * 2.455 - y * 4.29) % 1,
      y: (y * 3.497 - x * 7.347 + z * 3.321) % 1,
    };
    return o;
  }
  const taper = rt === rb,
    k = (twig ? 'twig' : '') + (taper ? 'c' + segments : 'c' + [rt, rb, h, segments].join('|'));
  const geo = memo(k, () =>
    taper
      ? new T.CylinderGeometry(1, 1, 1, segments, 1, twig)
      : new T.CylinderGeometry(rt, rb, h, segments, 1, twig),
  );
  const o = mesh(p, geo, m, x, y, z);
  if (taper) o.scale.set(rt, h, rt);
  return o;
}
export function disc(p, m, x, y, z, r, h, segments = 36) {
  return cyl(p, m, x, y, z, r, r, h, segments);
}
export function ball(p, m, x, y, z, rx, ry = rx, rz = rx, n = 16) {
  const geo = memo('s' + n, () => new T.SphereGeometry(1, n, Math.max(4, (n * 0.63) | 0)));
  const o = mesh(p, geo, m, x, y, z);
  o.scale.set(rx, ry, rz);
  return o;
}
export function rod(p, m, start, end, r, r2 = r, n = 10) {
  const a = V(...start),
    b = V(...end),
    mid = a.clone().lerp(b, 0.5),
    v = b.sub(a);
  const o = cyl(p, m, mid.x, mid.y, mid.z, r2, r, v.length(), n);
  o.quaternion.setFromUnitVectors(V(0, 1, 0), v.normalize());
  return o;
}
export function ring(p, m, x, y, z, rad, tube, vert = false, n = 32) {
  const geom = memo('ring' + [rad, tube, n], () => new T.TorusGeometry(rad, tube, 6, n));
  const o = mesh(p, geom, m, x, y, z);
  o.rotation.x = vert ? 0 : PI / 2;
  return o;
}
export function curve(p, m, points, r, n = 18, t = 6, loop = false) {
  const path = new T.CatmullRomCurve3(
    points.map((q) => V(...q)),
    loop,
  );
  return mesh(p, new T.TubeGeometry(path, n, r, t, loop), m);
}
export function turn(p, m, x, y, z, profile, segments = 28) {
  const grain = paint(m).userData.period;
  const g = memo('lathe' + [profile, segments, grain], () => {
    const s = new T.LatheGeometry(
      profile.map((q) => new T.Vector2(...q)),
      segments,
    );
    if (grain) {
      const { uv, position } = s.attributes;
      const tall = profile.at(-1)[1] - profile[0][1] > Math.max(...profile.map((p) => p[0])) * 2;
      for (let i = 0; i < uv.count; i++) {
        const u = tall ? position.getY(i) : position.getX(i),
          v = tall ? uv.getX(i) * PI * 2 * profile[i % profile.length][0] : position.getZ(i);
        uv.setXY(i, u / Math.abs(grain[0]), v / grain[1]);
      }
    }
    return s;
  });
  return mesh(p, g, m, x, y, z);
}
export function plane(p, m, x, y, z, w, h, pitch = 0, a = 0) {
  m = paint(m);
  const t = m.userData.period;
  const geo = memo('f' + [w, h, t], () => {
    const g = new T.PlaneGeometry(w, h);
    if (t) {
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        let u = uv.getX(i) * w,
          v = uv.getY(i) * h;
        if (t[0] < 0) [u, v] = [v, u];
        uv.setXY(i, u / Math.abs(t[0]), v / t[1]);
      }
    }
    return g;
  });
  const o = mesh(p, geo, m, x, y, z);
  o.rotation.order = 'YXZ';
  o.rotation.x = pitch;
  o.rotation.y = rad(a);
  return o;
}
export function floor(p, m, x, z, X, Z, y = 0.002) {
  return plane(p, m, (x + X) / 2, y, (z + Z) / 2, X - x, Z - z, -PI / 2);
}
export function patch(p, m, nx, ny, pos, scale = [1, 1], reverse = false) {
  const v = [],
    uv = [],
    index = [];
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= nx; i++) {
      const u = i / nx,
        w = j / ny;
      v.push(...pos(u, w));
      uv.push(u * scale[0], w * scale[1]);
      if (i < nx && j < ny) {
        const a = i + j * (nx + 1),
          b = a + 1,
          c = a + nx + 1,
          d = c + 1;
        index.push(...(reverse ? [a, c, b, b, c, d] : [a, b, c, b, d, c]));
      }
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(v, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return mesh(p, geo, m);
}
// Contact under legs and soft furnishings. Elliptical shadow applied in the plane of the surface.
export function shade(p, x, z, w, d, y = 0.013, intensity = 0.32) {
  const m = memo(
    'shade' + intensity,
    () =>
      new T.MeshBasicMaterial({
        map: memo('shadowtext', () =>
          tex(
            canvas(128, 128, (g) => {
              const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
              for (const [s, v] of [
                [0, 1],
                [0.48, 0.78],
                [0.82, 0.2],
                [1, 0],
              ])
                gr.addColorStop(s, 'rgba(255,255,255,' + v + ')');
              g.fillStyle = gr;
              g.fillRect(0, 0, 128, 128);
            }),
            false,
          ),
        ),
        color: 0x36231b,
        transparent: true,
        opacity: intensity,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
  );
  return plane(p, m, x, y, z, w, d, -PI / 2);
}
export function seam(p, m, x, y, z, w, d, r, thickness = 0.003) {
  const path = [];
  for (let j = 0; j < 4; j++) {
    const cx = j === 0 || j === 3 ? w / 2 - r : -w / 2 + r,
      cz = j < 2 ? d / 2 - r : -d / 2 + r;
    for (let i = 0; i <= 5; i++) {
      const a = ((i / 5 + j) * PI) / 2;
      path.push([x + cx + r * Math.cos(a), y, z + cz + r * Math.sin(a)]);
    }
  }
  return curve(p, m, path, thickness, 44, 5, true);
}
export function legs(p, m, w, d, y0, y1, r = 0.023, splay = 0.03, square = false) {
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      const x = (w / 2) * a,
        z = (d / 2) * b,
        X = x + splay * a,
        Z = z + splay * b;
      if (square) box(p, m, x, (y1 + y0) / 2, z, 2 * r, y1 - y0, 2 * r, 0.003);
      else rod(p, m, [X, y0, Z], [x, y1, z], r * 0.72, r);
      if (y0 < 0.04) shade(p, X, Z, r * 5.7, r * 5.7, 0.015, 0.42);
    }
}
export function resetGeoCache() {
  // Unbatched geometries never reach the renderer. Bound the CPU-side cache
  // if many differently sized objects have been edited in one session.
  if (cache.size > 5200) for (const [k, v] of cache) if (v.isBufferGeometry) cache.delete(k);
}
const batches = new Map();
function materialFor(m, cast) {
  if (!m.isMeshStandardMaterial || m.transparent || m.userData.dynamic) return m;
  const k = [
    m.map?.uuid,
    m.bumpMap?.uuid,
    m.bumpScale,
    m.normalMap?.uuid,
    m.normalScale?.x,
    m.normalScale?.y,
    m.roughnessMap?.uuid,
    m.roughness,
    m.metalness,
    m.emissive.getHex(),
    m.emissiveIntensity,
    m.side,
    m.alphaTest,
    cast,
    m.userData.custom,
    m.userData.branch,
  ].join('|');
  if (!batches.has(k)) {
    const v = m.clone();
    v.color.setHex(0xffffff);
    v.vertexColors = true;
    batches.set(k, v);
  }
  return batches.get(k);
}
// Convert the small decorative components into a few indexed draws per material.
// Keep the original local coordinate system on each independently removable layer.
export function batch(root) {
  root.updateWorldMatrix(true, true);
  const inv = root.matrixWorld.clone().invert(),
    packs = new Map(),
    live = [],
    lights = [];
  // Detach movable subassemblies before packing the static part. A fixed
  // parent preserves the complete coordinate frame of each moving hinge.
  const movable = [];
  function findPivots(parent) {
    for (const o of parent.children) {
      // A door can carry a mirror, and a frame carries rotating wheels.
      // Let the nearest moving parent own all of its descendants.
      if (o.userData.articulated) movable.push(o);
      else if (o.children.length) findPivots(o);
    }
  }
  findPivots(root);
  for (const pivot of movable) {
    const joint = group();
    inv.clone().multiply(pivot.parent.matrixWorld).decompose(joint.position, joint.quaternion, joint.scale);
    joint.add(pivot);
    batch(pivot);
    live.push(joint);
  }
  root.traverse((o) => {
    if (o.userData.lights) {
      const relative = inv.clone().multiply(o.matrixWorld);
      for (const { at, axis, power, slot, socket } of o.userData.lights) {
        lights.push({
          at: at.clone().applyMatrix4(relative),
          axis: axis?.clone().transformDirection(relative),
          power,
          slot,
          socket,
        });
      }
    }
    if (!o.isMesh) return;
    if (o.userData.reflect) {
      const relative = inv.clone().multiply(o.matrixWorld);
      relative.decompose(o.position, o.quaternion, o.scale);
      live.push(o);
      return;
    }
    const m = materialFor(o.material, o.castShadow);
    if (!packs.has(m)) packs.set(m, { pieces: [], n: 0, ix: 0 });
    const p = packs.get(m);
    p.pieces.push(o);
    p.n += o.geometry.attributes.position.count;
    p.ix += o.geometry.index?.count || o.geometry.attributes.position.count;
  });
  root.clear();
  if (lights.length) root.userData.lights = lights;
  for (const o of live) root.add(o);
  const scratch = new T.Vector3(),
    xform = new T.Matrix4(),
    normal = new T.Matrix3();
  for (const [m, { pieces, n, ix }] of packs) {
    const g = new T.BufferGeometry(),
      pos = new Float32Array(n * 3),
      norm = new Float32Array(n * 3),
      uv = new Float32Array(n * 2);
    const ind = n > 65534 ? new Uint32Array(ix) : new Uint16Array(ix),
      tint = m.vertexColors ? new Float32Array(n * 3) : null;
    // Identical glass and shade materials still share one draw. Keep the
    // circuit on vertices so a switch only changes a uniform.
    const sockets = m.userData.custom === 'luminaire' ? new Float32Array(n) : null;
    let k = 0,
      ii = 0,
      foot = null;
    for (const o of pieces) {
      const attr = o.geometry.attributes,
        col = o.material.color,
        indices = o.geometry.index;
      xform.multiplyMatrices(inv, o.matrixWorld);
      normal.getNormalMatrix(xform);
      const count = attr.position.count;
      if (attr.foot) {
        foot ??= new Uint8Array(n);
        foot.set(attr.foot.array, k);
      } else if (o.castShadow && Math.abs(xform.elements[13]) < 0.66) {
        let owner = o;
        while (owner && owner.userData.grounded === undefined) owner = owner.parent;
        if (owner?.userData.grounded) {
          foot ??= new Uint8Array(n);
          foot.fill(1, k, k + count);
        }
      }
      if (sockets) {
        if (attr.circuit) sockets.set(attr.circuit.array, k);
        else {
          let part = o;
          while (part && part.userData.socket === undefined) part = part.parent;
          sockets.fill(part?.userData.socket ?? -1, k, k + count);
        }
      }
      tagPart(g, o, ii, ii + (indices?.count || count), k, k + count);
      if (indices) for (let i = 0; i < indices.count; i++) ind[ii++] = k + indices.array[i];
      else for (let i = 0; i < count; i++) ind[ii++] = k + i;
      for (let j = 0; j < count; j++, k++) {
        scratch
          .fromBufferAttribute(attr.position, j)
          .applyMatrix4(xform)
          .toArray(pos, k * 3);
        scratch
          .fromBufferAttribute(attr.normal, j)
          .applyNormalMatrix(normal)
          .toArray(norm, k * 3);
        if (tint) {
          const ao = o.userData.clothLight?.[j] ?? 1;
          tint[k * 3] = ao * col.r * (attr.color?.getX(j) ?? 1);
          tint[k * 3 + 1] = ao * col.g * (attr.color?.getY(j) ?? 1);
          tint[k * 3 + 2] = ao * col.b * (attr.color?.getZ(j) ?? 1);
        }
        if (attr.uv) {
          uv[k * 2] = attr.uv.getX(j) + (o.userData.grainOffset?.x || 0);
          uv[k * 2 + 1] = attr.uv.getY(j) + (o.userData.grainOffset?.y || 0);
        }
      }
    }
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.BufferAttribute(norm, 3));
    g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    if (foot) g.setAttribute('foot', new T.BufferAttribute(foot, 1));
    if (sockets) g.setAttribute('circuit', new T.BufferAttribute(sockets, 1));
    if (tint) g.setAttribute('color', new T.BufferAttribute(tint, 3));
    g.setIndex(new T.BufferAttribute(ind, 1));
    const o = mesh(root, g, m);
    o.castShadow = pieces[0].castShadow;
    o.receiveShadow = pieces[0].receiveShadow;
    o.renderOrder = m.transparent && !m.isMeshBasicMaterial ? 2 : 0;
  }
  return root;
}
export function discard(layer) {
  if (!layer) return;
  layer.traverse((o) => {
    if (o.isMesh) o.geometry.dispose();
    if (o.userData.reflect) o.material.dispose();
  });
  layer.removeFromParent();
}
