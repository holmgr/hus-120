// Both crests follow the survey linework. Elevations, surface water and
// the small changes in section are estimates, all in local metres.
export const grade = -0.206;
export const channel = [-98, 105];
const west = [
  [-98, -13.35],
  [-93.67, -11.94],
  [-87.27, -11.73],
  [-63.96, -13.01],
  [-46.3, -12.5],
  [11.17, -12.7],
  [18.84, -12.81],
  [31.36, -12.95],
  [35.7, -12.48],
  [39.15, -12.56],
  [55.65, -13.41],
  [64.59, -13.58],
  [105, -13.37],
];
const east = [
  [-98, -20.92],
  [-91, -17.88],
  [-71.81, -17.8],
  [-60.14, -17.37],
  [10.75, -19.18],
  [45.52, -19.36],
  [64.99, -19.06],
  [98.75, -17.27],
  [105, -16.95],
];
const sat = (f) => Math.max(0, Math.min(1, f));
function sample(line, x) {
  for (let i = 1; i < line.length; i++) {
    const [u, a] = line[i - 1],
      [v, b] = line[i];
    if (x <= v) return a + (b - a) * sat((x - u) / (v - u));
  }
  return line.at(-1)[1];
}
export const swaleAt = (x) => [sample(west, x), sample(east, x)];
export function section(x) {
  const [a, b] = swaleAt(x),
    k = sat(Math.min(x - channel[0], channel[1] - x) * 0.116);
  const mid = (a + b) * 0.5 + 0.09 * Math.sin(x * 0.77) + 0.12 * Math.cos(x * 0.27);
  const wave = 0.052 * Math.sin(x * 1.27) + 0.026 * Math.cos(x * 3.505) + 0.013 * Math.sin(7.92 * x);
  const rise = 0.123 * Math.cos(x * 0.391) + 0.048 * Math.sin(x * 2.013);
  const original = x < -61.77 || x > 12.42 ? -0.022 : 0;
  const depths = [
    original,
    -0.093,
    -0.159,
    -0.301,
    -0.394 + wave,
    -0.657 + 0.59 * wave,
    -0.927 + wave,
    -0.95 - 0.55 * wave,
    -0.648 - wave,
    -0.402 + 0.64 * wave,
    -0.273,
    -0.022,
  ];
  const zs = [
    -5.81,
    -6.92,
    -7.41,
    (a - 7.41) / 2,
    a,
    (a + mid) * 0.5 + 0.03,
    mid + 0.446 + rise,
    mid - 0.49 - rise,
    (b + mid) * 0.5,
    b,
    (b - 22.84) * 0.5,
    -22.84,
  ];
  return {
    zs,
    ys: depths.map((depth, i) => grade + (i === 0 ? original : -0.022 + (depth + 0.022) * k)),
    mid,
  };
}
export function bankLevel(x, z) {
  const { zs, ys } = section(x);
  for (let i = 1; i < zs.length; i++)
    if (z <= zs[i - 1] && z >= zs[i]) {
      return ys[i - 1] + ((ys[i] - ys[i - 1]) * (z - zs[i - 1])) / (zs[i] - zs[i - 1]);
    }
  return grade - 0.022;
}

// The outer contour follows the plan. Section and water level are
// illustrative. Use a single rim for the cut in the ground and the bank.
export function basin(outline) {
  const water = grade - 0.379,
    rim = [],
    centre = [-74.21, 5.67];
  for (const [j, [x, z]] of outline.entries()) {
    const [X, Z] = outline[(j + 1) % outline.length],
      n = Math.ceil(Math.hypot(X - x, Z - z) / 0.404);
    for (let i = 0; i < n; i++) {
      const a = x + ((X - x) * i) / n,
        b = z + ((Z - z) * i) / n,
        dx = centre[0] - a,
        dz = centre[1] - b;
      const distance = Math.hypot(dx, dz);
      const width =
        1.38 +
        0.112 * Math.sin(2.8 * a - 0.236 * b) +
        0.137 * Math.cos(0.731 * a + 0.956 * b) +
        0.098 * Math.cos(4.5 * b);
      rim.push(
        [
          [0, 0.022],
          [0.25, 0.066],
          [0.62, 0.211],
          [0.84, 0.311],
          [1, 0.419],
          [1.22, 0.658],
        ].map(([r, h]) => [a + (dx * width * r) / distance, grade - h, b + (dz * width * r) / distance]),
      );
    }
  }
  return { rim, water, centre };
}
