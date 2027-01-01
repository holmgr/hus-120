// The diagram is a vertical cut along the selected ray. Distances
// share one horizontal scale. Heights use a second scale for clarity.
import { grade } from '../house/terrain.js';

const fmt = (n) => Math.round(n * 100) / 100;
export function sectionArt(line, reverse) {
  const { source, target, glazing: win, terrain, spans } = line;
  const scale = line.upper ? 19 : line.id === 'table' ? 21 : 28;
  const base = line.id === 'table' ? 93 : 111;
  const x = (t) => fmt(18 + t * 264);
  const y = (h) => fmt(base - scale * h);
  const ray = (t) => y(source[1] + (target[1] - source[1]) * t);
  const hit = reverse ? line.reverseHit : line.hit,
    t = reverse ? line.reverseFraction : line.fraction;
  const path = (p, c, w, extra = '') =>
    `<path d="${p}" stroke="${c}" stroke-width="${w}" fill="none" ${extra}/>`;
  const pin = (at, r, fill) =>
    `<circle cx="${x(at)}" cy="${ray(at)}" r="${r}" fill="${fill}" stroke="#fff" stroke-width="1.7"/>`;
  const rect = (l, r, bottom, top, colour, extra = '') =>
    `<rect x="${x(l)}" y="${y(top)}" width="${Math.max(1.7, x(r) - x(l))}" height="${Math.max(0, y(bottom) - y(top))}" fill="${colour}" ${extra}/>`;
  const from = line.upper ? 'Upper window' : line.deck ? 'Next door' : 'Outside';
  const to = line.deck ? 'Our terrace' : 'Inside';
  const startHeight = source[1] - terrain[0][1],
    endHeight = target[1] - terrain.at(-1)[1];
  const eye = (name, h) => name + ' · ' + fmt(h).toFixed(2) + ' m';
  let svg = `<svg viewBox="0 0 300 128" data-sight-profile role="img" aria-label="Side view from ${eye(from, startHeight)} to ${eye(to, endHeight)}. ${hit || 'Open sightline'}. Vertical scale varies.">
    <g fill="#4a6259" font-size="11.5" font-weight="665">
      <text x="12" y="17">${eye(from, startHeight)}</text>
      <text x="288" y="17" text-anchor="end">${eye(to, endHeight)}</text>
    </g>`;
  for (let m = 1; m < (line.upper ? 5 : 3); m++)
    svg += path('M0 ' + y(grade + m) + 'H300', '#c8d6d3', 0.78, 'stroke-dasharray="3 4"');
  const edge = 'M0 ' + y(terrain[0][1]) + terrain.map(([u, h]) => 'L' + x(u) + ' ' + y(h)).join('') + 'H300';
  svg += '<path d="' + edge + 'V129H0Z" fill="#c6d6c6"/>' + path(edge, '#819d87', 1.45);
  if (line.upper) {
    svg += rect(-0.07, -0.04, grade, 3.55, '#ac8270') + rect(-0.07, 0.008, 2.77, 2.9, '#946d5a');
    svg += rect(-0.07, -0.04, 3.55, 4.52, '#93bec5');
  }
  for (const s of spans) {
    const green = ['Hedge', 'Shrubs'].includes(s.name);
    const c = green
      ? '#7b9b66'
      : s.name === 'Slatted screen'
        ? '#896546'
        : s.name === 'Curtain'
          ? '#9b7890'
          : '#84928e';
    svg += rect(
      s.start,
      s.end,
      s.bottom,
      s.top,
      c,
      `data-obstacle="${s.name}" rx="${green ? 3 : s.name === 'Slatted screen' ? 0 : 1}"`,
    );
    if (green) svg += path('M' + x(s.start) + ' ' + y(s.top) + 'H' + x(s.end), '#57754c', 1.8);
  }
  if (win) {
    const { start: a, end: b, blind, sill, head, drop } = win;
    const pane = a + (b - a) * 0.31;
    if (win.wall) svg += rect(a, b, grade, 2.58, '#657970', 'data-obstacle="Exterior wall"');
    else svg += rect(a, b, grade, sill, '#657970') + rect(a, b, head, 2.58, '#657970');
    svg += rect(b, 1.08, -0.075, 0, '#677d77') + rect(a, 1.08, 2.54, 2.63, '#657970');
    if (!win.wall && win.jamb)
      svg += rect(pane, (a + b) * 0.5, sill, head, '#738e89', 'data-obstacle="Window reveal"');
    else if (!win.wall) svg += path('M' + x(pane) + ' ' + y(sill) + 'V' + y(head), '#62a5b4', 2.4);
    if (drop)
      svg += path('M' + x(blind) + ' ' + y(head) + 'V' + y(drop), '#af7c54', 3.3, 'data-obstacle="Blind"');
  }
  // Strong until the first contact, then dashed to the other person.
  for (const [a, b, hidden] of hit
    ? [
        [reverse ? 1 : 0, t, false],
        [t, reverse ? 0 : 1, true],
      ]
    : [[0, 1, false]]) {
    const p = 'M' + x(a) + ' ' + ray(a) + 'L' + x(b) + ' ' + ray(b);
    svg +=
      path(p, '#fff', 3.6) +
      path(p, hidden ? '#a46731' : '#145c49', 2, hidden ? 'stroke-dasharray="4 3"' : '');
  }
  if (hit) svg += pin(t, 4.55, '#ba6c22');
  svg += pin(0, reverse ? 3.9 : 6.1, '#205744') + pin(1, reverse ? 6.1 : 3.9, '#205744');
  return svg + '</svg>';
}
