// The first 16 entries also index the ceiling-light shadow atlas.
// Stable names go into designs. Temporary shader indices stay on this device.
const circuits = [
  ['entry', 'hall', 'Front door', 3000, 36],
  ['hall', 'hall', 'Hall centre', 3000, 36],
  ['passage', 'hall', 'Bedroom doors', 3000, 36],
  ['kitchen1', 'kitchen', 'Spot 1 · window', 3000, 12],
  ['kitchen2', 'kitchen', 'Spot 2 · worktop', 3000, 12],
  ['kitchen3', 'kitchen', 'Spot 3 · hob', 3000, 12],
  ['kitchen4', 'kitchen', 'Spot 4 · pantry', 3000, 12],
  ['kitchen5', 'kitchen', 'Spot 5 · dining end', 3000, 12],
  ['bath1', 'bath', 'Spot 1 · shower', 3000, 57],
  ['bath2', 'bath', 'Spot 2 · door', 3000, 57],
  ['bath3', 'bath', 'Spot 3 · laundry', 3000, 57],
  ['wardrobe', 'closet', 'Ceiling', 3000, 66],
  ['wc', 'wc', 'Ceiling', 3000, 64],
  ['bedCeiling', 'bed', 'Paper pendant', 2700],
  ['studyCeiling', 'study', 'Ceiling', 2700],
  ['guestCeiling', 'guest', 'Ceiling', 2700],
  ['pendant', 'kitchen', 'Dining pendant', 2700],
  ['reader', 'living', 'SINNERLIG', 2200],
  ['headL', 'bed', 'Left reading light', 2200],
  ['headR', 'bed', 'Right reading light', 2200],
  ['strip', 'kitchen', 'Under cabinets', 3000, 67],
  ['bathMirror', 'bath', 'Mirror lights', 3000, 63],
  ['wcMirror', 'wc', 'Mirror lights', 3000, 63],
  ['porch', 'front', 'Entrance sconce', 2700],
  ['gardenDoor', 'deck', 'Dining steps', 2700],
  ['gardenBed', 'deck', 'Bedroom side', 2700],
  ['shed', 'deck', 'Shed sconce', 2700],
  ['string', 'deck', 'String lights', 2200],
  ['candles', 'living', 'Candlelight · house', 2200],
  ['hood', 'kitchen', 'Extractor lights', 3000, 32],
].map(([id, room, name, kelvin, base = 0], slot) => ({ id, room, name, kelvin, slot, base }));
export const fixtureCount = circuits.length;
export const extraCount = 24;
export const temperatures = [2200, 2700, 3000, 4000];
const names = new Set(circuits.map((l) => l.id));
const mobile = /^(desk\.[a-zA-Z0-9_-]{1,48}\.[01]|floor\.[a-zA-Z0-9_-]{1,48})$/;
const validId = (id) => names.has(id) || mobile.test(id);
export function validLighting(controls) {
  if (controls === undefined) return true;
  if (
    !controls ||
    typeof controls !== 'object' ||
    Array.isArray(controls) ||
    Object.keys(controls).length > 128
  )
    return false;
  return Object.entries(controls).every(
    ([id, a]) =>
      validId(id) &&
      Array.isArray(a) &&
      a.length === 3 &&
      Number.isInteger(a[0]) &&
      a[0] >= 0 &&
      a[0] <= 100 &&
      temperatures.includes(a[1]) &&
      typeof a[2] === 'boolean',
  );
}
export function lampKey(c) {
  const lights = c.lighting || {};
  return JSON.stringify(
    Object.keys(lights)
      .sort()
      .map((key) => [key, ...lights[key]]),
  );
}
// Wall lamps move with the bed while its head is against the wall.
export function readingLights(p, c) {
  if (p?.id !== 'mainBed') return null;
  const direction = ((p.a % 360) + 360) % 360;
  const support = direction === 90 ? p.x : direction === 0 ? p.z : Infinity;
  if (support - p.d / 2 >= 0.17) return null;
  const onPanel = direction === (c.bedWall ? 0 : 90) && c.head < 3;
  return { x: p.w * 0.5 + 0.104, z: -support + (onPanel ? 0.039 : 0.009) };
}
export function accessoryLights(d) {
  const extra = [];
  function add(p, id, name, kelvin) {
    extra.push({ id, name, room: p.r, kelvin, piece: p.id, base: 0, slot: fixtureCount + extra.length });
  }
  for (const p of d.pieces) {
    if (p.k === 'desk' || p.k === 'pair') {
      add(p, 'desk.' + p.id + '.0', p.k === 'pair' ? 'Left desk lamp' : 'Desk lamp', 3000);
      if (p.k === 'pair') add(p, 'desk.' + p.id + '.1', 'Right desk lamp', 3000);
    }
    if (p.id !== 'lamp' && (p.k === 'floorlamp' || p.k === 'sinnerlig'))
      add(p, 'floor.' + p.id, p.k === 'floorlamp' ? 'Floor lamp' : 'SINNERLIG', 2200);
  }
  return extra.slice(0, extraCount);
}
export function units(d, includeHidden = false) {
  const main = d.pieces.find((p) => p.id === 'mainBed');
  const lamp = d.pieces.find((p) => p.id === 'lamp');
  const table = d.pieces.find((p) => p.id === 'dinner');
  const result = [];
  for (const original of circuits) {
    const l = { ...original };
    if (l.id === 'reader') {
      if (!includeHidden && !lamp) continue;
      if (lamp?.k === 'floorlamp') l.name = 'Floor lamp';
      if (lamp) l.room = lamp.r;
    }
    if (!includeHidden) {
      if (l.id === 'pendant' && (!table || d.cfg.pendant === 2)) continue;
      if (l.id === 'string' && !d.cfg.lights) continue;
      if ((l.id === 'headL' || l.id === 'headR') && !readingLights(main, d.cfg)) continue;
    }
    result.push(l);
  }
  return result.concat(accessoryLights(d));
}
export function settings(d, item, dusk) {
  const a = d.cfg.lighting?.[item.id];
  if (a) return { level: a[0], kelvin: a[1], on: a[2] && a[0] > 0, auto: false };
  const night = Math.min(1, Math.max(0, (dusk - 0.057) / 1.113));
  const level = Math.round(item.base + (100 - item.base) * night);
  return { level, kelvin: item.kelvin, on: level > 0, auto: true };
}
// Approximate linear RGB under a white-balanced indoor camera. Keep
// luminance similar when switching lamps from amber to neutral white.
export function spectrum(k) {
  if (k === 2200) return [1.29, 0.662, 0.295];
  if (k === 2700) return [1.159, 0.771, 0.465];
  if (k === 3000) return [1.103, 0.843, 0.58];
  return [0.974, 0.926, 0.832];
}
export function withLighting(d, values) {
  const cfg = { ...d.cfg };
  const pairs = units(d, true)
    .filter((l) => Object.hasOwn(values, l.id))
    .map(({ id }) => [id, values[id].slice()]);
  if (pairs.length) cfg.lighting = Object.fromEntries(pairs);
  else delete cfg.lighting;
  return { ...d, cfg };
}
export function adjustLamp(d, id, value) {
  const values = { ...d.cfg.lighting };
  if (value === null) delete values[id];
  else values[id] = value;
  return withLighting(d, values);
}
export function roomLampMode(d, room) {
  const modes = new Set();
  for (const l of units(d))
    if (l.room === room) {
      const a = d.cfg.lighting?.[l.id];
      modes.add(!a ? 'auto' : a[2] && a[0] > 0 ? 'on' : 'off');
    }
  return modes.size === 1 ? [...modes][0] : null;
}
export function lightScene(d, scene, room) {
  const a = { ...d.cfg.lighting };
  for (const l of units(d, true)) {
    if (room && room !== l.room) continue;
    const id = l.id;
    if (scene === 'auto') delete a[id];
    else if (scene === 'off' || scene === 'on') {
      const [level, k] = a[id] || [100, l.kelvin];
      a[id] = [level || 100, k, scene === 'on'];
    } else if (scene === 'cosy') {
      const warm = {
        reader: 76,
        pendant: 51,
        entry: 28,
        hall: 17,
        passage: 12,
        strip: 17,
        wardrobe: 22,
        headL: 45,
        headR: 45,
        bathMirror: 48,
        wcMirror: 43,
        porch: 65,
        gardenDoor: 31,
        gardenBed: 28,
        shed: 17,
        string: 73,
        candles: 90,
      };
      const value = warm[id] ?? (l.piece ? 51 : 0);
      a[id] = [value || 100, 2200, !!value];
    } else if (scene === 'bright') a[id] = [100, id === 'candles' ? 2200 : 3000, true];
  }
  return withLighting(d, a);
}
export function roomLighting(d, other, areas) {
  const a = { ...d.cfg.lighting };
  for (const l of units(d, true)) if (areas.includes(l.room)) delete a[l.id];
  if (other)
    for (const l of units(other, true))
      if (areas.includes(l.room) && other.cfg.lighting?.[l.id]) a[l.id] = other.cfg.lighting[l.id];
  return a;
}
export function lightingChanges(a, b, key) {
  const describe = (q) => (q ? (q[2] && q[0] ? q[0] + '% · ' + q[1] + ' K' : 'Off') : 'Auto');
  const byId = new Map([...units(a, true), ...units(b, true)].map((l) => [l.id, l]));
  const changes = [];
  for (const l of byId.values()) {
    const x = a.cfg.lighting?.[l.id],
      y = b.cfg.lighting?.[l.id];
    if (l.room !== key || String(x) === String(y)) continue;
    changes.push([l.name, describe(x) + ' → ' + describe(y)]);
  }
  return changes;
}
