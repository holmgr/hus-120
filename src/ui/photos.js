import { linework } from '../planner/drawing.js';
import { roomName } from '../planner/ride-room.js';
import { printRoom } from './print.js';
import { planPicture } from '../planner/clearance.js';
import { isStudy, clockText } from '../rendering/solar.js';
import { times } from '../rendering/render.js';
import { conditions } from '../rendering/weather.js';
import { stamp, download } from '../planner/storage.js';
export function photos({ state, editor, plan, dialog, modal, viewer, album, checking, say }) {
  const $ = (q) => document.querySelector(q);
  const onPlan = () => state.mode === 'plan',
    onFoot = () => state.mode === 'walk';
  function planImage(design, layers = editor.planLayers(design)) {
    const copy = $('#floor').cloneNode(true);
    copy.setAttribute('width', String(plan.clientWidth * 2));
    copy.setAttribute('height', String(plan.clientHeight * 2));
    for (const [key, value] of Object.entries(layers.frame || {})) copy.setAttribute(key, value);
    copy.style.fontFamily = 'system-ui,sans-serif';
    copy.style.background = '#f0f2ed';
    const g = copy.querySelector('#drawing');
    g.innerHTML = linework(design, {
      labels: editor.labels && !editor.heat,
      vertical: layers.vertical ?? editor.vertical,
      plot: editor.plot,
      widths: layers.widths,
    });
    if (layers.clip) {
      const clip = copy.querySelector('#homeclip rect');
      ['x', 'y', 'width', 'height'].forEach((attr, i) => clip.setAttribute(attr, layers.clip[i]));
      copy.querySelector('#markers').replaceChildren();
    } else if (editor.heat) copy.querySelector('#markers').innerHTML = layers.route;
    copy.removeAttribute('tabindex');
    const xml = new XMLSerializer().serializeToString(copy);
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
  }
  const photoTitle = () =>
    viewer()?.inOutlook
      ? 'Neighbourhood'
      : onFoot()
        ? roomName(state.room, state.d.cfg)
        : state.mode === 'doll'
          ? 'Overview'
          : 'Exterior';
  const cameraAllowed = () => viewer() && !viewer().inOutlook && !state.flat && !state.compare && !checking();
  function composeShot(shot, detail, image) {
    const view = viewer(),
      cameras = album(),
      enabled = cameraAllowed();
    printRoom({
      dialog,
      modal,
      view,
      shot,
      image,
      title: shot?.title || photoTitle(),
      detail,
      openAlbum: enabled ? () => cameras.open() : null,
      saveAngle: enabled && !cameras.full ? cameras.pin : null,
    });
  }
  function studioPrint() {
    const view = viewer();
    if (!view || onPlan()) return;
    const detail = isStudy(state.time)
      ? state.time.date + ' · ' + clockText(state.time.minute)
      : times[state.time].name;
    composeShot(null, detail + (state.weather ? ' · ' + conditions[state.weather] : ''));
  }
  async function photograph() {
    const view = viewer();
    try {
      let pic;
      if (!onPlan()) {
        if (view.photo) say('Rendering photo…');
        pic = await view.photoFile();
      } else {
        const layers = editor.planLayers(state.d, true),
          heat = editor.heat;
        const im = new Image();
        im.src = planImage(state.d, layers);
        await im.decode();
        pic = planPicture(im, heat ? layers : null);
      }
      const label = onPlan() ? 'Floor plan' : photoTitle();
      download(pic, 'Hus 120 – ' + label + ' – ' + stamp() + '.png', 'image/png');
      say('Saved a picture of this view');
    } catch (e) {
      if (e.message === 'interrupted') say('Photo cancelled when the view changed');
      else if (e.message !== 'busy') say('The browser could not save this view.', true);
    }
  }
  return { planImage, photoTitle, cameraAllowed, composeShot, studioPrint, photograph };
}
