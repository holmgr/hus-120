import * as T from 'three';

// Approximate diffuse interreflection from actual scene geometry. The cell
// values are linear albedo and coverage, so a filter over a larger footprint
// sees both the shade of nearby timber and how much space it occupies.
// Place the long (Z) axis first so the full chain of mip levels is available.
const origin = [-1, -0.47, -5.875];
const size = [15, 4.5, 24];
const albedoFromMap = {
  taranto: [0.54, 0.432, 0.327],
  tile_norr: [0.612, 0.57, 0.53],
  tile_entry: [0.612, 0.57, 0.53],
  tile_mosaic: [0.58, 0.55, 0.49],
  tile_white: [0.87, 0.846, 0.783],
  tile_wall: [0.59, 0.553, 0.52],
  noir: [0.032, 0.024, 0.021],
  lawn: [0.18, 0.27, 0.078],
  bark: [0.165, 0.093, 0.047],
};
const white = [1, 1, 1],
  pore = [0.74, 0.725, 0.701];
export const reflectance = (m) => albedoFromMap[m.name] || (m.map ? pore : white);
const byte = (v) => Math.min(255, Math.round(v * 255));
function rasterize(o, context) {
  const { density, nx, ny, nz, words, touched } = context;
  const g = o.geometry,
    attributes = g.attributes;
  const p = attributes.position.array,
    col = attributes.color?.array,
    ids = g.index?.array;
  const mat = o.material,
    ref = reflectance(mat);
  const a = o.matrixWorld.elements,
    ox = (a[12] - origin[0]) * density,
    oy = (a[13] - origin[1]) * density,
    oz = (a[14] - origin[2]) * density;
  const vertices = new Float32Array(p.length);
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i],
      y = p[i + 1],
      z = p[i + 2];
    vertices[i] = ox + density * (x * a[0] + y * a[4] + z * a[8]);
    vertices[i + 1] = oy + density * (x * a[1] + y * a[5] + z * a[9]);
    vertices[i + 2] = oz + density * (x * a[2] + y * a[6] + z * a[10]);
  }
  let count = 0;
  function paint(x, y, z, colour) {
    if (x >= 0 && x < nx && y >= 0 && y < ny && z >= 0 && z < nz) {
      const offset = ((y | 0) * nx + (x | 0)) * nz + (z | 0);
      if (!words[offset]) touched[count++] = offset;
      words[offset] = colour;
    }
  }
  // Rasterize long triangles in rows parallel to their longest side. Tiny
  // triangles in textiles, hardware and leaves usually share a single cell.
  const length = ids?.length || g.attributes.position.count;
  for (let i = 0; i < length; i += 3) {
    const ia = (ids ? ids[i] : i) * 3,
      ib = (ids ? ids[i + 1] : i + 1) * 3,
      ic = (ids ? ids[i + 2] : i + 2) * 3;
    let ax = vertices[ia],
      ay = vertices[ia + 1],
      az = vertices[ia + 2];
    let bx = vertices[ib],
      by = vertices[ib + 1],
      bz = vertices[ib + 2];
    let cx = vertices[ic],
      cy = vertices[ic + 1],
      cz = vertices[ic + 2];
    const colour =
      byte((col ? col[ia] : mat.color.r) * ref[0]) |
      (byte((col ? col[ia + 1] : mat.color.g) * ref[1]) << 8) |
      (byte((col ? col[ia + 2] : mat.color.b) * ref[2]) << 16) |
      0xff000000;
    const ab = (ax - bx) ** 2 + (ay - by) ** 2 + (az - bz) ** 2,
      ac = (ax - cx) ** 2 + (ay - cy) ** 2 + (az - cz) ** 2,
      bc = (cx - bx) ** 2 + (cy - by) ** 2 + (cz - bz) ** 2;
    const long = Math.max(ab, ac, bc);
    if (long <= 0.82) {
      paint((ax + bx + cx) / 3, (ay + by + cy) / 3, (az + bz + cz) / 3, colour);
      continue;
    }
    if (long === ac) {
      const x = bx,
        y = by,
        z = bz;
      bx = cx;
      by = cy;
      bz = cz;
      cx = x;
      cy = y;
      cz = z;
    } else if (long === bc) {
      const x = ax,
        y = ay,
        z = az;
      ax = cx;
      ay = cy;
      az = cz;
      cx = x;
      cy = y;
      cz = z;
    }
    const dx = bx - ax,
      dy = by - ay,
      dz = bz - az,
      ex = cx - ax,
      ey = cy - ay,
      ez = cz - az;
    const projection = ex * dx + ey * dy + ez * dz;
    const altitude = Math.sqrt(Math.max(0, ex * ex + ey * ey + ez * ez - (projection * projection) / long));
    const rows = Math.max(1, Math.ceil(altitude * 1.52)),
      width = Math.sqrt(long) * 1.45;
    for (let j = 0; j < rows; j++) {
      const v = rows === 1 ? 0 : (j + 0.23) / rows;
      const n = Math.ceil((1 - v) * width);
      for (let k = 0; k <= n; k++) {
        const u = ((1 - v) * k) / n;
        paint(ax + u * dx + v * ex, ay + u * dy + v * ey, az + u * dz + v * ez, colour);
      }
    }
  }
  const spans = new Uint32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const slot = touched[i];
    spans[i * 2] = slot;
    spans[i * 2 + 1] = words[slot];
    words[slot] = 0;
  }
  return spans;
}

export function colourVolume(scene) {
  // Identical world-space cells for phones and desktops keep the colour
  // and shadow falloff independent of screen size.
  const density = 224 / size[2];
  const [nx, ny, nz] = size.map((n) => Math.round(n * density)),
    count = nx * ny * nz;
  const image = new Uint8Array(count * 4),
    output = new Uint32Array(image.buffer);
  const slots = { density, nx, ny, nz, words: new Uint32Array(count), touched: new Uint32Array(count) };
  const map = new T.Data3DTexture(image, nz, nx, ny);
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.generateMipmaps = true;
  map.unpackAlignment = 1;
  const uniforms = {
    roomVoxels: { value: map },
    voxelOrigin: { value: new T.Vector3(...origin) },
    gridScale: { value: new T.Vector3(...size.map((n) => 1 / n)) },
    voxelWidth: { value: 1 / density },
  };
  const cache = new WeakMap();
  let dirty = true;
  function gather(o) {
    if (!o.visible || o.userData.skipVolume || o.userData.swing) return;
    if (o.isMesh && o.castShadow && !o.material.transparent && !o.userData.reflect && !o.material.alphaTest) {
      let spans = cache.get(o);
      // Batched geometry is immutable. A furniture edit replaces only the
      // affected room's batches and leaves other cached samples reusable.
      if (!spans) {
        spans = rasterize(o, slots);
        cache.set(o, spans);
      }
      for (let i = 0; i < spans.length; i += 2) output[spans[i]] = spans[i + 1];
    }
    for (const child of o.children) gather(child);
  }
  function bake() {
    if (!dirty) return;
    scene.updateMatrixWorld();
    output.fill(0);
    gather(scene);
    map.needsUpdate = true;
    dirty = false;
  }
  return {
    uniforms,
    bake,
    invalidate() {
      dirty = true;
    },
  };
}

export const diffuseTrace = `
  uniform highp sampler3D roomVoxels;
  uniform mat4 viewToRoom;
  uniform vec3 voxelOrigin,gridScale;
  uniform float voxelWidth;

  // A cone widens as it moves away from the shaded surface. The mip level
  // represents the cone's footprint. Correct the coverage of thin surfaces
  // for the number of cells crossed at each step.
  vec4 cone(vec3 p,vec3 ray){
    vec4 colour=vec4(0.);
    float d=1.03*voxelWidth;
    for(int k=0;k<5;k++){
      vec3 uv=(p+d*ray-voxelOrigin)*gridScale;
      float inside=step(0.,min(min(uv.x,uv.y),uv.z))*(1.-step(1.,max(max(uv.x,uv.y),uv.z)));
      vec4 cell=textureLod(roomVoxels,uv.zxy,float(k)+.18);
      float cover=min(1.,cell.a*(.8*d/voxelWidth));
      float a=inside*cover*(1.-colour.a)*(1.-smoothstep(.15,2.52,d));
      colour.rgb+=a*cell.rgb/max(cell.a,.0039);
      colour.a+=a;
      d*=2.;
    }
    return colour;
  }
  vec3 roomBounce(vec3 pos,vec3 normal,float turn){
    vec3 n=mat3(viewToRoom)*normal;
    vec3 p=(viewToRoom*vec4(pos,1.)).xyz+n*(voxelWidth*.807);
    vec3 border=min(p-voxelOrigin,1./gridScale+voxelOrigin-p);
    float edge=smoothstep(.03,1.08,min(border.x,border.z))*smoothstep(-.02,.37,border.y);
    // Open sky above the eaves. Prevent the upper limit of the interior
    // volume from appearing as a band part-way along the pitched roof.
    edge*=1.-smoothstep(2.735,2.88,p.y);
    if(edge<=0.)return vec3(1.);
    vec3 ax=normalize(cross(n,abs(n.y)<.953?vec3(0.,1.,0.):vec3(1.,0.,0.)));
    vec3 tangent=(cos(turn)*ax+sin(turn)*cross(n,ax))*.799;
    vec3 bitangent=cross(n,tangent);
    vec3 lift=.601*n;
    vec4 gather=cone(p,lift+tangent)+cone(p,lift-tangent)+cone(p,lift+bitangent)+cone(p,lift-bitangent);
    gather=(gather+cone(p,n))*.20;
    vec3 pigment=gather.rgb/max(.001,gather.a);
    float brightness=dot(pigment,vec3(.2126,.7152,.0722));
    // Prevent white plaster and paper from taking on a deep orange tint
    // when nearby walnut fills most of the hemisphere.
    vec3 bounce=(pigment-brightness)*.409;
    float fall=.429-.30*brightness;
    return mix(vec3(1.),vec3(1.)+(bounce-fall)*gather.a,edge);
  }
`;
