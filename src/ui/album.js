import { nextAngle, proofSignature, sceneSignature, previewCache } from './preview-cache.js';
import {
  proofSize,
  albumData,
  maxFrames,
  studies,
  interiorStudies,
  safeFrame,
  cropLens,
  relight,
} from '../viewer/frames.js';
import { icon, escape } from './icons.js';
import { download, stamp } from '../planner/storage.js';
import { clockText } from '../rendering/solar.js';
import { conditions } from '../rendering/weather.js';

const label = (frame) =>
  (typeof frame.time === 'number'
    ? ['Daylight', 'Morning', 'Golden hour', 'Evening'][frame.time]
    : frame.time.date.slice(5).split('-').reverse().join('/') + ' · ' + clockText(frame.time.minute)) +
  (frame.weather ? ' · ' + conditions[frame.weather] : '');
const timeTitle = (frame) => label(frame) + ' · ' + Math.round(frame.fov) + '° vertical';
const loadFrames = (key) => {
  try {
    return albumData(localStorage.getItem(key));
  } catch {
    return albumData(null);
  }
};
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// A contact sheet is a local export. Each cell fits the entire field of
// view, so both a vertical shot on a phone and a wide shot keep their crop.
export function contactSheet(items, images, show = (f) => f) {
  const count = items.length;
  const cols = count === 1 ? 1 : count > 6 ? 3 : 2;
  const w = cols * 962 + 80,
    h = 174 + Math.ceil(count / cols) * 786 + 54;
  const canvas = document.createElement('canvas'),
    ctx = canvas.getContext('2d');
  canvas.width = w;
  canvas.height = h;
  const fill = (ink, x, y, dx, dy) => {
    ctx.fillStyle = ink;
    ctx.fillRect(x, y, dx, dy);
  };
  const type = (ink, size, value, x, y, width, weight = 500) => {
    ctx.fillStyle = ink;
    ctx.font = weight + ' ' + size + 'px Manrope, -apple-system, system-ui, sans-serif';
    ctx.fillText(value, x, y, width);
  };
  fill('#f7f6f1', 0, 0, w, h);
  type('#203d33', 52, 'Hus 120', 64, 99, w * 0.32, 730);
  ctx.textAlign = 'right';
  type(
    '#485f55',
    29,
    'Camera studies    /    ' + count + ' ' + (count === 1 ? 'view' : 'views'),
    w - 64,
    94,
    w * 0.54,
  );
  ctx.textAlign = 'left';
  fill('#acb9ae', 64, 131, w - 128, 2);
  items.forEach((f, i) => {
    const x = 64 + (i % cols) * 962,
      y = 175 + Math.floor(i / cols) * 786,
      im = images.get(f).canvas;
    const k = Math.min(914 / im.width, 642 / im.height);
    fill('#e9ebe5', x, y, 914, 642);
    ctx.drawImage(
      im,
      x + (914 - im.width * k) * 0.5,
      y + (642 - im.height * k) * 0.5,
      im.width * k,
      im.height * k,
    );
    type('#173d31', 33, f.title, x, y + 689, 906, 700);
    type('#53645c', 25, label(show(f)), x, y + 726, 905);
  });
  return canvas;
}

// Keep the camera list in a separate namespace from version history.
// Cache only previews on this device. Never serialize them into a shared
// link. Personal copies with a registration use memory only.
export function cameraAlbum({
  key,
  dialog,
  modal,
  view,
  design,
  light,
  name,
  print,
  say,
  enabled,
  canPin,
  room,
  editing,
}) {
  let { auto, frames } = loadFrames(key);
  let page = frames.length ? 'personal' : 'interior',
    panel = null,
    timer = 0,
    current = design(),
    refreshing = false;
  const cache = previewCache(key, document.getElementById('vehicle')?.textContent !== '""');
  let scene = sceneSignature(current);
  const originals = new Map();
  let images = originals,
    choice = 'original';
  const display = (f) => relight(f, choice, light());
  function useLight(value) {
    choice = value;
    images = value === 'original' ? originals : new Map();
  }
  let active = 0,
    stopped = false,
    local = true,
    refreshManual = false;
  let rooms = null;
  const list = () =>
    page === 'reference' ? studies : page === 'interior' ? (rooms ??= interiorStudies(current)) : frames;
  const visible = () => dialog.open && panel?.isConnected;
  const fresh = (f) => {
    const v = images.get(f);
    return v?.scene === scene && v.shot === proofSignature(display(f), view.app.mobile);
  };
  const persist = () => {
    try {
      localStorage.setItem(key, JSON.stringify({ auto, frames }));
      local = true;
    } catch {
      local = false;
    }
  };
  function schedule(ms = 0) {
    clearTimeout(timer);
    timer = setTimeout(run, ms);
  }
  function change() {
    if (current === design()) {
      if (!visible() && auto && enabled() && frames.some((f) => !fresh(f))) schedule(1094);
      return;
    }
    current = design();
    const signature = sceneSignature(current);
    if (scene === signature) return;
    scene = signature;
    active++;
    if (rooms)
      for (const f of rooms) {
        originals.delete(f);
        images.delete(f);
      }
    rooms = null;
    refreshManual = false;
    stopped = false;
    if (auto && frames.length) schedule(968);
  }
  function update() {
    if (!visible()) return;
    const rows = list(),
      pending = rows.filter((f) => !fresh(f)).length;
    const busy = pending > 0 && !stopped && (page !== 'personal' || auto || refreshManual);
    const status = panel.querySelector('[data-frames-status]');
    status.textContent = !local
      ? 'Saved for this session only'
      : !rows.length
        ? ''
        : stopped
          ? 'Preview paused'
          : busy
            ? 'Rendering ' + (rows.length - pending) + ' of ' + rows.length
            : pending
              ? 'Design has changed'
              : rows.length + ' / ' + rows.length + ' ready';
    const action = panel.querySelector('[data-series="refresh"]');
    action.hidden = !pending;
    action.textContent = busy ? 'Pause' : 'Refresh';
    panel.querySelector('[data-series="export"]').disabled = !!pending || !rows.length;
    for (const node of panel.querySelectorAll('[data-camera]')) {
      const f = rows[Number(node.dataset.camera)],
        cached = images.get(f);
      const old = node.querySelector('canvas'),
        badge = node.querySelector('.waiting');
      if (cached && cached.canvas !== old) {
        old?.remove();
        node.prepend(cached.canvas);
      }
      const ready = fresh(f);
      node.classList.toggle('old', !ready);
      if (ready) node.dataset.origin = cached.origin;
      else delete node.dataset.origin;
      badge.hidden = !!ready;
      if (!ready) badge.textContent = cached ? 'Needs refresh' : busy ? 'Rendering…' : 'Awaiting preview';
    }
  }
  function inView() {
    const grid = panel.querySelector('.camera-grid').getBoundingClientRect();
    const clip = dialog.getBoundingClientRect(),
      ids = new Set();
    const top = Math.max(grid.top, clip.top, 0),
      bottom = Math.min(grid.bottom, clip.bottom, innerHeight);
    for (const node of panel.querySelectorAll('[data-camera]')) {
      const b = node.getBoundingClientRect();
      if (b.top < bottom && b.bottom > top) ids.add(+node.dataset.camera);
    }
    return ids;
  }
  async function run() {
    if (stopped) return;
    if (refreshing) {
      schedule(70);
      return;
    }
    const reading = visible(),
      background = auto && frames.length;
    const rows = reading ? list() : background ? frames : [];
    if (!rows.length || (reading && page === 'personal' && !auto && !refreshManual)) return;
    const next = nextAngle(rows, reading ? inView() : new Set(), room(), fresh);
    if (!next) {
      update();
      return;
    }
    const allowed = () =>
      enabled() && !document.hidden && view.canProof() && (reading || (!dialog.open && !editing()));
    if (!allowed()) {
      if (reading || (background && enabled() && !document.hidden)) schedule(650);
      return;
    }
    const group = active,
      shot = display(next),
      profile = proofSignature(shot, view.app.mobile);
    refreshing = true;
    let hit = false;
    try {
      const id = await cache.id(scene, profile);
      let canvas = await cache.get(id, proofSize(shot.ratio, view.app.mobile));
      // A lookup can finish after a scroll, a new tab, a light change or
      // the start of a drag. A stale render must never cover a live edit.
      if (group !== active || stopped) return;
      if (!allowed() || (reading && next !== nextAngle(rows, inView(), room(), fresh))) {
        schedule(110);
        return;
      }
      hit = !!canvas;
      if (!canvas) {
        canvas = view.proof(shot, false, current);
        cache.put(id, canvas);
      }
      images.set(next, { scene, shot: profile, canvas, origin: hit ? 'cache' : 'rendered' });
      update();
    } catch (error) {
      stopped = true;
      update();
      if (reading) say('Could not render this angle. Try Refresh.', true);
    } finally {
      refreshing = false;
    }
    if (group === active && !stopped) schedule(hit ? 8 : reading ? 102 : 687);
  }
  function store(frame, prior = null) {
    if (prior) {
      if (prior === frame) return;
      frames = frames.map((v) => (v === prior ? frame : v));
      for (const cache of new Set([images, originals])) {
        if (cache.has(prior)) cache.set(frame, cache.get(prior));
        cache.delete(prior);
      }
    } else {
      if (frames.length >= maxFrames) return;
      frames.unshift(frame);
      useLight('original');
    }
    persist();
    open('personal', true);
  }
  function edit(frame, prior = null) {
    const value = frame.title;
    modal(
      `<form class="save-angle"><h2>${prior ? 'Edit angle' : 'Save camera angle'}</h2>
      <p>${escape(timeTitle(frame))}</p>
      <label for="frame-title">Name</label>
      <input id="frame-title" type="text" autocomplete="off" maxlength="64" required value="${escape(value)}">
      <p class="fine">This camera stays in this browser. It remembers the framing, light and weather. Furniture follows your current design. Choose Save version to preserve a layout.</p>
      <div class="dialog-actions">
        ${prior ? '<button type="button" class="frame-forget">Remove</button>' : ''}
        <button type="button" class="wide secondary" data-frame-cancel>Cancel</button>
        <button type="submit" class="wide primary">Save angle</button>
      </div>
    </form>`,
      'edit-frame',
    );
    const form = dialog.querySelector('form'),
      input = form.querySelector('input');
    const back = () => open(prior ? 'personal' : page);
    input.focus();
    input.select();
    form.querySelector('[data-frame-cancel]').onclick = back;
    input.oninput = () => input.setCustomValidity('');
    form.onsubmit = (e) => {
      e.preventDefault();
      if (!input.value.trim()) {
        input.setCustomValidity('Give this camera a name.');
        input.reportValidity();
        return;
      }
      store({ ...frame, title: input.value.trim() }, prior);
    };
    const remove = form.querySelector('.frame-forget');
    if (remove)
      remove.onclick = () => {
        if (!remove.dataset.confirm) {
          remove.dataset.confirm = 'yes';
          remove.textContent = 'Confirm removal';
          return;
        }
        frames = frames.filter((f) => f !== prior);
        images.delete(prior);
        originals.delete(prior);
        persist();
        open('personal');
      };
  }
  function pin(shot = null, format = 0, grade = [0, 0], leave = null, target = null) {
    if (frames.length >= maxFrames) {
      leave?.();
      open('personal');
      return;
    }
    const pose = shot || view.takeFrame(name());
    if (!pose) {
      say('Choose a 3D view to save this angle.', true);
      return;
    }
    const frame = safeFrame({ ...cropLens(pose, format), grade, target });
    if (!frame) {
      say('Try a less extreme crop for this angle.', true);
      return;
    }
    leave?.();
    const prefix = frame.title;
    for (let i = 2; frames.some((f) => f.title === frame.title); i++)
      frame.title = prefix.slice(0, 60) + ' ' + i;
    edit(frame);
  }
  function open(which = page, force = false, target = -1) {
    if (!enabled()) return;
    change();
    if (!dialog.open && choice !== 'original') useLight('original');
    active++;
    page = which;
    stopped = false;
    refreshManual = force || auto || frames.some((f) => !images.has(f));
    const own = page === 'personal',
      inside = page === 'interior',
      rows = list();
    const card = (f, i) => `<article>
       <button class="frame-picture" data-camera="${i}" aria-label="Render ${escape(f.title)}">
         <span class="waiting">Rendering…</span><span class="frame-enlarge">${icon('expand', 16)}</span>
       </button>
       <div class="frame-description"><div><strong>${escape(f.title)}</strong><small>${escape(label(display(f)))}</small></div>
        ${own ? `<button class="tool" data-rename="${i}" aria-label="Edit ${escape(f.title)}">${icon('edit', 17)}</button>` : ''}
       </div>
    </article>`;
    modal(
      `<section class="album">
      <div class="album-title">
        <h2>Saved angles</h2>
        <label class="album-sky" title="Try light or weather on all previews without changing your design">
          ${icon('sun', 16)}
          <select aria-label="Preview lighting for all angles" data-collection-light>
            <option value="original">As saved</option>
            <option value="current">Current light</option>
            <optgroup label="Change weather only">${conditions.map((v, i) => `<option value="${i}">${v}</option>`).join('')}</optgroup>
          </select>
        </label>
      </div>
      <div class="camera-tabs">
        <div class="options segment" role="group" aria-label="Camera collection">
          <button data-series="personal" aria-pressed="${own}">My angles${frames.length ? ' · ' + frames.length : ''}</button>
          <button data-series="interior" aria-pressed="${inside}">Rooms</button>
          <button data-series="reference" aria-pressed="${page === 'reference'}">Showcase</button>
        </div>
        <button class="wide primary" data-series="current" ${canPin() ? '' : 'hidden'} ${frames.length >= maxFrames ? 'disabled' : ''}>${icon('plus', 17)}Save current angle</button>
      </div>
      <p>${own ? 'These cameras stay fixed as you edit. Select a view for a full render. Angles and previews stay in this browser.' : inside ? 'Nine views follow your room layouts. Select a photo to render it or save a fixed angle for future comparisons.' : 'Seven exterior views based on the showcase house. They use your finishes and garden. The terrace and shed angles follow your plot.'}</p>
      ${frames.length >= maxFrames ? '<p class="frame-limit">All 12 angles are in use. Remove one to save another.</p>' : ''}
      <div class="camera-grid">
        ${rows.length ? rows.map(card).join('') : `<div class="no-angles">${icon('photo', 32)}<strong>Choose a view to repeat</strong><span>${canPin() ? 'Save the current view or pick a photo from Rooms or Showcase.' : 'Pick a photo from Rooms or Showcase, then save an angle.'}</span></div>`}
      </div>
      <div class="album-foot">
        ${own ? `<label><input type="checkbox" ${auto ? 'checked' : ''} data-auto>Auto refresh after edits</label>` : ''}
        <div><span role="status" data-frames-status></span><button data-series="refresh"></button></div>
        <button class="wide secondary" data-series="export" disabled>${icon('download', 16)}Save sheet</button>
      </div>
    </section>`,
      'gallery',
    );
    panel = dialog.querySelector('.album');
    dialog.scrollTop = 0;
    update();
    schedule(40);
    const lightMenu = panel.querySelector('[data-collection-light]');
    lightMenu.value = choice;
    lightMenu.onchange = () => {
      useLight(lightMenu.value);
      open(page, true);
      panel.querySelector('[data-collection-light]').focus({ preventScroll: true });
    };
    const check = panel.querySelector('[data-auto]');
    if (check)
      check.onchange = () => {
        active++;
        auto = check.checked;
        refreshManual = auto;
        stopped = false;
        persist();
        update();
        schedule();
      };
    panel.onclick = async (e) => {
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      const { series, rename, camera } = b.dataset;
      if (series === 'current') {
        pin();
        return;
      }
      if (['personal', 'reference', 'interior'].includes(series)) {
        open(series);
        return;
      }
      if (series === 'refresh') {
        active++;
        stopped = b.textContent === 'Pause';
        refreshManual = !stopped;
        update();
        if (!stopped) schedule();
        return;
      }
      if (series === 'export') {
        if (!rows.every(fresh)) return;
        const sheet = contactSheet(rows, images, display);
        sheet.toBlob(
          (blob) => {
            if (blob) download(blob, 'Hus 120 – Camera studies – ' + stamp() + '.jpg', 'image/jpeg');
          },
          'image/jpeg',
          0.946,
        );
        return;
      }
      if (rename !== undefined) {
        edit(rows[rename], rows[rename]);
        return;
      }
      if (camera === undefined) return;
      select(+camera, b);
    };
    if (target >= 0 && rows[target]) select(target, panel.querySelector(`[data-camera="${target}"]`));
    async function select(index, b) {
      const shot = display(rows[index]),
        owner = ++active;
      clearTimeout(timer);
      b.disabled = true;
      const badge = b.querySelector('.waiting');
      badge.textContent = 'Opening…';
      badge.hidden = false;
      await sleep(45);
      if (!visible() || active !== owner || !b.isConnected) return;
      try {
        const proof = view.proof({ ...shot, grade: null }, true, current);
        print(shot, label(shot), proof.toDataURL('image/jpeg', 0.969));
      } catch {
        b.disabled = false;
        update();
        schedule(200);
      }
    }
  }
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    active++;
    panel = null;
    useLight('original');
    if (auto && !stopped) schedule(878);
  });
  function wake() {
    if (visible()) schedule(100);
    else if (auto && frames.length) schedule(1390);
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) wake();
  });
  return {
    pin,
    open,
    change,
    wake,
    get full() {
      return frames.length >= maxFrames;
    },
  };
}
