import { lampKey } from '../planner/lighting.js';
import { defaults } from '../planner/design.js';
import { poseKeys, proofSize } from '../viewer/frames.js';
import { surveyKey } from '../house/survey.js';

// Only values that can affect the model. Never include a budget, note,
// saved design name or camera title in the cache or its lookup key.
const controls = Object.keys(defaults);
const features = ['id', 'r', 'k', 'sku', 'x', 'z', 'a', 'w', 'd', 'ch', 'pull', 'guest', 'added'];
export function sceneSignature(d, includeLights = true) {
  return JSON.stringify([
    controls.map((k) => d.cfg[k]),
    surveyKey(d.cfg),
    includeLights ? lampKey(d.cfg) : null,
    d.pieces.map((p) => features.map((k) => p[k])),
  ]);
}
export function proofSignature(shot, mobile) {
  const time = typeof shot.time === 'object' ? [shot.time.date, shot.time.minute] : shot.time;
  return JSON.stringify([
    shot.mode,
    shot.room,
    ...poseKeys.map((k) => shot[k]),
    !!shot.reference,
    time,
    shot.weather,
    shot.grade || [0, 0],
    proofSize(shot.ratio, mobile),
  ]);
}
export function nextAngle(rows, visible, room, fresh = () => false) {
  let best,
    weight = -1;
  rows.forEach((f, i) => {
    const value = (visible.has(i) ? 2 : 0) + (room === f.room ? 1 : 0);
    if (value > weight && !fresh(f)) {
      weight = value;
      best = f;
    }
  });
  return best;
}
export function trimCache(meta, count, bytes) {
  const drop = [];
  for (const entry of [...meta].sort((a, b) => b.at - a.at)) {
    if (count <= 0 || bytes < entry.size) {
      drop.push(entry.id);
      continue;
    }
    count--;
    bytes -= entry.size;
  }
  return drop;
}

// PNGs keep contact sheets and repeat comparisons lossless. An in-memory
// fallback also covers private windows and restrictive file: origins.
const encodePNG = (canvas) => new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
const maxBytes = 36 * 1024 * 1024;
const memoryBytes = 12 * 1024 * 1024;
function limited(task, ms = 1200) {
  return new Promise((resolve) => {
    const timeout = setTimeout(() => resolve(null), ms);
    const finish = (value) => {
      clearTimeout(timeout);
      resolve(value);
    };
    task.then(finish, () => finish(null));
  });
}
function openDatabase() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('hus120-preview-images', 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore('pictures');
      req.result.createObjectStore('access', { keyPath: 'id' });
    };
    req.onblocked = req.onerror = reject;
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
  });
}
// WebKit can reject Blob writes even when IndexedDB itself is enabled.
// Store the original PNG bytes so all three render paths stay identical.
function diskPicture(db, id, save = null) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['pictures', 'access'], 'readwrite');
    const pictures = tx.objectStore('pictures'),
      index = tx.objectStore('access');
    const req = save ? pictures.put(save, id) : pictures.get(id);
    tx.onabort = tx.onerror = reject;
    tx.oncomplete = () => resolve(!save && req.result ? new Blob([req.result], { type: 'image/png' }) : null);
    req.onsuccess = () => {
      const file = save || req.result;
      if (!file) return;
      index.put({ id, at: Date.now(), size: file.byteLength });
      if (!save) return;
      const all = index.getAll();
      all.onsuccess = () => {
        for (const stale of trimCache(all.result, 54, maxBytes)) {
          pictures.delete(stale);
          index.delete(stale);
        }
      };
    };
  });
}
async function fromPNG(file, dimensions) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    if (img.naturalWidth !== dimensions.width || img.naturalHeight !== dimensions.height) return null;
    const c = document.createElement('canvas');
    c.width = dimensions.width;
    c.height = dimensions.height;
    c.getContext('2d').drawImage(img, 0, 0);
    return c;
  } finally {
    URL.revokeObjectURL(url);
  }
}
const version = 'hus120-demo-v1';
async function digest(key) {
  const data = new TextEncoder().encode(key);
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', data));
  return [...bytes].map((v) => v.toString(16).padStart(2, '0')).join('');
}
export function previewCache(namespace, memoryOnly = false) {
  const memory = new Map();
  let db,
    clock = 0;
  const connect = () => (db ??= limited(openDatabase()));
  function remember(id, file) {
    memory.set(id, { id, at: ++clock, size: file.size, file });
    for (const stale of trimCache(memory.values(), 18, memoryBytes)) memory.delete(stale);
  }
  async function get(key, size) {
    try {
      const cached = memory.get(key);
      if (cached) cached.at = ++clock;
      const store = cached || memoryOnly ? null : await connect();
      const file = cached?.file || (store ? await limited(diskPicture(store, key)) : null);
      if (!file || file.type !== 'image/png' || file.size > maxBytes) return null;
      const canvas = await fromPNG(file, size);
      if (canvas && !cached) remember(key, file);
      return canvas;
    } catch {
      return null;
    }
  }
  async function put(key, canvas) {
    try {
      const file = await encodePNG(canvas);
      if (!file || file.size > maxBytes) return;
      remember(key, file);
      const store = memoryOnly ? null : await connect();
      if (store) await limited(diskPicture(store, key, await file.arrayBuffer()));
    } catch {
      /* Caching is optional. The live preview is still usable. */
    }
  }
  async function id(scene, shot) {
    const value = [version, namespace, scene, shot].join('|');
    try {
      return await digest(value);
    } catch {
      memoryOnly = true;
      return value;
    }
  }
  return { id, get, put };
}
