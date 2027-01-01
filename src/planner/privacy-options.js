import { views } from './sightlines.js';
import { lightScene, units, settings, roomLampMode } from './lighting.js';

// The walker may still be in the hall. Resolve the room at the far end
// of the sightline and never borrow a camera from the comparison design.
export function privacyOptions(d, id, dusk = 0) {
  const line = views.find((v) => v.id === id);
  if (!line) return {};
  const cfg = d.cfg,
    r = line.room,
    out = {};
  const field = (name, k, value) => ({ name, d: { cfg: { ...cfg, [k]: value }, pieces: d.pieces } });
  if (line.side) {
    const tall = cfg.southHedge === 3;
    out.hedge = field(tall ? 'Clipped hedge' : '1.8 m hedge', 'southHedge', tall ? 0 : 3);
  }
  if (!line.deck) {
    const key = r + 'Blind',
      down = cfg[key] === 2;
    out.blind = field(down ? 'Blind up' : 'Blind down', key, down ? 0 : 2);
  }
  const mode = roomLampMode(d, r);
  const dark = !units(d).some((l) => {
    if (l.room !== r) return false;
    const s = settings(d, l, dusk);
    return s.on && (!s.auto || s.level >= 42);
  });
  const switchOn = mode === 'off' || (mode !== 'on' && dark);
  out.lights = { name: switchOn ? 'Lights on' : 'Lights off', d: lightScene(d, switchOn ? 'on' : 'off', r) };
  return out;
}
