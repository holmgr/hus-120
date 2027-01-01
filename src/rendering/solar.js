// City-scale reference only. The east wall normal on the north-up site
// plan is 6.3° clockwise from due east. +x points south, +z points west.
export const orientation = 6.3;
export const presetMinutes = [720, 510, 965, 1320];
const lat = 58.4,
  lon = 15.6,
  degree = Math.PI / 180;
const clock = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Stockholm',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hourCycle: 'h23',
  hour: '2-digit',
  minute: '2-digit',
});
const wrap = (v, m) => ((v % m) + m) % m;
const two = (v) => String(v).padStart(2, '0');
export const clockText = (m) => two(Math.floor(m / 60)) + ':' + two(m % 60);
export function swedishNow(now = new Date()) {
  const parts = Object.fromEntries(clock.formatToParts(now).map((t) => [t.type, t.value]));
  return { date: parts.year + '-' + parts.month + '-' + parts.day, minute: 60 * +parts.hour + +parts.minute };
}
export function isStudy(t) {
  if (
    !t ||
    typeof t !== 'object' ||
    Array.isArray(t) ||
    typeof t.date !== 'string' ||
    !/^20\d\d-\d\d-\d\d$/.test(t.date) ||
    !Number.isInteger(t.minute) ||
    t.minute < 0 ||
    t.minute >= 1440
  )
    return false;
  const stamp = Date.parse(t.date + 'T00:00:00Z');
  return Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0, 10) === t.date;
}
export const validLighting = (t) => [0, 1, 2, 3].includes(t) || isStudy(t);
const dayCache = new Map();
function localDay(date) {
  if (dayCache.has(date)) return dayCache.get(date);
  const base = Date.parse(date + 'T00:00:00Z');
  // Get the UTC offsets on each side of the Swedish clock change. Use
  // local civil time even on a phone set to another time zone.
  const begin = swedishNow(new Date(base)).minute,
    end = swedishNow(new Date(base + 12 * 3600000)).minute - 720;
  if (dayCache.size >= 24) dayCache.delete(dayCache.keys().next().value);
  const day = { date, base, begin, end };
  dayCache.set(date, day);
  return day;
}
export function localMinute(t) {
  const day = localDay(t.date);
  // A missing spring hour rolls forward. For the repeated autumn hour
  // use the first occurrence, as in compatible civil-time disambiguation.
  return day.end > day.begin && t.minute >= 120 && t.minute < 180
    ? { date: t.date, minute: t.minute + 60 }
    : t;
}
// US Naval Observatory, Computing Approximate Solar Coordinates
// https://aa.usno.navy.mil/faq/sun_approx . Rotate equatorial coordinates
// into the local horizontal frame, then into the drawing's axes.
export function solarPosition(time) {
  const { date, minute } = localMinute(time),
    day = localDay(date);
  const offset = minute < 180 ? day.begin : day.end,
    utc = minute - offset;
  const days = (day.base - 946728000000) / 86400000 + utc / 1440;
  const m = degree * (357.529 + 0.98560028 * days);
  const q = wrap(280.459 + 0.98564736 * days, 360);
  const lambda = degree * (q + 1.915 * Math.sin(m) + 0.02 * Math.sin(2 * m));
  const tilt = degree * (23.439 - 0.00000036 * days);
  const asc = Math.atan2(Math.cos(tilt) * Math.sin(lambda), Math.cos(lambda)) / degree;
  const correction = 4 * (wrap(q - asc + 180, 360) - 180);
  const dec = Math.asin(Math.sin(tilt) * Math.sin(lambda)),
    phi = degree * lat;
  const hour = degree * ((utc + correction) / 4 + lon - 180);
  const up = Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(hour);
  const east = -Math.cos(dec) * Math.sin(hour);
  const north = Math.cos(phi) * Math.sin(dec) - Math.sin(phi) * Math.cos(dec) * Math.cos(hour);
  const elevation = Math.asin(up) / degree,
    bearing = wrap(Math.atan2(east, north) / degree, 360);
  const az = (bearing - orientation) * degree;
  const horizontal = Math.hypot(north, east);
  const pos = [-Math.cos(az) * horizontal, up, -Math.sin(az) * horizontal];
  return {
    elevation,
    bearing,
    pos,
    minute,
    offset,
    hour: hour / degree,
    cardinal: ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(bearing / 45) % 8],
  };
}
export function daylightHours(date) {
  const day = localDay(date);
  if (day.events) return day.events;
  const position = (minute) => solarPosition({ date, minute });
  const crossing = (lo, hi, after) => {
    for (let i = 0; i < 16; i++) {
      const m = (lo + hi) / 2;
      if (after(position(m))) hi = m;
      else lo = m;
    }
    return Math.round((lo + hi) / 2);
  };
  // Conventional flat-horizon sunrise and sunset at a solar centre
  // elevation of -0.833 degrees. No forecast or terrain correction.
  const noon = crossing(610, 905, (r) => r.hour >= 0);
  const rise = crossing(0, noon, (r) => r.elevation >= -0.833);
  const set = crossing(noon, 1440, (r) => r.elevation <= -0.833);
  return (day.events = { rise, noon, set });
}
const smooth = (a, b, n) => {
  const u = Math.max(0, Math.min(1, (n - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
const lerp = (a, b, t) => a + (b - a) * t;
const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
// Illustrative planting calendar. Its phase only depends on the local
// calendar date. Scrubbing the hour cannot grow or drop any leaves.
export function gardenSeason(date) {
  const [year, month, day] = date.split('-').map(Number);
  const t = month + (day - 1) / new Date(Date.UTC(year, month, 0)).getUTCDate();
  const leaf = smooth(4.08, 5.91, t) * (1 - smooth(9.68, 11.38, t));
  const spring = smooth(3.43, 5.28, t) * (1 - smooth(5.28, 6.51, t));
  const amber = smooth(8.89, 10.38, t) * (1 - smooth(10.47, 11.56, t));
  const cold = 1 - smooth(3.35, 5.18, t) + smooth(10.27, 11.96, t);
  const litter = smooth(9.18, 10.75, t) * (1 - smooth(11.13, 12.85, t));
  const leafStage = Math.round(leaf * 6);
  const foliage = mix(mix([1, 1, 1], [1.16, 1.31, 0.91], spring), [2.52, 0.823, 0.326], amber);
  const blossom = t >= 4.87 && t < 5.96;
  const bloom = t >= 5.2 && t < 10.25,
    harvest = t >= 7.7 && t < 10.65;
  const fallen = litter > 0.12,
    carpet = litter > 0.57;
  const bare = leafStage === 0;
  return { leafStage, foliage, spring, amber, cold, bare, fallen, carpet, blossom, harvest, bloom };
}
// Geometric solar direction drives one shadow-casting light. Colour and
// intensity are an artistic clear-sky model, in linear renderer units.
export function studyLight(time) {
  const r = solarPosition(time),
    h = r.elevation;
  const dawn = smooth(-9, 0, h),
    up = smooth(-0.78, 1.3, h),
    mid = smooth(2, 20, h),
    blue = smooth(14, 36, h);
  const sky = 0.036 + 0.205 * dawn + 0.228 * up + 0.392 * mid + 0.139 * blue;
  const lights = 1.19 - 1.128 * smooth(-3.5, 13, h);
  const tint = mix(
    mix([1, 0.225, 0.075], [1, 0.689, 0.37], smooth(-1, 11, h)),
    [1, 0.887, 0.718],
    smooth(8, 31, h),
  );
  const fog = mix(
    mix([0.052, 0.085, 0.173], [1, 0.52, 0.294], dawn),
    [0.8, 0.903, 0.983],
    smooth(-0.8, 20, h),
  );
  const pair =
    h < 1 ? [3, 2, smooth(-8, 1, h)] : h < 14 ? [2, 1, smooth(1, 14, h)] : [1, 0, smooth(14, 36, h)];
  return {
    ...r,
    pair,
    sky,
    lights,
    tint,
    fog,
    ...gardenSeason(time.date),
    exp: 1.04 + 0.067 * (1 - blue),
    disk: up,
    power: up * (1.14 + 2.32 * smooth(-0.8, 7.4, h) + 0.44 * mid),
    dark: h < -0.833,
  };
}
