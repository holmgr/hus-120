import { rect } from './site.js';

export const outdoorDefaults = {
  deckFinish: 0,
  pergola: 0,
  coverZone: 0,
  louvres: 1,
  sunrest: 1,
  cart: 0,
  maturity: 1,
};
export const deckPalettes = [
  ['#bea990', '#c8b49b', '#d0bfa4', '#c7b099', '#c9b297', '#bfaa92', '#ceba9e'],
  ['#c5beb0', '#c8c0b4', '#b7b2a7', '#b8b2a5', '#c1bdb5', '#c6bdad', '#cbc4ba'],
  ['#ac724b', '#b17d58', '#bf8356', '#ab7752', '#b88456', '#ac754a', '#b9855c'],
  ['#7a6350', '#7e6a58', '#7b6351', '#715e4f', '#806453', '#705d4c', '#776556'],
];
// Illustrative freestanding frame. Stay clear of the terrace door swing,
// the privacy screen and the existing line of bulbs along the outside edge.
export function canopyPlan(c) {
  if (!c.pergola) return null;
  const [x, X] = c.coverZone ? [2.669, 6.321] : [0.232, 3.588],
    z = -3.099,
    Z = -0.403;
  const size = c.pergola === 1 ? 0.108 : 0.115;
  const radius = size * 0.5;
  const posts = [x, X].flatMap((a) =>
    [z, Z].map((b) => rect(a - radius, b - radius, a + radius, b + radius)),
  );
  return { x, z, X, Z, posts, size, bottom: 2.189, top: 2.354, angle: [77, 42, 0][c.louvres] };
}
export const planting = [
  { tree: 0.619, spread: 0.71, bed: 0.57, hedge: 0.61, fruit: 6, title: 'New' },
  { tree: 1, spread: 1, bed: 1, hedge: 1, fruit: 27, title: 'Settled' },
  { tree: 1.291, spread: 1.22, bed: 1.22, hedge: 1.317, fruit: 43, title: 'Mature' },
];
export const plantingAt = (c) => planting[c.maturity] || planting[1];
