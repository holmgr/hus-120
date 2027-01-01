import { sleepers } from './sweef.js';
import { delta, measurement } from '../house/survey.js';

// These are editable SEK reference prices from Swedish stores, not a live feed.
// All links are literal catalogue data. Saved designs only contain IDs.
export const priceDate = '17 Dec 2026';
const ikea = (slug) => 'https://www.ikea.com/se/sv/p/' + slug + '/';
const nest = (slug) => 'https://www.nordicnest.se/varumarken/' + slug;
const bonus = (slug) =>
  'https://bonusmobler.se/produkter/forvaringsmobler-hyllor/string-' + slug + '-hyllsystem';
const panel = (slug) =>
  'https://woodupp.se/products/akupanel-akustikpanel-naturtra-' + slug + '-svart-filt-300-x-60-cm';
const unit = (name, price, url, qty = 1) => ({ name, price, url, qty });
const fabric = (name, tone, colour, weave) => ({ name, tone, colour, weave });
const cream = fabric('Lincoln Kräm 03 · corduroy', '#e3daca', 0, 0);
const vito = fabric('Vito Brun 45 · corduroy', '#715143', 3, 0);
const emerald = fabric('Salvador Smaragd 7 · velvet', '#34574d', 2, 1);
const seater = (k, price) => {
  const m = sleepers[k],
    bj = k === 'bjornen';
  return {
    brand: 'Sweef',
    name: m.name,
    group: 'Sofas',
    room: 'living',
    shape: 'sofa',
    k,
    size: [m.w, m.d, m.height].map((n) => Math.round(n * 100)).join(' × ') + ' cm',
    price,
    from: !bj,
    finishes: bj ? [cream, emerald] : [cream, vito],
    url: m.link,
    guide: 'https://sweef.se/c/mobler/' + (bj ? 'pre-made' : 'baddsoffor'),
    note:
      (bj
        ? 'Straight pre-made version. The emerald preview approximates velvet.'
        : 'Made to order. The base price varies with the chosen fabric. Confirm the quote with Sweef.') +
      ' Bed ' +
      m.bed.map((n) => Math.round(n * 100)).join(' × ') +
      ' cm.',
  };
};
// The published shelf span excludes the end panels. The model includes an
// allowance for the ladder frames and uses six shelves per bay.
const shelfFinish = [
  ['Oak', '#c49b71', 1260, 1475, 557121, 557144],
  ['Walnut', '#825538', 1500, 1795, 557125, 557147],
  ['Black ash', '#33302c', 1260, 1475],
  ['White', '#f3f0e9', 1150, 1255, 557107, 557128],
];
function shelving(i) {
  const bays = i === 2 ? 2 : 1,
    span = i === 1 ? 78 : 58;
  return {
    brand: 'String',
    name: 'System · ' + (bays === 2 ? '2 × ' : '') + span,
    group: 'Storage',
    room: 'living',
    shape: 'shelf',
    k: 'stringshelf',
    width: i,
    size: '≈ ' + [61, 81, 120][i] + ' × 30 × 200 cm',
    note: 'Six shelves per bay on black floor uprights. The outside width allows for the frames. Check fixing hardware separately.',
    finishes: shelfFinish.map(([name, tone, p58, p78, id58, id78]) => {
      const id = i === 1 ? id78 : id58;
      const link = id
        ? nest('string/stringhylla-hyllplan/?variantId=' + id + '-01')
        : bonus('hyllplan-' + span + 'x30-3-pack-svartbetsad-ask');
      const parts = [
        unit(name + ' shelves · ' + span + ' × 30 cm · 3-pack', i === 1 ? p78 : p58, link, bays * 2),
        unit(
          'Black uprights · 200 × 30 cm · 2-pack',
          2545,
          nest('string/stringhylla-golvgavel/?variantId=542998-01'),
        ),
      ];
      if (bays === 2)
        parts.push(
          unit('Black upright · 200 × 30 cm · single', 1470, bonus('golvgavel-200x30-cm-1-pack-svart')),
        );
      return { name, tone, parts };
    }),
  };
}
function item(brand, name, group, room, shape, size, price, url, finish, tone, note, model = {}) {
  return {
    brand,
    name,
    group,
    room,
    shape,
    size,
    price,
    url,
    finishes: [{ name: finish, tone }],
    note,
    ...model,
  };
}
const furniture = (k, w, d) => ({ k, w, d, fixed: true });
const wall = (name, tone, price, slug, paint) =>
  item(
    'WoodUpp',
    'Akupanel · ' + name,
    'Panelling',
    'living',
    'panel',
    '60 × 300 cm',
    price,
    panel(slug),
    name + ' · black felt',
    tone,
    'Price per panel. Widths round up to whole strips. Check cuts, waste, fasteners and installation before ordering.',
    { paint },
  );
export const products = {
  gorillan: seater('gorillan', 20500),
  stringDouble: shelving(2),
  sinnerlig: item(
    'IKEA',
    'SINNERLIG',
    'Lighting',
    'living',
    'lamp',
    'Ø 52 × 127 cm',
    599,
    ikea('sinnerlig-golvlampa-bambu-handgjord-30501213'),
    'Handwoven bamboo',
    '#d5aa69',
    'Tripod base. Shade Ø 27 cm. Bulb sold separately.',
    { k: 'sinnerlig' },
  ),
  bjornen: seater('bjornen', 13750),
  wallWalnut: wall('Walnut', '#85553a', 2135, 'valnot', 'walnut'),
  palChair: item(
    'HAY',
    'Palissade Dining',
    'Outdoor',
    'deck',
    'chair',
    '63 × 66 × 80 cm',
    4549,
    'https://www.svenssons.se/varumarken/hay/palissade-dining-karmstol/',
    'Anthracite',
    '#454645',
    'Single outdoor armchair in powder-coated steel.',
    furniture('deckchair', 0.63, 0.66),
  ),
  mittzon: item(
    'IKEA',
    'MITTZON',
    'Work & sleep',
    'study',
    'desk',
    '140 × 80 × 65–85 cm',
    2545,
    ikea('mittzon-skrivbord-ekfaner-svart-s39528128'),
    'Oak veneer / black',
    '#bd9566',
    'Desk only. The preview includes a chair and 50 cm of chair space.',
    furniture('desk', 1.4, 1.3),
  ),
  ficus: item(
    'IKEA',
    'FICUS',
    'Plants',
    'living',
    'plant',
    'Pot Ø 21 cm · H 100 cm',
    249,
    ikea('ficus-krukvaext-olika-arter-20159857'),
    'Assorted species',
    '#658456',
    'Allow room for leaves. The preview sets aside a 40 cm square. Outer pot excluded.',
    furniture('plant', 0.4, 0.4),
  ),
  gorBaby: seater('gorBaby', 18000),
  gorXL: seater('gorXL', 22750),
  string58: shelving(0),
  string78: shelving(1),
  wallOak: wall('Classic oak', '#d1aa79', 1949, 'klassisk-ek-svart-mdf', 'oak'),
  wallSmoke: wall('Rustic smoked oak', '#584334', 2575, 'rustik-rokt-ek', 'smoke'),
  stoense: item(
    'IKEA',
    'STOENSE',
    'Living',
    'living',
    'rug',
    '300 × 200 cm',
    1295,
    ikea('stoense-matta-kort-lugg-beige-80607684'),
    'Beige · low pile',
    '#d3c7b2',
    'Long edge shown first. Check the doorway and any furniture legs on the edge.',
    furniture('rug', 3, 2),
  ),
  stockholm: item(
    'IKEA',
    'STOCKHOLM 2025',
    'Living',
    'living',
    'table',
    'Ø 97 × 38 cm',
    2495,
    ikea('stockholm-2025-soffbord-ekfaner-glas-20586552'),
    'Oak veneer / glass',
    '#bd9367',
    'Round coffee table. Fit uses its enclosing square.',
    furniture('table', 0.97, 0.97),
  ),
  palDining: item(
    'HAY',
    'Palissade · set of 5',
    'Outdoor',
    'deck',
    'dining',
    'Table 170 × 90 × 75 cm',
    26190,
    nest('hay/palissade-matgrupp-4-karmstolar-170x90-cm-anthracite/'),
    'Anthracite',
    '#474943',
    'Table and four 63 × 66 × 80 cm Dining chairs. Allow 170 × 214 cm with chairs, plus clearance. The optional side-post parasol is illustrative and sold separately.',
    furniture('alfresco', 1.7, 2.14),
  ),
  nammaro: item(
    'IKEA',
    'NÄMMARÖ · sunbed',
    'Outdoor',
    'deck',
    'lounger',
    '67 × 193 × 78 cm max',
    1295,
    ikea('naemmaroe-solsaeng-utomhus-ljusbrunlaserad-30503354'),
    'Light brown stain',
    '#b08052',
    'Seat height 30 cm. Cushion excluded. The backrest angle follows the terrace setting.',
    furniture('lounger', 0.67, 1.93),
  ),
  gardenBench: item(
    'IKEA',
    'NÄMMARÖ · bench',
    'Outdoor',
    'front',
    'bench',
    '120 × 40 × 45 cm',
    599,
    ikea('naemmaroe-baenk-utomhus-ljusbrunlaserad-60510310'),
    'Light brown stain',
    '#ad8155',
    'Outdoor bench with a slatted seat.',
    furniture('bench', 1.2, 0.4),
  ),
  lagkapten: item(
    'IKEA',
    'LAGKAPTEN / ALEX',
    'Work & sleep',
    'study',
    'desk',
    '120 × 60 × 73 cm',
    1094,
    ikea('lagkapten-alex-skrivbord-vit-s69416817'),
    'White',
    '#eeebe4',
    'Desk and drawer unit. The preview includes a chair and 50 cm of chair space.',
    furniture('desk', 1.2, 1.1),
  ),
  linnmon: item(
    'IKEA',
    'LINNMON / ADILS',
    'Work & sleep',
    'study',
    'desk',
    '100 × 60 × 74 cm',
    395,
    ikea('linnmon-adils-bord-vit-s29932181'),
    'White',
    '#eeebe4',
    'Compact desk with four legs. The preview includes a chair and 50 cm of chair space.',
    furniture('desk', 1, 1.1),
  ),
  malm: item(
    'IKEA',
    'MALM · 180',
    'Work & sleep',
    'bed',
    'bed',
    '196 × 209 × 100 cm',
    2595,
    ikea('malm-saengstomme-hoeg-vitlaserad-ekfaner-s99022550'),
    'White-stained oak veneer',
    '#d4c0a2',
    'For a 180 × 200 cm mattress. Slatted base, mattress and textiles excluded. IKEA flags this finish as leaving the range.',
    furniture('bed', 1.96, 2.09),
  ),
  flowerpot: item(
    '&Tradition',
    'Flowerpot VP9',
    'Lighting',
    'bed',
    'portable',
    'Ø 16 × 29.5 cm',
    1430,
    nest('tradition/flowerpot-portable-bordslampa-vp9/?variantId=46862-06'),
    'Matt light grey',
    '#caccc8',
    'Portable table light. Budget accessory.',
  ),
  restore: item(
    'Muuto',
    'Restore · basket',
    'Storage',
    'closet',
    'basket',
    '28 × 28 × 17 cm',
    499,
    nest('muuto/restore-forvaringskorg-28x28-cm/?variantId=638410-01'),
    'Grey mélange',
    '#9e9c98',
    'Small felt storage basket. Budget accessory.',
  ),
  monstera: item(
    'IKEA',
    'MONSTERA DELICIOSA',
    'Plants',
    'kitchen',
    'plant',
    'Pot Ø 12 cm · H 35 cm',
    39,
    ikea('monstera-deliciosa-krukvaext-monstera-50515493'),
    'Monstera',
    '#537748',
    'Small tabletop plant. Outer pot excluded. Budget accessory.',
  ),
};
export function offer(sku, index = 0) {
  const p = products[sku],
    f = p.finishes[index],
    parts = f.parts || [unit(p.name, p.price, p.url)];
  return {
    ...p,
    sku,
    variant: index,
    finish: f.name,
    tone: f.tone,
    parts,
    url: parts[0].url,
    price: parts.reduce((n, a) => n + a.qty * a.price, 0),
  };
}
export const panelFields = {
  living: 'tv',
  bed: 'head',
  study: 'studyWall',
  guest: 'guestPanel',
  hall: 'hallPanel',
};
const wallColours = {
  living: ['', 'walnut', 'oak', 'smoke', ''],
  bed: ['walnut', 'oak', 'smoke', '', ''],
  study: ['', 'walnut', 'oak', '', 'smoke'],
  guest: ['', 'oak', 'walnut', '', 'smoke'],
  hall: ['', 'walnut', 'oak', 'smoke', ''],
};
export function wallRun(c, r) {
  if (!Object.hasOwn(panelFields, r)) return null;
  const field = panelFields[r],
    colour = wallColours[r][c[field]];
  const width = {
    living: c.seating === 1 ? 2.733 : 3.01,
    bed: c.bedWall ? 2.491 : 3.072,
    study: !c.cycleRoom && c.desks === 1 ? 3.183 : 3.14,
    guest: 2.683,
    hall: 2.137 + delta(c, 'guest'),
  }[r];
  const height = r === 'bed' && c.slatHeight ? 1.365 : measurement(c, 'ceiling');
  const strips = Math.ceil(width / 0.6 - 1e-8);
  return {
    field,
    width,
    height,
    strips,
    qty: Math.ceil(strips / Math.floor(3 / height)),
    sku: colour ? { oak: 'wallOak', walnut: 'wallWalnut', smoke: 'wallSmoke' }[colour] : null,
  };
}
export function fitsProduct(p) {
  if (p.sku === undefined) return true;
  if (typeof p.sku !== 'string' || !Object.hasOwn(products, p.sku)) return false;
  const item = products[p.sku];
  return item.fixed === true && p.k === item.k && p.w === item.w && p.d === item.d;
}
