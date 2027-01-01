import { validLighting, lampKey, withLighting, roomLighting, lightingChanges } from './lighting.js';
import { validBudget, budgetKey, borrowBudget, spending, money } from './budget.js';
import { fitsProduct, products } from '../furniture/products.js';
import { validSurvey, planFor, surveyKey, measurements, delta } from '../house/survey.js';
import { outdoorDefaults, canopyPlan } from '../house/outdoors.js';
import { smallRoom, cyclingRoom, officeRoom, rideOffice, equipment, fanAt, rideSpace } from './ride-room.js';
import {
  rooms,
  keys,
  footprint,
  rect,
  round,
  translate,
  onPlot,
  visibleHedge,
  parkedFootprint,
} from '../house/site.js';

import {
  sleepers,
  sleeperCatalog,
  isSleeper,
  pullChoices,
  fullChoices,
  livingKind,
  mainPull,
  sofaFields,
  changeFrame,
  tableSpot,
  sleeperParts,
  validSleeper,
  pullNames,
} from '../furniture/sweef.js';

export const palette = {
  linen: ['Oat linen', '#d9cfc0', 'fabric'],
  cocoa: ['Cocoa', '#695349', 'fabric'],
  moss: ['Forest', '#354f42', 'fabric'],
  rose: ['Dusty rose', '#cc9686', 'fabric'],
  mist: ['Mist grey', '#a8aba7', 'fabric'],
  snow: ['Chalk', '#f1efe6', 'fabric'],
  navy: ['Midnight', '#364554', 'fabric'],
  taupe: ['Mushroom', '#978679', 'fabric'],
  coal: ['Charcoal', '#434446', 'fabric'],
  pearl: ['Ivory', '#e8e2d5', 'fabric'],
  brick: ['Clay', '#b2694f', 'fabric'],
  ochre: ['Honey', '#cea25e', 'fabric'],
  taranto: ['Ek Taranto', '#d4c3ae', 'grain'],
  toast: ['Warm oak', '#bf9169', 'grain'],
  umber: ['Dark oak', '#886249', 'grain'],
  white: ['White', '#faf9f5', 'paint'],
  oak: ['Light oak', '#cda97a', 'slat'],
  walnut: ['Walnut', '#825336', 'slat'],
  smoke: ['Smoked oak', '#503c33', 'slat'],
  sage: ['Soft sage', '#9aa28d', 'paint'],
  clear: ['No curtains', '#e5e9e9', 'none'],
  none: ['None', '#fff', 'none'],
  blonde: ['Pale oak', '#d8bc92', 'grain'],
  dark: ['Walnut', '#82553b', 'grain'],
  pine: ['Pine', '#c8b49b', 'grain'],
  silver: ['Weathered', '#c1bdb5', 'grain'],
  honey: ['Oiled', '#b17d58', 'grain'],
  charred: ['Dark oak', '#796453', 'grain'],
  ink: ['Black ash', '#332f2c', 'grain'],
  natural: ['Natural', '#e2c89d', 'grain'],
};
const pick = (label, items, type = 'choice') => ({ label, items, type });
const sw = (label, items) => pick(label, items.split(' '), 'swatch');
const segment = (label, items) => pick(label, items, 'segment');
const toggle = (label) => pick(label, ['Off', 'On'], 'toggle');
export const groups = {
  living: {
    seating: pick('Sofa layout', ['By window', 'Across', 'Conversation'], 'diagram'),
    sofaModel: segment('Sofa model', ['Our sofa', 'Gorillan', 'Björnen 2.0']),
    gorSize: segment('Gorillan width', ['Baby 220 cm', '245 cm', 'XL 277 cm']),
    sofaPull: pick('Pull out', pullChoices, 'pull'),
    bjornPull: pick('Pull out', fullChoices, 'pull'),
    chaise: segment('Chaise', ['Left', 'Straight', 'Right']),
    upholstery: sw('Sofa fabric', 'linen mist moss cocoa rose navy'),
    sofaWeave: segment('Upholstery texture', ['Corduroy', 'Plain weave']),
    shelving: segment('Shelving', ['String', 'Bookcase', 'None']),
    shelfWidth: segment('Shelf width', ['58 cm', '78 cm', '2 × 58 cm']),
    shelfFinish: sw('Shelf finish', 'blonde dark ink white'),
    readingLight: segment('Floor lamp', ['SINNERLIG', 'Fabric', 'None']),
    tv: sw('TV wall', 'white walnut oak smoke sage'),
    rug: sw('Rug', 'taupe pearl moss brick none'),
    accents: sw('Cushions & throw', 'rose moss ochre navy'),
    livingBlind: segment('Roller blind', ['Up', 'Half', 'Down']),
    sheer: sw('Curtains', 'snow linen moss clear'),
    floorTone: sw('Oak floor · whole house', 'taranto toast umber'),
  },
  kitchen: {
    dining: pick('Dining layout', ['Round · 4', 'Long · 6', 'Bench · 4'], 'diagram'),
    table: sw('Tabletop', 'blonde dark ink'),
    chairs: sw('Dining chairs', 'ink blonde dark'),
    pendant: segment('Pendant', ['Opal', 'Paper', 'None']),
    kitchenBlind: segment('Roller blind', ['Up', 'Half', 'Down']),
    ktextile: sw('Window dressing', 'snow linen moss clear'),
    still: toggle('Flowers & kitchen herbs'),
  },
  bed: {
    bedWall: pick('Headboard position', ['Side wall', 'Garden wall'], 'diagram'),
    bedWidth: segment('Mattress width', ['160 cm', '180 cm']),
    head: sw('Headboard wall', 'walnut oak smoke white sage'),
    slatHeight: segment('Panelling', ['Full height', 'Half height']),
    bedCover: segment('Bedding', ['Sateen', 'Linen', 'Linen + throw']),
    bedlinen: sw('Bed linen', 'cocoa linen moss rose navy'),
    bedBlind: segment('Roller blind', ['Up', 'Half', 'Down']),
    drape: sw('Curtains', 'moss snow linen clear'),
    bedRug: toggle('Wool rug'),
  },
  study: {
    desks: pick('Desk layout', ['Together', 'Window', 'Separate'], 'diagram'),
    deskTop: sw('Desktop', 'dark blonde ink'),
    studyWall: sw('Desk wall', 'white walnut oak sage smoke'),
    storage: toggle('Wall shelves'),
    studyBlind: segment('Roller blind', ['Up', 'Half', 'Down']),
    officeCurtain: sw('Curtains', 'snow linen moss clear'),
  },
  guest: {
    cycleRoom: segment('Cycling room', ['Off', 'Bedroom 2', 'Bedroom 3']),
    rideLayout: segment('Zwift Ride', ['Along wall', 'Face window']),
    bikeStorage: segment('Canyon Aeroad', ['Floor stand', 'Upright rack']),
    ridePad: toggle('Handlebar iPad'),
    rideFan: toggle('Floor fan'),
    bikeOffice: segment('Office desk', ['Together', 'Window', 'Solo']),
    guestUse: pick('Room layout', ['Daybed', 'Double', 'Reading', 'Gorillan'], 'diagram'),
    guestPull: pick('Baby Gorillan', pullChoices, 'pull'),
    second: segment('Second desk', ['In study', 'In here']),
    guestPanel: sw('Feature wall', 'white oak walnut sage smoke'),
    guestLinen: sw('Textiles', 'moss linen rose cocoa navy'),
    guestBlind: segment('Roller blind', ['Up', 'Half', 'Down']),
    guestCurtain: sw('Curtains', 'snow linen moss clear'),
  },
  hall: {
    entry: pick('Hall furniture', ['Shoe bench', 'Console', 'Open']),
    hallPanel: sw('Entrance wall', 'white walnut oak smoke sage'),
    runner: sw('Runner', 'pearl taupe moss brick none'),
    mirror: toggle('Round mirror'),
  },
  bath: {
    towel: sw('Towels & bath mat', 'brick linen moss rose navy'),
    bathMat: toggle('Bath mat'),
    bathPlant: toggle('Greenery on worktop'),
    laundry: toggle('Woven laundry basket'),
  },
  wc: {
    wcTowel: sw('Hand towel', 'moss brick linen rose navy'),
    wcArt: toggle('Botanical print'),
    wcShelf: toggle('Oak shelf & greenery'),
  },
  closet: {
    closetUse: segment('Storage', ['Clothes', 'Shelves', 'Mixed']),
    closetBins: sw('Storage boxes', 'linen coal rose moss'),
  },
  deck: {
    outdoor: pick('Terrace layout', ['Both', 'Dining', 'Lounge', 'Sunbeds'], 'diagram'),
    deckFinish: sw('Deck boards', 'pine silver honey charred'),
    pergola: segment('Pergola', ['None', 'Timber', 'Graphite']),
    coverZone: segment('Position', ['By the screen', 'By the kitchen']),
    louvres: segment('Roof slats', ['Open', 'Tilted', 'Closed']),
    sunrest: segment('Sunbed backrest', ['Flat', 'Reading', 'Upright']),
    deckCloth: sw('Cushions', 'coal linen moss brick'),
    shade: segment('Parasol', ['Open', 'Closed', 'None']),
    patioSetting: segment('Terrace table', ['Clear', 'Coffee', 'Dinner']),
    cart: toggle('Serving trolley'),
    herb: toggle('Herb planters'),
    lights: toggle('Festoon lights'),
  },
  garden: {
    maturity: segment('Planting maturity', ['New', 'Settled', 'Mature']),
    growth: pick('Garden treatment', ['Meadow', 'Raised beds', 'Lawn']),
    green: segment('Planting', ['Soft pink', 'White', 'Lavender']),
    tree: toggle('Small fruit tree'),
  },
  side: {
    southHedge: segment('South hedge', ['Clipped', 'Young', 'Open', '1.8 m']),
    sideBed: segment('Border', ['Grass', 'Flowers', 'Grasses']),
    path: toggle('Stepping stones'),
  },
  front: {
    park: segment('Škoda Superb Combi', ['Away', 'Nose out', 'Nose in']),
    headlamps: segment('Car lights', ['Auto', 'On', 'Off']),
    welcome: pick('Entrance', ['Potted trees', 'Café set', 'Bench']),
    trellis: toggle('Climbing plants'),
    hedge: toggle('Front hedge'),
  },
};
export const labels = Object.assign({}, ...Object.values(groups));
export const sofaDefaults = {
  sofaModel: 0,
  gorSize: 1,
  sofaPull: 0,
  bjornPull: 0,
  sofaWeave: 0,
  guestPull: 0,
};
export const rideDefaults = {
  cycleRoom: 0,
  rideLayout: 1,
  bikeStorage: 1,
  ridePad: 1,
  rideFan: 1,
  bikeOffice: 0,
};
const textileDefaults = {
  bedCover: 0,
  livingBlind: 0,
  kitchenBlind: 0,
  bedBlind: 0,
  guestBlind: 0,
  studyBlind: 0,
};
export const legacyDefaults = {
  ...textileDefaults,
  floorTone: 0,
  ...sofaDefaults,
  ...rideDefaults,
  ...outdoorDefaults,
  shelving: 1,
  shelfWidth: 1,
  shelfFinish: 0,
  readingLight: 1,
  patioSetting: 0,
};
export const defaults = {
  ...textileDefaults,
  floorTone: 0,
  ...sofaDefaults,
  ...rideDefaults,
  ...outdoorDefaults,
  shelving: 0,
  shelfWidth: 2,
  shelfFinish: 0,
  readingLight: 0,
  seating: 0,
  chaise: 0,
  upholstery: 0,
  tv: 1,
  rug: 0,
  accents: 0,
  sheer: 0,
  dining: 0,
  table: 0,
  chairs: 0,
  pendant: 0,
  ktextile: 0,
  still: 1,
  bedWall: 0,
  bedWidth: 1,
  head: 0,
  slatHeight: 0,
  bedlinen: 0,
  drape: 0,
  bedRug: 1,
  desks: 0,
  deskTop: 0,
  studyWall: 0,
  storage: 1,
  officeCurtain: 0,
  guestUse: 0,
  second: 0,
  guestPanel: 0,
  guestLinen: 0,
  guestCurtain: 0,
  entry: 0,
  hallPanel: 0,
  runner: 1,
  mirror: 1,
  towel: 0,
  bathMat: 1,
  bathPlant: 1,
  laundry: 0,
  wcTowel: 0,
  wcArt: 1,
  wcShelf: 1,
  closetUse: 2,
  closetBins: 0,
  outdoor: 0,
  deckCloth: 0,
  shade: 0,
  patioSetting: 1,
  herb: 1,
  lights: 1,
  growth: 0,
  green: 0,
  path: 0,
  tree: 1,
  southHedge: 0,
  sideBed: 0,
  welcome: 0,
  trellis: 1,
  park: 1,
  headlamps: 0,
  hedge: 1,
};
export const presets = [
  { name: 'Our place', desc: 'The apartment pieces, with walnut and rose.', changes: {} },
  {
    name: 'Room for friends',
    desc: 'Six at dinner, a lounge facing the TV and a bigger guest bed.',
    changes: {
      seating: 1,
      chaise: 2,
      tv: 0,
      rug: 1,
      dining: 1,
      pendant: 1,
      bedWall: 1,
      head: 1,
      slatHeight: 1,
      guestUse: 1,
      desks: 1,
      outdoor: 1,
      deckCloth: 1,
      patioSetting: 2,
      welcome: 1,
      accents: 2,
    },
  },
  {
    name: 'Two studios',
    desc: 'Separate workspaces, oak slats and a garden lounge.',
    changes: {
      seating: 2,
      chaise: 1,
      tv: 2,
      rug: 1,
      upholstery: 2,
      accents: 1,
      dining: 2,
      desks: 2,
      second: 1,
      studyWall: 2,
      guestPanel: 3,
      bedWidth: 0,
      bedlinen: 2,
      head: 3,
      drape: 1,
      entry: 1,
      outdoor: 2,
      shade: 2,
      growth: 1,
      green: 2,
      welcome: 2,
      sideBed: 1,
      path: 1,
    },
  },
  {
    name: 'Ride & work',
    desc: 'Zwift Ride and Aeroad in Bedroom 3, with a shared office next door.',
    changes: { cycleRoom: 2 },
  },
];
export const swatchKey = (cfg, key) => labels[key].items[cfg[key]];
export const color = (cfg, key) => palette[swatchKey(cfg, key)][1];
export const valueName = (cfg, key) => {
  if (key === 'upholstery' && cfg.sofaModel && cfg.upholstery === 0) return 'Oat';
  if (key === 'sofaModel' && cfg.sofaModel) {
    const m = sleepers[livingKind(cfg)];
    return m.name + ' · ' + Math.round(m.w * 100) + ' cm';
  }
  return labels[key].type === 'swatch' ? palette[swatchKey(cfg, key)][0] : swatchKey(cfg, key);
};
export function showField(cfg, key) {
  if (key === 'shelfFinish' || key === 'shelfWidth') return !cfg.shelving;
  if (['bikeOffice', 'rideFan', 'ridePad', 'rideLayout', 'bikeStorage'].includes(key)) return !!cfg.cycleRoom;
  if (cfg.cycleRoom && ['guestUse', 'guestPull', 'second', 'desks', 'guestLinen'].includes(key)) return false;
  if (key === 'slatHeight') return cfg.head < 3;
  if (key === 'chaise') return !cfg.sofaModel && cfg.seating !== 2;
  if (key === 'gorSize' || key === 'sofaPull') return cfg.sofaModel === 1;
  if (key === 'bjornPull') return cfg.sofaModel === 2;
  if (key === 'sofaWeave') return !!cfg.sofaModel;
  if (key === 'guestPull') return cfg.guestUse === 3;
  if (key === 'louvres' || key === 'coverZone') return !!cfg.pergola;
  if (key === 'sunrest') return cfg.outdoor === 3;
  if (key === 'shade') return cfg.outdoor !== 2 && !cfg.pergola;
  if (key === 'patioSetting') return cfg.outdoor !== 2;
  if (key === 'green') return cfg.growth !== 2;
  return true;
}
export function info(cfg, k) {
  if (k === 'pergola' && cfg.pergola)
    return 'The frame replaces the parasol. Try Sun study to see the moving shade.';
  if (k === 'maturity') return 'Compare planting sizes in any season. These are illustrative stages.';
  if (k === 'patioSetting')
    return [
      'Keep the tabletop clear.',
      'Coffee, pastries and a small potted plant for two.',
      'A place at every chair, with linen napkins and stoneware.',
    ][cfg.patioSetting];
  if (k === 'shelfWidth') return 'Open shelves on black wire panels · 200 cm high, 30 cm deep.';
  if (k === 'readingLight' && !cfg.readingLight) return 'Woven bamboo · 127 cm high · 52 cm base.';
  if (k === 'desks' && cfg.desks === 2) return 'One desk here. The other moves to bedroom 3.';
  if (k === 'second' && cfg.second === 1) return 'The study keeps one desk. A compact desk fits here too.';
  if (k === 'bedWall' && cfg.bedWall === 1)
    return 'The headboard sits beside the garden window, as in the brochure.';
  if (k === 'seating' && cfg.seating === 2 && cfg.sofaModel === 1 && cfg.gorSize === 2)
    return 'The XL sits forward to keep the guest doorway clear.';
  if (k === 'seating' && cfg.seating === 2 && cfg.sofaModel)
    return 'The reading chair faces the sofa across the coffee table.';
  if (k === 'seating' && cfg.seating === 2)
    return 'A compact sofa and reading chair leave the south window open.';
  if (k === 'chaise') return 'Left and right as you face the sofa.';
  if (k === 'park') return '2024 mHEV · 4.90 × 1.85 m without mirrors.';
  if (k === 'headlamps' && cfg.headlamps === 0)
    return 'Auto turns the lights on while moving and in the evening.';
  return '';
}
// Width and depth describe a piece in its own local frame. Dining settings and
// workstations include the seats. Sizes are starting estimates, editable in Plan.
export const catalog = {
  ...sleeperCatalog,
  sofa: ['Sofa', 2.45, 0.94, 'living'],
  chair: ['Lounge chair', 0.78, 0.82, 'living'],
  table: ['Coffee table', 1.14, 0.58, 'living'],
  media: ['TV & console', 1.92, 0.38, 'living'],
  rug: ['Rug', 2.4, 1.8, 'living'],
  bookcase: ['Bookcase', 0.67, 0.33, 'living'],
  stringshelf: ['String-style shelves', 0.81, 0.3, 'living'],
  sinnerlig: ['SINNERLIG', 0.52, 0.52, 'living'],
  ride: ['Zwift Ride', 0.602, 1.359, 'guest'],
  aeroad: ['Canyon Aeroad', 0.45, 1.7, 'guest'],
  bikeRack: ['Aeroad · Upright rack', 0.46, 1.1, 'guest'],
  turboFan: ['Floor fan', 0.37, 0.234, 'guest'],
  floorlamp: ['Floor lamp', 0.36, 0.36, 'living'],
  plant: ['Tall plant', 0.4, 0.4, 'living'],
  sideboard: ['Sideboard', 1.12, 0.36, 'hall'],
  bench: ['Bench', 0.9, 0.34, 'hall'],
  round: ['Round table & 4', 1.93, 1.93, 'kitchen'],
  long: ['Table & 6', 1.86, 1.78, 'kitchen'],
  banquette: ['Bench dining set', 1.65, 1.72, 'kitchen'],
  bed: ['Double bed', 1.82, 2.1, 'bed'],
  single: ['Daybed', 2.05, 0.94, 'guest'],
  bedside: ['Bedside table', 0.4, 0.36, 'bed'],
  pouf: ['Pouf', 0.48, 0.48, 'study'],
  desk: ['Desk & chair', 1.35, 1.25, 'study'],
  pair: ['Double desk', 2.52, 1.24, 'study'],
  decksofa: ['Outdoor sofa', 2.38, 0.83, 'deck'],
  deckchair: ['Garden chair', 0.81, 0.78, 'deck'],
  lounger: ['Sunbed', 0.747, 2.01, 'deck'],
  trolley: ['Serving trolley', 0.86, 0.493, 'deck'],
  decktable: ['Garden table', 1.22, 0.62, 'deck'],
  alfresco: ['Outdoor dining', 2.04, 1.88, 'deck'],
  planter: ['Planter', 0.89, 0.36, 'garden'],
  bistro: ['Café set', 1.61, 0.78, 'front'],
  veg: ['Raised bed', 1.45, 0.74, 'garden'],
  pot: ['Potted tree', 0.48, 0.48, 'front'],
};
export const kindName = (p) =>
  p.sku && Object.hasOwn(products, p.sku) ? products[p.sku].name : catalog[p.k]?.[0] || 'Furniture';
export const soft = (p) => p.k === 'rug';
export function makePiece(k, id, x, z, a = 0, w = null, d = null, extra = {}) {
  const [, bw, bd, r] = catalog[k];
  return {
    id,
    k,
    x: round(x),
    z: round(z),
    a,
    w: w || bw,
    d: d || bd,
    r,
    ...(Object.hasOwn(sleepers, k) ? { pull: 0 } : {}),
    ...extra,
  };
}
// Standard furniture anchored against a measured partition follows that
// partition. Leave manually placed pieces where the user positioned them.
function align(p, c, old) {
  if (p.edited || p.added) return p;
  const dx = delta(c, 'study') - delta(old, 'study'),
    dz = delta(old, 'guest') - delta(c, 'guest');
  if (dx && p.r === 'study' && p.id === 'road') return { ...p, x: round(p.x + dx) };
  if (!dz) return p;
  const living =
    p.r === 'living' &&
    ((c.seating === 1 && p.id === 'media') ||
      (c.seating === 0 && ['books', 'lamp'].includes(p.id)) ||
      (c.seating === 2 && ['sofa', 'books'].includes(p.id)));
  const guest =
    p.r === 'guest' &&
    (['daybed', 'guestSofa', 'guestBooks'].includes(p.id) ||
      (p.id === 'mainDesk' && p.a === 0) ||
      (p.id === 'road' && (p.a === 90 || p.k === 'bikeRack')));
  return living || guest ? { ...p, z: round(p.z + dz) } : p;
}
export function withMeasurements(d, survey) {
  if (!validSurvey(survey)) throw Error('Check measurements');
  const cfg = { ...d.cfg };
  if (survey && Object.keys(survey).length) cfg.survey = { ...survey };
  else delete cfg.survey;
  return { cfg, pieces: d.pieces.map((p) => align(p, cfg, d.cfg)) };
}
export function furnishings(c, r) {
  const out = [];
  const add = (...args) => {
    const p = makePiece(...args);
    p.r = r;
    out.push(p);
    return p;
  };
  if (c.cycleRoom && smallRoom(r)) {
    if (r === cyclingRoom(c)) equipment(add, c, r);
    else rideOffice(add, c, r);
    return out.map((p) => align(p, c));
  }
  if (r === 'living') {
    const lamp = (x, z) =>
      c.readingLight !== 2 && add(c.readingLight ? 'floorlamp' : 'sinnerlig', 'lamp', x, z);
    const shelves = (x, z, a, w) => {
      if (!c.shelving) {
        const wide = c.shelfWidth === 2;
        if (wide && c.seating === 0) x = 6.36;
        if (wide && c.seating === 2) z = 7.741;
        add('stringshelf', 'books', x, z, a, [0.61, 0.81, 1.2][c.shelfWidth]);
      } else if (c.shelving === 1) add('bookcase', 'books', x, z, a, w, 0.315);
    };
    const ch = c.chaise === 0 ? -1 : c.chaise === 2 ? 1 : 0;
    if (c.seating === 0) {
      add('sofa', 'sofa', 7.635, 6.53, -90, 2.54, 0.94, { ch });
      add('media', 'media', 4.84, 6.06, 90, 1.94, 0.37);
      add('table', 'coffee', 6.3, 6.53 - ch * 0.34, -90, 1.1, 0.58);
      add('plant', 'ficus', 7.78, 4.93, 0, 0.39, 0.39);
      lamp(7.83, c.readingLight ? 8.11 : 8.222);
      shelves(6.19, 8.425, 180, 0.72);
    } else if (c.seating === 1) {
      add('sofa', 'sofa', 6.75, 5.63, 0, 2.49, 0.95, { ch });
      add('media', 'media', 6.93, 8.37, 180, 1.97, 0.36);
      add('table', 'coffee', 6.73 - ch * 0.36, 6.99, 0, 1.08, 0.54);
      add('plant', 'ficus', 8.01, 7.88, 0, 0.37, 0.37);
      lamp(5.04, 5.31);
      shelves(4.78, 6.54, 90, 0.74);
    } else {
      add('sofa', 'sofa', 6.84, 8.02, 180, 2.19, 0.94, { ch: 0 });
      add('chair', 'chair', 7.45, 5.41, -24);
      add('media', 'media', 4.83, 6.02, 90, 1.92, 0.36);
      add('table', 'coffee', 6.55, 6.72, -15, 1.09, 0.58);
      add('plant', 'ficus', 7.97, 7.12, 0, 0.39, 0.39);
      lamp(6.37, 4.91);
      shelves(4.78, 7.452, 90, 0.72);
    }
    if (c.sofaModel) {
      const k = livingKind(c),
        m = sleepers[k];
      const byId = (id) => out.find((p) => p.id === id);
      let pos = byId('sofa');
      if (c.seating === 2) {
        // XL is wider than the return between wall and guest doorway.
        // Leave the threshold clear, and keep the plant off the chaise.
        pos.x = k === 'gorXL' ? 6.83 : 6.88;
        pos.z = (k === 'gorXL' ? 8.325 : 8.49) - pos.d / 2;
        Object.assign(byId('ficus'), { x: 8.01, z: 6.286 });
      }
      const p = changeFrame(pos, makePiece(k, 'sofa', 0, 0, 0, m.w, m.d, { pull: mainPull(c) }));
      delete p.edited;
      out[out.indexOf(pos)] = p;
      const t = byId('coffee');
      Object.assign(t, tableSpot(p, t, c.seating));
    }
    if (c.rug !== 4)
      add('rug', 'loungeMat', 6.53, c.seating === 0 ? 6.48 : 6.84, c.seating === 0 ? 90 : 0, 2.72, 2.1);
  }
  if (r === 'kitchen') {
    if (c.dining === 0) add('round', 'dinner', 5.865, 1.67, 0);
    if (c.dining === 1) add('long', 'dinner', 5.84, 1.8, 90);
    if (c.dining === 2) add('banquette', 'dinner', 5.525, 1.72, 90);
  }
  if (r === 'bed') {
    const w = c.bedWidth === 1 ? 1.82 : 1.62,
      side = c.bedWall === 0;
    const b = side
      ? add('bed', 'mainBed', 1.113, 1.464, 90, w, 2.095)
      : add('bed', 'mainBed', 1.39, 1.117, 0, w, 2.1);
    for (const i of [-1, 1]) {
      const pos = translate(b, (w / 2 + 0.24) * i, -0.855);
      add('bedside', i < 0 ? 'nightL' : 'nightR', pos.x, pos.z, b.a, 0.355, 0.33);
    }
    if (c.bedRug) add('rug', 'bedMat', side ? 1.78 : 1.48, side ? 1.446 : 1.75, side ? 90 : 0, 2.62, 1.89);
    add('plant', 'bedPlant', 3.26, 0.39, 0, 0.37, 0.37);
  }
  if (r === 'study') {
    if (c.desks === 0) add('pair', 'mainDesk', 0.685, 9.25, 90, 2.54, 1.25);
    if (c.desks === 1) add('pair', 'mainDesk', 1.2, 10.155, 180, 2.18, 1.2);
    if (c.desks === 2) {
      add('desk', 'mainDesk', 0.677, 8.59, 90, 1.52, 1.25);
      add('stringshelf', 'filing', 0.209, 9.95, 90, 0.81, 0.3);
    }
    if (c.desks !== 1) add('pouf', 'pouf', 1.9, 10.46);
    else add('plant', 'officeTree', 0.36, 8.15);
  }
  if (r === 'guest') {
    if (c.guestUse === 3) {
      add('gorBaby', 'guestSofa', 7.066, 9.3, 0, null, null, { pull: c.guestPull });
      add('rug', 'guestRug', 6.94, 10.14, 0, 1.92, 1.1);
    } else if (c.guestUse === 0) {
      add('single', 'daybed', 7.063, 9.243, 0, 2.04, 0.94);
      add('rug', 'guestRug', 6.94, 10.14, 0, 1.92, 1.1);
    } else if (c.guestUse === 1) {
      add('bed', 'guestBed', 7.177, 9.72, -90, 1.4, 2.1, { guest: true });
      add('rug', 'guestRug', 6.58, 9.76, 90, 1.82, 1.42);
    } else {
      add('chair', 'reader', 7.42, 9.94, -117);
      add('stringshelf', 'guestBooks', 6.67, 8.904, 0, 1.2, 0.3);
      add('floorlamp', 'readingLamp', 7.92, 9.19);
      add('rug', 'guestRug', 6.91, 9.88, 0, 1.94, 1.47);
    }
    if (c.second === 1) add('desk', 'secondDesk', 5.29, 10.185, 180, 1.21, 1.2);
    else {
      add('sideboard', 'lowChest', 5.41, 10.674, 180, 1.15, 0.35);
      if (c.guestUse === 0) add('plant', 'smallTree', 7.942, 10.35);
    }
  }
  if (r === 'hall') {
    if (c.entry === 0) add('bench', 'hallSeat', 4.283, 9.398, -90, 1.04, 0.33);
    if (c.entry === 1) add('sideboard', 'hallChest', 4.283, 9.398, -90, 1.04, 0.33);
    if (c.runner !== 4) add('rug', 'hallMat', 3.112, 9.68, 90, 1.93, 0.77);
  }
  if (r === 'deck') {
    if (c.outdoor === 3) {
      add('lounger', 'sunbedLeft', 0.91, -1.839, 180);
      add('lounger', 'sunbedRight', 2.45, -1.839, 180);
      add('decktable', 'sunCoffee', 1.68, -1.392, 0, 0.634, 0.513);
    } else if (c.outdoor !== 1) {
      add('decksofa', 'outSeat', 1.78, -0.875, 180, 2.43, 0.83);
      add('decktable', 'outCoffee', 1.94, -2.015);
      add('deckchair', 'gardenSeat', 0.622, -2.31, 55, 0.77, 0.78);
      if (c.outdoor === 2) {
        add('deckchair', 'garden2', 3.53, -2.08, -55);
        add('decksofa', 'outSeat2', 5.21, -0.9, 180, 2.06, 0.82);
        add('bistro', 'gardenCafe', 5.33, -2.573, 0);
      }
    }
    if (c.outdoor !== 2)
      add(
        'alfresco',
        'outTable',
        c.outdoor === 1 ? 4.29 : 4.906,
        -1.966,
        0,
        c.outdoor === 1 ? 2.86 : 2.16,
        1.84,
      );
    if (c.outdoor === 1) {
      add('bench', 'gardenBench', 0.35, -1.685, 90, 1.76, 0.52);
      add('pot', 'deckTree', 1.25, -2.92);
    }
    if (c.cart) add('trolley', 'barCart', 8.321, -2.47, 0);
    if (c.herb) {
      add('planter', 'herbs', 8.418, -3.024, 0, 1.56, 0.36);
      add('planter', 'flowers', 8.63, -0.69, 0, 1.37, 0.37);
    }
  }
  if (r === 'garden' && c.growth === 1) {
    for (let i = 0; i < 3; i++) add('veg', 'veg' + i, 3.54 + i * 2.08, -4.88);
  }
  if (r === 'front') {
    if (c.welcome === 0) {
      add('pot', 'frontTree', 1.963, 11.876);
      add('pot', 'frontBay', 5.953, 11.678);
    } else if (c.welcome === 1) add('bistro', 'streetCafe', 1.196, 12.337);
    else add('bench', 'streetBench', 1.26, 11.739, 0, 1.54, 0.46);
  }
  return out.map((p) => align(p, c));
}
export function fresh(preset = 0, survey) {
  const cfg = { ...defaults, ...presets[preset].changes };
  if (survey && Object.keys(survey).length) cfg.survey = { ...survey };
  return { cfg, pieces: keys.flatMap((r) => furnishings(cfg, r)) };
}
export const layoutKeys = {
  cycleRoom: ['study', 'guest'],
  rideLayout: ['study', 'guest'],
  bikeStorage: ['study', 'guest'],
  rideFan: ['study', 'guest'],
  bikeOffice: ['study', 'guest'],
  shelving: ['living'],
  shelfWidth: ['living'],
  readingLight: ['living'],
  sofaModel: ['living'],
  gorSize: ['living'],
  sofaPull: ['living'],
  bjornPull: ['living'],
  guestPull: ['guest'],
  seating: ['living'],
  chaise: ['living'],
  rug: ['living'],
  dining: ['kitchen'],
  bedWall: ['bed'],
  bedWidth: ['bed'],
  bedRug: ['bed'],
  desks: ['study', 'guest'],
  guestUse: ['guest'],
  second: ['study', 'guest'],
  entry: ['hall'],
  runner: ['hall'],
  outdoor: ['deck'],
  cart: ['deck'],
  herb: ['deck'],
  growth: ['garden'],
  welcome: ['front'],
};
const only = {
  shelving: ['books'],
  shelfWidth: ['books'],
  readingLight: ['lamp'],
  rideLayout: ['ride', 'road', 'fan'],
  bikeStorage: ['road'],
  rideFan: ['fan'],
  rug: ['loungeMat'],
  bedRug: ['bedMat'],
  runner: ['hallMat'],
  cart: ['barCart'],
  herb: ['herbs', 'flowers'],
};
export const layoutField = {
  seating: 'living',
  dining: 'kitchen',
  bedWall: 'bed',
  desks: 'study',
  guestUse: 'guest',
  entry: 'hall',
  outdoor: 'deck',
  welcome: 'front',
  growth: 'garden',
};
export function adjusted(d, k) {
  if (k === 'bikeOffice' && d.cfg.cycleRoom) {
    const desk = d.pieces.find((p) => p.id === 'mainDesk');
    return !desk || !!desk.edited || !!desk.sku;
  }
  if (k === 'sofaModel') return !d.pieces.some((p) => p.id === 'sofa');
  if (k === 'bedWidth') {
    const p = d.pieces.find((v) => v.id === 'mainBed');
    return p && Math.abs(p.w - (d.cfg.bedWidth ? 1.82 : 1.62)) > 0.001;
  }
  if (k === 'rideLayout' && d.cfg.cycleRoom) {
    const changed = d.pieces.filter((p) => p.id === 'ride' || p.id === 'fan').some((p) => p.edited);
    if (changed) return true;
  }
  if (['shelving', 'readingLight', 'bikeStorage', 'rideLayout', 'rideFan'].includes(k)) {
    const r = k === 'shelving' || k === 'shelfWidth' || k === 'readingLight' ? 'living' : cyclingRoom(d.cfg);
    return (
      r && furnishings(d.cfg, r).some((p) => only[k].includes(p.id) && !d.pieces.some((v) => v.id === p.id))
    );
  }
  const r = layoutField[k];
  if (!r) return false;
  const furniture = d.pieces.filter((p) => p.r === r && !p.added),
    standard = furnishings(d.cfg, r);
  return (
    furniture.length !== standard.length ||
    standard.some((p) => {
      const v = furniture.find((a) => a.id === p.id);
      return (
        !v || (v.a - p.a) % 360 !== 0 || ['x', 'z', 'w', 'd', 'k', 'ch', 'pull'].some((k) => v[k] !== p[k])
      );
    })
  );
}
export function changeOption(d, k, i) {
  const cfg = { ...d.cfg, [k]: i };
  let pieces = d.pieces.slice();
  if (!cfg.cycleRoom && ['rideLayout', 'bikeStorage', 'rideFan', 'bikeOffice'].includes(k))
    return { cfg, pieces };
  if (k === 'shelfWidth' && cfg.shelving !== 0) return { cfg, pieces };
  if (k === 'rideFan' && i) {
    const rider = pieces.find((p) => p.id === 'ride');
    if (rider) {
      const fan = fanAt(makePiece, rider);
      fan.r = rider.r;
      return { cfg, pieces: pieces.filter((p) => p.id !== 'fan').concat(fan) };
    }
  }
  if (sofaFields.includes(k)) {
    if (!showField(cfg, k)) return { cfg, pieces };
    const standard = furnishings(cfg, 'living');
    const before = pieces.find((p) => p.id === 'sofa'),
      after = standard.find((p) => p.id === 'sofa');
    const sofa = before?.edited ? changeFrame(before, after) : after;
    if (!before && k === 'sofaModel') pieces = pieces.concat(sofa);
    return {
      cfg,
      pieces: pieces.map((p) => {
        if (p.id === 'sofa') return sofa;
        if (p.edited) return p;
        if (p.id === 'coffee') {
          if (!before && k !== 'sofaModel') return p;
          return isSleeper(sofa) ? tableSpot(sofa, p, cfg.seating) : standard.find((a) => a.id === 'coffee');
        }
        if (p.id === 'ficus') return standard.find((a) => a.id === 'ficus');
        return p;
      }),
    };
  }
  if (k === 'guestPull')
    return { cfg, pieces: pieces.map((p) => (p.id === 'guestSofa' ? { ...p, pull: i } : p)) };
  if (k === 'chaise' && !cfg.sofaModel) {
    const standard = furnishings(cfg, 'living');
    return {
      cfg,
      pieces: pieces.map((p) => {
        if (p.id === 'sofa') return { ...p, ch: standard.find((a) => a.id === 'sofa').ch };
        if (p.id === 'coffee' && !p.edited) return standard.find((a) => a.id === 'coffee');
        return p;
      }),
    };
  }
  if (k === 'chaise') return { cfg, pieces };
  if (k === 'bedWidth') {
    const bed = pieces.find((p) => p.id === 'mainBed');
    if (!bed) return { cfg, pieces };
    const w = i ? 1.82 : 1.62;
    return {
      cfg,
      pieces: pieces.map((p) => {
        if (p.id === 'mainBed') {
          const { sku, ...base } = p;
          return { ...base, w };
        }
        if (['nightL', 'nightR'].includes(p.id) && !p.edited) {
          const pos = translate(bed, (p.id === 'nightL' ? -1 : 1) * (w / 2 + 0.24), -0.855);
          return { ...p, x: round(pos.x), z: round(pos.z) };
        }
        return p;
      }),
    };
  }
  if (k === 'second') cfg.desks = i === 1 ? 2 : 0;
  if (k === 'desks') cfg.second = i === 2 ? 1 : 0;
  for (const r of layoutKeys[k] || []) {
    if (['rideLayout', 'bikeStorage', 'rideFan'].includes(k) && r !== cyclingRoom(cfg)) continue;
    if (k === 'bikeOffice' && r !== officeRoom(cfg)) continue;
    if (cfg.cycleRoom && ['desks', 'guestUse', 'second'].includes(k)) continue;
    let ids = only[k];
    if (k === 'desks' && r === 'guest' && d.cfg.second === cfg.second) continue;
    if ((k === 'desks' || k === 'second') && r === 'guest') ids = ['secondDesk', 'lowChest', 'smallTree'];
    if (
      (k === 'rug' && cfg.rug !== 4 && d.cfg.rug !== 4) ||
      (k === 'runner' && cfg.runner !== 4 && d.cfg.runner !== 4)
    )
      continue;
    const selected = (p) => (ids ? ids.includes(p.id) : p.r === r && !p.added);
    const chosen = furnishings(cfg, r)
      .filter(selected)
      .map((p) => {
        if (k === 'shelving' || k === 'shelfWidth' || k === 'readingLight') {
          const before = pieces.find((q) => q.id === p.id);
          if (before?.edited) return { ...p, x: before.x, z: before.z, a: before.a, edited: true };
        }
        return p;
      });
    pieces = pieces.filter((p) => !selected(p)).concat(chosen);
  }
  return { cfg, pieces };
}
export function resetRoom(d, r) {
  const cfg = withLighting(d, roomLighting(d, null, [r])).cfg;
  if (smallRoom(r) && cfg.cycleRoom) {
    const fields =
      r === cyclingRoom(cfg)
        ? ['rideLayout', 'ridePad', 'rideFan', 'bikeStorage']
        : ['bikeOffice', 'deskTop', 'storage'];
    fields.push(
      r + 'Blind',
      ...(r === 'study' ? ['studyWall', 'officeCurtain'] : ['guestPanel', 'guestCurtain']),
    );
    for (const k of fields) cfg[k] = defaults[k];
    return { cfg, pieces: d.pieces.filter((p) => p.r !== r).concat(furnishings(cfg, r)) };
  }
  for (const k of Object.keys(groups[r])) if (k !== 'floorTone') cfg[k] = defaults[k];
  let pieces = d.pieces.filter((p) => p.r !== r);
  if (r === 'study' || r === 'guest') {
    const synced = changeOption({ ...d, pieces }, 'second', 0);
    cfg.desks = 0;
    cfg.second = 0;
    pieces = synced.pieces.filter((p) => p.r !== r);
  }
  return { cfg, pieces: pieces.concat(furnishings(cfg, r)) };
}
export function shapeParts(p) {
  if (soft(p)) return [];
  if (isSleeper(p)) return sleeperParts(p);
  const parts = [footprint(p)];
  if (p.k === 'sofa' && p.ch) {
    const pt = translate(p, p.ch * p.w * 0.313, p.d * 0.835);
    parts.push(footprint({ ...p, ...pt }, p.w * 0.372, p.d * 0.68));
  }
  return parts;
}
export function staticSolids(cfg) {
  const a = planFor(cfg).solids.filter((o) => visibleHedge(o, cfg));
  a.push(...parkedFootprint(cfg.park), ...(canopyPlan(cfg)?.posts || []));
  if (cfg.sideBed) a.push(rect(10.49, 0.95, 11.07, 10.89));
  if (cfg.tree) a.push(rect(1.34, -4.85, 1.65, -4.54));
  if (cfg.growth === 0) a.push(rect(3.0, -5.36, 8.82, -4.72));
  return a;
}
const overlaps = (a, b, t = 0.003) => a.x < b.X - t && a.X > b.x + t && a.z < b.Z - t && a.Z > b.z + t;
export function conflict(p, d) {
  const current = shapeParts(p);
  const items = soft(p) ? [footprint(p)] : current;
  const fixed = staticSolids(d.cfg);
  for (const part of items) {
    if (!onPlot(part.x, part.z) || !onPlot(part.X, part.Z)) return 'Outside the design area';
    if (fixed.some((o) => overlaps(o, part))) return 'Overlaps a wall or fixed feature';
    if (!soft(p) && planFor(d.cfg).thresholds.some((o) => overlaps(o, part))) return 'Blocks a doorway';
  }
  if (!soft(p))
    for (const other of d.pieces) {
      if (other.id === p.id || soft(other)) continue;
      if (shapeParts(other).some((q) => current.some((o) => overlaps(q, o, 0.008))))
        return 'Overlaps ' + kindName(other).toLowerCase();
    }
  return '';
}
export function rideFit(p, d) {
  return conflict({ ...p, ...rideSpace }, d);
}
export function validDesign(d) {
  return (
    !!d &&
    !!d.cfg &&
    validSurvey(d.cfg.survey) &&
    validLighting(d.cfg.lighting) &&
    validBudget(d.cfg.budget) &&
    Object.keys(defaults).every(
      (k) => Number.isInteger(d.cfg[k]) && d.cfg[k] >= 0 && d.cfg[k] < labels[k].items.length,
    ) &&
    Array.isArray(d.pieces) &&
    d.pieces.length <= 180 &&
    new Set(d.pieces.map((p) => p?.id)).size === d.pieces.length &&
    d.pieces.every(
      (p) =>
        p &&
        typeof p.k === 'string' &&
        typeof p.r === 'string' &&
        Object.hasOwn(catalog, p.k) &&
        typeof p.id === 'string' &&
        /^[a-zA-Z0-9_-]{1,48}$/.test(p.id) &&
        Object.hasOwn(rooms, p.r) &&
        fitsProduct(p) &&
        validSleeper(p, d.cfg) &&
        (p.ch === undefined || [-1, 0, 1].includes(p.ch)) &&
        [p.x, p.z, p.a, p.w, p.d].every(Number.isFinite) &&
        Math.abs(p.a) < 4000 &&
        p.w > 0.05 &&
        p.w < 9 &&
        p.d > 0.05 &&
        p.d < 9 &&
        Math.abs(p.x) < 30 &&
        Math.abs(p.z) < 30,
    )
  );
}

// Designs can lend individual rooms to one another. Keep both work rooms
// together because assigning the second desk changes both floor plans.
export function roomSet(key) {
  return key === 'study' || key === 'guest' ? ['study', 'guest'] : [key];
}
export function roomVersion(base, other, key) {
  const areas = roomSet(key),
    cfg = { ...base.cfg };
  for (const area of areas)
    for (const property of Object.keys(groups[area]))
      if (property !== 'floorTone') cfg[property] = other.cfg[property];
  const inSet = (p) => areas.includes(p.r);
  const pieces = base.pieces
    .filter((p) => !inSet(p))
    .concat(withMeasurements(other, base.cfg.survey).pieces.filter(inSet));
  return borrowBudget(withLighting({ cfg, pieces }, roomLighting(base, other, areas)), other, areas);
}
export function sameDesign(a, b) {
  if (a === b) return true;
  if (
    lampKey(a.cfg) !== lampKey(b.cfg) ||
    surveyKey(a.cfg) !== surveyKey(b.cfg) ||
    budgetKey(a.cfg) !== budgetKey(b.cfg)
  )
    return false;
  if (
    Object.keys(defaults).some(
      (k) => a.cfg[k] !== b.cfg[k] && (showField(a.cfg, k) || showField(b.cfg, k)),
    ) ||
    a.pieces.length !== b.pieces.length
  )
    return false;
  const byId = new Map(b.pieces.map((p) => [p.id, p]));
  return a.pieces.every((p) => {
    const v = byId.get(p.id);
    return (
      v &&
      (v.a - p.a) % 360 === 0 &&
      ['k', 'x', 'z', 'w', 'd', 'r', 'guest', 'ch', 'pull', 'sku'].every((k) => p[k] === v[k])
    );
  });
}

// Clearances are measured along each plan axis from the actual footprint
// used by hit testing. Soft floor coverings do not obstruct a passage.
export function clearances(p, d) {
  if (soft(p)) return [];
  const boxes = staticSolids(d.cfg).concat(d.pieces.filter((q) => q.id !== p.id).flatMap(shapeParts));
  const sources = shapeParts(p);
  const out = [];
  for (const [low, high, side, other] of [
    ['x', 'X', 'z', 'Z'],
    ['z', 'Z', 'x', 'X'],
  ])
    for (const forward of [false, true]) {
      const axis = forward ? high : low;
      const sign = forward ? 1 : -1;
      let best = null;
      for (const a of sources)
        for (const b of boxes) {
          const start = a[axis],
            end = b[forward ? low : high],
            size = sign * (end - start);
          if (size < -0.003 || size > 4.5 || size >= (best?.size ?? Infinity)) continue;
          const lo = Math.max(a[side], b[side]),
            hi = Math.min(a[other], b[other]);
          if (hi - lo < 0.005) continue;
          const crossing = (lo + hi) / 2;
          if (
            sources.some(
              (r) => r !== a && r[side] < crossing && r[other] > crossing && sign * (r[axis] - start) > 0.003,
            )
          )
            continue;
          best = {
            size: round(Math.max(0, size)),
            from: { [low]: start, [side]: crossing },
            to: { [low]: end, [side]: crossing },
            axis,
          };
        }
      if (best) out.push(best);
    }
  return out;
}

// A review groups changes by room. Furniture that follows a layout switch
// is already described by its layout name. Keep manual edits visible.
export function designChanges(a, b) {
  const sections = [];
  const measure = (p) => Math.round(p.w * 100) + ' × ' + Math.round(p.d * 100) + ' cm';
  for (const key of keys) {
    const fields = Object.keys(groups[key]).filter(
      (k) => a.cfg[k] !== b.cfg[k] && (showField(a.cfg, k) || showField(b.cfg, k)),
    );
    const changes = fields.map((k) => [labels[k].label, valueName(a.cfg, k) + ' → ' + valueName(b.cfg, k)]);
    if (lampKey(a.cfg) !== lampKey(b.cfg)) changes.push(...lightingChanges(a, b, key));
    for (const field of measurements.filter((f) => f.room === key)) {
      const before = a.cfg.survey?.[field.key],
        after = b.cfg.survey?.[field.key];
      const width = (n) => (n ?? field.base) / 10 + ' cm' + (n == null ? ' (plan)' : '');
      if (before !== after)
        changes.push([
          field.title + (field.group === 'Door openings' ? ' opening' : ''),
          width(before) + ' → ' + width(after),
        ]);
    }
    const A = new Map(a.pieces.filter((p) => p.r === key).map((p) => [p.id, p]));
    const B = new Map(b.pieces.filter((p) => p.r === key).map((p) => [p.id, p]));
    const preset = fields.some((k) => layoutKeys[k]?.includes(key));
    for (const id of new Set([...A.keys(), ...B.keys()])) {
      const p = A.get(id),
        q = B.get(id);
      if (preset && ![p, q].some((v) => v?.added || v?.edited)) continue;
      if (!p || !q) {
        changes.push([kindName(p || q), p ? 'Removed' : 'Added']);
        continue;
      }
      if (p.k !== q.k || p.sku !== q.sku) {
        changes.push(['Furniture', kindName(p) + ' → ' + kindName(q)]);
        continue;
      }
      const details = [];
      if (isSleeper(p) && p.pull !== q.pull && p.added)
        details.push(pullNames(p)[p.pull] + ' → ' + pullNames(q)[q.pull]);
      if (p.w !== q.w || p.d !== q.d) details.push(measure(p) + ' → ' + measure(q));
      if (p.x !== q.x || p.z !== q.z) {
        const cm = Math.round(100 * Math.hypot(p.x - q.x, p.z - q.z));
        details.push('Moved ' + (cm || '<1') + ' cm');
      }
      const turn = ((((q.a - p.a) % 360) + 540) % 360) - 180;
      if (turn) details.push('Turned ' + Math.abs(turn) + '°');
      if (!fields.includes('chaise') && p.ch !== q.ch) details.push('Chaise changed');
      if (details.length) changes.push([kindName(q), details.join(' · ')]);
    }
    if (budgetKey(a.cfg, key) !== budgetKey(b.cfg, key)) {
      const before = spending(a).rooms[key],
        after = spending(b).rooms[key];
      changes.push([
        'Room budget',
        before.buy !== after.buy ? money(before.buy) + ' → ' + money(after.buy) : 'Shopping list updated',
      ]);
    }
    if (changes.length) sections.push({ key, changes });
  }
  return sections;
}
