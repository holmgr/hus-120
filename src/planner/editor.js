import { planFor } from '../house/survey.js';
import { clearanceMap } from './clearance.js';
import { orientation } from '../rendering/solar.js';
import { mid, onPlot, roomAt, roomRects, clamp, round, xy, dist, PI } from '../house/site.js';
import { rideFit, soft, catalog, makePiece, conflict, clearances } from './design.js';
import { linework, lotBox, houseBox, dimensions } from './drawing.js';
import { icon } from '../ui/icons.js';
import { isSleeper, openDepth } from '../furniture/sweef.js';
export const cm = (x) => Math.round(x * 100 + 1e-8);
export const fmt = (x) => (x < 1 ? cm(x) + ' cm' : x.toFixed(2) + ' m');
export const measureLabel = (p) => cm(p.w) + ' × ' + cm(openDepth(p)) + ' cm';
export const pickable = (p) =>
  !p.sku &&
  !isSleeper(p) &&
  ![
    'plant',
    'floorlamp',
    'pot',
    'pouf',
    'sinnerlig',
    'stringshelf',
    'ride',
    'aeroad',
    'bikeRack',
    'turboFan',
  ].includes(p.k);
export function sizeLimits(p) {
  const k = p.k;
  const [name, w, d] = catalog[k];
  const ranges = {
    sofa: [178, 348, 79, 132],
    bed: [100, 232, 185, 235],
    desk: [92, 235, 104, 161],
    pair: [198, 354, 105, 159],
    single: [179, 228, 79, 123],
    rug: [38, 475, 38, 475],
    table: [69, 184, 39, 108],
    chair: [64, 113, 72, 125],
    round: [169, 253, 169, 253],
    long: [159, 243, 156, 214],
    media: [129, 277, 25, 66],
    bookcase: [53, 190, 25, 60],
    bedside: [29, 68, 31, 56],
    sideboard: [80, 236, 29, 60],
    planter: [45, 265, 25, 74],
    bench: [56, 224, 26, 64],
    lounger: [64, 92, 180, 222],
    decktable: [42, 174, 36, 90],
    alfresco: [172, 306, 153, 220],
    decksofa: [163, 314, 69, 115],
  };
  return ranges[k] || [Math.round(w * 72), Math.round(w * 142), Math.round(d * 72), Math.round(d * 142)];
}
let pieceSerial = 0;
function idForPiece() {
  return 'addon_' + Date.now().toString(36) + '_' + ++pieceSerial;
}
// Prefer the current room and test the entire object including its extra chaise.
export function findRoomFor(d, k, room, copy = null) {
  const b = planFor(d.cfg).roomRects[room] || roomRects.living;
  const center = copy ? xy(copy.x, copy.z) : mid(b);
  const next = copy
    ? { ...copy, id: idForPiece(), added: true }
    : makePiece(k, idForPiece(), center.x, center.z, 0, null, null, { r: room, added: true });
  if (!copy && k === 'bed' && room === 'guest') next.guest = true;
  const angles = [next.a, (next.a + 90) % 360];
  const search = Math.ceil(Math.hypot(b.X - b.x, b.Z - b.z) / 0.075);
  for (let i = 0; i <= search; i++) {
    const count = Math.max(1, i * 6);
    for (let j = 0; j < count; j++) {
      const a = (2 * PI * j) / count;
      const x = round(center.x + 0.075 * i * Math.cos(a)),
        z = round(center.z + 0.075 * i * Math.sin(a));
      if (x < b.x || x > b.X || z < b.z || z > b.Z) continue;
      for (const angle of angles) {
        const p = { ...next, x, z, a: angle };
        if (!conflict(p, d)) return p;
      }
    }
  }
  return null;
}
export function createEditor(el, hooks) {
  let design,
    selected = null,
    vertical = false,
    mode = 'move',
    plot = false,
    labels = true,
    enabled = false;
  let scale = 1,
    center,
    ref,
    cursor,
    last,
    measure = [],
    hover = null,
    gesture = null,
    drawRef;
  let moved = false,
    gaps = true,
    heat = false,
    probe = null,
    route = null;
  const key = el.querySelector('#clearanceKey'),
    status = el.querySelector('#routeText');
  const widthLabel = (route) => '≈ ' + route.width + ' cm';
  function queryRoute(d) {
    if (!heat || !probe) return null;
    return clearanceMap(d).route(probe, plot);
  }
  function widthLayer(d) {
    return heat ? clearanceMap(d).image() : '';
  }
  function setHeat(value = !heat, target = null) {
    if (value && mode === 'measure') setTool('move');
    heat = value;
    probe = value ? target : null;
    fit();
    draw();
    hooks.tool?.(mode);
    hooks.widths?.();
  }
  function removeRoute() {
    probe = null;
    draw();
    hooks.widths?.();
  }
  function routeReadout() {
    key.hidden = !heat;
    if (!heat) return;
    const hint =
      route?.reason ||
      (!route
        ? 'Tap floor to check a route from the entrance'
        : 'From entrance · Narrowest ' + widthLabel(route));
    status.disabled = !route;
    status.innerHTML = '<span>' + hint + '</span>' + (route ? icon('close', 15) : '');
    status.title = route ? 'Clear route' : 'Clear floor width assuming open doors';
  }
  function routeGuide(data, f) {
    if (!data?.path) return '';
    const coords = data.path
      .map(display)
      .map(([x, y]) => x.toFixed(3) + ',' + y.toFixed(3))
      .join(' ');
    const [x, y] = display(data.limit),
      [X, Y] = display(data.goal);
    const [ox, oy] = display(data.path.at(-1)),
      label = widthLabel(data);
    return `<g data-route="" stroke-linejoin="round" stroke-linecap="round">
      <polyline points="${coords}" fill="none" stroke="#fff" stroke-width="${f * 0.44}"/>
      <polyline points="${coords}" fill="none" stroke="#15493f" stroke-width="${f * 0.2}"/>
      <circle cx="${ox}" cy="${oy}" r="${f * 0.34}" fill="#fdfef9" stroke="#144c3e" stroke-width="${f * 0.16}"/>
      <circle cx="${x}" cy="${y}" r="${data.width / 200}" fill="#fffffe" fill-opacity=".29" stroke="#163f36" stroke-width="${f * 0.124}" stroke-dasharray="${f * 0.28} ${f * 0.22}"/>
      <circle cx="${X}" cy="${Y}" r="${f * 0.4}" fill="#15493f" stroke="#fff" stroke-width="${f * 0.19}"/>
      <g transform="translate(${x} ${y - f * 0.97}) scale(${f})"><rect x="-2.43" y="-1.44" width="4.86" height="1.84" rx=".51" fill="#153f34"/><text y="-.17" fill="#fff" font-weight="680" font-size=".94" text-anchor="middle">${label}</text></g>
    </g>`;
  }
  const contacts = new Map();
  const base = el.querySelector('#floor'),
    marks = el.querySelector('#markers'),
    note = el.querySelector('#planNote');
  function layoutBox() {
    const b = el.getBoundingClientRect();
    return b.width < 0.96 * b.height;
  }
  let fittedWidth, fittedHeight;
  function fit(preserve = false) {
    // Keep the same point in house coordinates when the sheet changes orientation.
    const anchor = preserve && center && (vertical ? xy(...center) : xy(center[1], -center[0]));
    fittedWidth = el.clientWidth;
    fittedHeight = el.clientHeight;
    vertical = layoutBox();
    ref = dimensions(plot ? lotBox : houseBox, vertical, plot ? 0.41 : 0.52);
    const screen = el.getBoundingClientRect();
    const margins = { x: 56, y: heat ? 165 : 116 };
    const ratio = screen.width / Math.max(1, screen.height);
    const factor = Math.max(
      ref[2] / Math.max(80, screen.width - margins.x),
      ref[3] / Math.max(80, screen.height - margins.y),
    );
    if (!anchor) scale = 1;
    center = anchor ? display(anchor) : [ref[0] + ref[2] * 0.5, ref[1] + ref[3] * 0.5];
    ref = [ref[0], ref[1], screen.width * factor, screen.height * factor];
    project();
  }
  function project() {
    if (!center) return;
    const w = ref[2] / scale,
      h = ref[3] / scale;
    base.setAttribute('viewBox', [center[0] - w / 2, center[1] - h / 2, w, h].join(' '));
    el.querySelector('#planScale').style.width = (scale * el.clientWidth) / ref[2] + 'px';
    updateMarks();
  }
  function pixel(e) {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(base.getScreenCTM().inverse());
    return [p.x, p.y];
  }
  function actual(e) {
    const [x, y] = pixel(e);
    return vertical ? xy(x, y) : xy(y, -x);
  }
  function display(p) {
    return vertical ? [p.x, p.z] : [-p.z, p.x];
  }
  function zoom(mult, e = null) {
    if (!ref) return;
    const was = scale;
    scale = clamp(scale * mult, 0.48, 5.75);
    if (e) {
      const focus = pixel(e);
      center = center.map((a, i) => focus[i] - ((focus[i] - a) * was) / scale);
    }
    project();
  }
  function showMessage() {
    note.textContent =
      mode === 'measure'
        ? measure.length === 0
          ? 'Pick a start point'
          : measure.length === 1
            ? 'Pick the end point'
            : 'Pick another start point'
        : matchMedia('(pointer:coarse)').matches
          ? 'Drag a piece to move it'
          : selected
            ? 'Drag to move · Arrow keys nudge'
            : 'Select a piece or drag to move';
    note.classList.remove('warn');
    note.hidden = heat;
  }
  function draw() {
    if (!enabled) return;
    const focusedPiece = drawRef.contains(document.activeElement) && document.activeElement.dataset.piece;
    route = queryRoute(design);
    routeReadout();
    el.classList.toggle('checking', heat);
    drawRef.innerHTML = linework(design, {
      widths: widthLayer(design),
      selected,
      editable: mode === 'move',
      labels: labels && mode === 'move' && !selected && !heat,
      plot,
      vertical,
    });
    base.classList.toggle('measuring', mode === 'measure');
    if (!plot) drawRef.setAttribute('clip-path', 'url(#homeclip)');
    else drawRef.removeAttribute('clip-path');
    const b = dimensions(houseBox, vertical, 0.08),
      clip = el.querySelector('#homeclip rect');
    ['x', 'y', 'width', 'height'].forEach((a, i) => clip.setAttribute(a, b[i]));
    el.querySelector('#north').style.transform = 'rotate(' + ((vertical ? -90 : 0) - orientation) + 'deg)';
    el.querySelector('#planNorth').classList.toggle('turned', vertical);
    showMessage();
    updateMarks();
    if (focusedPiece) {
      const piece = drawRef.querySelector(`[data-piece="${CSS.escape(focusedPiece)}"]`);
      (piece || base).focus({ preventScroll: true });
    }
  }
  function gapGuides(piece, f) {
    const labels = [],
      xFactor = f * 0.89;
    let lines = '',
      notes = '';
    const sign = (v) => (Math.abs(v) > 0.001 ? Math.sign(v) : 0);
    for (const { size, from, to } of clearances(piece, design)) {
      const [x, y] = display(from),
        [X, Y] = display(to),
        dx = sign(X - x),
        dy = sign(Y - y);
      const colour = '#245546';
      const text = fmt(size);
      const small = size < xFactor * (dx ? 4.7 : 1.9);
      let cx = (x + X) * 0.5,
        cy = (y + Y) * 0.5;
      if (small) {
        cx = x - dx * xFactor * 2.35;
        cy = y - dy * xFactor * 1.14;
      }
      const crowded = () =>
        labels.some(([a, b]) => Math.abs(a - cx) < 4.4 * xFactor && Math.abs(b - cy) < 1.86 * xFactor);
      if (crowded()) {
        cx = X + dx * xFactor * 2.42;
        cy = Y + dy * xFactor * 1.17;
      }
      if (crowded()) continue;
      labels.push([cx, cy]);
      const tick = xFactor * 0.32;
      const path = `M${x} ${y}L${X} ${Y}M${x - dy * tick} ${y - dx * tick}l${2 * dy * tick} ${2 * dx * tick}M${X - dy * tick} ${Y - dx * tick}l${2 * dy * tick} ${2 * dx * tick}`;
      lines += `<path d="${path}" stroke="white" stroke-width="${f * 0.248}"/><path d="${path}" stroke="${colour}" stroke-width="${f * 0.105}"/>`;
      notes += `<g transform="translate(${cx} ${cy}) scale(${xFactor})"><rect x="-2.18" y="-.873" width="4.36" height="1.746" rx=".45" fill="#fffffc" stroke="${colour}" stroke-width=".08"/><text y=".36" text-anchor="middle" fill="${colour}" font-weight="760" font-size="1">${text}</text></g>`;
    }
    return lines + notes;
  }
  function updateMarks(dragging = null) {
    if (!enabled || !scale || !ref) return;
    const f = Math.max(0.08, ((ref[2] / (el.clientWidth || 1)) * 13) / scale);
    let s = '';
    if (mode === 'move' && selected && gaps) {
      const piece = dragging || design.pieces.find((v) => v.id === selected);
      if (piece && !conflict(piece, design)) s = gapGuides(piece, f);
    }
    if (measure.length) {
      const [x, y] = display(measure[0]);
      const end = measure[1] || hover;
      if (end) {
        const [X, Y] = display(end),
          label = fmt(dist(measure[0], end));
        s +=
          '<path d="M' +
          x +
          ' ' +
          y +
          ' L' +
          X +
          ' ' +
          Y +
          '" fill="none" stroke="#fff" stroke-width="' +
          f * 0.35 +
          '"/><path d="M' +
          x +
          ' ' +
          y +
          ' L' +
          X +
          ' ' +
          Y +
          '" fill="none" stroke="#185e4c" stroke-width="' +
          f * 0.16 +
          '"/>';
        s +=
          '<g transform="translate(' +
          (x + X) / 2 +
          ' ' +
          ((y + Y) / 2 - f * 0.73) +
          ') scale(' +
          f +
          ')"><rect x="-2.7" y="-1.37" width="5.4" height="1.94" rx=".45" fill="#153f34"/><text y=".02" fill="white" font-weight="680" font-size="1" text-anchor="middle">' +
          label +
          '</text></g>';
      }
      for (const p of measure) {
        const [x, y] = display(p);
        s +=
          '<circle cx="' +
          x +
          '" cy="' +
          y +
          '" r="' +
          f * 0.34 +
          '" fill="#fff" stroke="#185e4c" stroke-width="' +
          f * 0.17 +
          '"/>';
      }
    }
    marks.innerHTML = s + (dragging ? '' : routeGuide(route, f));
  }
  function select(id) {
    if (mode === 'measure') setTool('move');
    selected = id;
    draw();
    hooks.selected?.(selected);
  }
  function setTool(t) {
    if (t === 'measure' && heat) {
      heat = false;
      probe = null;
      fit();
      hooks.widths?.();
    }
    mode = t;
    selected = null;
    measure = [];
    hover = null;
    draw();
    hooks.selected?.(null);
    hooks.tool?.(t);
  }
  function togglePlot(v = !plot) {
    plot = v;
    if (probe && !plot && (probe.x > houseBox.X || probe.z < houseBox.z || probe.z > houseBox.Z))
      probe = null;
    fit();
    draw();
    hooks.scope?.(plot);
    hooks.widths?.();
  }
  function setLabels(v = !labels) {
    labels = v;
    draw();
    hooks.labels?.(v);
  }
  function show(d, id = selected) {
    enabled = true;
    design = d;
    selected = id;
    if (selected && !d.pieces.some((p) => p.id === id)) selected = null;
    if (!ref || vertical !== layoutBox()) fit(true);
    draw();
  }
  function hide() {
    enabled = false;
    selected = null;
    heat = false;
    probe = route = null;
    key.hidden = true;
    el.classList.remove('checking');
    gesture = null;
    contacts.clear();
    mode = 'move';
    measure = [];
    hover = null;
  }
  function change(p) {
    const why = conflict(p, design);
    if (why) {
      hooks.error?.(why);
      return false;
    }
    const next = {
      ...design,
      pieces: design.pieces.map((v) => (v.id === p.id ? { ...p, edited: true } : v)),
    };
    selected = p.id;
    hooks.commit(next, 'edit');
    return true;
  }
  function nudge(dx, dz) {
    const p = design.pieces.find((v) => v.id === selected);
    if (p) {
      const x = vertical ? dx : dz,
        z = vertical ? dz : -dx;
      change({ ...p, x: round(p.x + x), z: round(p.z + z) });
    }
  }
  const span = () => {
    const [a, b] = Array.from(contacts.values());
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  function move(e) {
    if (!enabled) return;
    if (!contacts.has(e.pointerId)) {
      if (mode === 'measure' && measure.length === 1) {
        hover = actual(e);
        updateMarks();
      }
      return;
    }
    const before = contacts.size === 2 ? span() : 0;
    contacts.set(e.pointerId, xy(e.clientX, e.clientY));
    if (contacts.size === 2) {
      if (before) zoom(span() / before);
      gesture = null;
      return;
    }
    const a = gesture;
    if (!a) return;
    if (!moved && Math.hypot(a.x - e.clientX, a.y - e.clientY) < 4) return;
    moved = true;
    if (mode === 'measure') {
      hover = actual(e);
      if (!a.startMeasurement) {
        measure = [a.pt];
        a.startMeasurement = true;
      }
      updateMarks();
      return;
    }
    if (!a.p) {
      const calc = ref[2] / el.clientWidth / scale;
      center = [a.center[0] - (e.clientX - a.x) * calc, a.center[1] - (e.clientY - a.y) * calc];
      project();
    } else {
      const m = actual(e),
        x = Math.round((a.p.x + m.x - a.pt.x) * 100) / 100,
        z = Math.round((a.p.z + m.z - a.pt.z) * 100) / 100;
      const p = (a.proposed = { ...a.p, x, z }),
        why = conflict(p, design);
      const node = drawRef.querySelector('[data-piece="' + p.id + '"]');
      node.setAttribute('transform', 'translate(' + p.x + ' ' + p.z + ') rotate(' + -p.a + ')');
      for (const zone of drawRef.querySelectorAll('[data-zone]')) {
        const trainer =
          zone.dataset.zone === p.id ? p : design.pieces.find((v) => v.id === zone.dataset.zone);
        const draft = { cfg: design.cfg, pieces: design.pieces.map((v) => (v.id === p.id ? p : v)) };
        if (!trainer) continue;
        zone.setAttribute(
          'transform',
          'translate(' + trainer.x + ' ' + trainer.z + ') rotate(' + -trainer.a + ')',
        );
        const ink = rideFit(trainer, draft) ? '#a54924' : '#146654',
          outline = zone.querySelector('rect');
        outline.setAttribute('fill', ink);
        outline.setAttribute('stroke', ink);
      }
      node.classList.toggle('invalid', !!why);
      note.classList.toggle('warn', !!why);
      if (heat) {
        const map = drawRef.querySelector('[data-widths]');
        if (map) map.style.opacity = '.32';
        key.hidden = true;
        note.hidden = false;
      }
      updateMarks(p);
      note.textContent = why || 'Moved ' + fmt(dist(a.p, p));
    }
  }
  function down(e) {
    if (!enabled) return;
    e.preventDefault();
    contacts.set(e.pointerId, xy(e.clientX, e.clientY));
    base.setPointerCapture(e.pointerId);
    if (contacts.size > 1) {
      gesture = null;
      draw();
      return;
    }
    const target = e.target.closest('[data-piece]'),
      p = mode === 'move' && target ? design.pieces.find((v) => v.id === target.dataset.piece) : null;
    const pt = actual(e);
    moved = false;
    gesture = { pt, p, x: e.clientX, y: e.clientY, center: [...center] };
    if (p && (!heat || !soft(p)) && selected !== p.id) select(p.id);
    base.focus({ preventScroll: true });
  }
  function up(e) {
    contacts.delete(e.pointerId);
    if (!enabled || !gesture) return;
    const a = gesture;
    gesture = null;
    if (e.type === 'pointercancel') {
      draw();
      return;
    }
    if (mode === 'measure') {
      if (measure.length === 1) measure.push(actual(e));
      else measure = [actual(e)];
      hover = null;
      updateMarks();
      showMessage();
      return;
    }
    if (!moved && heat && (!a.p || soft(a.p))) {
      if (selected) select(null);
      probe = onPlot(a.pt.x, a.pt.z) ? a.pt : null;
      const { x, z } = a.pt;
      if (probe) hooks.locate?.(roomAt(x, z, planFor(design?.cfg).roomRects));
      draw();
      hooks.widths?.();
      return;
    }
    if (!moved && !a.p) {
      if (selected) select(null);
      const { x, z } = a.pt;
      if (onPlot(x, z)) hooks.locate?.(roomAt(x, z, planFor(design?.cfg).roomRects));
    } else if (a.proposed) {
      if (!change(a.proposed)) draw();
    } else draw();
  }
  drawRef = el.querySelector('#drawing');
  base.addEventListener('pointerdown', down);
  base.addEventListener('pointermove', move);
  base.addEventListener('pointerup', up);
  base.addEventListener('pointercancel', up);
  base.addEventListener('keydown', (e) => {
    if ((e.key === ' ' || e.key === 'Enter') && e.target.dataset.piece) {
      e.preventDefault();
      select(e.target.dataset.piece);
    }
  });
  base.addEventListener(
    'wheel',
    (e) => {
      if (enabled) {
        e.preventDefault();
        zoom(Math.exp(-clamp(e.deltaY, -110, 110) * (e.ctrlKey ? 0.012 : 0.0024)), e);
      }
    },
    { passive: false },
  );
  new ResizeObserver(() => {
    if (enabled && (el.clientWidth !== fittedWidth || el.clientHeight !== fittedHeight)) {
      fit(true);
      draw();
    }
  }).observe(el);
  function reveal(p) {
    if (!plot && (p.x > 8.69 || p.z < -3.33 || p.z > 11.26)) togglePlot(true);
    select(p.id);
  }
  function focusRoom(r) {
    const bounds = planFor(design?.cfg).roomRects[r];
    if (!enabled || !bounds) return;
    if (plot) togglePlot(false);
    fit();
    center = display(mid(bounds));
    const dx = bounds.X - bounds.x,
      dz = bounds.Z - bounds.z;
    scale = clamp(
      Math.min(ref[2] / ((vertical ? dx : dz) + 1.4), ref[3] / ((vertical ? dz : dx) + 1.65)),
      1,
      4.2,
    );
    project();
  }
  function fitHome() {
    fit();
    draw();
  }
  function toggleGaps() {
    gaps = !gaps;
    updateMarks();
    return gaps;
  }
  function comparisonLayers(d) {
    const portrait = layoutBox();
    const bounds = dimensions(plot ? lotBox : houseBox, portrait, 0.35);
    return {
      vertical: portrait,
      clip: dimensions(houseBox, portrait, 0.08),
      widths: widthLayer(d),
      frame: { width: bounds[2] * 100, height: bounds[3] * 100, viewBox: bounds.join(' ') },
    };
  }
  function planLayers(d, download = false) {
    let frame = null,
      f = Math.max(0.08, ((ref[2] / (el.clientWidth || 1)) * 13) / scale);
    if (download && heat) {
      // A phone's toolbars leave little space on screen. Fit the full plan
      // on the downloaded sheet unless the user has panned or zoomed in.
      const bounds = dimensions(plot ? lotBox : houseBox, vertical, 0.54);
      const centred =
        scale === 1 &&
        Math.abs(center[0] - bounds[0] - bounds[2] / 2) < 0.01 &&
        Math.abs(center[1] - bounds[1] - bounds[3] / 2) < 0.01;
      const frameBox = centred
        ? bounds
        : [center[0] - ref[2] / scale / 2, center[1] - ref[3] / scale / 2, ref[2] / scale, ref[3] / scale];
      const pixels = 2480 / Math.max(frameBox[2], frameBox[3]);
      frame = {
        width: Math.round(pixels * frameBox[2]),
        height: Math.round(pixels * frameBox[3]),
        viewBox: frameBox.join(' '),
      };
      f = Math.min(0.279, 38 / pixels);
    }
    const trace = queryRoute(d);
    return {
      widths: widthLayer(d),
      route: routeGuide(trace, f),
      label: trace?.width ? widthLabel(trace) : '',
      frame,
    };
  }
  return {
    show,
    hide,
    select,
    focusRoom,
    zoom,
    fit: fitHome,
    setHeat,
    removeRoute,
    planLayers,
    comparisonLayers,
    get heat() {
      return heat;
    },
    get probe() {
      return probe;
    },
    change,
    nudge,
    togglePlot,
    toggleGaps,
    get gaps() {
      return gaps;
    },
    setTool,
    setLabels,
    reveal,
    get selected() {
      return selected;
    },
    get mode() {
      return mode;
    },
    get plot() {
      return plot;
    },
    get labels() {
      return labels;
    },
    get measure() {
      return measure;
    },
    get vertical() {
      return vertical;
    },
  };
}
