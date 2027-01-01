import { extended, madeUp } from '../furniture/sweef.js';

export function sofaSketch(p, i) {
  const example = { ...p, pull: i },
    bed = madeUp(example);
  let art = '<rect x="1" y="2" width="34" height="16" rx="3"/>';
  for (const j of [0, 1]) {
    const x = 4 + j * 14,
      open = extended(example, j);
    art += `<rect x="${x + 0.4}" y="5" width="13.2" height="${open ? 18 : 12}" rx="1.7" fill="${open ? 'currentColor' : 'none'}" fill-opacity=".29"/>`;
    if (!bed)
      art += `<rect x="${x + 0.6}" y="3.3" width="12.8" height="3.6" rx="1" fill="currentColor" fill-opacity=".18"/>`;
  }
  if (bed)
    art +=
      '<path d="M12 5V23"/><rect x="5.6" y="6.8" width="4" height="6" rx="1.4" fill="white"/><rect x="5.6" y="14.8" width="4" height="6" rx="1.4" fill="white"/>';
  return `<svg aria-hidden="true" viewBox="0 0 36 25" stroke="currentColor" stroke-width="1.3" fill="none">${art}</svg>`;
}
