import { pieceFinishes } from '../planner/arrange.js';
import { panelFields, wallRun } from '../furniture/products.js';
import { itemPricing, budgetSummary, alternatives } from './shop.js';
import { spending, money } from '../planner/budget.js';
import { planFor, measurement } from '../house/survey.js';
import { parkingLabel, parkingNote } from '../planner/measurements.js';
import { checkEntry } from '../viewer/everyday.js';
import { roomName, smallRoom, cyclingRoom, officeRoom } from '../planner/ride-room.js';
import { sunButton } from './sun-panel.js';
import { matchesFor, pairHash } from '../sofas/sofa-examples.js';
import { sofaSketch } from '../sofas/sofa-sketch.js';
import { icon, button, wordmark, escape } from './icons.js';
import { rooms, keys, roomAt } from '../house/site.js';
import {
  rideFit,
  palette,
  groups,
  labels,
  adjusted,
  showField,
  info,
  valueName,
  catalog,
  kindName,
  roomVersion,
  roomSet,
  sameDesign,
  designChanges,
} from '../planner/design.js';
import { cm, measureLabel, sizeLimits, pickable } from '../planner/editor.js';
import { diagram, iconPlan, dimensions, houseBox, linework } from '../planner/drawing.js';
import { times } from '../rendering/render.js';
import { validSpot } from '../planner/storage.js';
import {
  sleepers,
  isSleeper,
  pullNames,
  optionFor,
  tableGap,
  beyondTable,
  madeUp,
} from '../furniture/sweef.js';
const join = (a) => a.join('');
const yes = (v) => (v ? 'true' : 'false');
const tool = (act, ic, name, cl = 'tool') => button(ic, name, act, cl, 18);
export const modes = [
  ['walk', 'Walk', 'walk'],
  ['doll', 'Overview', 'doll'],
  ['plan', 'Floor plan', 'plan'],
];
import { placeName } from '../viewer/viewpoints.js';
import { conditions, weatherIcons } from '../rendering/weather.js';
export const sunIcons = ['sun', 'sunrise', 'sunset', 'moon'];
export function topBar(s) {
  const count = s.versions.length;
  const current = s.mode === 'exterior' ? 'doll' : s.mode;
  return `<button type="button" class="brand" aria-label="Hus 120 details" data-act="project" title="House details and materials">${wordmark}<span>Hus 120</span>${icon('down', 14)}</button>
    <nav class="modes" aria-label="View mode">${join(modes.map(([k, label, ic]) => `<button data-mode="${k}" aria-label="${label}" aria-pressed="${yes(k === current)}" ${s.flat && k !== 'plan' ? 'disabled' : ''}>${icon(ic, 18)}<span>${label}</span></button>`))}</nav>
    <div class="top-tools">
      <div id="history">${tool('undo', 'undo', 'Undo (⌘ Z)')}${tool('redo', 'redo', 'Redo (⇧ ⌘ Z)')}</div>
      <span class="vsep"></span>
      <button class="day" data-act="time" aria-label="Lighting" title="Lighting" aria-expanded="false" aria-controls="popup" ${s.mode === 'plan' ? 'hidden' : ''}>${typeof s.time === 'object' ? sunButton(s.time, s.weather) : icon(s.weather ? weatherIcons[s.weather] : sunIcons[s.time], 19) + '<span>Lighting</span>' + icon('down', 13)}</button>
      ${s.mode === 'plan' && !s.flat ? '<button class="plan-album tool" data-act="album" title="Saved angles" aria-label="Saved angles">' + icon('bookmark', 19) + '</button>' : ''}
      <button class="designs" data-act="designs" aria-label="My designs" title="My designs">${icon('stack', 18)}<span>My designs</span>${count ? `<b>${count}</b>` : ''}</button>
    </div>`;
}
export function navPanel(s) {
  const r = rooms[s.room],
    item = `<button class="roomTitle" data-act="rooms" title="Choose room" aria-controls="popup" aria-expanded="false"><span>${roomName(s.room, s.d.cfg)}</span>${icon('down', 18)}</button>`;
  const measured = s.d.cfg.survey?.[s.room];
  const size = measured
    ? { hall: 'Passage', bed: 'Bedroom 1 width', study: 'Bedroom 2 width', guest: 'Bedroom 3 depth' }[
        s.room
      ] +
      ' · ' +
      measured / 10 +
      ' cm'
    : smallRoom(s.room) && s.d.cfg.cycleRoom
      ? 'Bedroom ' + (s.room === 'study' ? 2 : 3) + ' · ' + r.size
      : r.size;
  return `<div class="room-head"><div class="room-name">${item}<span>${size}</span></div>
    <div class="cycle">${tool('previous', 'prev', 'Previous room', 'circle')}${tool('next', 'next', 'Next room', 'circle')}</div>
    <button class="mobileToggle" data-act="mobile" aria-label="Toggle options">${icon('up')}</button></div>`;
}
function swatch(token, active) {
  const [name, tint, texture] = palette[token];
  return `<span class="sw ${texture} ${token}" style="--sw:${tint}">${active ? icon('check', 14) : ''}</span>`;
}
function opt(k, i, active, body, title) {
  return `<button data-opt="${k}" data-val="${i}" aria-pressed="${yes(active)}" aria-label="${escape(labels[k].label + ' · ' + title)}" title="${escape(title)}">${body}</button>`;
}
function sofaCamera(s) {
  if (s.mode !== 'walk') return '';
  return `<button type="button" class="sofa-camera" data-act="sofaView">${icon('eye', 15)}Sofa view</button>`;
}
function pullField(s, p) {
  if (!isSleeper(p)) return '';
  const m = sleepers[p.k],
    name = optionFor(p),
    choices = pullNames(p);
  const title = p.id === 'guestSofa' ? 'Baby Gorillan' : 'Pull out';
  const table = s.d.pieces.find((v) => v.id === 'coffee');
  const gap = p.id === 'sofa' ? tableGap(p, table) : null;
  const beyond =
    gap === null
      ? null
      : beyondTable(
          p,
          table,
          s.d.pieces.find((v) => v.id === 'media'),
        );
  const space =
    gap === null
      ? ''
      : `<div class="sofa-gap"><span>Sofa</span><b>${cm(gap)} cm</b><span>Table</span>${beyond === null ? '' : `<b>${cm(beyond)} cm</b><span>TV unit</span>`}</div>`;
  const detail =
    gap === null
      ? 'Depth ' + cm(m.d) + ' → ' + (m.whole ? '≈ ' : '') + cm(m.open) + ' cm'
      : table.edited
        ? 'Custom table position'
        : 'Table moves with seat';
  const note = madeUp(p)
    ? 'Sleep surface ' + m.bed.map(cm).join(' × ') + ' cm.'
    : m.whole
      ? 'The whole seat slides forward.'
      : 'Left and right as you face the sofa.';
  const attr = name ? 'data-opt="' + name + '"' : 'data-item-pull="true"';
  return `<div class="field sofa-field">
    <div class="field-title"><span>${title}</span>${p.id === 'guestSofa' ? sofaCamera(s) : ''}<small>${m.whole && p.pull ? '≈ ' : ''}${measureLabel(p)}</small></div>
    <div class="options pull" role="group" aria-label="${title}">${join(
      choices.map(
        (label, i) =>
          `<button ${attr} data-val="${i}" aria-pressed="${yes(i === p.pull)}" aria-label="${m.name} · ${label}">${sofaSketch(p, i)}<span>${label}</span></button>`,
      ),
    )}</div>
    <p class="field-hint">${note}${m.whole && p.pull ? ' Open depth estimated.' : ''}</p>
    ${space}<div class="sofa-spec"><span>${detail}</span><a target="_blank" rel="noopener noreferrer" href="${m.link}" aria-label="${m.name} at Sweef, opens in a new tab">Sweef ↗</a></div>
  </div>`;
}
function exampleLink(s, guest) {
  const hash = pairHash(matchesFor(s.d.cfg, guest));
  if (s.sharedCopy)
    return `<a class="sofa-compare" href="https://holmgr.github.io/hus-120/sofas.html${hash}" target="_blank" rel="noopener noreferrer">${icon('compare', 15)}Compare sofas online</a>`;
  return `<a class="sofa-compare" href="./sofas.html${hash}" rel="noreferrer">${icon('compare', 15)}Compare sofas</a>`;
}
export function field(s, k) {
  const d = s.d,
    c = d.cfg;
  const has = (kind) => d.pieces.some((p) => p.k === kind);
  if (k === 'deskTop' && !d.pieces.some((p) => ['desk', 'pair'].includes(p.k) && !p.sku)) return '';
  if (k === 'shade' || k === 'patioSetting') {
    if (!has('alfresco') || (k === 'shade' && c.pergola)) return '';
  } else if (!showField(c, k) && !(k === 'sunrest' && has('lounger'))) return '';
  if (labels[k].type === 'pull')
    return pullField(
      s,
      d.pieces.find((p) => p.id === (k === 'guestPull' ? 'guestSofa' : 'sofa')),
    );
  if (k === 'gorSize' && !d.pieces.some((p) => p.id === 'sofa')) return '';
  const altered = adjusted(d, k);
  if (
    (k === 'bedWidth' || k === 'chaise') &&
    !d.pieces.some((p) => p.id === (k === 'bedWidth' ? 'mainBed' : 'sofa'))
  )
    return '';
  const def = k === 'studyWall' && c.cycleRoom === 1 ? { ...labels[k], label: 'Feature wall' } : labels[k],
    v = c[k],
    kind = def.type,
    hint = altered
      ? k === 'sofaModel'
        ? 'Choose a model to put a sofa back.'
        : k === 'bedWidth'
          ? 'Custom bed size. Pick a width to change it.'
          : 'Choose a layout to restore its furniture positions.'
      : info(c, k);
  let name = valueName(c, k);
  const title = `<div class="field-title"><span>${k === 'upholstery' && c.sofaModel ? 'Sofa colour' : def.label}</span>${k === 'sofaModel' ? (v && s.mode === 'walk' && !altered ? sofaCamera(s) : '<small>Sweef sofa beds</small>') : kind === 'swatch' ? `<small>${escape(name)}</small>` : altered ? '<small>Custom</small>' : ''}</div>`;
  if (kind === 'toggle')
    return `<button class="switch" data-opt="${k}" data-val="${1 - v}" role="switch" aria-checked="${yes(v)}"><span>${def.label}</span><i></i></button>`;
  const content = join(
    def.items.map((n, i) => {
      const on = i === v && !altered;
      let item = escape(n),
        label = n;
      if (kind === 'diagram') item = `<span class="sketch">${diagram(k, i, d)}</span><span>${item}</span>`;
      if (kind === 'swatch') {
        item = swatch(n, on);
        label = k === 'upholstery' && c.sofaModel && n === 'linen' ? 'Oat' : palette[n][0];
      }
      return opt(k, i, on, item, label);
    }),
  );
  const compare = k === 'sofaModel' || (k === 'guestUse' && v === 3) ? exampleLink(s, k === 'guestUse') : '';
  const source =
    k === 'readingLight' && !v
      ? ' <a class="detail-link" target="_blank" rel="noopener noreferrer" href="https://www.ikea.com/se/sv/p/sinnerlig-golvlampa-bambu-handgjord-30501213/">IKEA</a>'
      : k === 'shelfWidth'
        ? ' <a class="detail-link" target="_blank" rel="noopener noreferrer" href="https://www.stringfurniture.com/en/series/system/components">String System</a>'
        : '';
  return `<div class="field ${kind === 'diagram' ? 'layouts' : ''}">${title}<div class="options ${kind}" role="group" aria-label="${def.label}">${content}</div>${compare}${hint ? `<p class="field-hint">${hint}${source}</p>` : ''}</div>`;
}
function footer(s) {
  return `<div class="footer"><button class="wide secondary" data-act="add">${icon('plus', 17)}Add furniture</button>
    ${tool('catalogue', 'catalogue', 'Catalogue & budget', 'secondary plan-catalogue')}
    <button class="wide primary" data-act="save">${icon('save', 18)} Save version</button></div>`;
}
const fixedNote = {
  kitchen: [
    'Maja Dimgrön · Vanilla Noir',
    'Green fronts, dark composite and white Artisan tile. The galley stays island-free.',
  ],
  bed: ['Four sliding doors', 'The wardrobe and separate walk-in closet are part of the ordered layout.'],
  bath: [
    'Norr 01 Vit · Poem 60',
    'The glass corner shower is 80 × 80 cm. The two laundry machines stay side by side.',
  ],
  wc: ['Poem 50 · Norr 01 Vit', 'The guest WC has a 50 cm oak vanity, white walls and a tiled floor.'],
  closet: ['Elfa storage', 'The rail and shelf layout illustrates what might fit.'],
  hall: [
    'Hall proportions',
    'The entrance spans about 2 m wall to wall. The passage between the bathroom wall and the sliding wardrobe is about 1.30 m wide. Furniture and fittings take up some of that space.',
  ],
  deck: [
    'East-facing terrace',
    'About 3 m deep. The screen separates your terrace from house 119. The shed is at the south end.',
  ],
  side: [
    'South boundary',
    'The hedge follows the diagonal in the site sketch, then runs along the shared parking area to the shed. There’s about 2.45 m of grass beside the house. Hedge heights are illustrative.',
  ],
  garden: [
    'Approximate landscape',
    'The site sketch shows a slope east of the deck. Check boundaries and permissions before landscaping.',
  ],
};
function fitNote(s, p) {
  const issue = rideFit(p, s.d);
  return `<div class="ride-fit${issue ? ' tight' : ''}">${icon(issue ? 'info' : 'check', 17)}<div>
    <strong>${issue ? 'Riding space is tight' : 'Riding space is clear'}</strong>
    <p>${issue ? escape(issue) + '. ' : ''}${s.mode === 'plan' ? 'The dashed outline shows 120 × 150 cm. Check door swings separately.' : 'The Ride needs a 120 × 150 cm area including space to get on and off.'}</p>
  </div></div>`;
}
const layoutKeys = new Set([
  'seating',
  'dining',
  'bedWall',
  'desks',
  'guestUse',
  'second',
  'entry',
  'closetUse',
  'outdoor',
  'maturity',
  'growth',
  'green',
  'tree',
  'southHedge',
  'sideBed',
  'path',
  'park',
  'headlamps',
  'welcome',
  'trellis',
  'hedge',
  'rideLayout',
  'bikeStorage',
  'bikeOffice',
]);
const finishKeys = new Set([
  'tv',
  'rug',
  'livingBlind',
  'sheer',
  'floorTone',
  'kitchenBlind',
  'ktextile',
  'head',
  'slatHeight',
  'bedBlind',
  'drape',
  'studyWall',
  'studyBlind',
  'officeCurtain',
  'guestPanel',
  'guestCurtain',
  'guestBlind',
  'hallPanel',
  'runner',
  'towel',
  'wcTowel',
  'deckFinish',
]);
const shadeKeys = new Set(['pergola', 'coverZone', 'louvres', 'shade']);
function roomFields(s) {
  const c = s.d.cfg,
    r = s.room;
  const bounds = planFor(c).roomRects;
  const pieces = s.d.pieces.filter((p) => roomAt(p.x, p.z, bounds) === r);
  const gym = cyclingRoom(c),
    office = officeRoom(c);
  let keys = Object.keys(groups[r]).filter((k) => k !== 'cycleRoom');
  let pairing = '',
    equipment = '';
  if (smallRoom(r)) {
    pairing = `<div class="room-use"><p>Room use · Bedrooms 2 &amp; 3</p>${field(s, 'cycleRoom')}`;
    if (!c.cycleRoom) {
      pairing += '<p class="field-hint">Choose a bedroom for both bikes. The other becomes the office.</p>';
    } else {
      const target = r === gym ? office : gym;
      pairing += `<button class="room-switch" data-room="${target}"><span>${icon(target === office ? 'chair' : 'bike', 17)}View ${roomName(target, c).toLowerCase()}</span><small>Bedroom ${target === 'study' ? 2 : 3}${icon('next', 14)}</small></button>`;
      const finishes = r === 'study' ? ['studyWall', 'officeCurtain'] : ['guestPanel', 'guestCurtain'];
      keys =
        r === office
          ? ['bikeOffice', 'deskTop', 'storage', ...finishes]
          : ['rideLayout', 'bikeStorage', 'ridePad', 'rideFan', ...finishes];
      if (r === gym) {
        const ride = s.d.pieces.find((v) => v.id === 'ride');
        equipment = ride
          ? `<div class="ride-actions">
          ${s.flat ? '' : `<button data-act="saddle">${icon('bike', 18)}Saddle view</button>`}
          <button data-act="ridePlan">${icon('plan', 16)}Floor space</button></div>${fitNote(s, ride)}`
          : '<p class="field-hint">Pick a Zwift Ride layout to put the trainer back.</p>';
        equipment +=
          '<p class="fit-source">The black Aeroad and 11-inch iPad are approximate. <a target="_blank" rel="noopener noreferrer" href="https://nordic.wahoofitness.com/products/zwift-ride-with-wahoo-kickr-core-2">Zwift Ride dimensions</a></p>';
      }
    }
    pairing += '</div>';
  }
  const sections = { layout: [], furniture: [], shade: [], finishes: [] };
  for (const k of keys) {
    const html = field(s, k);
    if (!html) continue;
    const group = layoutKeys.has(k)
      ? 'layout'
      : finishKeys.has(k)
        ? 'finishes'
        : shadeKeys.has(k)
          ? 'shade'
          : 'furniture';
    const camera =
      k === 'shelving' && s.mode === 'walk'
        ? `<div class="furnish-view"><button data-act="shelfView">${icon('eye', 17)}View shelves &amp; lamp</button></div>`
        : '';
    const hint =
      k === 'outdoor' && !s.d.pieces.some((p) => p.k === 'alfresco')
        ? '<p class="field-hint">Choose Dining or Both for table settings under Furniture. A parasol is available under Shade when the pergola is off.</p>'
        : '';
    sections[group].push({ k, html: camera + html + hint });
  }
  const picker = pieces.length
    ? `<div class="piece-picker"><label for="roomPiece">Select furniture</label><div><select id="roomPiece">${join(pieces.map((p, i) => `<option value="${escape(p.id)}">${i + 1}. ${escape(kindName(p))} · ${measureLabel(p)}</option>`))}</select><button class="secondary" data-act="inspectPiece">Inspect</button></div></div>`
    : '';
  const titles = { layout: 'Layout', furniture: 'Furniture', shade: 'Shade', finishes: 'Finishes' };
  let first = true;
  return join(
    Object.entries(sections).map(([id, items]) => {
      const lead = id === 'layout' ? pairing : id === 'furniture' ? picker : '';
      if (!lead && !items.length) return '';
      const values = items.slice(0, 2).map(({ k }) => {
        if (adjusted(s.d, k)) return 'Custom';
        if (labels[k].type === 'toggle') return labels[k].label + (c[k] ? ' on' : ' off');
        return valueName(c, k);
      });
      if (id === 'furniture' && pieces.length)
        values.splice(1, 1, `${pieces.length} ${pieces.length === 1 ? 'piece' : 'pieces'}`);
      const open = first;
      first = false;
      return `<details data-section="${id}" ${open ? 'open' : ''}><summary><span>${titles[id]}</span><small>${escape(values.join(' · '))}</small>${icon('down', 16)}</summary>
      <div class="section-body">${lead}${join(items.map((item) => item.html))}${id === 'layout' ? equipment : ''}</div></details>`;
    }),
  );
}
function editActions() {
  return `<div class="studio-actions edit-actions"><button data-act="edit3d" title="Drag and turn furniture (E)">${icon('edit', 16)}Edit in 3D</button><button data-act="arrange">${icon('plan', 16)}Open floor plan</button></div>`;
}
export function roomPanel(s) {
  const c = s.d.cfg;
  const note =
    s.room === 'hall' && (c.survey?.hall || c.survey?.study)
      ? [
          'Hall proportions',
          `The entrance spans ${(4.496 - measurement(c, 'study') - 0.097).toFixed(3)} m. The passage to the wardrobe is ${measurement(c, 'hall').toFixed(3)} m wide, before furniture.`,
        ]
      : s.room === 'front'
        ? [
            parkingLabel(c),
            c.survey?.bayWidth || c.survey?.bayLength
              ? parkingNote(c)
              : 'A centred Superb leaves about 8 cm at each end. Check on site before adding planters.',
          ]
        : fixedNote[s.room];
  const measure = s.mode === 'walk' && (s.room === 'hall' || (s.room === 'side' && s.d.cfg.southHedge !== 2));
  return `${navPanel(s)}<div class="scroll"><div class="fields">
    ${!s.editing && s.mode !== 'plan' ? `<div class="studio-actions room-shortcuts"><button data-act="edit3d" title="Drag and turn furniture (E)">${icon('edit', 16)}Edit in 3D</button><button data-act="place">${icon('map', 17)}Neighbourhood</button></div>` : ''}
    ${s.editing ? `<div class="edit-help">${icon('move', 18)}<p>Drag a piece to move it. Use the round handle to turn it. Tap a wall, floor or curtains to change a finish.</p></div>` : checkEntry(s)}
    ${measure ? `<button class="width-toggle" data-act="widths" aria-pressed="${!!s.widths}">${icon('measure', 17)}${s.widths ? 'Hide' : 'Show'} ${s.room === 'hall' ? 'hall widths' : 'lawn width'}</button>` : ''}
    <div class="room-sections" data-room-key="${s.room}">${roomFields(s)}</div>
    </div>
    ${note ? `<button class="material-info" data-act="project"><span>${icon('info', 17)}${note[0]}</span><p>${note[1]}</p></button>` : ''}
    <button class="wide secondary copy-entry" data-act="roomCopies">${icon('copy', 17)}Room copies</button>
    <div class="small-actions"><button data-act="resetRoom">${icon('reset', 15)} Reset room</button></div>
    </div>${footer(s)}`;
}
export function savedAlternatives(s) {
  const option = (value, v) => `<option value="${escape(value)}">${escape(v.name)}</option>`;
  const group = (label, items) =>
    items.length ? `<optgroup label="${label}">${items.join('')}</optgroup>` : '';
  const local = group(
    'On this device',
    s.versions.map((v, i) => option('v' + i, v)),
  );
  if (!local) return '';
  return `<div class="saved-alternative"><span>Saved designs</span><div class="light-rooms">
    <select aria-label="Compare a saved design from this angle" data-saved-alternative>${local}</select>
    <button data-view-diff="saved">${icon('compare', 16)}Compare</button>
    </div></div>`;
}
export function panelHead(title, sub = '', back = 'toRoom') {
  return `<div class="room-head sub-head">${tool(back, 'back', back === 'toRoom' ? 'Back to room' : 'Back', 'circle')}<div><h2>${escape(title)}</h2>${sub ? `<p>${escape(sub)}</p>` : ''}</div><button class="mobileToggle" data-act="mobile" aria-label="Toggle panel">${icon('up')}</button></div>`;
}
export function finishPanel(s, k) {
  const area = Object.keys(panelFields).find((r) => panelFields[r] === k);
  const surface = area ? wallRun(s.d.cfg, area) : null;
  const title = area
    ? 'Feature wall'
    : k === 'floorTone'
      ? 'Oak floor'
      : k === 'deckFinish'
        ? 'Terrace'
        : 'Curtains';
  return `${panelHead(title, k === 'floorTone' ? 'Whole house' : roomName(s.room, s.d.cfg))}
    <div class="scroll"><div class="fields">
    ${field(s, k)}${k === 'head' ? field(s, 'slatHeight') : ''}
    ${area ? `<button class="wide secondary swap-piece" data-act="shopWall">${icon('catalogue', 17)}Compare wall panels</button>` : ''}
    ${
      surface?.sku
        ? `<button class="price-piece" data-act="budget">${icon('budget', 19)}<span>
      <b>${surface.qty} panels · ${cm(surface.width)} cm wide</b><small>Check the room budget</small></span>${icon('next', 16)}</button>`
        : ''
    }
    <p class="fine">${k === 'floorTone' ? 'The same oak runs through the dry rooms. Ek Taranto is the original finish. The other tones are visual studies.' : area ? 'Choose a colour or slats. Select another surface or drag a piece to keep editing.' : 'Select a finish here or tap another object.'}</p>
    </div><button class="wide secondary" data-act="toRoom">Back to room</button></div>${footer(s)}`;
}
export function editBar(s, p) {
  const action = (act, glyph, text) => tool(act, glyph, text, 'edit-action');
  return `<div class="edit-strip float-bar" role="group" aria-label="3D editing tools" ${p ? 'data-active-piece="' + p.id + '"' : ''}>
    <button class="edit-action snap" data-act="snap" aria-label="Snap to walls and furniture" title="Snap to walls and furniture. Hold Alt to bypass." aria-pressed="${s.snap !== false}">${icon('magnet', 18)}<span>Snap</span></button>
    <i></i>
    ${
      p
        ? `${action('rotate', 'rotate', 'Rotate 90°')}${action('copy', 'copy', 'Duplicate')}${alternatives(s.d, p).length ? action('shopPiece', 'catalogue', 'Matching products') : action('pricePiece', 'budget', 'Budget for this piece')}${action('delete', 'remove', 'Remove')}`
        : `<button data-act="add" class="edit-action add-piece">${icon('plus', 17)}Add furniture</button>${action('roomCopies', 'copy', 'Room copies')}`
    }
    <i></i><button class="finish-edit" data-act="finishEdit">Finish editing</button></div>`;
}
function itemFields(s, p) {
  const keys = pieceFinishes(p, s.d.cfg);
  if (p.id === 'books') keys.unshift('shelving');
  if (p.id === 'sofa') keys.unshift('sofaModel', 'gorSize', 'chaise');
  return join(keys.map((k) => field(s, k)));
}
export function itemPanel(s, p, gaps = true) {
  if (s.mode !== 'plan' && !s.editing) {
    return `${panelHead(kindName(p), roomName(s.room, s.d.cfg) + ' · ' + measureLabel(p))}
      <div class="scroll"><div class="fields">${editActions()}
      ${itemPricing(s.d, p)}
      <button class="wide secondary" data-act="toRoom">Back to room</button></div></div>${footer(s)}`;
  }
  const [w0, w1, d0, d1] = sizeLimits(p);
  const n = kindName(p);
  const measure = `<div class="two-fields"><label>Width <span>cm</span><input id="width" required type="number" step="1" min="${w0}" max="${w1}" value="${cm(p.w)}"></label><label>Depth <span>cm</span><input id="depth" required type="number" min="${d0}" max="${d1}" step="1" value="${cm(p.d)}" ${p.k === 'round' ? 'disabled' : ''}></label></div>`;
  const isSet = ['round', 'long', 'banquette', 'desk', 'pair', 'bistro', 'alfresco'].includes(p.k);
  return `${panelHead(n, roomName(roomAt(p.x, p.z, planFor(s.d.cfg).roomRects), s.d.cfg) + ' · ' + measureLabel(p))}
    <div class="scroll">
    ${!s.editing ? `<div class="piece-preview">${iconPlan(p.k, s.d.cfg, p)}</div>` : ''}
    ${pickable(p) ? `<form id="resizeForm">${measure}<button class="wide secondary" type="submit">Apply size</button></form>` : ''}
    ${p.sku ? '<p class="fine">Catalogue dimensions are fixed. The model approximates the product and any chair space.</p>' : isSleeper(p) ? '<p class="fine">This model has fixed dimensions. Check the fit and fabric against Sweef’s specifications.</p>' : `<p class="fine">${isSet ? 'The footprint includes the chairs. ' : p.k === 'sofa' && p.ch ? 'Depth is for the main seat. The chaise reaches about ' + cm(p.d * 1.675) + ' cm. ' : ''}Sizes are estimates. Check your own furniture before deciding.</p>`}
    ${p.k === 'rug' || s.editing ? '' : `<button class="switch show-gaps" data-act="gaps" role="switch" aria-checked="${gaps}"><span>Show gaps</span><i></i></button>`}
    <div class="move-piece" role="group" aria-label="Move by 5 cm">
      <span>Move 5 cm</span>${join(['left', 'up', 'down', 'right'].map((dir, i) => `<button data-nudge="${i}" aria-label="Move ${dir} 5 cm">${['←', '↑', '↓', '→'][i]}</button>`))}
    </div>
    <div class="piece-actions">
      <button data-act="rotate">${icon('rotate', 20)}Rotate 90°</button>
      <button data-act="copy">${icon('copy', 19)}Duplicate</button>
      <button class="remove" data-act="delete">${icon('remove', 19)}Remove</button>
    </div>
    <div class="angle-tools"><button data-act="rotateLeft" title="Turn 15 degrees anticlockwise">−15°</button><span>Angle ${(360 - (p.a % 360)) % 360}°</span><button data-act="rotateRight" title="Turn 15 degrees clockwise">+15°</button></div>
    <p class="fine keys-info">Arrow keys move 5 cm. Hold Shift for 1 cm.${s.editing ? ' Drag the round handle to turn.' : ' Gaps use the plan outlines. Allow extra room for door swings and chairs.'}</p>
    <div class="fields item-finishes">${itemFields(s, p)}</div>
    ${p.k === 'media' && s.room === 'living' ? `<button class="wide secondary swap-piece" data-act="shopWall">${icon('catalogue', 17)}Compare wall panels</button>` : ''}
    ${p.k === 'ride' ? fitNote(s, p) : ''}
    ${isSleeper(p) ? pullField(s, p) : ''}
    ${itemPricing(s.d, p)}
    <button class="wide secondary" data-act="finishPiece">Back to room</button>
    </div>${footer(s)}`;
}
export function catalogPanel(s) {
  const groups = [
    ['Living & dining', ['sofa', 'chair', 'table', 'media', 'round', 'long', 'banquette']],
    ['Sweef sofa beds', Object.keys(sleepers)],
    ['Work & sleep', ['desk', 'pair', 'bed', 'single', 'bedside']],
    ['Cycling', ['ride', 'aeroad', 'bikeRack', 'turboFan']],
    [
      'Storage & accents',
      ['stringshelf', 'sinnerlig', 'bookcase', 'sideboard', 'bench', 'rug', 'pouf', 'plant', 'floorlamp'],
    ],
    [
      'Outdoors',
      [
        'lounger',
        'trolley',
        'decksofa',
        'deckchair',
        'decktable',
        'alfresco',
        'bistro',
        'planter',
        'veg',
        'pot',
      ],
    ],
  ];
  return `${panelHead('Add furniture', roomName(s.room, s.d.cfg))}
    <div class="scroll catalog"><button class="wide secondary" data-act="catalogue">${icon('catalogue', 17)}Shop products &amp; finishes</button><p class="fine">Or add a piece below. Outdoor furniture goes on the terrace when you’re indoors.</p>${join(groups.map(([h, ks]) => `<h3>${h}</h3><div>${join(ks.map((k) => `<button data-add="${k}">${iconPlan(k, s.d.cfg)}<span>${escape(catalog[k][0])}${sleepers[k] ? ' · ' + cm(sleepers[k].w) + ' cm' : ''}</span></button>`))}</div>`))}</div>`;
}
export function designsPanel(s) {
  const area = roomSet(s.room).length === 2 ? 'Bedrooms 2 & 3' : roomName(s.room, s.d.cfg);
  const row = (v, id, saved) => {
    const { name, desc, note, d, spot } = v;
    let preview = d;
    if (s.roomOnly)
      try {
        preview = roomVersion(s.d, d, s.room);
      } catch (e) {
        return `<article class="version room-error"><h3>${escape(name)}</h3><p>${escape(e.message)}</p></article>`;
      }
    const label = validSpot(spot)
      ? spot.place
        ? placeName(spot.place.id)
        : spot.mode === 'walk'
          ? roomName(spot.room, d.cfg) + (spot.view.seat ? ' · Seated' : '')
          : spot.mode === 'plan'
            ? spot.clearance
              ? 'Check a route'
              : 'Floor plan'
            : spot.mode === 'doll'
              ? 'Overview'
              : 'Exterior'
      : '';
    const current = sameDesign(s.d, preview);
    const key = (saved ? 'v' : 'p') + id;
    const tools = saved
      ? `<button data-edit="${id}" aria-label="Edit saved version" title="Edit name and notes">${icon('edit', 15)}</button><button data-trash="${id}" aria-label="Delete saved version" title="Delete version">${icon('remove', 15)}</button>`
      : '';
    const box = dimensions(houseBox, false, 0.04).join(' ');
    return `<article class="version">
      <button class="version-body" data-compare="${key}" ${current ? 'disabled' : ''} title="Compare ${escape(name)}">
        <svg viewBox="${box}" aria-hidden="true">${linework(preview, { mini: true, highlight: s.roomOnly ? s.room : null })}</svg>
        <span><strong>${escape(name)}</strong><small>${escape(note || desc || 'Saved on this device')}</small></span></button>
      <div class="version-links">${label && !s.roomOnly ? `<button class="revisit" data-revisit="${key}" title="Review the design and restore its saved viewpoint">${icon('pin', 15)}${current ? 'Open viewpoint' : 'Review with viewpoint'} · ${label}</button>` : ''}</div>
      <div class="version-tools"><button data-compare="${key}" ${current ? 'disabled' : ''}>${current ? 'Current' : icon('compare', 15) + 'Compare'}</button>
      ${tools}</div></article>`;
  };
  return `${panelHead('My designs', 'Review changes before applying')}
   <div class="scroll library"><p class="fine" data-autosave>Your working design saves automatically in this browser. Save a version to keep a named snapshot.</p>
   <div class="library-actions"><button class="wide primary" data-act="save">${icon('save', 17)}Save version</button></div>
   <button class="wide secondary designs-budget" data-act="budget">${icon('budget', 17)}Budget <span>${money(spending(s.d).buy)} planned</span></button>
   <button class="wide secondary designs-budget" data-act="roomCopies">${icon('copy', 17)}Room copies <span>${area}</span></button>
   <div class="use-scope">
     <h3>Apply and compare</h3>
     <div class="options segment"><button data-apply="all" aria-pressed="${!s.roomOnly}">Whole house</button><button data-apply="room" aria-pressed="${s.roomOnly}">${area}</button></div>
     ${s.roomOnly ? `<p class="fine">Only ${roomSet(s.room).length === 2 ? 'the two rooms that share the desks' : 'the ' + area.toLowerCase()} will change.</p>` : ''}
   </div>
   <h3>Saved versions</h3>
   ${s.versions.length ? join(s.versions.map((v, i) => row(v, i, true))) : '<p class="fine">Save a version with a name and a note, then compare it with your next idea.</p>'}
   <h3>Starting points</h3>${join(s.presets.map((v, i) => row(v, i, false)))}

   </div><div class="footer"><button class="wide secondary" data-act="import" title="Bring in designs from a shared HTML file">${icon('folder', 17)}Import</button><button class="wide secondary" data-act="export">${icon('share', 17)} Share or back up</button></div>`;
}
export function roomList(s) {
  const row = (k) =>
    `<button data-room="${k}" class="menu-row" aria-pressed="${yes(s.room === k)}"><span>${roomName(k, s.d.cfg)}${smallRoom(k) && s.d.cfg.cycleRoom ? `<small>${k === 'study' ? 'Bedroom 2' : 'Bedroom 3'}</small>` : ''}</span>${s.room === k ? icon('check', 16) : ''}</button>`;
  return `<div class="choice-list"><h4>Indoors</h4>${join(keys.filter((k) => !rooms[k].outside).map(row))}<h4>Outdoors</h4>${join(keys.filter((k) => rooms[k].outside).map(row))}</div>`;
}
export function weatherList(s, wind = 0) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  return `<section class="weather-list"><h4>Weather</h4>
    <div role="group" aria-label="Weather">${conditions.map((name, i) => `<button data-weather="${i}" aria-pressed="${s.weather === i}">${icon(weatherIcons[i], 19)}${name}</button>`).join('')}</div>
    <h4>Wind</h4>
    <div role="group" aria-label="Wind" class="wind-controls">${['Still', 'Breeze', 'Gusts'].map((name, i) => `<button data-wind="${i}" aria-pressed="${(reduced ? 0 : wind) === i}"${reduced && i ? ' disabled' : ''}>${name}</button>`).join('')}</div>
    ${reduced ? '<p>Paused for reduced motion.</p>' : ''}</section>`;
}
export function timeList(s) {
  return (
    (typeof s.time === 'object'
      ? ''
      : `<button class="menu-row study-entry" data-act="study">${icon('sun', 18)}<span>Sun study<small>Pick a date &amp; time</small></span></button>`) +
    join(
      times.map(
        ({ name }, i) =>
          `<button data-time="${i}" class="menu-row" aria-pressed="${yes(s.time === i)}">${icon(sunIcons[i], 18)}<span>${name}</span>${s.time === i ? icon('check', 15) : ''}</button>`,
      ),
    )
  );
}
export function projectInfo(s) {
  const c = s.d.cfg,
    count = Object.keys(c.survey || {}).length;
  const finishes = [
    ['#c4ae91', 'Pale oak', 'Floorboards'],
    ['#8d947f', 'Muted green', 'Kitchen fronts'],
    ['#252427', 'Dark composite', 'Worktop'],
    ['#f5f2ee', 'Glazed white', 'Splashback'],
    ['#d7d4cf', 'Light aggregate', 'Entrance and wet rooms'],
  ];
  return `<div class="project"><div class="project-brand">${wordmark}<div><h2>Hus 120</h2><p>Home and garden studio</p></div></div>
    <div class="facts"><div><strong>90 m²</strong>One level</div><div><strong>3</strong>Bedrooms</div><div><strong>${measurement(c, 'ceiling')} m</strong>Ceilings</div></div>
    <button class="wide secondary" data-act="measurements">${icon('measure', 17)}House measurements${count ? ' · ' + count + ' recorded' : ''}</button>
    <h3>Example finishes</h3><div class="samples">${join(finishes.map(([color, n, txt]) => `<div><div class="finish-swatch" style="background:${color}"></div><strong>${n}</strong><span>${txt}</span></div>`))}</div>
    <h3>How the house was modelled</h3><p>The right half of the 90 m² standard plan is taken to be house 120. It keeps the bedroom 3 wall and has no kitchen island. The entrance faces west and the terrace faces east. The party wall faces north. The shed sits at the south end of the deck. The roof and window proportions use the showcase house as a reference.</p>
    <p>The starting design illustrates a pale chaise, round table and spindle chairs, shared desk, green curtains and walnut headboard wall. Wall treatments are illustrative options.</p>
    <p>The neighbourhood follows the drawing of 20 homes and their paths, hedges and parking areas. Later phases are shown as open land. Window positions on other homes, water levels, heights and views are estimates.</p>
    <p>Wall positions were scaled from the sales plan. Furniture sizes, seat heights, glazing, fixtures, hinges, vehicle openings, accessories, landscaping, distant buildings, colours and light are illustrative. Check final dimensions and clearances on site before ordering or fitting anything.</p>
    <p class="source">Based on the OBOS sales plan, printed pp. 18–19, 27 and 29, the site sketch, selected finishes, apartment and showcase photos. Original photos stay outside the planner. Detailed objects, surface scans and sky panoramas come from Poly Haven under CC0.</p>
    <button class="wide secondary" data-act="help">${icon('help', 17)}How to use the planner</button></div>`;
}
export function guide(s) {
  return `<h2>Explore together</h2><div class="guide">
   <div>${icon('walk', 23)}<section><h3>Walk</h3><p>Drag to look around. Click or tap the floor to walk. Use W A S D to move or the arrow keys to walk and turn. Pick a room on the map or in the room list. Select a doorway marker to step through. The eye menu lets you set your eye height and field of view, straighten the walls and toggle the markers. Auto frames each room. Photo 24 mm matches a phone camera. Try Wide 16 mm to see more of the hall. Select the view name between the arrows to jump to an angle.</p></section></div>
   <div>${icon('map', 22)}<section><h3>Neighbourhood &amp; privacy</h3><p>Choose Street level and tap a number on the map or press the left and right arrow keys. In Privacy, choose a seat in Target or check the window. Reverse the view, change the hedge or blind and try the same view at night. Side view marks the first obstacle. Save a version to keep your viewpoint.</p></section></div>
   <div>${icon('bulb', 22)}<section><h3>Lighting</h3><p>Choose Lighting for time of day, sun study, weather and wind. In Room lights, tap a switch in the room or expand a lamp to set brightness and warmth. The room selector changes which lights you control. Visit moves the camera there. Auto follows the sky. Reduced motion keeps the scene still.</p></section></div>
   <div>${icon('edit', 22)}<section><h3>Edit in 3D</h3><p>Choose Edit in 3D or press E. To select a small piece, open Furniture, choose it from the list and select Inspect. Drag a piece to move it. Turn it with the round handle or tap the handle to rotate 15°. Snap finds nearby wall faces, furniture edges and centres. Hold Alt or turn off Snap to move freely. An overlap returns the piece to its starting point. Arrow keys move 5 cm, or 1 cm with Shift. Press R to rotate the selection by 90° or Escape to cancel a drag. Back to room clears the selection. Finish editing returns to navigation.</p>
    <p>Tap the oak floor, deck boards, curtains or a feature wall to try finishes. The oak floor applies throughout the dry rooms. On a phone, swipe the room header up or down. Use the three dots for the mini map, zoom and help. Choose Photo for downloads in 3D.</p></section></div>
   <div>${icon('catalogue', 22)}<section><h3>Catalogue and budget</h3><p>Choose Add furniture to place a piece or Shop products &amp; finishes to browse the catalogue. Select an item to see its price and matching products. Check dimensions and finishes, swap an item, add another, or keep it on the budget alone. Prices are editable estimates in SEK. Choose Add a price to track a piece without a quote.</p><p>Only Want to buy counts towards the spending limit. Tap a price to enter a quote or find the piece in its room. Compare budgets for saved versions, optionally including undecided ideas. Shared designs include the current budget. Backups also include saved versions and their budgets.</p></section></div>
   <div>${icon('copy', 22)}<section><h3>Room copies</h3><p>Save a named room arrangement in this browser. Use Compare or Apply to try it without changing your other rooms, measurements or house budget. Bedrooms 2 and 3 stay paired for desk and bike layouts. Apply the room copy before exporting the house.</p></section></div>
   <div>${icon('swing', 22)}<section><h3>Try the space</h3><p>Open Checks for all six temporary tests and Privacy. The adjacent shortcut starts the suggested test. Privacy uses the live design. Select a door, drawer or wardrobe in the room or in the panel. Use the slider to pause at any position. Try the car doors and boot with the planter moved, carry the Aeroad to the hall or walk past a pulled-out sofa. The return arrow and Escape leave the test and restore the layout. Choose Review changes, then Apply layout to keep a new arrangement. Undo restores the previous one. Clearances are estimates. Check dimensions in person before making plans.</p></section></div>
   <div>${icon('chair', 22)}<section><h3>Sit down</h3><p>Choose the chair icon in Walk, then a seat anywhere in the house or garden. Drag to look around or face the screen. For seats by an outside wall, reopen Seats and choose Check privacy from here. The TV readout shows distance to the centre and the angle from edge to edge. Use the camera arrows to try nearby seats. Stand up with Escape, a walking key or the Stand up button.</p></section></div>
   <div>${icon('sun', 22)}<section><h3>Sun study</h3><p>Choose Sun study in the lighting menu. Set a Swedish date and time or pick a season, then drag the time slider or play the day. In Garden, try Tree view with Apple blossom or Leaf fall. Compare young and mature planting, then go to Terrace to try different deck boards, sunbeds and adjustable pergola slats. These dates show approximate growth. The terrace faces about 96° from north. Solar angles use a regional reference, with approximate landscaping and clear-sky lighting. Sunrise and sunset assume a level horizon.</p></section></div>
   <div>${icon('aperture', 22)}<section><h3>Saved angles</h3><p>Press P or choose Saved angles &amp; gallery in Photo. Store up to 12 angles in this browser. The gallery reuses previews in this browser and prioritises visible views after edits. Use the bookmark in Floor plan to review them or download a sheet. Rooms follows your layout from nine angles. Showcase adds seven exterior views.</p></section></div>
   <div>${icon('aperture', 22)}<section><h3>Photo</h3><p>Open Photo to download a PNG, render a still or save an angle. Saved angles follow your current furniture. Save version preserves a layout. Reflections follow your design while you walk. Choose Render photo or press R outside Edit for a still. Open Frame &amp; light to crop and adjust exposure or warmth. Standard is faster. Ultra refines reflected light, shadows and fine detail. On supported devices, Ray trace adds more precise shadows and colour reflected between nearby surfaces. Studio makes the largest PNGs and takes longest. Tap the preview to focus on a detail or leave the whole room sharp. For quicker previews, turn off Refine still previews in Camera settings. In Driveway, choose Away or either parking direction to watch the car move in Walk, Overview or Exterior. Auto lights come on while moving and in the evening.</p></section></div>
   <div>${icon('doll', 22)}<section><h3>Overview</h3><p>Drag to orbit and scroll or pinch to zoom. Shift-drag to pan. Click a room to step inside. Whole plot shows the entire garden. The lighting menu keeps the same time of day across all 3D views. Choose Exterior for the roof and driveway, then choose Terrace to orbit the back.</p></section></div>
   <div>${icon('plan', 22)}<section><h3>Floor plan</h3><p>On smaller screens, open Plan tools. Choose House measurements to replace plan estimates with measurements for this design. Drag pieces to move them. Select one to see gaps, resize, turn or duplicate it. Drag a blank area to pan, scroll to zoom, or choose Measure distance and tap two points. Red means a piece overlaps a wall, fixed feature, doorway or other furniture. Check door swings and measurements on site.</p></section></div>
   <div>${icon('measure', 22)}<section><h3>Check a route</h3><p>In Floor plan, choose Check a route to see where a 60 or 80 cm circle can fit. Green fits 80 cm, amber fits 60 cm, and coral marks narrower spots. Tap open floor for a route from the entrance and its narrowest width. Move a piece or extend the sofa to recalculate. The estimates use a 2.5 cm grid, fully open doors and chairs in their pictured positions. They exclude door swings, people, steps and changes of level.</p></section></div>
   <div>${icon('stack', 22)}<section><h3>Compare and share</h3><p>Save a version, make changes, then open My designs and choose Compare. Drag across the same view to see the differences. Choose Review changes for a list by room and jump between the views. Switch from Whole house to the current room to try just that part. Apply design and viewpoint restores the saved camera too. Share current design includes its budget. Back up all versions also includes saved versions, notes and their budgets. Import adds versions from a shared file to this browser.</p></section></div>
   </div><p class="fine">Press 1, 2 or 3 for the three views, H to hide the panel, and ? for help. Use ⌘/Ctrl Z to undo. New room layouts replace the preset furniture for that room. Added pieces are kept.</p>`;
}

export function changeList(s, v, trial = false) {
  const sections = designChanges(s.d, v.d);
  // A preset describes its included furniture, but a deliberately
  // omitted coffee table also deserves an explicit line in the review.
  if (trial && s.d.pieces.some((p) => p.id === 'coffee') && !v.d.pieces.some((p) => p.id === 'coffee')) {
    const living = sections.find((g) => g.key === 'living');
    if (living && !living.changes.some(([, value]) => value === 'Removed'))
      living.changes.push(['Coffee table', 'Removed']);
  }
  const title = escape(v.name),
    note = escape(v.note || v.desc || '');
  return `<h2>What changes?</h2>
    <p class="review-title">Current → <strong>${title}</strong></p>
    ${budgetSummary(s.d, v.d)}
    ${note ? `<blockquote>${note}</blockquote>` : ''}
    ${join(
      sections.map(
        ({ key, changes }) => `<section class="review-room">
      <header><h3>${roomName(key, v.d.cfg)}</h3>
      ${s.flat || trial || s.compare === 'view-diff' ? '' : `<button data-review="${key}" aria-label="Compare in ${roomName(key, v.d.cfg)}">View ${icon('next', 14)}</button>`}</header>
      <dl>${join(changes.map(([n, v]) => `<div><dt>${escape(n)}</dt><dd>${escape(v)}</dd></div>`))}</dl>
    </section>`,
      ),
    )}
    ${trial ? '' : '<button class="wide secondary" data-act="close">Back to comparison</button>'}`;
}
