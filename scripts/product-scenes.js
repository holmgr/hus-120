// Standalone product photography for the catalogue. Bundled by products.mjs
// at development time. It does not read local storage or a visitor's design.
import * as T from 'three';
import { piece } from '../src/rendering/model.js';
import { group, batch, box, turn, disc, rod, curve, shade } from '../src/rendering/geometry.js';
import { M, makeMaterials, cloth } from '../src/rendering/materials.js';
import { slats, plant } from '../src/house/decor.js';
import { offer, products } from '../src/furniture/products.js';
import { makePiece, defaults } from '../src/planner/design.js';
import { PI } from '../src/house/site.js';

function accessory(g, sku) {
  if (sku === 'monstera') plant(g, 0, 0, 0, 0.35, 'pale', 'palm', 63);
  if (sku === 'restore') {
    const felt = cloth('#999792', true);
    for (const k of [-1, 1]) {
      box(g, felt, 0, 0.088, k * 0.128, 0.282, 0.164, 0.018, 0.009, 3);
      box(g, felt, k * 0.134, 0.087, 0, 0.014, 0.165, 0.26, 0.006, 3);
      box(g, cloth('#4f4e4b'), 0, 0.133, k * 0.137, 0.095, 0.023, 0.003, 0.001);
      curve(
        g,
        felt,
        [
          [-0.064, 0.153, k * 0.139],
          [0, 0.152, k * 0.139],
          [0.064, 0.153, k * 0.139],
        ],
        0.004,
      );
    }
    box(g, felt, 0, 0.012, 0, 0.267, 0.016, 0.264, 0.006);
  }
  if (sku === 'flowerpot') {
    const finish = '#c6c7c4';
    turn(
      g,
      finish,
      0,
      0,
      0,
      [
        [0, 0],
        [0.052, 0],
        [0.053, 0.009],
        [0.048, 0.013],
        [0.007, 0.014],
        [0.006, 0.032],
        [0, 0.034],
      ],
      48,
    );
    rod(g, finish, [0, 0.02, 0], [0, 0.224, 0], 0.004);
    const dome = Array.from({ length: 17 }, (_, i) => [
      Math.cos((PI * i) / 32) * 0.08,
      0.214 + Math.sin((PI * i) / 32) * 0.08,
    ]);
    turn(g, finish, 0, 0, 0, dome, 60);
    turn(g, '#aeafac', 0, 0, 0, dome.map(([r, y]) => [r * 0.52, 0.218 - (y - 0.214) * 0.55]).reverse(), 56);
    disc(g, M.brass, 0, 0.294, 0, 0.006, 0.003);
    shade(g, 0, 0, 0.158, 0.131, 0.0001, 0.47);
  }
}
function model(sku, i) {
  const g = group(),
    item = offer(sku, i),
    config = { ...defaults, deskTop: 1, sunrest: 1, patioSetting: 0, pergola: 1, shade: 2 };
  if (item.paint) {
    slats(g, item.paint, 0, 0, 0, 1.2, 1.04, 0);
  } else if (!item.k) accessory(g, sku);
  else {
    const f = item.finishes[i];
    config.shelfFinish = i;
    if (f.weave !== undefined) {
      config.upholstery = f.colour;
      config.sofaWeave = f.weave;
    }
    const p = makePiece(
      item.k,
      'product',
      0,
      0,
      0,
      item.width != null ? [0.61, 0.81, 1.2][item.width] : item.w,
      item.d,
      item.fixed ? { sku } : {},
    );
    piece(g, p, config, g);
    g.position.y = 0;
  }
  batch(g);
  return g;
}

async function makeStudio() {
  await makeMaterials();
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 60);
  const renderer = new T.WebGLRenderer({
    antialias: true,
    alpha: false,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  renderer.setSize(960, 640);
  const sky = new T.HemisphereLight('#fff7ed', '#eeeae4', 1.68);
  const key = new T.DirectionalLight('#fff9ec', 2.08),
    rim = new T.DirectionalLight('#f0f3ff', 1.08);
  key.castShadow = true;
  key.shadow.mapSize.set(1536, 1536);
  key.shadow.bias = -0.00015;
  key.shadow.normalBias = 0.002;
  rim.position.set(1, 1.5, -1);
  scene.background = new T.Color('#f5f3ee');
  const paper = new T.Mesh(new T.PlaneGeometry(200, 200), new T.ShadowMaterial({ opacity: 0.16 }));
  paper.rotation.x = -PI / 2;
  paper.position.y = -0.002;
  paper.receiveShadow = true;
  scene.add(sky, key, rim, key.target, paper);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const canvas = document.createElement('canvas');
  canvas.width = 480;
  canvas.height = 320;
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.imageSmoothingQuality = 'high';
  window.productShot = (sku, i) => {
    const g = model(sku, i);
    scene.add(g);
    g.updateMatrixWorld(true);
    const size = new T.Box3(),
      temp = new T.Vector3(),
      product = products[sku];
    camera.position.set(
      product.paint ? 5.3 : sku === 'palDining' ? 4.4 : 3.85,
      sku === 'stoense'
        ? 8
        : product.paint
          ? 1.4
          : product.k === 'stringshelf'
            ? 1.35
            : product.shape === 'sofa'
              ? 2.78
              : 4.15,
      10,
    );
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    g.traverse((o) => {
      if (!o.isMesh || o.material.isMeshBasicMaterial) return;
      const pos = o.geometry.attributes.position,
        m = camera.matrixWorldInverse.clone().multiply(o.matrixWorld);
      for (let j = 0; j < pos.count; j++)
        size.expandByPoint(temp.fromBufferAttribute(pos, j).applyMatrix4(m));
    });
    if (size.isEmpty()) throw Error('Missing product geometry ' + sku);
    const center = size.getCenter(new T.Vector3()),
      half = 1.177 * Math.max((size.max.x - size.min.x) / 3, (size.max.y - size.min.y) / 2);
    camera.left = center.x - half * 1.5;
    camera.right = center.x + half * 1.5;
    camera.top = center.y + half;
    camera.bottom = center.y - half;
    camera.updateProjectionMatrix();
    const range = half * 2.7;
    Object.assign(key.shadow.camera, {
      left: -range,
      right: range,
      top: range,
      bottom: -range,
      near: 0.1,
      far: 23,
    });
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.normalBias = half * 0.003;
    const steps = 12;
    for (let j = 0; j < steps; j++) {
      const phi = j * 2.39996,
        r = 3.4 * Math.sqrt((j + 0.5) / steps);
      key.position.set(-4 + r * Math.sin(phi), 8, 3.8 + r * Math.cos(phi));
      renderer.render(scene, camera);
      ctx.globalAlpha = 1 / (j + 1);
      ctx.drawImage(renderer.domElement, 0, 0, 480, 320);
    }
    scene.remove(g);
    g.traverse((o) => o.geometry?.dispose());
    return canvas.toDataURL('image/webp', 0.86);
  };
}
window.ready = makeStudio();
