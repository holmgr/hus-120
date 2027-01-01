// Model metres. +x runs south along the frontage, +z west toward the street.
// Origin = where the inside faces of the party and garden walls meet.
// Coordinates measured from page 19 of the supplied brochure (28.345 pt/m).
// The cropped plan and its route search cover the house and terrace.
export const houseBox = { x: -0.15, z: -3.39, X: 8.69, Z: 11.38 };
export const W = 8.294,
  D = 10.901,
  H = 2.7;
// The same centres drive both the fixture geometry and the light field.
// Hall, kitchen and bathroom, in that order.
export const spots = [
  [3.13, 10],
  [3.13, 8.1],
  [3.13, 5.76],
  [7.09, 0.61],
  [7.09, 1.67],
  [7.09, 2.73],
  [7.09, 3.8],
  [5.45, 3.75],
  [0.56, 6.22],
  [1.93, 6.32],
  [0.56, 7.01],
];
export const PI = Math.PI,
  rad = (n) => (n * PI) / 180;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const round = (x) => Math.round(x * 1000) / 1000;
export const xy = (x, z) => ({ x, z });
export const rect = (x, z, X, Z) => ({ x, z, X, Z });
export const inside = (a, x, z, n = 0) => x >= a.x - n && z >= a.z - n && x <= a.X + n && z <= a.Z + n;
export const mid = (a) => xy((a.x + a.X) / 2, (a.z + a.Z) / 2);
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export function translate(p, dx, dz) {
  const a = rad(p.a || 0),
    s = Math.sin(a),
    c = Math.cos(a);
  return xy(p.x + dx * c + dz * s, p.z + dz * c - dx * s);
}
export function pointGap(v, b) {
  const dx = v.x - b.x,
    dz = v.z - b.z,
    r = rad(b.a),
    x = Math.cos(r),
    z = Math.sin(r);
  return Math.hypot(
    Math.max(0, Math.abs(dx * x - dz * z) - b.w / 2),
    Math.max(0, Math.abs(dx * z + dz * x) - b.d / 2),
  );
}
export const footprint = (p, w = p.w, d = p.d) => {
  const u = translate(p, w / 2, d / 2),
    v = translate(p, -w / 2, d / 2);
  const a = Math.max(Math.abs(u.x - p.x), Math.abs(v.x - p.x)),
    b = Math.max(Math.abs(u.z - p.z), Math.abs(v.z - p.z));
  return rect(round(p.x - a), round(p.z - b), round(p.x + a), round(p.z + b));
};

export const windows = [
  { at: 'east', start: 2.515, end: 3.713, room: 'bed' },
  { at: 'east', start: 4.712, end: 6.312, room: 'kitchen' },
  { at: 'south', start: 5.351, end: 6.753, room: 'living' },
  { at: 'west', start: 0.546, end: 1.744, room: 'study' },
  { at: 'west', start: 6.262, end: 7.862, room: 'guest' },
];
// Hinges and the direction in which a fully open door points, in plan coordinates.
export const doors = [
  ['front', 2.561, D, 3.548, 11.232, 1, 1],
  ['terrace', 6.592, -0.334, 7.591, 0, -1, -1],
  ['bed', 2.786, 3.099, 3.793, 3.196, -1, -1],
  ['closet', 0.474, 3.099, 1.283, 3.196, 1, -1],
  ['guest', 4.641, 8.607, 5.546, 8.7, 1, 1],
  ['study', 2.401, 7.688, 2.498, 8.598, 1, -1],
  ['wc', 2.401, 3.641, 2.498, 4.449, 1, 1],
  ['bath', 2.401, 5.995, 2.498, 6.905, -1, 1],
].map(([id, x, z, X, Z, hinge, swing]) => {
  const horiz = X - x > Z - z,
    width = Math.max(X - x, Z - z);
  return { id, x, z, X, Z, horiz, width, hinge, swing, exterior: id === 'front' || id === 'terrace' };
});
export const walls = [
  // exterior walls, split around the glazing
  [-0.157, -0.334, 0, 11.232],
  [0, -0.334, 2.515, 0],
  [3.713, -0.334, 4.712, 0],
  [6.312, -0.334, 6.592, 0],
  [7.591, -0.334, 8.624, 0],
  [W, 0, 8.624, 5.351],
  [W, 6.753, 8.624, 11.232],
  [0, D, 0.546, 11.232],
  [1.744, D, 2.561, 11.232],
  [3.548, D, 6.262, 11.232],
  [7.862, D, W, 11.232],
  // main bedroom, walk-in and guest WC
  [4.496, 0, 4.594, 3.196],
  [0, 3.099, 0.474, 3.196],
  [1.283, 3.099, 2.786, 3.196],
  [3.793, 3.099, 4.496, 3.196],
  [1.334, 3.196, 1.507, 4.987],
  [2.401, 3.196, 2.498, 3.641],
  [2.401, 4.449, 2.498, 5.995],
  // bathroom, utility and small bedrooms
  [0, 4.987, 2.401, 5.101],
  [1.507, 5.101, 1.6, 5.8],
  [0, 7.536, 2.401, 7.646],
  [2.401, 6.905, 2.498, 7.688],
  [2.401, 8.598, 2.498, D],
  [3.793, 8.607, 4.641, 8.725],
  [5.546, 8.607, W, 8.7],
  [4.496, 8.725, 4.594, D],
  // linen closet and kitchen return
  [3.793, 4.564, 4.594, 4.661],
  [4.496, 4.661, 4.594, 7.51],
  [3.793, 7.51, 4.594, 7.603],
  [7.693, 4.564, W, 4.661],
].map((a) => rect(...a));
export const glazing = windows.map(({ at, start, end }) =>
  at === 'south'
    ? rect(W, start, 8.624, end)
    : at === 'west'
      ? rect(start, D, end, 11.232)
      : rect(start, -0.334, end, 0),
);
export const fixed = [
  ['wardrobe', 3.793, 0, 4.496, 3.099],
  ['wardrobe', 3.793, 4.661, 4.496, 7.51],
  ['kitchen', 7.693, 0, W, 4.564],
  ['rack', 4.164, 10.05, 4.496, D],
  ['laundry', 0, 5.101, 1.507, 5.8],
  ['pump', 1.7, 5.101, 2.31, 5.725],
  ['basin', 1.65, 7.095, 2.25, 7.536],
  ['toilet', 0.96, 6.86, 1.35, 7.536],
  ['basin', 1.7, 3.196, 2.2, 3.646],
  ['toilet', 1.76, 4.32, 2.15, 4.987],
  ['shower', 0, 6.736, 0.8, 7.536],
  ['shelf', 0, 3.196, 0.345, 4.987],
  ['shelf', 0.345, 4.67, 1.334, 4.987],
].map(([kind, ...a]) => ({ kind, ...rect(...a) }));
// Scaled site illustration. The chamfer follows the shared car park.
// The sketch establishes the footprint. Heights and planting are illustrative.
export const shed = rect(9.92, -3.37, 11.86, 0.47);
export const plot = rect(-0.16, -5.81, 11.86, 17.21);
export const parcel = [
  [-0.16, -5.81],
  [11.86, -5.81],
  [11.86, 11.47],
  [7.82, 17.21],
  [-0.16, 17.21],
];
export const onPlot = (x, z) =>
  inside(plot, x, z) && x <= 11.86 - (Math.max(0, z - 11.47) * 4.04) / 5.74 + 0.0001;
export const deck = rect(-0.06, -3.33, 9.92, -0.334);
export const parking = rect(3.85, 12.14, 7.1, 17.21);
// Post, slat and top rail boxes. Both the renderer and the sightline
// calculation need the same thicknesses, heights and gaps.
export const terraceScreen = [
  ...Array.from({ length: 3 }, (_, i) => [-0.016, 0.826, -0.37 - 1.45 * i, 0.098, 1.748, 0.093]),
  ...Array.from({ length: 23 }, (_, i) => [0.023, 0.014 + i * 0.075, -1.827, 0.033, 0.052, 2.966]),
  [-0.013, 1.714, -1.831, 0.151, 0.049, 3.038],
];
export const frontPath = rect(2.1, 11.232, 3.85, 17.21);
export const apron = rect(3.85, 11.232, 7.1, 12.14);
export const southHedge = [
  [7.1, 17.21],
  [7.82, 17.21],
  [11.86, 11.47],
  [11.86, 0.59],
  [11.07, 0.59],
  [11.07, 11.21],
  [7.4, 16.41],
  [7.1, 16.41],
];
export const extHedges = [
  { ...rect(-0.16, 11.232, 0.24, 16.41), zone: 'front' },
  { ...rect(-0.16, 16.41, 2.1, 17.21), zone: 'front' },
  { ...rect(-0.16, -5.81, 0.24, -3.38), zone: 'garden' },
  { ...rect(11.07, -5.81, 11.86, -3.48), zone: 'side' },
];
export const visibleHedge = (b, c) =>
  b.zone === 'front' ? !!c.hedge : b.zone !== 'side' || c.southHedge !== 2;
export const sidePath = [
  ...Array.from({ length: 17 }, (_, i) => [9.58, 0.65 + 0.635 * i]),
  [9.47, 11.41],
  [9.05, 11.89],
  [8.49, 12.15],
  [7.86, 12.15],
  [7.25, 12.01],
];
// Superb Combi 1.5 TSI mHEV. The body, axles and mirrors share one
// coordinate frame between the 3D mesh, the plan and the walkable area.
export const superb = Object.freeze({
  x: (parking.x + parking.X) / 2,
  z: (parking.z + parking.Z) / 2,
  width: 1.849,
  length: 4.902,
  height: 1.482,
  wheelbase: 2.841,
  frontTrack: 1.58,
  rearTrack: 1.566,
  frontAxle: 1.512,
  mirrorWidth: 2.09,
  mirrorZ: 0.808,
});
export function parkedFootprint(park) {
  if (!park) return [];
  const { x, z, width, length, mirrorWidth, mirrorZ } = superb;
  const mz = z + (park === 2 ? -1 : 1) * mirrorZ;
  return [
    rect(x - width / 2, z - length / 2, x + width / 2, z + length / 2),
    rect(x - mirrorWidth / 2, mz - 0.083, x + mirrorWidth / 2, mz + 0.083),
  ];
}
// Slice the angled bed in plan space for the walker and the editor. Each
// piece follows both edges, including the short return beside the driveway.
function hedgeFootprint(points) {
  const sections = [];
  const levels = [...new Set(points.map((p) => p[1]))].sort((a, b) => a - b);
  for (let i = 1; i < levels.length; i++) {
    const lo = levels[i - 1],
      hi = levels[i];
    const sides = points
      .map((a, j) => [a, points[(j + 1) % points.length]])
      .filter(([[, z], [, Z]]) => Math.max(z, Z) >= hi && Math.min(z, Z) <= lo)
      .map(
        ([[x, z], [X, Z]]) =>
          (t) =>
            x + ((X - x) * (t - z)) / (Z - z),
      );
    const steps = Math.max(1, Math.ceil(Math.max(...sides.map((x) => Math.abs(x(lo) - x(hi)))) / 0.055));
    for (let j = 0; j < steps; j++) {
      const dz = (hi - lo) / steps,
        z = lo + j * dz;
      const xs = sides.map((x) => x(z + dz / 2));
      sections.push({ ...rect(Math.min(...xs), z, Math.max(...xs), z + dz), zone: 'side' });
    }
  }
  return sections;
}
export const yardBlocks = [
  shed,
  rect(-0.16, -3.35, 0.03, -0.33),
  ...extHedges,
  ...hedgeFootprint(southHedge),
  rect(4.136, 11.23, 5.606, 11.58),
];
export const solids = [...walls, ...glazing, ...fixed, ...yardBlocks];
export const thresholds = doors.map((o) =>
  o.horiz ? rect(o.x, o.z - 0.24, o.X, o.Z + 0.24) : rect(o.x - 0.24, o.z, o.X + 0.24, o.Z),
);
export const walkBounds = rect(0.16, -5.36, 11.53, 22.26);
export const inHouse = (x, z) => x >= 0 && x <= W && z >= 0 && z <= D;
export const roomRects = {
  living: rect(4.594, 4.564, W, 8.607),
  kitchen: rect(4.594, 0, W, 4.564),
  bed: rect(0, 0, 4.496, 3.099),
  study: rect(0, 7.646, 2.401, D),
  guest: rect(4.594, 8.7, W, D),
  hall: rect(2.498, 3.196, 3.793, D),
  bath: rect(0, 5.101, 2.401, 7.536),
  wc: rect(1.507, 3.196, 2.401, 4.987),
  closet: rect(0, 3.196, 1.334, 4.987),
  deck,
  front: rect(0.24, 11.23, 7.1, 17.21),
  garden: rect(0.24, -5.81, 11.07, -3.38),
  side: rect(8.624, 0.47, 11.07, 11.23),
};
export function roomAt(x, z, areas = roomRects) {
  if (z < -0.12) return z < -3.48 ? 'garden' : 'deck';
  if (x > W + 0.1 && z < 12.36) return 'side';
  if (z > D + 0.12) return 'front';
  for (const k of ['bath', 'closet', 'wc', 'bed', 'guest', 'study'])
    if (inside(areas[k], x, z, 0.05)) return k;
  if (x > 4.53) return z > 4.31 ? 'living' : 'kitchen';
  return 'hall';
}
// Camera stations are independent of room boundaries. A doorway often offers
// a more useful view than a point in the middle of a small room.
export const rooms = {
  living: {
    name: 'Living room',
    size: '33 m² with kitchen',
    views: [
      [5.256, 3.653, 6.36, 6.72, 1.075],
      [5.22, 7.99, 7.36, 5.57, 1.12],
      [7.36, 4.16, 4.65, 6.4, 1.17],
      [5.225, 8.044, 7.23, 6.52, 0.724],
      [6.082, 5.258, 6.878, 8.314, 1.005],
    ],
  },
  kitchen: {
    name: 'Kitchen & dining',
    size: '33 m² with living room',
    views: [
      [4.82, 4.38, 6.68, 1.88, 1.19],
      [7.08, 0.22, 6.83, 3.61, 1.28],
      [5.05, 2.86, 8.11, 1.63, 1.24],
    ],
  },
  bed: {
    name: 'Main bedroom',
    size: 'Bedroom 1 · 14 m²',
    views: [
      [3.48, 2.95, 1.39, 1.22, 1],
      [3.49, 0.97, 1.21, 1.78, 1.01],
      [0.42, 0.45, 3.5, 1.75, 1.12],
    ],
  },
  study: {
    name: 'Study',
    size: 'Bedroom 2 · 8 m²',
    views: [
      [2.24, 7.98, 0.65, 9.45, 1.1],
      [1.94, 9.33, 0.52, 8.56, 1.13],
    ],
  },
  guest: {
    name: 'Guest room',
    size: 'Bedroom 3 · 8 m²',
    views: [
      [5.064, 9.529, 7.31, 9.768, 1.017],
      [5.825, 9.244, 5.245, 10.523, 1.09],
      [4.86, 10.246, 7.066, 9.46, 0.728],
    ],
  },
  hall: {
    name: 'Entrance & hall',
    size: 'West entrance',
    views: [
      [3.124, 10.72, 3.465, 6.32, 0.527],
      [3.036, 7.468, 3.608, 10.47, 0.816],
      [3.143, 7.66, 3.161, 4.65, 0.728],
      [3.229, 3.398, 3.203, 7.36, 0.536],
    ],
  },
  bath: {
    name: 'Bathroom',
    size: 'Shower & laundry · 6 m²',
    views: [
      [2.536, 6.263, 0.84, 6.663, 1.192],
      [0.26, 6.16, 1.39, 7.2, 1.19],
      [1.42, 6.92, 0.723, 5.32, 1.139],
    ],
  },
  wc: {
    name: 'Guest WC',
    size: '2 m²',
    views: [
      [2.376, 4.259, 1.896, 3.475, 1.285],
      [2.18, 3.9, 1.93, 4.87, 0.86],
    ],
  },
  closet: {
    name: 'Walk-in closet',
    size: '2 m² off main bedroom',
    views: [
      [0.86, 2.98, 0.53, 4.43, 1.26],
      [1.13, 4.42, 0.24, 3.78, 1.2],
    ],
  },
  deck: {
    name: 'Terrace',
    size: 'East · approx. 3 × 10 m',
    outside: true,
    views: [
      [8.8, -2.55, 3.16, -1.23, 0.99],
      [1.28, -2.94, 4.43, -1.37, 1.02],
      [7.04, -0.51, 4.22, -2.22, 0.91],
    ],
  },
  garden: {
    name: 'Garden',
    size: 'East lawn & slope',
    outside: true,
    views: [
      [9.18, -5.35, 4.94, -0.77, 1.3],
      [2.821, -5.16, 5.59, -0.43, 1.22],
      [5.01, -4.26, 9.79, -2.36, 1.14],
      [6.327, -3.958, 1.63, -4.57, 1.84],
    ],
  },
  side: {
    name: 'South gable',
    size: 'Approx. 2.45 m of lawn',
    outside: true,
    views: [
      [9.46, 12.04, 9.72, 4.05, 0.81],
      [9.48, 0.78, 9.95, 9.24, 0.89],
      [7.35, 19.65, 10.06, 12.49, 1.05],
    ],
  },
  front: {
    name: 'Driveway',
    size: 'West · street entrance',
    outside: true,
    views: [
      [2.14, 21.64, 4.55, 12.48, 1.55],
      [2.26, 20.87, 5.55, 14.61, 0.8],
      [2.89, 14.84, 3.72, 11.3, 1.33],
      [8.615, 20.85, 5.42, 14.52, 0.83],
      [10.683, 20.232, 4.69, 11.232, 0.89],
      [5.483, 22.17, 5.471, 11.232, 1.424],
    ],
  },
};
export const keys = Object.keys(rooms);
