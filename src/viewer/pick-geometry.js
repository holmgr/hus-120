// The studio batches meshes by material. Preserve contiguous index and
// vertex spans per editable object instead of adding a draw call per part.
export function tagPart(geometry, node, start, end, first, last) {
  while (node && !node.userData.pick) node = node.parent;
  if (!node) return;
  const key = node.userData.pick,
    parts = (geometry.userData.pickSpans ??= []);
  const prior = parts.at(-1);
  if (prior?.key === key && prior.end === start) {
    prior.end = end;
    prior.last = last;
  } else parts.push({ key, start, end, first, last });
}
export function partAt(hit) {
  if (!hit) return null;
  const spans = hit.object.geometry.userData.pickSpans;
  if (spans) {
    const at = hit.faceIndex * 3;
    return spans.find((r) => at >= r.start && at < r.end)?.key || null;
  }
  for (let o = hit.object; o; o = o.parent) if (o.userData.pick) return o.userData.pick;
  return null;
}
// A drag is a temporary view of the existing batch. Restore its exact bytes
// before committing, cancelling, switching rooms or rendering a saved view.
// The per-room layers and their mesh children share the house coordinate frame.
export function previewPiece(root, p) {
  const chunks = [];
  root.traverse((o) => {
    if (!o.isMesh) return;
    const ranges = o.geometry.userData.pickSpans?.filter((v) => v.key === 'p:' + p.id);
    if (!ranges?.length) return;
    const { position, normal } = o.geometry.attributes;
    const chunksForMesh = ranges.map(({ first, last }) => ({
      start: first * 3,
      positions: position.array.slice(first * 3, last * 3),
      normals: normal.array.slice(first * 3, last * 3),
    }));
    chunks.push({ o, culled: o.frustumCulled, position, normal, ranges: chunksForMesh });
    o.frustumCulled = false;
  });
  function upload(a, start, len) {
    a.addUpdateRange(start, len);
    a.needsUpdate = true;
  }
  function move(q, dy = 0) {
    const angle = ((q.a - p.a) * Math.PI) / 180,
      c = Math.cos(angle),
      s = Math.sin(angle);
    for (const { position, normal, ranges } of chunks)
      for (const { start, positions: v, normals: n } of ranges) {
        const x = position.array,
          u = normal.array;
        for (let i = 0; i < v.length; i += 3) {
          const j = start + i,
            X = v[i] - p.x,
            Z = v[i + 2] - p.z;
          x[j] = q.x + X * c + Z * s;
          x[j + 1] = v[i + 1] + dy;
          x[j + 2] = q.z + Z * c - X * s;
          u[j] = n[i] * c + n[i + 2] * s;
          u[j + 2] = n[i + 2] * c - n[i] * s;
        }
        upload(position, start, v.length);
        upload(normal, start, n.length);
      }
  }
  function restore() {
    for (const { o, position, normal, ranges, culled } of chunks) {
      o.frustumCulled = culled;
      for (const { start, positions, normals } of ranges) {
        position.array.set(positions, start);
        normal.array.set(normals, start);
        upload(position, start, positions.length);
        upload(normal, start, normals.length);
      }
    }
  }
  return { move, restore };
}
