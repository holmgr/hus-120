import { footprint, translate, round } from '../house/site.js';

// Metres. The made-to-order Gorillan sizes differ from the pre-made edition.
// Use the product selector's outside dimensions for both the plan and the mesh.
// Sweef only publishes the sleeping surface for the open Björnen. Its rear
// rail and 4 cm allowance are estimates. Check all dimensions before ordering.
const gor = 'https://sweef.se/p/soffor/gorillan?v=';
export const sleepers = {
  gorBaby: {
    name: 'Baby Gorillan',
    w: 2.2,
    d: 1.05,
    open: 1.5,
    arm: 0.07,
    height: 0.85,
    armH: 0.6,
    seat: 0.45,
    seatD: 0.6,
    bed: [1.4, 2.0],
    link: gor + 'GOR-3S',
  },
  gorillan: {
    name: 'Gorillan',
    w: 2.45,
    d: 1.2,
    open: 1.65,
    arm: 0.18,
    height: 0.95,
    armH: 0.62,
    seat: 0.45,
    seatD: 0.75,
    bed: [1.6, 2.1],
    link: gor + 'GOR-3',
  },
  gorXL: {
    name: 'Gorillan XL',
    w: 2.77,
    d: 1.25,
    open: 1.7,
    arm: 0.185,
    height: 0.95,
    armH: 0.62,
    seat: 0.45,
    seatD: 0.82,
    bed: [1.65, 2.4],
    link: gor + 'GOR-35',
  },
  bjornen: {
    name: 'Björnen 2.0',
    w: 2.54,
    d: 1.29,
    open: 1.74,
    arm: 0.25,
    height: 0.9,
    armH: 0.6,
    seat: 0.45,
    seatD: 0.8,
    bed: [1.7, 2.0],
    whole: true,
    link: 'https://sweef.se/p/soffor/bjornen-20-pre-made?v=BJO_M-A3AW-LCN-03',
  },
};
export const gorSizes = ['gorBaby', 'gorillan', 'gorXL'];
export const sleeperCatalog = Object.fromEntries(
  Object.entries(sleepers).map(([k, m]) => [k, [m.name, m.w, m.d, 'living']]),
);
export const isSleeper = (p) => p && Object.hasOwn(sleepers, p.k);
export const pullChoices = ['Closed', 'Left', 'Right', 'Both', 'Bed'];
export const fullChoices = ['Closed', 'Lounge', 'Bed'];
export const pullNames = (p) => (sleepers[p.k].whole ? fullChoices : pullChoices);
export const openDepth = (p) => (isSleeper(p) && p.pull ? sleepers[p.k].open : p.d);
export const madeUp = (p) => p.pull === pullNames(p).length - 1;
export const extended = (p, i) => !!p.pull && (sleepers[p.k].whole || p.pull > 2 || p.pull === i + 1);
export const sofaFields = ['sofaModel', 'gorSize', 'sofaPull', 'bjornPull'];
export const livingKind = (c) =>
  c.sofaModel === 2 ? 'bjornen' : c.sofaModel === 1 ? gorSizes[c.gorSize] : 'sofa';
export const mainPull = (c) => (c.sofaModel === 2 ? c.bjornPull : c.sofaPull);
export const optionFor = (p) =>
  p.id === 'sofa'
    ? p.k === 'bjornen'
      ? 'bjornPull'
      : 'sofaPull'
    : p.id === 'guestSofa'
      ? 'guestPull'
      : null;
export function validSleeper(p, c) {
  if (!isSleeper(p)) return p.pull === undefined && p.id !== 'guestSofa' && (p.id !== 'sofa' || !c.sofaModel);
  const m = sleepers[p.k];
  if (p.w !== m.w || p.d !== m.d || !Number.isInteger(p.pull) || p.pull < 0 || p.pull >= pullNames(p).length)
    return false;
  if (p.id === 'sofa') return p.k === livingKind(c) && p.pull === mainPull(c);
  if (p.id === 'guestSofa') return p.k === 'gorBaby' && c.guestUse === 3 && p.pull === c.guestPull;
  return true;
}
// Both parts are stored in the CLOSED reference frame. Extending one side
// never shifts the back against its wall, even after a manual rotation.
export function pullRect(p) {
  if (!isSleeper(p) || !p.pull) return null;
  const m = sleepers[p.k],
    both = extended(p, 0) && extended(p, 1);
  const w = (p.w - 2 * m.arm) / (both ? 1 : 2),
    d = m.open - p.d;
  return { x: both ? 0 : ((extended(p, 0) ? -1 : 1) * w) / 2, z: m.open / 2, w, d };
}
export function sleeperParts(p) {
  const reach = pullRect(p);
  const parts = [footprint(p)];
  if (reach) parts.push(footprint({ ...p, ...translate(p, reach.x, reach.z) }, reach.w, reach.d));
  return parts;
}
const point = (p, x, z) => {
  const at = translate(p, x, z);
  return { x: round(at.x), z: round(at.z) };
};
export function changeFrame(old, next) {
  return { ...next, ...point(old, 0, (next.d - old.d) / 2), a: old.a, edited: true };
}
// Preserve a clear space for feet. In Conversation the reading chair is on
// the far side of the table, so its home is offset towards the hallway.
export function tableSpot(sofa, coffee, layout) {
  const x =
    layout === 2
      ? 0.645
      : sofa.pull === 1 && sofa.k !== 'bjornen'
        ? 0.31
        : sofa.pull === 2 && sofa.k !== 'bjornen'
          ? -0.31
          : 0;
  const part = pullRect(sofa),
    inFront = part && Math.abs(x - part.x) < (part.w + coffee.w) / 2;
  const depth = inFront ? openDepth(sofa) : sofa.d;
  const z = depth - sofa.d / 2 + (layout === 2 ? 0.32 : 0.35) + coffee.d / 2;
  return { ...coffee, ...point(sofa, x, z), a: sofa.a };
}
// Gap to the table along the front axis, counting only the section(s) it
// actually faces. Hide the label if the owner turns it or moves it away.
export function tableGap(p, t) {
  if (!t || !p || !isSleeper(p) || Math.abs((p.a - t.a) % 180) > 0.01) return null;
  const pt = translate({ x: 0, z: 0, a: -p.a }, t.x - p.x, t.z - p.z);
  const part = pullRect(p);
  if (Math.abs(pt.x) >= (p.w + t.w) / 2) return null;
  const depth = part && Math.abs(pt.x - part.x) < (part.w + t.w) / 2 ? openDepth(p) : p.d;
  const gap = round(pt.z + p.d / 2 - depth - t.d / 2);
  return gap < 0 || gap > 2 ? null : gap;
}

export function beyondTable(p, t, media) {
  if (!media || !t || p.a % 90 !== 0 || (media.a - p.a) % 180 !== 0 || p.a !== t.a) return null;
  const rel = translate({ x: 0, z: 0, a: -p.a }, media.x - t.x, media.z - t.z);
  const gap = round(rel.z - (t.d + media.d) / 2);
  return Math.abs(rel.x) >= (t.w + media.w) / 2 || gap < 0 || gap > 3 ? null : gap;
}
