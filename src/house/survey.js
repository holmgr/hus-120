// User-entered distances are whole millimetres. A missing key inherits the
// drawing. A measured value equal to the drawing is still worth recording.
import {
  D,
  H,
  rect,
  round,
  walls,
  doors,
  roomRects,
  glazing,
  fixed,
  yardBlocks,
  solids,
  thresholds,
  parking,
  frontPath,
  apron,
} from './site.js';

export const jamb = 0.042;
const doorwayNames = {
  bed: 'Bedroom 1',
  study: 'Bedroom 2',
  guest: 'Bedroom 3',
  closet: 'Walk-in closet',
  wc: 'Guest WC',
  bath: 'Bathroom',
  front: 'Front door',
  terrace: 'Terrace door',
};
const ranges = {
  bed: [760, 970],
  study: [690, 880],
  guest: [690, 870],
  closet: [630, 790],
  wc: [620, 770],
  bath: [690, 900],
  front: [780, 955],
  terrace: [780, 1005],
};
const mm = (x) => Math.round(x * 1000);
const surveyFields = [
  [
    'hall',
    'Hall width',
    1295,
    1180,
    1410,
    'hall',
    'Measure from the bathroom wall to the closed wardrobe, above the skirting. The wardrobe back stays fixed.',
  ],
  [
    'bed',
    'Bedroom 1 clear width',
    3793,
    3690,
    3910,
    'bed',
    'From the headboard wall to the wardrobe fronts. The right door jamb follows the wardrobe.',
  ],
  [
    'study',
    'Bedroom 2 width',
    2401,
    2300,
    2435,
    'study',
    'Measure across the window wall. The partition moves towards or away from the entrance hall.',
  ],
  [
    'guest',
    'Bedroom 3 depth',
    2201,
    2130,
    2310,
    'guest',
    'From the window wall to the living room partition. The two rooms share this wall.',
  ],
  [
    'ceiling',
    'Ceiling height',
    mm(H),
    2550,
    2790,
    'hall',
    'Finished floor to ceiling. This adjusts the interior only. Window heads and roofline stay fixed.',
  ],
  ...Object.keys(doorwayNames).map((id) => {
    const door = doors.find((d) => d.id === id);
    return [
      id + 'Door',
      doorwayNames[id],
      mm(door.width - 2 * jamb),
      ...ranges[id],
      id === 'terrace' ? 'deck' : id,
      'Measure between the inside edges of the frame. An open leaf and handles can reduce this clearance.',
    ];
  }),
  [
    'bayWidth',
    'Parking bay width',
    mm(parking.X - parking.x),
    2800,
    3470,
    'front',
    'Across the asphalt, from the path to the hedge side. The hedge and parked car stay in place.',
  ],
  [
    'bayLength',
    'Parking bay length',
    mm(parking.Z - parking.z),
    4800,
    5500,
    'front',
    'From the street edge to the pavers. The car stays in place so you can check each end.',
  ],
];
export const measurements = surveyFields.map(([key, title, base, min, max, room, hint]) => ({
  key,
  title,
  base,
  min,
  max,
  room,
  hint,
  group: key.endsWith('Door') ? 'Door openings' : key.startsWith('bay') ? 'Driveway' : 'Rooms',
}));
export const measureByKey = Object.fromEntries(measurements.map((s) => [s.key, s]));
export function validSurvey(v) {
  return (
    v === undefined ||
    (!!v &&
      typeof v === 'object' &&
      !Array.isArray(v) &&
      Object.entries(v).every(([key, n]) => {
        if (!Object.hasOwn(measureByKey, key)) return false;
        const def = measureByKey[key];
        return Number.isInteger(n) && n >= def.min && n <= def.max;
      }))
  );
}
export const surveyKey = (c) =>
  c?.survey
    ? measurements
        .map((s) => c.survey[s.key] ?? '')
        .join('.')
        .replace(/^\.+$/, '')
    : '';
export const measurement = (c, k) => (c?.survey?.[k] ?? measureByKey[k].base) / 1000;
export const delta = (c, k) => ((c?.survey?.[k] ?? measureByKey[k].base) - measureByKey[k].base) / 1000;
const original = { walls, doors, roomRects, fixed, solids, thresholds, parking, frontPath, apron, H };
const cache = new WeakMap();

// Each design owns its geometry. A saved version and a live draft may be
// visible side by side. Neither can mutate the drawing or another version.
export function planFor(c) {
  const values = c?.survey;
  if (!values || !validSurvey(values)) return original;
  const key = surveyKey(c);
  if (!key) return original;
  const hit = cache.get(values);
  if (hit?.key === key) return hit;
  const bed = measurement(c, 'bed'),
    hall = round(2.498 + measurement(c, 'hall'));
  const sx = delta(c, 'study'),
    gz = -delta(c, 'guest');
  const rooms = {
    ...roomRects,
    study: { ...roomRects.study, X: measurement(c, 'study') },
    guest: { ...roomRects.guest, z: round(8.7 + gz) },
    living: { ...roomRects.living, Z: round(8.607 + gz) },
    hall: { ...roomRects.hall, X: hall },
  };
  const units = fixed.map((b) => (b.kind === 'wardrobe' ? { ...b, x: b.z === 0 ? bed : hall } : b));
  const runs = walls.map((b) => ({ ...b }));
  const leaves = doors.map((d) => {
    const w = measurement(c, d.id + 'Door') + 2 * jamb;
    const [a, b, t] = d.horiz ? ['x', 'X', 'z'] : ['z', 'Z', 'x'];
    const from = d.id === 'bed' ? bed - w : ['study', 'guest'].includes(d.id) ? d[a] : (d[a] + d[b] - w) / 2;
    const to = from + w;
    // Keep a half-millimetre either side of a centred odd-width opening.
    const prec = (n) => Math.round(n * 2000) / 2000;
    for (const run of runs) {
      if (run[t] !== d[t]) continue;
      if (run[b] === d[a]) run[b] = prec(from);
      if (run[a] === d[b]) run[a] = prec(to);
    }
    const o = { ...d, [a]: prec(from), [b]: prec(to), width: round(w) };
    if (d.id === 'study') {
      o.x = round(o.x + sx);
      o.X = round(o.X + sx);
    }
    if (d.id === 'guest') {
      o.z = round(o.z + gz);
      o.Z = round(o.Z + gz);
    }
    return o;
  });
  const door = (id) => leaves.find((d) => d.id === id);
  for (const a of runs) {
    if (a.x === 3.793 && (a.z === 4.564 || a.z === 7.51)) a.x = hall;
    if (a.z === 8.607) {
      a.z = round(a.z + gz);
      a.Z = round(a.Z + gz);
    }
    if (a.z === 8.725) a.z = round(a.z + gz);
    if (a.x === 2.401 && a.z === door('study').Z) {
      a.x = round(a.x + sx);
      a.X = round(a.X + sx);
    }
    if (a.Z === 7.646 && a.x === 0 && sx > 0) a.X = round(a.X + sx);
  }
  if (sx) {
    const stub = runs.find((a) => a.x === 2.401 && a.Z === door('study').z);
    stub.Z = 7.646;
    runs.push(rect(rooms.study.X, 7.646, round(rooms.study.X + 0.097), door('study').z));
  }
  const openings = leaves.map((o) =>
    o.horiz ? rect(o.x, o.z - 0.24, o.X, o.Z + 0.24) : rect(o.x - 0.24, o.z, o.X + 0.24, o.Z),
  );
  const bay = {
    ...parking,
    x: round(parking.X - measurement(c, 'bayWidth')),
    z: round(parking.Z - measurement(c, 'bayLength')),
  };
  const layout = {
    key,
    walls: runs,
    doors: leaves,
    roomRects: rooms,
    fixed: units,
    H: measurement(c, 'ceiling'),
    solids: [...runs, ...glazing, ...units, ...yardBlocks],
    thresholds: openings,
    parking: bay,
    frontPath: { ...frontPath, X: bay.x },
    apron: { ...apron, x: bay.x, Z: bay.z },
  };
  cache.set(values, layout);
  return layout;
}

// Endpoints span the clear opening or the two finished faces.
export function endpoints(c, key) {
  const plan = planFor(c),
    { parking: b, roomRects: r } = plan;
  if (key.endsWith('Door')) {
    const d = plan.doors.find((d) => d.id + 'Door' === key),
      x = (d.x + d.X) / 2,
      z = (d.z + d.Z) / 2;
    return d.horiz ? [d.x + jamb, z, d.X - jamb, z] : [x, d.z + jamb, x, d.Z - jamb];
  }
  return {
    hall: [r.hall.x, 5.62, r.hall.X, 5.62],
    bed: [0, 1.88, plan.fixed[0].x, 1.88],
    study: [0, 9.43, r.study.X, 9.43],
    guest: [6.15, r.guest.z, 6.15, D],
    bayWidth: [b.x, 14.4, b.X, 14.4],
    bayLength: [5.51, b.z, 5.51, b.Z],
  }[key];
}
