import { keys, rooms } from '../house/site.js';
import { offer, products, priceDate, wallRun } from '../furniture/products.js';
import {
  states,
  tidyBudget,
  lines,
  finishLabel,
  spending,
  addLine,
  removeLine,
  setLimit,
  updateLine,
  maxUnit,
  money,
  budgetDelta,
  difference,
  exportList,
} from '../planner/budget.js';
import { placeProduct, targets } from '../planner/placement.js';
import { icon, escape as esc } from './icons.js';
import { kindName } from '../planner/design.js';
import { roomName, officeRoom } from '../planner/ride-room.js';
import { download, stamp } from '../planner/storage.js';

const refs = Object.keys(products),
  groups = ['All', ...new Set(refs.map((k) => products[k].group))];
const nameOf = (r) => (r?.sku ? products[r.sku].name : r?.label);
const link = (url, title) =>
  `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(title)} ${icon('external', 14)}</a>`;
const option = (value, label, current) =>
  `<option value="${esc(value)}" ${value === current ? 'selected' : ''}>${esc(label)}</option>`;
const image = (sku, i = 0) =>
  `<img width="480" height="320" alt="" src="${require('../../assets/products/' + sku + '-' + i + '.webp')}">`;
const searchKey = (s) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
const countLabel = (n, unit) => n + ' ' + unit + (n !== 1 ? 's' : '');
const dimension = (n) => Number((n * 100).toFixed(1)) + ' cm';
const title = (p) => esc(p.brand) + ' · ' + esc(p.name);
const named = (r, cfg) =>
  roomName(r, cfg) +
  (r === 'study' && cfg.cycleRoom ? ' · Bedroom 2' : r === 'guest' && cfg.cycleRoom ? ' · Bedroom 3' : '');
const numberInput = (field, label, value, min = 0, max = maxUnit) =>
  `<label>${label}<input type="number" inputmode="numeric" name="${field}" value="${value}" min="${min}" max="${max}" required step="1"></label>`;
export function budgetWarning(current, next) {
  const rows = current.cfg.budget?.rows;
  if (!rows?.length) return '';
  const reconciled = tidyBudget(next);
  const kept = new Set(reconciled.cfg.budget?.rows.map((r) => r.id));
  const lost = rows.filter((r) => !kept.has(r.id));
  if (!lost.length) return '';
  return `<p class="cost-reset" role="status">This change resets these prices and purchase decisions.${lost.map((r) => `<br><b>${esc(nameOf(r))}</b> · ${esc(roomName(r.room, current.cfg))} · ${money(r.unit)} · ${states[r.state]}`).join('')}<br>Planned total · ${money(spending(current).buy)} → ${money(spending(reconciled).buy)}</p>`;
}
export function alternatives(d, p) {
  return refs.filter((k) => targets(d, k, p.r).some((v) => v.id === p.id));
}
export function itemPricing(d, p) {
  const r = lines(d).find((v) => v.id === 'p:' + p.id),
    item = r?.sku ? offer(r.sku, r.variant) : null;
  const similar = alternatives(d, p);
  return `${similar.length ? `<button class="wide secondary swap-piece" data-act="shopPiece">${icon('catalogue', 17)}${similar.length === 1 ? 'View in catalogue' : 'Try alternatives · ' + similar.length}</button>` : ''}
    <button data-act="pricePiece" class="price-piece">
      ${item ? image(item.sku, item.variant) : icon('budget', 21)}<span><b>${item ? title(item) : r ? esc(r.label) : 'Add a price'}</b>
      <small>${r ? states[r.state] + ' · ' + money(r.unit) : 'Track this piece in your budget'}</small></span>${icon('next', 16)}
    </button>`;
}
export function budgetSummary(a, b) {
  const { before, after, total } = budgetDelta(a, b);
  if (!before.buy && !after.buy && !a.cfg.budget && !b.cfg.budget) return '';
  return `<section class="review-budget"><h3>Planned purchases</h3><span>${money(before.buy)} → ${money(after.buy)}</span><b>${difference(total)}</b></section>`;
}
export function shop({ dialog, s, modal, commit, placed, locate }) {
  let page,
    category,
    query,
    sku,
    variant,
    room,
    target,
    roomFilter,
    statusFilter,
    focusId,
    form,
    version,
    scroll = 0,
    costScroll = 0;
  let compareTo = [],
    notice = '',
    filter = null,
    possible = false;
  const body = () => dialog.querySelector('.shop-page');
  const roomsSelect = (value, where = () => true) =>
    keys
      .filter(where)
      .map((k) => option(k, named(k, s.d.cfg), value))
      .join('');
  const totals = () => spending(s.d);
  const input = (name) => body().querySelector('[name="' + name + '"]');
  const spendingText = () => `<span data-planned="${totals().buy}">${money(totals().buy)}</span>`;
  function open(which = 'browse', piece = null) {
    query = '';
    category = 'All';
    roomFilter = '';
    statusFilter = '';
    focusId = piece?.id || '';
    filter =
      which === 'match' && piece
        ? { keys: alternatives(s.d, piece), room: piece.r, name: kindName(piece) }
        : which === 'walls'
          ? { keys: refs.filter((k) => products[k].paint), room: s.room, name: 'Feature wall' }
          : null;
    page = filter ? 'browse' : which;
    form = null;
    sku = null;
    variant = 0;
    room = s.room;
    notice = '';
    scroll = costScroll = 0;
    modal('<div class="shop-page"></div>', 'catalogue');
    if (piece && which === 'budget') {
      const line = lines(s.d).find((r) => r.id === 'p:' + piece.id);
      if (line) openForm('edit', line);
      else
        openForm('piece', {
          id: 'p:' + piece.id,
          room: piece.r,
          label: kindName(piece),
          unit: '',
          qty: 1,
          state: 'buy',
        });
    } else redraw();
    if (form) priceTotal();
  }
  function showError(reason) {
    const box = body().querySelector('[data-shop-error]');
    if (box) {
      box.textContent = reason;
      box.hidden = false;
      box.scrollIntoView({ block: 'nearest' });
    }
  }
  const alert = () => '<p role="alert" data-shop-error hidden></p>';
  function redraw(focusSelector) {
    const tab = page === 'browse' ? 'browse' : 'budget';
    const replacing = body().hasChildNodes();
    body().innerHTML = `<header class="shop-head">
        <h2>${icon('catalogue', 23)}Furniture &amp; finishes</h2>
        <div class="shop-tabs" role="group" aria-label="Furniture and budget">
          <button data-shop="browse" aria-pressed="${tab === 'browse'}">Catalogue</button>
          <button data-shop="budget" aria-pressed="${tab === 'budget'}">Budget ${spendingText()}</button>
        </div></header>
        <div class="shop-main">${form ? formHtml() : page === 'compare' ? comparison() : page === 'budget' ? budget() : sku ? detail() : gallery()}</div>`;
    body().querySelector('.shop-main').scrollTop =
      page === 'browse' && !sku && !form ? scroll : page === 'budget' && !form ? costScroll : 0;
    if (!form && page === 'browse' && !sku)
      body()
        .querySelector('.shop-categories [aria-pressed=true]')
        ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    if (replacing) {
      const target = body().querySelector(focusSelector || '.shop-back');
      (target || body().querySelector('.shop-tabs [aria-pressed=true]')).focus();
    }
  }
  function gallery() {
    return `<section class="shop-shelf">
      ${
        filter
          ? `<div class="swap-heading"><div><span class="shop-kicker">${esc(roomName(filter.room, s.d.cfg))}</span>
        <h2>${esc(filter.name)}</h2></div><button data-shop="all">All products ${icon('next', 16)}</button></div>
        <p class="shop-source">Choose a finish or product to try in its place. Placement checks the space, including doors and nearby furniture.</p>`
          : `<div class="shop-find"><label class="shop-search">${icon('search', 17)}<input type="search" data-shop-search aria-label="Search furniture, brands and finishes" placeholder="Search furniture, brands or finishes" value="${esc(query)}"></label>
      <small>${refs.length} products · Prices in SEK · ${priceDate}</small></div>
      <div class="shop-categories" aria-label="Product categories">${groups.map((g) => `<button data-category="${esc(g)}" aria-pressed="${category === g}">${esc(g)}</button>`).join('')}</div>`
      }
      <div class="shop-grid">${cards()}</div>
      <p class="shop-source">Studio renders are approximate. Reference prices can change with fabric, promotions and stock. Delivery and installation are extra.</p>
    </section>`;
  }
  function cards() {
    const search = searchKey(query.trim()),
      rows = lines(s.d);
    return (
      (filter?.keys || refs)
        .filter((k) => {
          const item = products[k];
          const key = searchKey(
            [item.brand, item.name, item.group, item.size, ...item.finishes.map((f) => f.name)].join(' '),
          );
          return (
            (category === 'All' || item.group === category) &&
            search.split(/\s+/).every((word) => key.includes(word))
          );
        })
        .map((k) => {
          const item = offer(k),
            has = rows.some((v) => v.sku === k && !v.id.startsWith('m:')),
            listed = rows.some((v) => v.sku === k),
            multi = item.finishes.length > 1;
          return `<button type="button" class="product-card" data-product="${k}">
        <span class="product-shot">${image(k)}${listed ? '<small>' + icon('check', 13) + (has ? ' In design' : ' On list') + '</small>' : ''}</span>
        <span class="card-copy"><span>${esc(item.brand)}</span><strong>${esc(item.name)}</strong>
        <small>${item.size}</small><b>${item.from ? 'From ' : ''}${money(item.price)}${item.paint ? ' / panel' : ''}</b></span>
        ${multi ? '<span class="mini-finishes">' + item.finishes.map((f) => '<i style="--finish:' + f.tone + '"></i>').join('') + '</span>' : ''}
      </button>`;
        })
        .join('') ||
      '<div class="shop-empty"><h3>No matching products</h3><button data-shop="all">Show everything</button></div>'
    );
  }
  function defaultRoom(item) {
    const r = s.room;
    if (item.paint) return wallRun(s.d.cfg, r) ? r : 'living';
    if (item.group === 'Outdoor') return rooms[r].outside ? r : item.room;
    if (item.k === 'desk') return officeRoom(s.d.cfg);
    if (item.k && targets(s.d, item.sku, r).length) return r;
    return item.k ? item.room : r;
  }
  function product(k, r, idx = 0) {
    sku = k;
    variant = idx;
    const item = offer(k, idx);
    room = r || filter?.room || defaultRoom(item);
    const list = targets(s.d, sku, room);
    target = (list.find((v) => v.id === focusId) || list[0])?.id || '';
    page = 'browse';
    form = null;
    redraw(r ? '[name=destination]' : '.shop-back');
  }
  function resetNotice() {
    const rows = s.d.cfg.budget?.rows;
    if (!rows?.some((r) => !r.id.startsWith('m:'))) return '';
    let preview;
    try {
      preview = placeProduct(s.d, sku, variant, room, target);
    } catch {
      // The placement action reports unavailable space.
      return '';
    }
    return budgetWarning(s.d, preview.d);
  }
  function detail() {
    const p = offer(sku, variant),
      wall = p.paint && wallRun(s.d.cfg, room),
      choices = targets(s.d, sku, room);
    const controls = p.k || p.paint;
    const chosen = choices.find((v) => v.id === target);
    const destination = roomName(room, s.d.cfg).toLowerCase();
    const placement = p.paint
      ? 'Apply to ' + destination + ' wall'
      : chosen
        ? 'Replace ' + (chosen.sku ? kindName(chosen) : kindName(chosen).toLowerCase())
        : 'Add to ' + destination;
    const parts = p.parts
      .map(
        (a) =>
          `<li>${link(a.url, (a.qty > 1 ? a.qty + ' × ' : '') + a.name)} <b>${money(a.price * a.qty)}</b></li>`,
      )
      .join('');
    return `<section class="shop-detail"><button class="shop-back" data-shop="browse">${icon('back', 17)}${filter ? 'Matching products' : 'All products'}</button>
      <div class="shop-product">
        <div class="product-display">${image(sku, variant)}
          <div class="shop-swatch">${p.finishes.map((f, i) => `<button data-variant="${i}" aria-label="${esc(f.name)}" aria-pressed="${i === variant}" title="${esc(f.name)}" style="--finish:${f.tone}">${i === variant ? icon('check', 15) : ''}</button>`).join('')}
          <span>${esc(p.finish)}</span></div>
        </div>
        <div class="product-spec">
          <span class="shop-kicker">${esc(p.brand)} · ${esc(p.group)}</span><h2>${esc(p.name)}</h2>
          <p>${p.size}</p>
          <strong class="shop-value">${p.from ? 'From ' : ''}${money(p.price)}${p.paint ? ' / panel' : ''}</strong>
          <p>${esc(p.note)}</p>
          <div class="shop-targets">
            <label>Room<select name="destination">${roomsSelect(room, (r) => !p.paint || wallRun(s.d.cfg, r))}</select></label>
            ${choices.length ? `<label>Placement<select name="target">${choices.map((v, i) => option(v.id, 'Replace ' + kindName(v) + (choices.length > 1 ? ' ' + (i + 1) : ''), target)).join('')}${option('', 'Add another piece', target)}</select></label>` : ''}
          </div>
          ${wall ? `<div class="cut-sheet">${dimension(wall.width)} wide × ${dimension(wall.height)} high<br><b>${countLabel(wall.qty, 'panel')} · ${money(wall.qty * p.price)}</b>${wall.strips !== wall.qty ? ' · two cuts per panel' : ''}</div>` : ''}
          ${p.shape === 'sofa' || p.k === 'stringshelf' ? '<p class="finish-note">Changes the ' + (p.shape === 'sofa' ? 'shared upholstery preview' : 'finish of all String shelves') + '.</p>' : ''}
          ${controls ? resetNotice() : ''}
          ${alert()}
          <div class="shop-actions">${controls ? `<button class="wide primary" data-shop="place">${icon('doll', 17)}${esc(placement)}</button>` : ''}
          <button class="wide ${controls ? 'secondary' : 'primary'}" data-shop="list">${icon('plus', 17)}Add to budget only</button></div>
          <p class="shop-small">${controls ? (p.k === 'sinnerlig' && target === 'lamp' ? 'Your original floor lamp starts as already owned.' : 'New items start as undecided.') : 'Budget accessory only. No extra object appears in 3D.'}</p>
          <div class="retail-links">
            ${p.parts.length > 1 ? '<h3>Included parts</h3><ul>' + parts + '</ul>' : link(p.url, 'View product') + (p.guide ? ' ' + link(p.guide, 'Check prices') : '')}
            <p>Swedish reference prices · ${priceDate}. Check stock and the final price with the seller. Rendered colours are approximate.</p>
          </div>
        </div>
      </div>
    </section>`;
  }
  function budget() {
    const t = totals(),
      all = lines(s.d);
    const count = (k) => all.filter((r) => r.state === k).length;
    const picked = all.filter(
      (r) => (!roomFilter || roomFilter === r.room) && (!statusFilter || statusFilter === r.state),
    );
    const sections = keys
      .map((k) => {
        const list = picked.filter((r) => r.room === k);
        return !list.length
          ? ''
          : `<section class="shop-room"><h3>${esc(named(k, s.d.cfg))}<span>${money(t.rooms[k].buy)} planned</span></h3>
        ${list.map(lineHtml).join('')}</section>`;
      })
      .join('');
    return `<section class="shop-list">
      <div class="budget-overview">
        <div class="spent"><span class="shop-kicker">Planned purchases</span>
          <strong>${money(t.buy)}</strong>
          <button data-shop="limit" class="${t.left < 0 ? 'over' : ''}">${t.limit ? money(t.limit) + ' limit · ' + money(t.left) + (t.left < 0 ? ' over' : ' left') : 'Set a spending limit'} ${icon('edit', 14)}</button>
          ${t.limit ? `<div class="budget-meter ${t.left < 0 ? 'over' : ''}"><i style="width:${Math.min(100, (t.buy / t.limit) * 100)}%"></i></div>` : ''}
        </div>
        <div class="unspent">${['maybe', 'own']
          .map(
            (
              k,
            ) => `<button data-filter="${k}" aria-pressed="${statusFilter === k}"><span>${states[k]} · ${count(k)}</span>
        <strong>${money(t[k])}</strong></button>`,
          )
          .join('')}</div>
      </div>
      <p class="shop-source">Only “Want to buy” counts towards the limit. The list includes matched products and your own entries. Save a version to keep its budget.</p>
      <div class="budget-tools">
        <select name="rooms" aria-label="Filter by room">${option('', 'All rooms', roomFilter) + roomsSelect(roomFilter)}</select>
        <select name="status" aria-label="Filter by purchase status">${
          option('', 'All statuses', statusFilter) +
          Object.keys(states)
            .map((k) => option(k, states[k], statusFilter))
            .join('')
        }</select>
        <button data-shop="custom">${icon('plus', 16)}Add cost</button><button data-shop="compare">${icon('compare', 17)}Compare</button><button data-shop="csv" title="Export the whole budget">${icon('download', 16)}CSV</button>
      </div>
      ${notice ? '<p role="status" class="shop-notice">' + esc(notice) + '</p>' : ''}${alert()}
      ${sections || '<div class="shop-empty"><h3>No matching items</h3><button data-shop="clearFilters">See all rooms</button> <button data-shop="browse">Browse products</button></div>'}
      <p class="shop-source">SEK · ${priceDate}. “From” marks a starting price. Tap a price to enter a quote. Delivery, fitting and unlisted items are excluded unless you add them.</p>
    </section>`;
  }
  function lineHtml(r) {
    const p = r.sku ? offer(r.sku, r.variant) : null,
      manual = r.id.startsWith('m:');
    const custom = r.unit !== p?.price;
    const meta = [p?.brand, finishLabel(r), manual ? 'Budget only' : 'In room'].filter(Boolean).join(' · ');
    const sub =
      r.qty > 1 ? r.qty + ' × ' + money(r.unit) : custom ? 'Custom price' : p?.from ? 'From' : 'Reference';
    return `<article class="budget-line" data-line="${r.id}">
      <button data-price="${r.id}" class="line-name">${p ? image(p.sku, p.variant) : '<i>' + icon('note', 21) + '</i>'}
      <span><b>${esc(nameOf(r))}</b><small>${esc(meta)}</small></span></button>
      <div class="intent" role="group" aria-label="${esc(nameOf(r))} purchase status">${Object.entries(states)
        .map(([k, name]) => `<button data-status="${k}" aria-pressed="${k === r.state}">${name}</button>`)
        .join('')}</div>
      <button class="line-price" data-price="${r.id}" aria-label="Edit price of ${esc(nameOf(r))}"><span>${money(r.unit * r.qty)} ${icon('edit', 13)}</span><small>${sub}</small></button>
    </article>`;
  }
  function comparison() {
    const v = compareTo[version] || compareTo[0];
    const { before, after, current, selected, total, rooms: byRoom } = budgetDelta(s.d, v.d, possible);
    const cost = (row) => money(row.buy + (possible ? row.maybe : 0));
    const data = keys.filter((k) => before.rooms[k].count || after.rooms[k].count);
    const location = (k) =>
      roomName(k, s.d.cfg) === roomName(k, v.d.cfg) ? roomName(k, v.d.cfg) : rooms[k].name;
    return `<section class="shop-list shop-compare">
      <button class="shop-back" data-shop="budget">${icon('back', 17)}Budget</button>
      <h2>Compare budgets</h2>
      <label>Compare this design with<select name="compareVersion">${compareTo.map((item, i) => option(i, item.name + ' · ' + item.type, version)).join('')}</select></label>
      <div class="comparison-switch options segment" role="group" aria-label="Purchases to compare">
        <button data-shop="planned" aria-pressed="${!possible}">Planned only</button>
        <button data-shop="possibilities" aria-pressed="${possible}">Include undecided</button>
      </div>
      <div data-cost-comparison>
      <div class="comparison-row comparison-head"><span>Room</span><span>Current</span><span>Selected</span><span>Change</span></div>
      ${data
        .map(
          (k) => `<div class="comparison-row"><span>${esc(location(k))}</span><b>${cost(before.rooms[k])}</b>
       <b>${cost(after.rooms[k])}</b><b class="${byRoom[k] > 0 ? 'more' : byRoom[k] < 0 ? 'less' : ''}">${byRoom[k] ? difference(byRoom[k]) : '—'}</b></div>`,
        )
        .join('')}
      <div class="comparison-row comparison-total"><span>All rooms</span><b>${money(current)}</b><b>${money(selected)}</b><b>${difference(total)}</b></div>
      <div class="comparison-row"><span>${possible ? 'Of which undecided' : 'Undecided'}</span><span>${money(before.maybe)}</span><span>${money(after.maybe)}</span><span>${difference(after.maybe - before.maybe)}</span></div>
      </div>
      <p class="shop-source">“Change” is the selected design minus your current one. ${possible ? 'This comparison adds undecided ideas to planned purchases. Items you already own are excluded.' : 'Only items marked “Want to buy” count as planned. Presets start with no purchases selected.'}</p>
    </section>`;
  }
  function openForm(kind, r = {}) {
    if (page === 'budget') costScroll = body()?.querySelector('.shop-main')?.scrollTop || 0;
    form = { kind, row: r };
    notice = '';
    redraw();
  }
  function formHtml() {
    const { kind, row: r } = form,
      p = r.sku ? offer(r.sku, r.variant) : null,
      linked = r.id && !r.id.startsWith('m:');
    const limit = kind === 'limit',
      edit = kind === 'edit';
    return `<section class="shop-form"><button class="shop-back" data-shop="cancel">${icon('back', 17)}Back</button>
      <form id="costForm"><h2>${limit ? 'Spending limit' : p ? title(p) : edit ? 'Edit cost' : 'Add a cost'}</h2>
      ${
        limit
          ? numberInput('limit', 'Whole house · SEK', totals().limit || '') +
            '<p>Set to zero to clear the limit.</p>'
          : `${
              p
                ? `<div class="cost-product">${image(r.sku, r.variant)}<div><b>${esc(finishLabel(r))}</b><p>${p.size}</p>
          ${link(p.url, 'View product')}</div></div>`
                : `<label>Item<input name="label" maxlength="72" value="${esc(r.label || '')}" placeholder="For example, fitting the panelling" required></label>`
            }
        <div class="cost-pair">
          <label>Room<select name="costRoom" ${linked ? 'disabled' : ''}>${roomsSelect(r.room)}</select></label>
          <label>Decision<select name="decision">${Object.entries(states)
            .map(([key, text]) => option(key, text, r.state))
            .join('')}</select></label>
        </div>
        <div class="cost-pair">${numberInput('unit', 'Unit cost · SEK', r.unit)}
        ${linked ? `<label>Quantity<input name="qty" value="${r.qty}" disabled></label>` : numberInput('qty', 'Quantity', r.qty, 1, 999)}</div>
        <div class="cost-sub">${p ? `<button type="button" data-shop="resetCost">${icon('reset', 14)}${p.from ? 'From' : 'Reference'} ${money(p.price)}</button>` : ''}<output></output></div>
        <p>${r.fabric !== undefined ? 'The preview colour is illustrative. Ask the shop for a matching fabric and enter its quoted price.' : linked ? 'Quantity follows the 3D design.' : 'A budget-only entry stays on the list if you move or remove furniture.'}</p>`
      }
      ${alert()}
      <button type="submit" class="wide primary" data-shop="apply">${icon('check', 16)}${limit ? 'Set limit' : edit ? 'Save changes' : 'Add to budget'}</button>
      ${linked && r.id.startsWith('p:') ? `<button type="button" class="wide secondary" data-shop="locate">${icon('pin', 17)}Show in room</button>` : ''}
      ${edit ? `<button type="button" class="shop-remove" data-shop="remove">${linked && p ? 'Restore default price and status' : 'Remove from budget'}</button>` : ''}
      </form>
    </section>`;
  }
  function priceTotal() {
    const t = body()?.querySelector('output');
    if (t && input('unit') && input('qty')) {
      const value = Number(input('unit').value) * Number(input('qty').value);
      t.value = Number.isSafeInteger(value) && value >= 0 ? 'Total ' + money(value) : '';
    }
  }
  function finishForm(next, note) {
    commit(next, 'budget');
    form = null;
    page = 'budget';
    notice = note;
    sku = null;
    roomFilter = statusFilter = '';
    redraw();
  }
  function submit() {
    const { row: r, kind } = form;
    if (kind === 'limit') {
      finishForm(setLimit(s.d, +input('limit').value), 'Spending limit updated');
      return;
    }
    const row = {
      ...r,
      room: input('costRoom').value,
      unit: +input('unit').value,
      qty: +input('qty').value,
      state: input('decision').value,
    };
    if (!row.sku) {
      row.label = input('label').value.trim();
      if (!row.label) throw Error('Enter an item name.');
    }
    const next = kind === 'edit' ? updateLine(s.d, r.id, row) : addLine(s.d, row);
    finishForm(next, kind === 'edit' ? 'Cost updated' : 'Added to ' + roomName(row.room, s.d.cfg));
    body()
      .querySelector('[data-line="' + row.id + '"]')
      ?.scrollIntoView({ block: 'nearest' });
  }
  function compare() {
    compareTo = [
      ...s.versions.map((v) => ({ ...v, type: 'This device' })),
      ...s.presets.map((v) => ({ ...v, type: 'Preset' })),
    ];
    possible = false;
    version = 0;
    page = 'compare';
    form = null;
    redraw();
  }
  function manual() {
    return 'm:' + Array.from(crypto.getRandomValues(new Uint32Array(3)), (n) => n.toString(36)).join('');
  }
  function selectBudget() {
    form = null;
    sku = null;
    page = 'budget';
    notice = '';
    redraw();
  }
  function choose(action) {
    if (action === 'browse' || action === 'all') {
      const previousProduct = sku;
      if (action === 'all') {
        query = '';
        category = 'All';
        scroll = 0;
        filter = null;
        focusId = '';
      }
      form = null;
      sku = null;
      page = 'browse';
      redraw(previousProduct ? `[data-product="${previousProduct}"]` : '.shop-tabs [data-shop=browse]');
    } else if (action === 'budget') selectBudget();
    else if (action === 'clearFilters') {
      statusFilter = roomFilter = '';
      selectBudget();
    } else if (action === 'locate') {
      const piece = s.d.pieces.find((v) => v.id === form.row.id.slice(2));
      if (!piece) throw Error('This piece is no longer in the room.');
      dialog.close();
      locate(piece);
    } else if (action === 'place') {
      const change = placeProduct(s.d, sku, variant, room, target);
      const item = offer(sku, variant);
      dialog.close();
      placed(change, item);
    } else if (action === 'list')
      openForm('add', {
        id: manual(),
        room,
        sku,
        variant,
        qty: products[sku].paint ? wallRun(s.d.cfg, room).qty : 1,
        unit: offer(sku, variant).price,
        state: 'buy',
      });
    else if (action === 'custom')
      openForm('add', { id: manual(), room: roomFilter || s.room, qty: 1, unit: '', state: 'buy' });
    else if (action === 'cancel') {
      form = null;
      redraw();
    } else if (action === 'limit') openForm('limit');
    else if (action === 'resetCost') {
      input('unit').value = offer(form.row.sku, form.row.variant).price;
      priceTotal();
    } else if (action === 'remove') finishForm(removeLine(s.d, form.row.id), 'Budget entry updated');
    else if (action === 'compare') compare();
    else if (action === 'planned' || action === 'possibilities') {
      possible = action === 'possibilities';
      redraw(`[data-shop="${action}"]`);
    } else if (action === 'csv')
      download(exportList(s.d), 'Hus 120 – Budget – ' + stamp() + '.csv', 'text/csv;charset=utf-8');
  }
  function listen(type, handler) {
    dialog.addEventListener(type, (e) => {
      if (!e.target.closest('.shop-page')) return;
      try {
        handler(e);
      } catch (error) {
        showError(error.message);
      }
    });
  }
  listen('click', (e) => {
    const button = e.target.closest('button');
    if (!button) return;
    const data = button.dataset;
    if (data.category) {
      scroll = 0;
      category = data.category;
      redraw('.shop-categories [aria-pressed=true]');
    }
    if (data.product) {
      scroll = body().querySelector('.shop-main').scrollTop;
      product(data.product);
    }
    if (data.variant !== undefined) {
      variant = +data.variant;
      redraw('.shop-swatch [aria-pressed=true]');
    }
    if (data.shop) choose(data.shop);
    if (data.filter) {
      statusFilter = statusFilter === data.filter ? '' : data.filter;
      redraw(`[data-filter="${data.filter}"]`);
    }
    if (data.price)
      openForm(
        'edit',
        lines(s.d).find((r) => r.id === data.price),
      );
    if (data.status) {
      const id = button.closest('[data-line]').dataset.line;
      costScroll = body().querySelector('.shop-main').scrollTop;
      commit(updateLine(s.d, id, { state: data.status }), 'budget');
      notice = '';
      redraw(`[data-line="${id}"] [data-status="${data.status}"]`);
    }
    if (form) priceTotal();
  });
  listen('submit', (e) => {
    e.preventDefault();
    if (form) submit();
  });
  listen('input', (e) => {
    if (e.target.matches('[data-shop-search]')) {
      query = e.target.value;
      body().querySelector('.shop-grid').innerHTML = cards();
    } else priceTotal();
  });
  listen('change', (e) => {
    const { name, value } = e.target;
    if (name === 'destination') product(sku, value, variant);
    if (name === 'target') {
      target = value;
      redraw('[name=target]');
    }
    if (name === 'rooms') {
      roomFilter = value;
      costScroll = 0;
      redraw('[name=rooms]');
    }
    if (name === 'status') {
      statusFilter = value;
      costScroll = 0;
      redraw('[name=status]');
    }
    if (name === 'compareVersion') {
      version = +value;
      redraw('[name=compareVersion]');
    }
  });
  return { open };
}
