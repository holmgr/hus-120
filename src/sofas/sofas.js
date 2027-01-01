import { icon, wordmark } from '../ui/icons.js';
import { sleepers } from '../furniture/sweef.js';
import { sofaSketch } from './sofa-sketch.js';
import { linework } from '../planner/drawing.js';
import {
  settings,
  findExample,
  readPair,
  pairHash,
  nearExample,
  optionsAt,
  firstPair,
  offerHash,
  exampleFit,
  applyExample,
} from './sofa-examples.js';

// A self-contained, read-only view. No storage, identity calls, project
// imports or WebGL are needed to open a pair on a second device.
const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)];
const pageUrl = new URL(location.href);
const planner = new URL('./index.html', pageUrl).href;
const views = JSON.parse($('#views').textContent);
const names = ['A', 'B'];
const arrow =
  '<svg aria-hidden="true" width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M3 13 13 3M4 3h9v9"/></svg>';
const tag = (i) => `<span class="tag side-${i}">${names[i]}</span>`;
const sceneNode = $('#scene'),
  divider = $('#divider'),
  big = $('#large');
let { pair, plan } = readPair(location.hash);
const remembered = new Map();
const roomOf = (scene) => (scene === 'guest' ? 'guest' : 'living');
const comparisonUrl = () => new URL(pairHash(pair, plan), pageUrl).href;
const studioHref = (ex) => planner + offerHash(ex);
const stamp = (ex) =>
  ex.size === 'ours' ? 'Our sofa' : (ex.k === 'bjornen' ? 'Björnen' : ex.size + ' cm') + ' · ' + ex.state;
const fmt = (n) => n + ' cm';

$('.brand').innerHTML = wordmark + '<span>Hus 120</span>';
$('#copy').innerHTML = icon('copy', 17) + '<span>Copy link</span>';
$('#openStudio').innerHTML = '3D planner ' + arrow;
$('#handle').innerHTML = icon('prev', 16) + icon('next', 16);
$('#layouts').innerHTML = Object.entries(settings)
  .map(([k, v]) => `<button data-place="${k}">${v.label}</button>`)
  .join('');
big.innerHTML = icon('expand', 17);
function card(ex, i, fit) {
  const models = settings[ex.scene].models;
  const choices = optionsAt(ex.scene, ex.size),
    spec = sleepers[ex.k];
  const model =
    models.length === 1
      ? `<b>${ex.label}</b>`
      : `<label class="picker"><select aria-label="Sofa ${names[i]} model" data-model="${i}">${models
          .map((size) => {
            const option = optionsAt(ex.scene, size)[0];
            return `<option value="${size}" ${ex.size === size ? 'selected' : ''}>${option.label}</option>`;
          })
          .join('')}</select>${icon('down', 16)}</label>`;
  const width = fit.approximate ? '≈ ' : '';
  const geometry = `${fit.w} × ${width}${fit.depth} cm`;
  const options = spec
    ? `<div role="group" aria-label="Sofa ${names[i]} position" class="choices">${choices.map((o) => `<button data-seat="${i}" data-id="${o.key}" aria-pressed="${o.key === ex.key}" aria-label="${names[i]} · ${o.state}">${sofaSketch({ k: ex.k }, o.pull)}${o.state}</button>`).join('')}</div>`
    : `<p class="ours">The original ${ex.state === 'Chaise' ? 'sofa with a left chaise' : 'straight sofa'}. Choose a Sweef model to extend the seats.</p>`;
  const specs = spec
    ? `<a href="${spec.link}" target="_blank" rel="noopener noreferrer" aria-label="View ${spec.name} on Sweef">Sweef ${arrow}</a>`
    : '<span></span>';
  return `<article class="choice side-${i}">
    <div class="model">${tag(i)}${model}</div>
    ${options}
    <div class="measure"><span>${ex.state === 'Chaise' ? 'With chaise' : 'Footprint'} <strong>${geometry}</strong></span>${fit.bed ? `<span>Bed <strong>${fit.bed.join(' × ')} cm</strong></span>` : ''}</div>
    <div class="actions">${specs}<a class="try" href="${studioHref(ex)}" aria-label="Try sofa ${names[i]} in the planner">Try ${names[i]} in 3D ${arrow}</a></div>
  </article>`;
}
function drawing(ex, d) {
  const guest = ex.room === 'guest';
  // Keep the entire living room in the same cutout on both sides.
  const box = guest ? '3.93 8.29 5.02 3.14' : '-10.12 3.79 8.01 5.02';
  return `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" viewBox="${box}" preserveAspectRatio="xMidYMid meet">${linework(d, { vertical: guest, selected: guest ? 'guestSofa' : 'sofa' })}</svg>`;
}
function summary(fits) {
  const ex = pair[0],
    same = ex === pair[1],
    side = ex.scene === 'conversation',
    guest = ex.scene === 'guest';
  const toTV = fits.every((f) => f.beyond !== null);
  const label = toTV ? 'Coffee table to TV unit' : guest ? 'Sofa to window wall' : 'Maximum sofa depth';
  const values = fits.map(
    (f) => (f.approximate ? '≈ ' : '') + fmt(toTV ? f.beyond : guest ? f.windowGap : f.depth),
  );
  const gap = fits[0].gap;
  const whisper = toTV
    ? `The table keeps ${gap} cm clear in front of the seat.`
    : guest
      ? 'Allow for the curtains inside this distance.'
      : side
        ? `The coffee table sits ${gap} cm from the sofa.`
        : 'Depth includes the chaise or the furthest extended seat.';
  const note = same
    ? 'Both sides match. Change one model or seat position.'
    : fits.some((f) => f.approximate)
      ? 'Björnen’s outside depth when extended is an estimate.'
      : whisper;
  return `<div class="summary-label"><h2>${label}</h2><p>${note}</p></div><div class="distances">${values.map((v, i) => `<span>${tag(i)}${v}</span>`).join('')}</div>`;
}
const layers = [$('#first'), $('#second')];
let generation = 0;
function showNote(text) {
  const msg = $('#message');
  clearTimeout(notice);
  msg.hidden = false;
  msg.textContent = text;
  notice = setTimeout(() => (msg.hidden = true), 3200);
}
function display(designs) {
  const token = ++generation;
  sceneNode.setAttribute('aria-busy', 'false');
  if (plan) {
    layers.forEach((node, i) => {
      node.innerHTML = drawing(pair[i], designs[i]);
      node.dataset.active = 'plan';
    });
    return;
  }
  const pending = [];
  layers.forEach((node, i) => {
    const ex = pair[i];
    if (node.dataset.active === ex.image) return;
    const img = new Image();
    img.alt = '';
    img.draggable = false;
    img.decoding = 'async';
    img.src = views[ex.image];
    pending.push({ node, img, key: ex.image });
  });
  if (!pending.length) return;
  sceneNode.setAttribute('aria-busy', 'true');
  Promise.all(pending.map(({ img }) => img.decode()))
    .then(() => {
      if (token !== generation) return;
      for (const { node, img, key } of pending) {
        node.replaceChildren(img);
        node.dataset.active = key;
      }
      sceneNode.setAttribute('aria-busy', 'false');
    })
    .catch(() => {
      if (token !== generation) return;
      plan = true;
      render();
      showNote('A room view could not load. Showing both plans.');
    });
}
function render(keepFocus) {
  const place = pair[0].scene;
  remembered.set(roomOf(place), pair);
  $('#referenceLayout').textContent = 'Reference layout · ' + settings[place].label;
  const designs = pair.map((ex) => applyExample(ex)),
    fits = pair.map((ex, i) => exampleFit(ex, designs[i]));
  all('.studio').forEach((el) => (el.href = planner + (place === 'guest' ? '#guest' : '#sweef')));
  all('[data-place]').forEach((el) => el.setAttribute('aria-pressed', el.dataset.place === place));
  $('#cards').innerHTML = pair.map((ex, i) => card(ex, i, fits[i])).join('');
  $('#summary').innerHTML = summary(fits);
  $('#names').innerHTML = pair.map((ex, i) => `<div>${tag(i)}<span>${stamp(ex)}</span></div>`).join('');
  display(designs);
  sceneNode.classList.toggle('is-plan', plan);
  $('#plan').setAttribute('aria-pressed', String(plan));
  $('#plan').innerHTML = icon(plan ? 'photo' : 'plan', 17) + (plan ? 'Room' : 'Floor plan');
  $('#swap').disabled = pair[0] === pair[1];
  if (keepFocus) $(keepFocus)?.focus({ preventScroll: true });
  if (location.hash !== pairHash(pair, plan)) {
    try {
      history.replaceState(null, '', pairHash(pair, plan));
    } catch {}
  }
  split(+divider.value);
}
function split(n) {
  sceneNode.style.setProperty('--pos', n + '%');
  divider.value = n;
  divider.setAttribute('aria-valuetext', `${n}% A, ${100 - n}% B`);
  sceneNode.dataset.only = n === 100 ? 'a' : n === 0 ? 'b' : 'both';
  const value = n === 100 || !n ? n : 50;
  all('[data-pos]').forEach((el) => el.setAttribute('aria-pressed', +el.dataset.pos === value));
}
function setSide(i, ex, focus) {
  if (!ex) return;
  pair = pair.slice();
  pair[i] = ex;
  if (+divider.value === (i ? 100 : 0)) split(50);
  render(focus);
}
$('#cards').addEventListener('change', (e) => {
  const id = e.target.dataset.model;
  if (id === undefined) return;
  const ex = pair[id];
  setSide(+id, nearExample(ex.scene, e.target.value, ex.state), `[data-model="${id}"]`);
});
$('#cards').addEventListener('click', (e) => {
  const target = e.target.closest('[data-seat]');
  if (!target) return;
  const i = +target.dataset.seat;
  setSide(
    i,
    findExample(pair[i].scene, target.dataset.id),
    e.detail ? null : `[data-seat="${i}"][aria-pressed=true]`,
  );
});
all('[data-place]').forEach(
  (el) =>
    (el.onclick = () => {
      const { place } = el.dataset;
      if (place === pair[0].scene) return;
      // Keep the sizes and extensions while comparing the same two choices
      // in different lounge layouts. The guest room has its own compact pair.
      const last = remembered.get(roomOf(place));
      pair = last ? last.map((ex) => findExample(place, ex.key)) : firstPair(place);
      split(50);
      render();
    }),
);
all('[data-pos]').forEach((el) => (el.onclick = () => split(+el.dataset.pos)));
divider.oninput = () => split(+divider.value);
divider.ondblclick = () => split(50);
$('#plan').onclick = () => {
  plan = !plan;
  render();
};
$('#swap').onclick = () => {
  pair = pair.slice().reverse();
  render();
};
function expand(state) {
  document.body.classList.toggle('enlarged', state);
  $('header').inert = $('#controls').inert = state;
  big.innerHTML = icon(state ? 'shrink' : 'expand', 17);
  big.setAttribute('aria-label', state ? 'Exit enlarged view' : 'Enlarge view');
  big.setAttribute('aria-pressed', state);
  if (!state) big.focus({ preventScroll: true });
}
big.onclick = () => expand(!document.body.classList.contains('enlarged'));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && document.body.classList.contains('enlarged')) expand(false);
});
let notice;
$('#copy').onclick = async () => {
  const url = comparisonUrl();
  try {
    await navigator.clipboard.writeText(url);
    showNote('Comparison link copied');
  } catch {
    $('#url').value = url;
    $('#share').showModal();
    $('#url').select();
  }
};
window.addEventListener('hashchange', () => {
  ({ pair, plan } = readPair(location.hash));
  split(50);
  render();
});
render();
document.body.dataset.ready = 'true';
