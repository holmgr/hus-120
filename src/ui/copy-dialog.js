import { captureRoom, roomRecords, restoreRoom, unpackRoom } from '../planner/room-copies.js';
import { roomSet, sameDesign } from '../planner/design.js';
import { roomName } from '../planner/ride-room.js';
import { linework, dimensions } from '../planner/drawing.js';
import { planFor } from '../house/survey.js';
import { escape as esc, icon } from './icons.js';
import { money, spending } from '../planner/budget.js';

function picture(d, r) {
  const b = planFor(d.cfg).roomRects[r],
    vertical = b.X - b.x > b.Z - b.z;
  return `<svg aria-hidden="true" viewBox="${dimensions(b, vertical, 0.09).join(' ')}">${linework(d, { mini: true, vertical })}</svg>`;
}
export function copyDialog({ dialog, modal, s, key, propose }) {
  let list = [],
    areas,
    heading,
    local = true,
    visible = 6,
    confirming = null;
  const root = () => dialog.querySelector('.room-book');
  const current = () => list.filter((c) => areas.includes(c.room));
  function store(records, focusIndex) {
    list = records;
    try {
      localStorage.setItem(key, JSON.stringify(list));
      local = true;
    } catch {
      local = false;
    }
    confirming = null;
    render();
    const headings = root().querySelectorAll('.room-choice h3');
    const next = headings[Math.min(focusIndex, headings.length - 1)];
    (next || root().querySelector('#roomName')).focus();
  }
  function card(copy, index) {
    const from = unpackRoom(copy);
    let next, error;
    try {
      next = restoreRoom(s.d, copy);
    } catch (e) {
      error = e.message;
    }
    const same = next && sameDesign(s.d, next),
      blocked = same || !next;
    const cost = spending(next || from),
      buy = areas.reduce((n, r) => n + cost.rooms[r].buy, 0);
    const count = copy.pieces.length;
    return `<article class="room-choice">
      <div class="room-thumbs">${areas.map((r) => picture(next || from, r)).join('')}</div>
      <section><h3 tabindex="-1">${esc(copy.name)}</h3>
        <p>${count} ${count === 1 ? 'piece' : 'pieces'} · ${money(buy)} planned</p>
        ${error ? `<p class="form-error">${esc(error)}</p>` : ''}
        <div class="room-actions">${
          confirming === copy
            ? `
          <button data-confirm-room="${index}" class="danger">Delete copy</button><button data-keep-room>Cancel</button>`
            : `
          <button data-compare-room="${index}" ${blocked ? 'disabled' : ''}>${same ? 'Current' : icon('compare', 15) + 'Compare'}</button>
          <button data-remove-room="${index}" title="Delete copy" aria-label="Delete ${esc(copy.name)}">${icon('remove', 16)}</button>`
        }
        </div></section></article>`;
  }
  function render() {
    const saved = current();
    let n = 1;
    while (saved.some((c) => c.name === 'Layout ' + n)) n++;
    root().innerHTML = `<h2>Room copies</h2><p>${heading} · ${local ? 'On this device' : 'This session only'}</p>
      <form id="roomForm"><label for="roomName">Copy the current layout</label><div>
        <input id="roomName" data-copy-name required maxlength="52" value="Layout ${n}" autocomplete="off">
        <button type="submit" class="primary">${icon('copy', 16)}Save copy</button></div>
        <p class="form-error" hidden role="alert"></p></form>
      <p class="fine">${areas.length > 1 ? 'The two small rooms stay together so you can swap the office and bikes. ' : ''}Each copy keeps furniture, finishes and room costs. Your measurements, house budget and flooring stay as they are.</p>
      ${!local ? '<p class="form-error">Storage is unavailable. Copies will be lost on reload.</p>' : ''}
      <div class="room-choices">${saved.slice(0, visible).map(card).join('')}</div>
      ${saved.length > visible ? '<button data-more-rooms class="wide secondary">Show more</button>' : ''}
      <p class="fine room-tip">${icon('undo', 16)}Apply a copy and use Undo to go back. Use Share current design to send the updated house.</p>`;
  }
  function fail(e) {
    const prompt = root().querySelector('[role=alert]');
    prompt.hidden = false;
    prompt.textContent = e.message;
    prompt.scrollIntoView({ block: 'nearest' });
  }
  dialog.addEventListener('submit', (e) => {
    if (e.target.id !== 'roomForm') return;
    e.preventDefault();
    try {
      const copy = captureRoom(s.d, s.room, e.target.querySelector('[data-copy-name]').value);
      if (current().some((c) => c.name.toLowerCase() === copy.name.toLowerCase()))
        throw Error('Choose a different name for this copy.');
      store([copy, ...list], 0);
    } catch (err) {
      fail(err);
    }
  });
  dialog.addEventListener('click', (e) => {
    const button = e.target.closest('.room-book button:not([type=submit])');
    if (!button) return;
    const a = button.dataset,
      saved = current(),
      previous = saved.indexOf(confirming),
      shown = visible;
    if ('removeRoom' in a) confirming = saved[a.removeRoom];
    else if ('confirmRoom' in a && saved[a.confirmRoom] === confirming)
      return store(
        list.filter((c) => c !== confirming),
        previous,
      );
    else if ('keepRoom' in a) confirming = null;
    else if ('moreRooms' in a) visible += 6;
    else if ('compareRoom' in a) {
      const copy = saved[a.compareRoom];
      let d;
      try {
        d = restoreRoom(s.d, copy);
      } catch (error) {
        fail(error);
        return;
      }
      dialog.close();
      propose({ name: copy.name, d });
      return;
    } else return;
    render();
    if (confirming) root().querySelector('[data-keep-room]').focus();
    else if ('keepRoom' in a) root().querySelector(`[data-remove-room="${previous}"]`).focus();
    else root().querySelectorAll('.room-choice h3')[shown]?.focus();
  });
  return () => {
    if (local)
      try {
        list = roomRecords(localStorage.getItem(key));
      } catch {
        local = false;
      }
    areas = roomSet(s.room);
    heading = areas.length > 1 ? 'Bedrooms 2 &amp; 3' : esc(roomName(s.room, s.d.cfg));
    visible = 6;
    confirming = null;
    modal('<div class="room-book"></div>', 'room-copies');
    render();
    dialog.scrollTop = 0;
  };
}
