import { views, sightline, lookAt, hedgeHeight, privacySeats } from '../planner/sightlines.js';
import {
  homes,
  footprintOf,
  loop,
  island,
  sharedLot,
  northLot,
  treeIslands,
  pond,
  parkingRows,
  northParking,
  at,
  paths,
  stores,
  boundaries,
  perimeterPaths,
  approach,
} from '../house/neighbourhood.js';
import { parcel, southHedge, shed } from '../house/site.js';
import { panelHead, field, savedAlternatives } from '../ui/panels.js';
import { icon, escape } from '../ui/icons.js';
import { orientation } from '../rendering/solar.js';
import { privacyOptions } from '../planner/privacy-options.js';
import { sectionArt } from '../ui/privacy-section.js';
import { roomSwitches, lightingTabs } from '../ui/lamp-panel.js';
import { roomName } from '../planner/ride-room.js';

import { initialPlace, overhead, stops, stopAt } from './viewpoints.js';
export { initialPlace };
const lineFor = (s, p, cloth) => sightline(s.d, p.id, p.eye, p.level, p.seat, cloth);
const curtains = {
  living: 'sheer',
  kitchen: 'ktextile',
  bed: 'drape',
  guest: 'guestCurtain',
  study: 'officeCurtain',
};
export function outlookPose(s, p) {
  if (Object.hasOwn(overhead, p.id)) return overhead[p.id];
  if (stopAt(p.id)) return stopAt(p.id);
  const line = lineFor(s, p);
  return { ...lookAt(line, p.reverse), fov: line.length > 19 ? 36 : line.length < 7 ? 64 : 52 };
}
export function changePlace(p, act) {
  if (act === 'nextStop' || act === 'prevStop') {
    const i = stops.findIndex((v) => v.id === p.id);
    p.id = stops[(i + stops.length + (act === 'nextStop' ? 1 : -1)) % stops.length].id;
  } else if (act === 'reverse') p.reverse = !p.reverse;
  else if (act === 'inside') p.reverse = true;
  else if (act === 'outside') p.reverse = false;
  else if (act === 'sit') p.level = 1.18;
  else if (act === 'stand') p.level = 1.64;
  else if (act === 'lower') p.eye = 1.22;
  else if (act === 'taller') p.eye = 1.65;
  else if (views.some((v) => v.id === act) || stopAt(act) || Object.hasOwn(overhead, act)) {
    const room = (id) => views.find((v) => v.id === id)?.room;
    if (p.seat && room(p.id) !== room(act)) delete p.seat;
    p.id = act;
    p.reverse = false;
  }
}
function drawing(s, line, reverse, stop) {
  // House axes on the sheet match the planner map. Redraw only the vector
  // features required to locate the viewpoint, never the source page.
  const path = (ps) => 'M' + ps.map(([x, z]) => -z + ' ' + x).join('L') + 'Z';
  const face = (ps, c) => '<path d="' + path(ps) + '" fill="' + c + '"/>';
  const all = !line,
    r = line?.source;
  const left = all ? -101 : Math.min(-24, -(r[2] + 3)),
    right = all ? 20 : Math.max(9, 3 - r[2]);
  const top = all ? -89 : Math.min(-9, r[0] - 3),
    bottom = all ? 39 : Math.max(14, r[0] + 3);
  const h = bottom - top,
    w = right - left,
    k = w / 286;
  const a = all ? '' : reverse ? line.target : line.source,
    b = all ? '' : reverse ? line.source : line.target;
  const ring = (x, z, r, c) =>
    `<circle cx="${-z}" cy="${x}" r="${r * k}" fill="${c}" stroke="white" stroke-width="${1.6 * k}"/>`;
  const stroke = (x, z, X, Z, c, width, more = '') =>
    `<path d="M${-z} ${x}L${-Z} ${X}" stroke="${c}" stroke-width="${width * k}" ${more}/>`;
  let svg = `<svg ${stop ? 'data-street-map' : ''} viewBox="${left} ${top} ${w} ${h}" role="img" aria-label="${all ? 'Plan of the neighbourhood with house 120 in green' : line.name + ' and ' + line.title + ' sightline'}">
    <rect x="${left}" y="${top}" width="${w}" height="${h}" fill="#e2eadf"/>
    <path d="${path(loop) + path(island) + path(sharedLot) + path(northLot)}" fill="#c8d1cc" fill-rule="evenodd"/>`;
  if (all) {
    svg += face(approach, '#c8d1cc');
    for (const run of perimeterPaths) svg += face(run, '#e1ddc7');
    for (const run of paths) svg += face(run, '#f8f6e8');
    for (const run of stores) svg += face(run, '#95a38e');
    for (const [x, z, X, Z] of boundaries) svg += stroke(x, z, X, Z, '#98b491', 0.84);
  }
  svg += face(parcel, '#f9fcf6') + face(pond, '#75aab2') + stroke(-90, -14.97, 56, -16.03, '#8ebec3', 1.8);
  for (const a of treeIslands) svg += face(a, '#9bba8a');
  for (const b of [...parkingRows, ...northParking])
    for (const x of b.edges) svg += stroke(...at(b, x, 0), ...at(b, x, b.depth), '#f8f9f5', 0.78);
  for (const home of homes)
    home.ids.forEach((id, j) => {
      const coords = footprintOf(home, j),
        [x, z] = coords[0],
        [X, Z] = coords[2];
      svg += face(coords, id === 120 ? '#1e5949' : home.storeys === 1 ? '#96aa91' : '#bc9985');
      svg += stroke(...coords[0], ...coords[3], '#fafcf9', 0.85);
      if (id === 120)
        svg += `<text x="${-(z + Z) / 2}" y="${(x + X) / 2 + 0.82}" text-anchor="middle" transform="rotate(${all && home.a === 90 ? -90 : 0},${-(z + Z) / 2},${(x + X) / 2})" fill="${id === 120 ? 'white' : '#263a32'}" font-size="${Math.min(all ? 2.45 : 3.3, k * 12)}" font-weight="760">Demo</text>`;
    });
  svg += face(
    [
      [shed.x, shed.z],
      [shed.X, shed.z],
      [shed.X, shed.Z],
      [shed.x, shed.Z],
    ],
    '#899b84',
  );
  if (hedgeHeight(s.d.cfg)) svg += face(southHedge, '#507248');
  if (all) {
    svg += `<g font-size="4.16" font-weight="635" fill="#62795e" text-anchor="middle">
      <text x="-41.7" y="-3.6">Later phase</text>
      <text x="-59" y="28">Later phase</text>
      <text x="-86" y="-27" transform="rotate(-65 -86 -27)">Later phase</text>
    </g>
    <g data-compass transform="translate(8 -78)" fill="#284c3f">
      <text text-anchor="middle" y="-3.6" font-weight="765" font-size="4.85">N</text>
      <path d="M0 -2 L-2.8 5.5 L0 4 L2.8 5.5Z" transform="rotate(${-orientation})"/>
    </g>`;
  }
  if (stop) {
    const [x, , z] = stop.from;
    svg +=
      '<g transform="translate(' +
      -z +
      ' ' +
      x +
      ')"><g data-place-bearing><path d="M0 0 L12 -8 Q16 0 12 8 Z" fill="#23634f" opacity=".39"/><path d="M4 -2.96 L8 0 4 2.96 Z" fill="#174c3e"/></g></g>';
    for (const [i, entry] of stops.entries()) {
      const [x, , z] = entry.from,
        selected = entry === stop;
      svg += `<g data-map-stop="${entry.id}" transform="translate(${-z} ${x})">
        <title>${entry.name}</title>
        <circle r="${selected ? 4.22 : 3.37}" fill="${selected ? '#164b3d' : '#f9fcf8'}" stroke="${selected ? 'white' : '#426356'}" stroke-width=".58"/>
        <text text-anchor="middle" y="1.49" font-weight="790" font-size="4.25" fill="${selected ? 'white' : '#184637'}">${i + 1}</text>
      </g>`;
    }
  }
  if (line) {
    const t = reverse ? line.reverseFraction : line.fraction,
      [x, , z] = line.source,
      [X, , Z] = line.target;
    svg += stroke(a[0], a[2], b[0], b[2], '#fff', 3.75);
    svg += stroke(a[0], a[2], b[0], b[2], '#186b57', 1.88);
    if (line.hit) svg += ring(x + t * (X - x), z + t * (Z - z), 4.42, '#ba6c22');
    svg += ring(a[0], a[2], 6, '#204e40') + ring(b[0], b[2], 3.7, '#204e40');
  }
  return svg + '</svg>';
}
export function placeTools(s, p) {
  const high = overhead[p.id],
    stop = stopAt(p.id),
    line = high || stop ? null : lineFor(s, p);
  if (stop)
    return `<div class="outlook-bar on-street float-bar">
    <button data-place="prevStop" aria-label="Previous street view">${icon('prev', 17)}</button>
    <button data-place="reset" title="Centre the camera"><span>${stop.name}</span></button>
    <button data-place="nextStop" aria-label="Next street view">${icon('next', 17)}</button>
    <button data-act="placeDone" aria-label="Leave neighbourhood">${icon('close', 17)}</button>
  </div>`;
  const guide = high
    ? ''
    : `<i hidden data-sight-marker aria-hidden="true"></i>
    <button class="float-button sight-status" data-act="sightMarker" aria-label="Show sightline marker" title="Toggle sightline marker"><i></i><span></span></button>`;
  return `${guide}<div class="outlook-bar float-bar">
    <button data-place="reset" title="Centre the camera" aria-label="Centre the camera">${icon('fit', 18)}<span>${high ? high.name : p.reverse ? line.title : line.name}</span></button>
    ${high ? '' : `<button data-place="reverse" title="Reverse the view" aria-label="Reverse the view">${icon('rotate', 17)}<span>Reverse</span></button>`}
    <button data-act="placeDone" aria-label="Leave neighbourhood">${icon('close', 17)}</button>
  </div>`;
}
const pick = (act, text, active, attr = '') =>
  `<button data-place="${act}" aria-pressed="${!!active}" ${attr}>${text}</button>`;
function seatSelector(d, line) {
  const seats = privacySeats(d, line.id);
  if (!seats.length) return '';
  const counts = new Map();
  const options = seats.map((a) => {
    const n = (counts.get(a.title) || 0) + 1;
    counts.set(a.title, n);
    return `<option value="${escape(a.id)}"${line.seat === a.id ? ' selected' : ''}>${escape(a.title)}${n > 1 ? ' ' + n : ''}</option>`;
  });
  return `<label class="sight-target"><span>${icon('chair', 17)} Target</span>
    <select aria-label="Sightline target" data-privacy-target><option value="">${line.deck ? 'On the terrace' : 'By the window'}</option>${options.join('')}</select>${icon('down', 15)}</label>`;
}
export function placePanel(s, p, dusk = 0, cloth) {
  const high = overhead[p.id],
    stop = stopAt(p.id),
    line = high || stop ? null : lineFor(s, p, cloth);
  const option = (v) => `<button data-place="${v.id}" aria-pressed="${p.id === v.id}">
    <span>${v.name}</span><small>${['guest', 'study'].includes(v.room) ? roomName(v.room, s.d.cfg) : v.title}</small>${p.id === v.id ? icon('check', 16) : icon('next', 14)}</button>`;
  const angles = `<div class="place-routes">${views.map(option).join('')}</div>`;
  const heading = high
    ? 'Site overview'
    : stop
      ? 'Street level · ' + (stops.indexOf(stop) + 1) + ' of ' + stops.length
      : line.name;
  let study = '';
  if (line) {
    const alternatives = privacyOptions(s.d, p.id, dusk);
    const hit = p.reverse ? line.reverseHit : line.hit;
    const words = hit ? hit + ' in view' : line.screenGap ? 'Between slats' : 'Open sightline';
    const title = ['guest', 'study'].includes(line.room) ? roomName(line.room, s.d.cfg) : line.title;
    const clear = line.clearance;
    const hint =
      !hit && line.screenGap
        ? 'A small change in eye height could put a board in the way.'
        : hit === 'Slatted screen'
          ? 'Timber blocks this line. Nearby gaps can still allow a partial view.'
          : hit === 'Neighbouring house'
            ? 'This line passes through the adjoining home.'
            : hit === 'Parked car'
              ? 'The model uses the outline of the car, including its glass.'
              : hit === 'Shrubs'
                ? 'The planting crosses this line. Gaps vary with the season.'
                : hit === 'Exterior wall'
                  ? 'The line to this seat misses the window.'
                  : hit === 'Window reveal'
                    ? 'The edge of the opening cuts across this angle.'
                    : hit === 'Blind'
                      ? 'The blind covers this line through the glass.'
                      : hit === 'Curtain'
                        ? 'A fold crosses this line. Try No curtains to see the difference.'
                        : !hit && line.upper
                          ? 'The line clears the structure. The street tree can screen this view in leaf.'
                          : clear != null
                            ? Math.round(Math.abs(clear) * 100) +
                              ' cm ' +
                              (clear > 0 ? 'above' : 'below') +
                              ' the modelled hedge top.'
                            : 'Check the room in daylight and after dark.';
    study = `<div class="place-tabs">${pick('outside', 'Looking in', !p.reverse)}${pick('inside', 'Looking out', p.reverse)}</div>
      <p class="sight-pair">${escape(p.reverse ? title : line.name)} → ${escape(p.reverse ? line.name : title)}</p>
      ${seatSelector(s.d, line)}
      <div class="place-result" data-sight-result data-blocked="${!!hit}" role="status"><b>${words}</b><span>${line.length.toFixed(1)} m</span><p>${hint}</p></div>
      <div class="privacy-figure">
        ${s.section ? `<div class="place-sketch elevation">${sectionArt(line, p.reverse)}</div>` : `<div class="place-sketch" data-sight-plan>${drawing(s, line, p.reverse)}</div>`}
        <div class="privacy-chart"><button data-privacy-chart="plan" aria-pressed="${!s.section}">Plan</button>
        <button data-privacy-chart="section" aria-pressed="${!!s.section}">Side view</button>
        ${s.section ? '<small>Heights rescaled</small>' : ''}</div>
      </div>
      <div class="place-choices">
      ${line.side ? field(s, 'southHedge') : ''}
      ${line.deck ? '' : field(s, line.room + 'Blind') + field(s, curtains[line.room])}
      ${
        line.seat
          ? `<p class="seat-eye">${escape(line.seatTitle)} · ${Math.round((line.target[1] + (line.deck ? 0.044 : 0)) * 100)} cm eye height</p>`
          : `
      <h3>${line.deck ? 'Garden' : title} · eye height</h3>
      <div class="place-tabs">${pick('sit', 'Seated · 1.18 m', p.level === 1.18)}${pick('stand', 'Standing · 1.64 m', p.level === 1.64)}</div>`
      }

      ${line.upper ? '<p>Approximate eye height of 4.12 m at the upper window.</p>' : `<h3>Outside eye height</h3><div class="place-tabs">${pick('lower', '1.22 m', p.eye === 1.22)}${pick('taller', '1.65 m', p.eye === 1.65)}</div>`}
      <h3>${line.deck ? 'Terrace lights' : 'Light behind the window'}</h3>
      <div class="lamp-scenes place-light">${roomSwitches(s.d, line.room, true)}</div>
      ${lightingTabs(s)}
      <h3 class="compare-angle">${icon('compare', 16)}Compare this view</h3>
      <div class="lamp-scenes try-privacy">${Object.entries(alternatives)
        .map(([id, v]) => `<button data-view-diff="${id}">${v.name}</button>`)
        .join('')}</div>
      ${savedAlternatives(s)}
      <p class="fine">The ring follows the point being tested as you turn. Tap the sightline status to hide it. This tests one line. Furniture, foliage and glare can affect privacy.</p></div>`;
  }
  if (stop)
    study = `<div class="place-sketch overview">${drawing(s, null, false, stop)}</div>
      <div class="street-step">
        <button data-place="prevStop" aria-label="Previous stop">${icon('prev', 16)}</button><strong>${stop.name}</strong>
        <button data-place="nextStop" aria-label="Next stop">${icon('next', 16)}</button>
      </div>
      <p>Drag to look around. Tap a number on the map or use the left and right arrows to move.</p>
      <div class="street-list">${stops.map((v, i) => `<button data-place="${v.id}" aria-pressed="${v === stop}"><span>${i + 1}</span> ${v.name}</button>`).join('')}</div>`;
  return (
    panelHead('Neighbourhood', heading, 'placeDone') +
    `<div class="scroll"><div class="place-fields">
    <div class="place-tabs place-over">${pick(high ? p.id : 'all', 'Overview', !!high)}${pick(stop ? p.id : 'avenue', 'Street level', !!stop)}${pick(line ? p.id : 'parking', 'Privacy', !!line)}</div>
    ${
      high
        ? `<div class="place-sketch overview">${drawing(s, null)}</div>
       <div class="place-key"><span>Hus 120</span><span>One storey</span><span>Two storeys</span></div>
       <div class="place-tabs birds">${pick('all', 'All homes', p.id === 'all')}${pick('row', 'Street', p.id === 'row')}${pick('bend', 'Corner', p.id === 'bend')}${pick('approach', 'Approach', p.id === 'approach')}</div>
       <p>Drag to orbit. Zoom in to inspect the bends, carports and parking bays. The open fields are marked for later phases.</p>`
        : study
    }
    ${line ? '' : savedAlternatives(s)}
    ${stop ? '' : '<h3>Privacy views</h3>' + angles}
    <p class="fine">Footprints follow the neighbourhood sketch. Window heights, grade, planting and views are estimates. Check on site before making changes.</p>
  </div></div><div class="footer"><button class="wide secondary" data-act="placeDone">Back to house</button><button class="wide primary" data-act="save">${icon('save', 17)}Save version</button></div>`
  );
}
