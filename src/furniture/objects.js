import * as T from 'three';
import forms from '../../assets/objects/forms.json';
import succulent_color from '../../assets/objects/succulent-color.webp';
import succulent_detail from '../../assets/objects/succulent-detail.webp';
import succulent_finish from '../../assets/objects/succulent-finish.webp';
import porcelain_color from '../../assets/objects/porcelain-color.webp';
import porcelain_detail from '../../assets/objects/porcelain-detail.webp';
import porcelain_finish from '../../assets/objects/porcelain-finish.webp';
import earthen_color from '../../assets/objects/earthen-color.webp';
import earthen_detail from '../../assets/objects/earthen-detail.webp';
import earthen_finish from '../../assets/objects/earthen-finish.webp';
import pastry_color from '../../assets/objects/pastry-color.webp';
import pastry_detail from '../../assets/objects/pastry-detail.webp';
import pastry_finish from '../../assets/objects/pastry-finish.webp';
import apple_color from '../../assets/objects/apple-color.webp';
import apple_detail from '../../assets/objects/apple-detail.webp';
import apple_finish from '../../assets/objects/apple-finish.webp';
import lemon_color from '../../assets/objects/lemon-color.webp';
import lemon_detail from '../../assets/objects/lemon-detail.webp';
import lemon_finish from '../../assets/objects/lemon-finish.webp';
import lounger_color from '../../assets/objects/lounger-color.webp';
import lounger_detail from '../../assets/objects/lounger-detail.webp';
import lounger_finish from '../../assets/objects/lounger-finish.webp';
import burl_color from '../../assets/objects/burl-color.webp';
import burl_detail from '../../assets/objects/burl-detail.webp';
import burl_finish from '../../assets/objects/burl-finish.webp';
import wicker_color from '../../assets/objects/wicker-color.webp';
import wicker_detail from '../../assets/objects/wicker-detail.webp';
import wicker_finish from '../../assets/objects/wicker-finish.webp';

// Poly Haven CC0. See surfaces-LICENSE.txt for each original glTF and artist.
// Meshes have a common ground plane, local centre and scale within each model.
const sources = {
  succulent: [succulent_color, succulent_detail, succulent_finish],
  porcelain: [porcelain_color, porcelain_detail, porcelain_finish],
  earthen: [earthen_color, earthen_detail, earthen_finish],
  pastry: [pastry_color, pastry_detail, pastry_finish],
  apple: [apple_color, apple_detail, apple_finish],
  lemon: [lemon_color, lemon_detail, lemon_finish],
  lounger: [lounger_color, lounger_detail, lounger_finish],
  burl: [burl_color, burl_detail, burl_finish],
  wicker: [wicker_color, wicker_detail, wicker_finish],
};
const models = new Map();
function geometry(n, str, size, isCloth) {
  // Little-endian position & UV UNORM16, normals and baked contact UNORM8,
  // then the original 16-bit index buffer. Preserve the glTF UV seams.
  const data = Uint8Array.from(atob(str), (ch) => ch.charCodeAt(0)),
    wide = new Uint16Array(data.buffer);
  const position = new Float32Array(3 * n),
    uv = new Float32Array(2 * n);
  const normal = new Float32Array(3 * n),
    shade = new Float32Array(3 * n);
  const repeat = isCloth ? 5.8 : 1;
  for (let i = 0; i < n; i++) {
    const offset = 10 * n + 4 * i;
    for (let k = 0; k < 3; k++) {
      position[3 * i + k] = (wide[3 * i + k] / 65535 - (k === 1 ? 0 : 0.5)) * size[k];
      normal[3 * i + k] = (data[offset + k] - 128) / 127;
      shade[3 * i + k] = data[offset + 3] / 255;
    }
    uv[2 * i] = (wide[3 * n + 2 * i] * repeat) / 65535;
    uv[2 * i + 1] = (wide[3 * n + 2 * i + 1] * repeat) / 65535;
  }
  const geo = new T.BufferGeometry();
  for (const [key, a, d] of [
    ['position', position, 3],
    ['normal', normal, 3],
    ['color', shade, 3],
    ['uv', uv, 2],
  ]) {
    geo.setAttribute(key, new T.BufferAttribute(a, d));
  }
  geo.setIndex(new T.BufferAttribute(wide.subarray(7 * n), 1));
  return geo;
}
export async function decodeObjects(load) {
  await Promise.all(
    Object.entries(forms).map(async ([key, { size, pieces }]) => {
      const images = await Promise.all(sources[key].map(load));
      const [map, normalMap, roughnessMap] = images.map((image, i) => {
        const tex = new T.Texture(image);
        tex.flipY = false;
        tex.anisotropy = 6;
        tex.colorSpace = i === 0 ? T.SRGBColorSpace : T.NoColorSpace;
        tex.needsUpdate = true;
        return tex;
      });
      const m = new T.MeshStandardMaterial({
        map,
        normalMap,
        roughnessMap,
        roughness: 1,
        side: T.DoubleSide,
      });
      m.normalScale.setScalar(0.91);
      m.name = 'form-' + key;
      models.set(key, {
        size,
        parts: pieces.map(([finish, n, b]) => ({
          geo: geometry(n, b, size, finish === 'fabric'),
          material: finish === 'fabric' ? null : m,
        })),
      });
    }),
  );
}
export function objectAt(parent, key, x, y, z, height, turn = 0, fabric) {
  const { size, parts } = models.get(key);
  const g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  g.rotation.y = (turn * Math.PI) / 180;
  g.scale.setScalar(height / size[1]);
  for (const part of parts) {
    const o = new T.Mesh(part.geo, part.material || fabric);
    o.castShadow = o.receiveShadow = true;
    g.add(o);
  }
  return g;
}
export function loungeChair(g, p, fabric) {
  // Preserve the planner footprint and the +Z seat direction after resizing.
  const [w, h, d] = models.get('lounger').size;
  const seat = objectAt(g, 'lounger', 0, 0, 0, h, 0, fabric);
  seat.scale.set(p.w / w, 0.898, p.d / d);
}
