import {
  sleepers,
  isSleeper,
  pullChoices,
  fullChoices,
  gorSizes,
  tableGap,
  beyondTable,
  openDepth,
} from '../furniture/sweef.js';
import { changeOption, fresh } from '../planner/design.js';
import { roomRects } from '../house/site.js';

// Links to the public comparison are a pair of finite catalogue choices.
// They never encode the open design, its notes, camera or account details.
const allSizes = ['ours', '220', '245', '277', '254'];
export const settings = {
  window: { label: 'By window', place: 0, models: allSizes, swatch: 0 },
  across: { label: 'Across', place: 1, models: allSizes, swatch: 3 },
  conversation: { label: 'Conversation', place: 2, models: allSizes, swatch: 2 },
  guest: { label: 'Guest room', models: ['220'], swatch: 0 },
};
const kinds = { ours: 'sofa', 220: 'gorBaby', 245: 'gorillan', 277: 'gorXL', 254: 'bjornen' };
const catalogue = [];
for (const [scene, info] of Object.entries(settings)) {
  for (const size of info.models) {
    const k = kinds[size],
      m = sleepers[k];
    const states =
      k === 'sofa' ? [scene === 'conversation' ? 'Straight' : 'Chaise'] : m.whole ? fullChoices : pullChoices;
    states.forEach((state, pull) => {
      const key = size === 'ours' ? 'ours' : size + '-' + state.toLowerCase();
      const image = scene + '-' + key;
      const label = m ? m.name + ' · ' + size + ' cm' : 'Our sofa';
      const room = scene === 'guest' ? 'guest' : 'living';
      catalogue.push({ scene, size, k, pull, state, key, image, label, room });
    });
  }
}
export const examples = catalogue;
export const optionsAt = (scene, size) =>
  examples.filter((ex) => ex.scene === scene && (!size || ex.size === size));
export const findExample = (scene, key) => examples.find((ex) => ex.scene === scene && ex.key === key);
export function firstPair(scene) {
  if (!Object.hasOwn(settings, scene)) scene = 'window';
  const size = scene === 'guest' ? '220' : '245';
  return [
    findExample(scene, size + '-closed'),
    findExample(scene, size + (scene === 'guest' ? '-bed' : '-both')),
  ];
}
export function readPair(hash) {
  const [scene, a, b, mode, ...rest] = hash.replace(/^#/, '').split('/');
  const one = findExample(scene, a),
    two = findExample(scene, b);
  if (!one || !two || rest.length || (mode !== undefined && mode !== 'plan'))
    return { pair: firstPair('window'), plan: false };
  return { pair: [one, two], plan: mode === 'plan' };
}
export const pairHash = ([a, b], plan = false) =>
  '#' + [a.scene, a.key, b.key].join('/') + (plan ? '/plan' : '');
export function linkedExample(hash) {
  const m = /^#sweef\/([a-z]+)\/([a-z0-9-]+)$/.exec(hash);
  return m && findExample(m[1], m[2]);
}
export const offerHash = (ex) => '#sweef/' + ex.scene + '/' + ex.key;
export function nearExample(scene, size, state) {
  const list = optionsAt(scene, size);
  const target = state === 'Lounge' ? 'Both' : ['Left', 'Right', 'Both'].includes(state) ? 'Lounge' : '';
  return list.find((x) => x.state === state) || list.find((x) => x.state === target) || list[0];
}
export function matchesFor(cfg, guest) {
  const scene = guest ? 'guest' : ['window', 'across', 'conversation'][cfg.seating];
  if (!guest && !cfg.sofaModel) return [findExample(scene, 'ours'), findExample(scene, '245-both')];
  const size = guest
    ? '220'
    : cfg.sofaModel === 2
      ? '254'
      : cfg.sofaModel === 1
        ? ['220', '245', '277'][cfg.gorSize]
        : '245';
  const pulls = optionsAt(scene, size);
  if (!pulls.length) return firstPair(scene);
  const current =
    pulls[guest ? cfg.guestPull : cfg.sofaModel === 2 ? cfg.bjornPull : cfg.sofaModel ? cfg.sofaPull : 0];
  return [pulls[0], current?.pull ? current : pulls[guest ? 4 : size === '254' ? 1 : 3]];
}
export function applyExample(ex, d = fresh()) {
  const info = settings[ex.scene];
  const set = (key, v, force = false) => {
    if (force || d.cfg[key] !== v) d = changeOption(d, key, v);
  };
  if (ex.room === 'guest') {
    set('cycleRoom', 0);
    set('guestUse', 3, !d.pieces.some((p) => p.id === 'guestSofa'));
    set('guestPull', ex.pull);
    set('guestLinen', info.swatch);
  } else {
    set('seating', info.place);
    set(
      'sofaModel',
      ex.k === 'sofa' ? 0 : ex.k === 'bjornen' ? 2 : 1,
      !d.pieces.some((p) => p.id === 'sofa'),
    );
    if (ex.k === 'sofa') set('chaise', 0);
    else if (ex.k === 'bjornen') set('bjornPull', ex.pull);
    else {
      set('gorSize', gorSizes.indexOf(ex.k));
      set('sofaPull', ex.pull);
    }
    if (ex.k !== 'sofa') set('sofaWeave', ex.scene === 'conversation' ? 1 : 0);
    set('upholstery', info.swatch);
  }
  return d;
}
export function exampleFit(ex, d = applyExample(ex)) {
  const item = (id) => d.pieces.find((p) => p.id === id);
  const p = item(ex.room === 'guest' ? 'guestSofa' : 'sofa'),
    t = item('coffee');
  const spec = isSleeper(p) && sleepers[p.k];
  const cm = (x) => Math.round(x * 100 + 1e-8);
  const gap = ex.room === 'living' ? tableGap(p, t) : null;
  const beyond = gap === null ? null : beyondTable(p, t, item('media'));
  return {
    w: cm(p.w),
    depth: cm(spec ? openDepth(p) : p.ch ? p.d * 1.675 : p.d),
    bed: spec ? spec.bed.map(cm) : null,
    windowGap: ex.room === 'guest' ? cm(roomRects.guest.Z - (p.z - p.d / 2 + openDepth(p))) : null,
    approximate: !!spec?.whole && !!p.pull,
    gap: gap === null ? null : cm(gap),
    beyond: beyond === null ? null : cm(beyond),
  };
}
