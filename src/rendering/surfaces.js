import oak from '../../assets/surfaces/oak.webp';
import walnut from '../../assets/surfaces/walnut.webp';
import teak from '../../assets/surfaces/teak.webp';
import bark from '../../assets/surfaces/bark.webp';
import tarmac from '../../assets/surfaces/tarmac.webp';
import turf from '../../assets/surfaces/turf.webp';
import linenRelief from '../../assets/surfaces/linen-relief.webp';
import woolRelief from '../../assets/surfaces/wool-relief.webp';
import tarmacRelief from '../../assets/surfaces/tarmac-relief.webp';
import daylight from '../../assets/surfaces/daylight.webp';
import morning from '../../assets/surfaces/morning.webp';
import sunset from '../../assets/surfaces/sunset.webp';
import dusk from '../../assets/surfaces/dusk.webp';

// Public, tileable surface scans. The sky images cover the upper hemisphere.
export const scans = {
  oak,
  walnut,
  teak,
  bark,
  tarmac,
  turf,
  linenRelief,
  woolRelief,
  tarmacRelief,
  daylight,
  morning,
  sunset,
  dusk,
};
export async function decodeMaps(load) {
  return Object.fromEntries(
    await Promise.all(Object.entries(scans).map(async ([key, url]) => [key, await load(url)])),
  );
}

// Preserve the design swatches while transferring pore and fibre detail.
// Normalise the coloured scans around their mean in sRGB before the renderer
// converts them to linear light. This also keeps painted timber consistent.
export function textureDetail(image, mean, contrast, rgb = [1, 1, 1]) {
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const g = canvas.getContext('2d', { alpha: false });
  g.drawImage(image, 0, 0);
  const pixels = g.getImageData(0, 0, canvas.width, canvas.height),
    p = pixels.data;
  let sum = 0;
  for (let i = 0; i < p.length; i += 4) sum += p[i] * 0.26 + p[i + 1] * 0.638 + p[i + 2] * 0.102;
  const mid = (4 * sum) / p.length;
  for (let i = 0; i < p.length; i += 4) {
    const l = p[i] * 0.26 + p[i + 1] * 0.638 + p[i + 2] * 0.102;
    const value = mean + contrast * (l - mid);
    for (let j = 0; j < 3; j++) p[i + j] = value * rgb[j];
  }
  g.putImageData(pixels, 0, 0);
  return canvas;
}
