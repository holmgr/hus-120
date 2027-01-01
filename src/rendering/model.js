import { shopModel } from '../furniture/shop-models.js';
import { planFor, delta } from '../house/survey.js';
import { loungeChair } from '../furniture/objects.js';

import { blindBottom } from '../planner/sightlines.js';
import { transmissionAt } from '../house/drapes.js';
import { fabricContact } from './fabric-contact.js';
import { outer, trellis, shedHouse } from '../house/exterior.js';
import { car } from '../furniture/superb.js';
import { pergola, lounger, trolley } from '../house/patio.js';
import { deckBoards, setting, yard, raised, grade, stringLights, drive } from '../house/garden.js';
import { privateDetail, otherPiece, readingLights } from '../house/private.js';
import { wardrobeUnits } from '../house/cabinetry.js';
import { kitchen, bathroom, guestWC } from '../house/fittings.js';
import { shell, hinged, moveDoors } from '../house/architecture.js';
import { V, group, batch, discard, shade, resetGeoCache, polygonSlab } from './geometry.js';
import { plant, slats, art, hangPanels, paperLamp, rug } from '../house/decor.js';
import { zwiftRide, aeroad, floorFan } from '../furniture/bicycles.js';
import { accessoryLights } from '../planner/lighting.js';
import { stringShelves, sinnerlig } from '../house/living-details.js';
import { sofa, coffee, media, bookshelf, dinner, standingLamp } from '../furniture/seating.js';
import { M, cloth } from './materials.js';
import { groups, swatchKey, color } from '../planner/design.js';
import { isSleeper } from '../furniture/sweef.js';
import { sleeper } from '../furniture/sofa-bed.js';
import { pullMotion } from '../furniture/sofa-motion.js';
import { keys, W, parcel, translate } from '../house/site.js';

export function piece(root, p, c, high, motion = null, rig = null, sockets = []) {
  const g = group(root, p.x, 0, p.z, p.a),
    h = group(high, p.x, 0, p.z, p.a);
  g.userData.pick = h.userData.pick = 'p:' + p.id;
  g.userData.grounded = p.k !== 'rug';
  const { w, d, k } = p;
  if (k === 'desk' || k === 'pair') g.userData.sockets = sockets;
  if (k === 'floorlamp' || k === 'sinnerlig') {
    const socket = p.id === 'lamp' ? 17 : (sockets[0] ?? -1);
    g.userData.socket = socket;
    if (socket >= 0 && socket !== 17)
      g.userData.lights = [{ at: V(0, k === 'sinnerlig' ? 1.103 : 1.558, 0), power: -2, socket }];
  }
  const level =
    p.z < -0.335 && p.z >= -3.33 && p.x <= 9.92
      ? -0.044
      : p.x > 8.62 || p.z < -0.335 || p.z > 11.228
        ? grade
        : 0;
  g.position.y = level;
  h.position.y = level;
  if (isSleeper(p)) {
    sleeper(g, p, c, motion);
    if (!motion) fabricContact(g);
    return;
  }
  if (motion && p.id === 'coffee') {
    coffee(g, p, false);
    batch(g);
    motion.actions.push((pose) => g.position.set(pose.x, level, pose.z));
    return;
  }
  if (p.sku && shopModel(g, p, c)) return;
  switch (k) {
    case 'veg':
    case 'planter':
      return raised(g, p, c);
    case 'chair':
      loungeChair(g, p, cloth(color(c, p.r === 'guest' ? 'guestLinen' : 'upholstery'), true));
      shade(g, 0, 0, w * 1.35, d * 1.29, 0.024, 0.52);
      return fabricContact(g);
    case 'sofa':
    case 'decksofa':
    case 'deckchair':
      sofa(g, p, c, k.startsWith('deck'), k.endsWith('chair'));
      return fabricContact(g);
    case 'plant':
      return plant(
        g,
        0,
        0,
        0,
        p.sku === 'ficus' ? 1 : Math.min(w, d) * 3.54,
        p.id === 'bedPlant' ? 'black' : 'basket',
        p.sku === 'ficus' || p.id === 'ficus' ? 'ficus' : 'palm',
      );
    case 'pot':
      return plant(g, 0, 0, 0, w * 3.1, 'terra', 'ficus', 64);
    case 'media':
      return media(g, p);
    case 'ride':
      return zwiftRide(g, c);
    case 'aeroad':
    case 'bikeRack':
      return aeroad(g, k === 'bikeRack', p.id === 'road' && rig?.kind === 'bike' ? rig : null);
    case 'turboFan':
      return floorFan(g);
    case 'stringshelf':
      return stringShelves(g, p, c);
    case 'sinnerlig':
      return sinnerlig(g);
    case 'bookcase':
      return bookshelf(g, p);
    case 'floorlamp':
      return standingLamp(g);
    case 'lounger':
      return lounger(g, p, c);
    case 'trolley':
      return trolley(g, p);
    case 'table':
    case 'decktable':
      return coffee(g, p, k === 'decktable');
    case 'bistro':
    case 'alfresco':
    case 'round':
    case 'long':
    case 'banquette':
      if (p.id === 'dinner' && c.pendant !== 2)
        paperLamp(h, 0, 0, 1.899, c.pendant === 1 ? 0.286 : 0.207, c.pendant === 0);
      return dinner(g, p, c);
    case 'rug':
      return rug(
        g,
        w,
        d,
        p.sku === 'stoense'
          ? '#d3c7b2'
          : p.id === 'hallMat'
            ? color(c, 'runner')
            : p.id === 'guestRug' || p.id === 'bedMat' || p.added
              ? '#ddd2bb'
              : color(c, 'rug'),
      );
    default:
      otherPiece(g, h, p, c);
      if (k === 'bed' || k === 'single') fabricContact(g);
  }
}
// Only extend the tops of full-height joinery, curtains, suspension wires
// and fixtures. Furniture, appliances and the glazing keep their own scale.
function finishCeiling(root, dy) {
  if (!dy) return;
  const lift = (y) => y + dy * Math.max(0, Math.min(1, (y - 2.415) / 0.175));
  root.traverse((o) => {
    for (const light of o.userData.lights || []) light.at.y = lift(light.at.y);
    if (!o.isMesh || o.userData.reflect) return;
    const pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      if (y > 2.415) pos.setY(i, lift(y));
    }
  });
}
function roomDetail(r, l, h, c, pieces, rig) {
  const key = (k) => swatchKey(c, k);
  switch (r) {
    case 'garden':
      return yard(l, c);
    case 'side':
      break;
    case 'front':
      if (c.trellis) trellis(h);
      break;
    case 'deck':
      deckBoards(l, c);
      pergola(l, h, c);
      return stringLights(h, c);
    case 'living': {
      const across = c.seating === 1;
      if (across) slats(h, key('tv'), 6.918, 8.603 - delta(c, 'guest'), 180, 2.733);
      else slats(h, key('tv'), 4.599, 6.081, 90, 3.01);
      // Keep the glazed reveal clear of the curtain stack and the sofa.
      plant(h, W + 0.096, 0.623, 5.673, 0.303, 'pale', 'palm', 871);
      hangPanels(h, 3, c);
      if (!across) {
        if (c.seating !== 2) {
          if (!pieces.some((p) => p.k === 'stringshelf' && Math.abs(p.x - 6.25) < 0.98 && p.z > 8.077))
            art(h, 6.25, 1.94, 8.598 - delta(c, 'guest'), 180, 0.488, 0.643, 0);
          art(h, 7.624, 1.48, 8.598 - delta(c, 'guest'), 180, 0.643, 0.842, 2, M.ash);
        } else {
          art(h, 6.51, 1.562, 8.598 - delta(c, 'guest'), 180, 0.546, 0.712, 1);
          art(h, 7.18, 1.562, 8.598 - delta(c, 'guest'), 180, 0.546, 0.712, 3);
        }
      } else if (!pieces.some((p) => p.k === 'stringshelf' && p.x < 5 && Math.abs(p.z - 6.54) < 0.92))
        art(h, 4.603, 1.961, 6.54, 90, 0.553, 0.656, 0);
      break;
    }
    case 'bath':
      return bathroom(l, h, c);
    case 'wc':
      return guestWC(l, h, c);
    case 'kitchen':
      kitchen(l, h, c, rig);
      if (c.still) plant(h, 5.925, 0.623, -0.096, 0.269, 'terra', 'ficus', 119);
      hangPanels(h, 1, c);
      break;
    default:
      return privateDetail(r, l, h, c, pieces);
  }
}
export function createModel(app, initial) {
  const { scene } = app;
  const low = group(scene),
    high = group(scene),
    cap = group(scene),
    roof = group(scene);
  const swing = group(scene);
  swing.userData.swing = true;
  const entries = [];
  const surrounds = group(scene),
    outside = group(scene),
    timber = group(scene);
  const plinth = group(scene),
    nearTrees = group(scene),
    back = group(scene);
  back.userData.backdropTrees = true;
  back.userData.skipSky = back.userData.skipVolume = true;
  surrounds.userData.skipVolume = nearTrees.userData.skipVolume = true;
  surrounds.userData.skipSky = true;
  setting(surrounds, nearTrees, back);
  polygonSlab(plinth, M.lawn, parcel, -0.306, grade);
  polygonSlab(plinth, '#edece8', parcel, -0.524, -0.306);
  shedHouse(plinth);
  [surrounds, plinth, nearTrees, back].forEach((layer) => {
    layer.userData.outdoors = true;
    batch(layer);
  });
  timber.userData.outdoors = outside.userData.outdoors = true;
  let shellKey,
    shellTone,
    structure = [];
  function reshape(c, prepare = true) {
    const plan = planFor(c),
      key = plan.key || '';
    scene.userData.planConfig = c;
    if (key === shellKey && shellTone === c.floorTone) return;
    shellKey = key;
    shellTone = c.floorTone;
    for (const layer of structure) discard(layer);
    for (const door of entries) discard(door.p);
    // Keep the four cutaway switches and the door list stable while
    // replacing only the architecture. Wardrobe trims also live in cap.
    structure = [low, high, cap, roof, outside, timber].map((root) => group(root));
    const [l, h, a, t, e, p] = structure;
    shell(l, h, a, t, plan, shellTone);
    outer(e, c);
    drive(p, plan);
    structure.forEach(batch);
    entries.splice(0, entries.length, ...hinged(swing, plan.doors));
    if (prepare) app.prepare(scene);
  }
  reshape(initial.cfg, false);
  const base = group(scene),
    upper = group(scene);
  const layers = new Map();
  const vehicle = car(base, app, initial.cfg);
  let last = null,
    pull = null,
    rig = null,
    serial = 0;
  function tickSofa(dt) {
    if (!pull) return false;
    const finished = pull.tick(dt);
    if (finished) {
      const finish = pull.finish;
      pull = null;
      finish();
    } else app.movingFurniture();
    return true;
  }
  function finishSofa() {
    if (pull) tickSofa(10);
  }
  function layer(k, signature, create) {
    const was = layers.get(k),
      id = JSON.stringify(signature);
    if (was?.id === id) return;
    const l = group(base),
      h = group(upper),
      trim = group(cap);
    h.userData.cutTrim = trim;
    const actor = pull?.room === k ? group() : null;
    create(l, h, actor);
    if (['deck', 'front', 'garden', 'side'].includes(k)) l.userData.outdoors = h.userData.outdoors = true;
    if (k === 'deck') l.userData.terrace = true;
    delete h.userData.cutTrim;
    batch(l);
    batch(h);
    batch(trim);
    if (!h.userData.outdoors) finishCeiling(h, delta(last.cfg, 'ceiling'));
    if (actor) {
      l.add(actor);
      pull.root = actor;
      actor.userData.skipVolume = true;
      pull.tick(0);
      // Restore the ordinary room batch when both slides are at rest.
      // Saved designs and animated pulls then bake exactly the same
      // contact between the frame, seat, cushions and bedding.
      pull.finish = () => {
        layers.get(k).id = null;
        layer(k, signature, create);
      };
    }
    app.prepare(l);
    app.prepare(h);
    app.prepare(trim);
    if (was) {
      discard(was.l);
      discard(was.h);
      discard(was.trim);
    }
    layers.set(k, { id, l, h, trim });
  }
  // A second desk inherits the study finish even when it lives in the
  // guest room. Catalog additions can also live outside their usual room.
  const affects = {
    ride: ['ridePad'],
    stringshelf: ['shelfFinish'],
    sofa: ['upholstery', 'accents'],
    chair: ['upholstery', 'accents', 'guestLinen'],
    desk: ['deskTop', 'storage', 'desks'],
    pair: ['deskTop', 'storage', 'desks'],
    round: ['table', 'chairs', 'still'],
    long: ['table', 'chairs', 'still'],
    banquette: ['table', 'chairs', 'still'],
    decksofa: ['deckCloth'],
    deckchair: ['deckCloth'],
    bed: ['bedCover', 'bedlinen', 'guestLinen', 'head', 'bedWall'],
    single: ['guestLinen'],
    planter: ['green', 'maturity'],
    veg: ['green', 'maturity'],
    lounger: ['deckCloth', 'sunrest'],
    alfresco: ['shade', 'deckCloth', 'patioSetting', 'pergola'],
  };
  function update(d, motion = false, slide = false) {
    const transition = slide && last ? pullMotion(last, d, pull) : null;
    if (!transition) finishSofa();
    pull = transition;
    last = d;
    const c = d.cfg;
    reshape(c);
    vehicle.configure(c, motion, rig?.kind === 'car' ? rig : null);
    const portable = accessoryLights(d);
    const wardrobeRig = rig?.kind === 'wardrobes' ? rig : null;
    layer('rails', [shellKey, wardrobeRig ? serial : 0], (l, h) =>
      wardrobeUnits(l, h, h.userData.cutTrim, wardrobeRig, c),
    );
    for (const r of keys) {
      const ps = d.pieces.filter((p) => p.r === r);
      const controls = new Set(Object.keys(groups[r]).filter((k) => k !== 'park' && k !== 'headlamps'));
      if (r === 'study' || r === 'guest') {
        for (const k of ['cycleRoom', 'bikeOffice', 'deskTop', 'storage']) controls.add(k);
      }
      for (const p of ps) for (const property of affects[p.k] || []) controls.add(property);
      if (ps.some(isSleeper))
        for (const k of ['upholstery', 'sofaWeave', 'accents', 'guestLinen']) controls.add(k);
      if (r === 'garden') for (const k of ['hedge', ...Object.keys(groups.side)]) controls.add(k);
      const active =
        (rig?.kind === 'kitchen' && r === 'kitchen') ||
        (rig?.kind === 'bike' && ps.some((p) => p.id === 'road'))
          ? rig
          : null;
      const sockets = portable.filter((l) => l.room === r);
      layer(
        r,
        [[...controls].map((k) => c[k]), ps, sockets.map((l) => l.slot), active ? serial : 0, shellKey],
        (l, h, actor) => {
          roomDetail(r, l, h, c, ps, active?.kind === 'kitchen' ? active : null);
          for (const p of ps) {
            if (actor && (p.id === pull.id || (p.id === 'coffee' && pull.tableMoves)))
              piece(actor, p, c, h, pull);
            else
              piece(
                l,
                p,
                c,
                h,
                null,
                active,
                sockets.filter((l) => l.piece === p.id).map((l) => l.slot),
              );
          }
        },
      );
    }
    app.shared.festoon.value = c.lights ? 1 : 0;
    ['bed', 'kitchen', null, 'living', 'guest', 'study'].forEach((room, i) => {
      const drop = room && c[room + 'Blind'];
      app.shared.shadeDrop.value[i] = drop ? blindBottom[drop] : 4;
    });
    app.shared.textiles.value.forEach((v, i) => v.fromArray(transmissionAt(i, c)));
    const main = d.pieces.find((p) => p.id === 'mainBed');
    const lights = readingLights(main, c);
    const bulbs = app.shared.bedside.value;
    for (const [j, side] of [-1, 1].entries()) {
      if (!lights) {
        bulbs[j].set(-10, -10, 0, 0);
        continue;
      }
      const at = translate(main, lights.x * side, lights.z + 0.191);
      const aim = translate(main, (lights.x - 0.324) * side, lights.z + 0.476);
      bulbs[j].set(at.x, at.z, aim.x - at.x, aim.z - at.z);
    }
    const lamp = d.pieces.find((p) => p.id === 'lamp');
    app.shared.readerAt.value.set(lamp?.x ?? -20, lamp?.k === 'sinnerlig' ? 1.103 : 1.558, lamp?.z ?? -20);
    const t = d.pieces.find((p) => p.id === 'dinner');
    app.shared.hasPendant.value = t && c.pendant !== 2 ? 1 : 0;
    app.shared.pendantAt.value.set(t?.x || 5.84, c.pendant === 2 ? 2.36 : 1.877, t?.z || 1.7);
    app.controlLights(d);
    resetGeoCache();
  }
  function setMode(mode) {
    const cut = mode === 'doll';
    high.visible = upper.visible = roof.visible = swing.visible = !cut;
    plinth.visible = cut;
    cap.visible = cut;
    outside.visible = !cut;
    surrounds.visible = back.visible = !cut;
    nearTrees.visible = mode === 'walk';
    app.lighting(app.time, mode);
    vehicle.refresh();
  }
  app.prepare(scene);
  update(initial);
  setMode('walk');
  function openDoors(cam, dt, force = false) {
    if (moveDoors(entries, cam, dt, force, rig)) {
      app.renderer.shadowMap.needsUpdate = true;
      return true;
    }
    return false;
  }
  function setRig(next) {
    if (rig === next) return;
    finishSofa();
    if (vehicle.moving) vehicle.settle();
    rig = next;
    serial++;
    if (rig?.kind === 'doors') {
      for (const d of entries) {
        rig.attach(d.id, (t) => {
          d.p.rotation.y = d.start + t * d.arc;
          d.open = t;
        });
      }
    }
    update(last);
  }
  return {
    update,
    setMode,
    setRig,
    openDoors,
    tickSofa,
    finishSofa,
    get sofaMoving() {
      return !!pull;
    },
    entries,
    layers,
    low,
    high,
    roof,
    base,
    upper,
    cap,
    vehicle,
  };
}
