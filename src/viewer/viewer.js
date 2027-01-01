import { drivingThrough } from '../house/driveway.js';
import { createDirect } from './direct.js';
import { planFor } from '../house/survey.js';
import * as T from 'three';
import { sceneSignature } from '../ui/preview-cache.js';
import { orient, shotFromCamera, proofSize } from './frames.js';
import { resolveSeat, relativeView } from '../planner/seats.js';
import {
  walkEye,
  cameraAngles,
  uprightPitch,
  framing,
  walkingFraming,
  photographicLens,
  lensFraming,
} from '../rendering/lens.js';
import { engine } from '../rendering/render.js';
import { createModel } from '../rendering/model.js';
import { productView, navMesh, lineOfSight, exits, fractionAlong } from './walk.js';
import { PI, xy, roomAt, superb, onPlot, rooms, clamp, dist, rad } from '../house/site.js';

export const walkKeys = [
  'KeyW',
  'KeyS',
  'KeyA',
  'KeyD',
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'KeyQ',
  'KeyE',
  'ShiftLeft',
  'ShiftRight',
];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const bearingDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const ground = (x, z) =>
  z < -0.29 && x <= 9.94 && z >= -3.36 ? -0.045 : z < -0.33 || z > 11.26 || x > 8.6 ? -0.18 : 0;
const point = (x, y, z) => new T.Vector3(x, y, z);
export function createViewer(canvas, design, hooks) {
  const app = engine(canvas),
    { camera } = app,
    model = createModel(app, design);
  let nav = navMesh(design),
    mode = 'walk',
    loc = 'living',
    vantage = 0,
    time = 0;
  let body = nav.station(loc),
    fov = 69,
    camHeight = walkEye,
    verticals = true,
    customFov = null,
    focalLength = null;
  let seated = null,
    seatHeight = null,
    returnPoint = null,
    trial = null;
  function refreshPath() {
    nav = trial ? navMesh(loaded, trial.barriers(), trial.hide) : navMesh(loaded);
    if (!seated && !nav.open(body.x, body.z)) {
      const p = nav.nearest(body.x, body.z, 1.66);
      if (p) Object.assign(body, p);
    }
  }
  function finishTrial() {
    if (!trial?.moving) return;
    trial.settle();
    refreshPath();
    trial.onStep?.();
    app.prepare(app.scene);
  }
  function installTrial(rig) {
    stop();
    cancelPhoto();
    if (seated) rise();
    trial = rig;
    model.setRig(rig);
    model.openDoors(body, 0, true);
    refreshPath();
    app.prepare(app.scene);
    invalidate();
  }
  function driveTrial(id = null, value = null, immediate = false) {
    if (!trial) return;
    stop();
    cancelPhoto();
    const jump = reduced.matches || immediate;
    if (id) trial.request(id, value, jump);
    else trial.reset(jump);
    if (reduced.matches && trial.moving) trial.settle();
    if (jump || !trial.moving) {
      refreshPath();
      trial.onStep?.();
      app.prepare(app.scene);
    } else then = performance.now();
    invalidate();
  }
  function inspect(room, x, z, X, Z, height = 1.16, eye = 1.49, lens = 66, tracking = false) {
    if (!tracking) stop();
    if (seated) rise();
    loc = room;
    vantage = -1;
    walkFov = null;
    zoomed = true;
    moved = false;
    const q = nav.nearest(x, z, 2.1) || nav.station(room);
    body = {
      ...q,
      yaw: Math.atan2(X - q.x, q.z - Z),
      pitch: Math.atan2(height - eye, Math.hypot(X - q.x, Z - q.z)),
    };
    camHeight = eye;
    fov = lens;
    verticals = false;
    customFov = null;
    focalLength = null;
    lastHeight = eye + ground(q.x, q.z);
    startedAt = xy(q.x, q.z);
    if (!tracking) model.openDoors(body, 0, true);
    invalidate();
  }
  function tryPart(e) {
    if (!trial?.pick || mode !== 'walk') return false;
    const rect = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(
        ((e.clientX - rect.left) * 2) / rect.width - 1,
        1 - ((e.clientY - rect.top) * 2) / rect.height,
      ),
      camera,
    );
    const candidates = [];
    app.scene.traverseVisible((o) => {
      if (
        o.isMesh &&
        o.material?.visible &&
        !o.userData.reflect &&
        (!o.material.transparent || o.material.opacity > 0.49)
      )
        candidates.push(o);
    });
    const first = ray.intersectObjects(candidates, false)[0];
    if (!first || first.distance > 7.5) return false;
    for (let o = first.object; o; o = o.parent) {
      const id = o.userData.openId;
      if (id && trial.get(id)) {
        trial.pick(id);
        return true;
      }
    }
    return false;
  }
  const eyeLevel = () => (seated ? (seatHeight ?? seated.eye) : camHeight);
  let zoomed = false,
    walkFov = null,
    startedAt = null;
  let orbit = { x: 4.29, z: 4.08, y: 0.31, heading: 1.338, tilt: 1.06, scale: 1, plot: false };
  function cutawayDistance(ratio) {
    const plot = orbit.plot;
    const spanX = plot ? 6.0 : 4.5,
      spanZ = plot ? 11.55 : 7.41;
    const angle = orbit.vertical ? 0.104 : 1.338,
      t = 1.06;
    const c = Math.cos(angle),
      s = Math.sin(angle),
      sin = Math.sin(t),
      cos = Math.cos(t);
    const v = Math.tan(rad(27) * 0.5),
      h = v * ratio;
    const safeTop = clamp(1 - 136 / Math.max(120, canvas.clientHeight), 0.63, 0.88);
    let far = 0;
    for (const x of [-spanX, spanX])
      for (const z of [-spanZ, spanZ])
        for (const y of [-0.54, 1.1]) {
          const depth = x * s + z * c,
            along = depth * cos + y * sin;
          far = Math.max(
            far,
            along + Math.abs(x * c - z * s) / (h * 0.928),
            along + Math.abs(y * cos - depth * sin) / (v * safeTop),
          );
        }
    return far;
  }
  let raf,
    then = 0,
    dirty = true,
    quick = false,
    path = [],
    inputs = new Set(),
    lastValid = null;
  let lastInput = 0;
  let aiming = null,
    stick = { x: 0, z: 0 },
    idleTimer,
    lastHeight = walkEye;
  let paused = false,
    loaded = design;
  let goal = null,
    moved = false,
    stable = true,
    course = null;
  const ray = new T.Raycaster();
  const pointers = new Map();
  const direct = createDirect({ canvas, app, model, hooks, design: () => loaded, invalidate, moving });
  const pointerMark = document.querySelector('#cursor');
  const focus = () => {
    canvas.focus({ preventScroll: true });
  };
  function adaptLens() {
    if (!focalLength) return;
    customFov = lensFraming(focalLength, camera.aspect);
    if (!zoomed) fov = customFov;
  }
  function resize() {
    const b = canvas.getBoundingClientRect();
    if (!b.width || !b.height) {
      if (mode === 'plan' && !exporting) app.resize(1, 1, 1);
      return;
    }
    const r = quick
      ? Math.min(window.devicePixelRatio, 1, Math.sqrt(1000000 / (b.width * b.height)))
      : window.devicePixelRatio;
    app.resize(b.width, b.height, r);
    adaptLens();
    dirty = true;
    request();
  }
  function moving() {
    if (!quick && (devicePixelRatio > 1.12 || canvas.width * canvas.height > 1380000)) {
      quick = true;
      resize();
    }
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      if (quick && !paused && !inputs.size && !path.length) {
        quick = false;
        resize();
      }
    }, 180);
  }
  function invalidate() {
    dirty = true;
    request();
  }
  function request() {
    if (!raf && !paused && mode !== 'plan') raf = requestAnimationFrame(frame);
  }
  // A sightline can start outside the walkable plot. The inspection
  // camera never changes the saved walker, their seat or their lens.
  let outlook = null;
  const effectiveMode = () => (outlook?.over ? 'exterior' : mode);
  function outlookView() {
    if (!outlook) return null;
    const { x, z, yaw, pitch, distance, fov, over } = outlook;
    const aim = { yaw: Math.abs(yaw) <= PI ? yaw : Math.atan2(Math.sin(yaw), Math.cos(yaw)), pitch };
    return over ? { ...aim, x, z, distance } : { ...aim, fov };
  }
  function outlookTarget() {
    if (!outlook?.aim) return null;
    const p = outlook.aim.clone().project(camera);
    if (Math.abs(p.x) >= 1 || Math.abs(p.y) >= 1 || Math.abs(p.z) >= 1) return null;
    return { x: (1 + p.x) * 50, y: (1 - p.y) * 50 };
  }
  function setOutlook(spec, adjust = null) {
    if (!spec && !outlook) return;
    const was = effectiveMode();
    stop();
    if (spec?.from) {
      const {
        from: [x, y, z],
        to: [X, Y, Z],
      } = spec;
      outlook = {
        x,
        y,
        z,
        aim: point(X, Y, Z),
        yaw: Math.atan2(X - x, z - Z),
        pitch: Math.atan2(Y - y, Math.hypot(X - x, Z - z)),
        fov: spec.fov || 53,
      };
    } else outlook = spec ? { ...spec, over: true } : null;
    if (adjust && outlook) {
      const { x, z, distance, pitch, yaw, fov } = adjust;
      Object.assign(outlook, outlook.over ? { x, z, distance, pitch, yaw } : { pitch, yaw, fov });
    }
    if (was !== effectiveMode()) {
      model.setMode(effectiveMode());
      app.lighting(time, effectiveMode(), app.weather);
    }
    model.openDoors(outlook ? { x: 20, z: 20 } : body, 0, true);
    invalidate();
  }
  function position() {
    const ratio = camera.aspect;
    let shift = 0;
    if (outlook) {
      const o = outlook;
      camera.near = o.over ? 0.32 : 0.035;
      camera.far = o.over ? 490 : 168;
      if (o.over) {
        const dist = o.distance * Math.max(1, 1.22 / ratio);
        camera.fov = 47;
        camera.position.set(
          o.x + Math.sin(o.yaw) * Math.cos(o.pitch) * dist,
          0.7 + Math.sin(o.pitch) * dist,
          o.z + Math.cos(o.yaw) * Math.cos(o.pitch) * dist,
        );
        camera.lookAt(o.x, 0.7, o.z);
      } else {
        camera.fov = cameraAngles(o.fov, ratio).vertical;
        camera.position.set(o.x, o.y, o.z);
        camera.rotation.set(o.pitch, -o.yaw, 0, 'YXZ');
      }
    } else if (mode === 'walk') {
      camera.near = 0.038;
      camera.far = 141;
      camera.fov = cameraAngles(fov, ratio).vertical;
      const lens = uprightPitch(body.pitch, camera.fov, verticals);
      shift = lens.shift;
      camera.position.set(body.x, lastHeight, body.z);
      camera.rotation.set(lens.pitch, -body.yaw, 0, 'YXZ');
    } else {
      const { x, y, z, heading, tilt, scale } = orbit;
      const distance =
        mode === 'doll' ? cutawayDistance(ratio) / scale : (22.6 * Math.max(1, 1.28 / ratio)) / scale;
      camera.fov = mode === 'doll' ? 27 : 49;
      camera.near = 0.16;
      camera.far = mode === 'exterior' ? distance + 226 : 171;
      camera.position.set(
        x + Math.sin(heading) * Math.cos(tilt) * distance,
        y + Math.sin(tilt) * distance,
        z + Math.cos(heading) * Math.cos(tilt) * distance,
      );
      camera.lookAt(x, y, z);
    }
    camera.updateProjectionMatrix();
    if (shift) {
      camera.projectionMatrix.elements[9] = shift;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    }
    camera.updateMatrixWorld();
  }
  // A camera move or edit always wins over a partially refined frame.
  // Time-slice the still so a slow phone can continue handling gestures.
  let photo = true,
    refineTimer,
    still,
    progress = 0,
    flakes = 0,
    lastAir = 0;
  let wind = 0,
    airTime = 0;
  function startAir() {
    cancelAnimationFrame(flakes);
    if (
      (!wind && app.weather < 2) ||
      document.hidden ||
      reduced.matches ||
      paused ||
      exporting ||
      mode === 'plan' ||
      effectiveMode() === 'doll' ||
      quick
    )
      return;
    lastAir = performance.now();
    airTime = 0;
    flakes = requestAnimationFrame(refreshAir);
  }
  function refreshAir(t) {
    if (
      document.hidden ||
      dirty ||
      paused ||
      direct.busy ||
      mode === 'plan' ||
      exporting ||
      (photo && progress < app.samples)
    )
      return;
    if (t - lastAir >= (wind ? (app.mobile ? 65 : 46) : 42)) {
      airTime += Math.min(0.13, (t - lastAir) * 0.001);
      if (!app.animateWeather(wind, airTime, photo)) return;
      lastAir = t;
    }
    flakes = requestAnimationFrame(refreshAir);
  }
  function setWind(level) {
    wind = level === 1 || level === 2 ? level : 0;
    if (!paused && !exporting) {
      if (wind && !dirty && (!photo || progress === app.samples)) startAir();
      else invalidate();
    }
  }
  reduced.addEventListener('change', () => {
    if (!paused && !exporting) invalidate();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelAnimationFrame(flakes);
    else if (!dirty && (!photo || progress === app.samples)) startAir();
  });
  let exporting = null,
    resetFrame = null;
  function takeFrame(title) {
    position();
    return shotFromCamera(camera, { title, weather: app.weather, mode: effectiveMode(), time, room: loc });
  }
  function frameSetup(shot) {
    if (!shot) return;
    const previous = app.weather;
    const trees =
      shot.reference && shot.z < -9 ? app.scene.children.find((c) => c.userData.backdropTrees) : null;
    const deferred = shot.mode !== effectiveMode();
    const visibleBefore = trees?.visible;
    resetFrame = () => {
      resetFrame = null;
      if (deferred) model.setMode(effectiveMode());
      if (trees) trees.visible = visibleBefore;
      app.lighting(time, effectiveMode(), previous);
      model.vehicle.refresh();
      if (mode === 'walk' && !outlook) model.openDoors(body, 0, true);
      else model.openDoors({ x: 20, z: 20 }, 0, true);
    };
    if (deferred) model.setMode(shot.mode);
    if (trees) trees.visible = false;
    app.lighting(shot.time, shot.mode, shot.weather);
    model.vehicle.refresh();
    model.openDoors(shot, 0, true);
    orient(camera, shot);
  }
  function canProof() {
    return (
      !paused &&
      !exporting &&
      !trial &&
      !direct.busy &&
      (mode === 'plan' ||
        (!quick &&
          !dirty &&
          !path.length &&
          !inputs.size &&
          !pointers.size &&
          !model.sofaMoving &&
          !model.vehicle.moving))
    );
  }
  // An offscreen proof is atomic. Never let a click or an autosave see
  // a half-applied viewpoint or send a proof frame to the viewfinder.
  function proof(shot, large = false, source) {
    if (exporting || trial || paused) throw Error('busy');
    // Defer building edited geometry until the user actually needs a
    // proof. The plan stays an SVG even while rendering a saved angle.
    if (mode === 'plan' && source) update(source, { keep: true });
    const { width, height, ratio } = mode === 'plan' ? { width: 1, height: 1, ratio: 1 } : app.size;
    const plan = proofSize(shot.ratio, app.mobile, large);
    plan.grade = shot.grade;
    const previous = app.renderer.getRenderTarget();
    cancelPhoto();
    try {
      app.resize(width, height, ratio, plan);
      frameSetup(shot);
      model.vehicle.face(camera);
      for (let j = 0; j < plan.passes; j++) app.draw(j);
      return app.proof();
    } finally {
      app.renderer.setRenderTarget(previous);
      resetFrame?.();
      app.resize(width, height, ratio);
      position();
      model.vehicle.face(camera);
      invalidate();
    }
  }
  function cancelPhoto() {
    clearTimeout(refineTimer);
    cancelAnimationFrame(still);
    cancelAnimationFrame(flakes);
    progress = 0;
    resetFrame?.();
    if (exporting) {
      const { reject } = exporting;
      exporting = null;
      reject(new Error('interrupted'));
    }
  }
  function status() {
    hooks.quality?.(photo, progress, !!exporting);
  }
  function refine() {
    if (
      dirty ||
      paused ||
      direct.busy ||
      (!photo && !exporting) ||
      (mode === 'plan' && !exporting?.plan?.shot) ||
      model.vehicle.moving ||
      model.sofaMoving ||
      trial?.moving ||
      path.length ||
      inputs.size ||
      pointers.size
    ) {
      const large = !!exporting;
      cancelPhoto();
      if (large) resize();
      status();
      return;
    }
    const count = exporting?.plan?.passes ?? app.samples;
    try {
      const start = performance.now();
      do {
        app.draw(progress++);
      } while (progress < count && performance.now() - start < 5);
      exporting?.report?.(progress / count);
      if (progress < count) {
        status();
        still = requestAnimationFrame(refine);
        return;
      }
      if (exporting) {
        const { resolve } = exporting;
        const url = canvas.toDataURL('image/png');
        resetFrame?.();
        exporting = null;
        resolve(url);
        resize();
      } else startAir();
      status();
    } catch (error) {
      console.warn('Photo view paused', error);
      if (exporting?.plan) {
        const { reject } = exporting;
        exporting = null;
        reject(error);
      } else photo = false;
      cancelPhoto();
      status();
      resize();
    }
  }
  function quality(value) {
    const large = !!exporting;
    photo = !!value;
    cancelPhoto();
    if (large) resize();
    status();
    invalidate();
  }
  // Match the resting pleats of the actual fabric at the selected window.
  // Only test the room's batched curtain meshes, never the full streetscape.
  function curtainCrossings(room, source, target) {
    const layer = model.layers.get(room)?.h;
    if (!layer) return [];
    const cloth = [];
    layer.updateWorldMatrix(true, true);
    layer.traverseVisible((o) => {
      if (o.isMesh && o.material.userData.custom === 'curtain') cloth.push(o);
    });
    if (!cloth.length) return [];
    const start = point(...source),
      delta = point(...target).sub(start),
      length = delta.length();
    const line = new T.Raycaster(start, delta.normalize(), 0, length);
    return line.intersectObjects(cloth, false).map((h) => h.distance / length);
  }
  function subjectDistance(x, y, shot = null) {
    if (shot) {
      frameSetup(shot);
      app.scene.updateMatrixWorld(true);
    } else position();
    ray.setFromCamera(new T.Vector2(x * 2 - 1, 1 - y * 2), camera);
    const subjects = [];
    app.scene.traverseVisible((o) => {
      if (o.isMesh && (o.castShadow || (o.userData.reflect && o.userData.reflect.kind !== 'window')))
        subjects.push(o);
    });
    const first = ray.intersectObjects(subjects, false)[0];
    const result = first
      ? clamp(-first.point.clone().applyMatrix4(camera.matrixWorldInverse).z, 0.35, 96)
      : null;
    if (shot) {
      resetFrame?.();
      camera.aspect = app.size.width / app.size.height;
      position();
      invalidate();
    }
    return result;
  }
  function abortPrint() {
    if (!exporting?.plan) return;
    cancelPhoto();
    resize();
    status();
  }
  async function photoFile(plan = null, report = null) {
    if (exporting) throw Error('busy');
    if ((!photo && !plan) || (mode === 'plan' && !plan?.shot)) return capture(true);
    cancelPhoto();
    stop();
    clearTimeout(idleTimer);
    if (model.vehicle.moving) model.vehicle.settle();
    model.finishSofa();
    finishTrial();
    quick = false;
    const { width, height } = mode === 'plan' ? { width: 1, height: 1 } : app.size;
    try {
      app.resize(width, height, 2, plan);
      position();
      if (plan?.shot) frameSetup(plan.shot);
      if (plan?.crop) {
        camera.aspect = plan.width / plan.height;
        camera.fov = (Math.atan(Math.tan((camera.fov * PI) / 360) * plan.crop.height) * 360) / PI;
        const shift = camera.projectionMatrix.elements[9];
        camera.updateProjectionMatrix();
        camera.projectionMatrix.elements[9] = shift / plan.crop.height;
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      }
      model.vehicle.face(camera);
    } catch (error) {
      resetFrame?.();
      resize();
      throw error;
    }
    dirty = false;
    return new Promise((resolve, reject) => {
      exporting = { resolve, reject, plan, report };
      status();
      still = requestAnimationFrame(refine);
    });
  }
  function draw() {
    const large = !!exporting;
    cancelPhoto();
    if (large) resize();
    position();
    model.vehicle.face(camera);
    app.draw();
    dirty = false;
    if (
      photo &&
      !paused &&
      !quick &&
      !model.vehicle.moving &&
      !model.sofaMoving &&
      !trial?.moving &&
      mode !== 'plan'
    ) {
      refineTimer = setTimeout(() => {
        still = requestAnimationFrame(refine);
      }, 375);
    }
    if (!photo && !model.vehicle.moving && !model.sofaMoving && !trial?.moving) startAir();
    status();
    if (direct.enabled()) direct.draw();
    hooks.position?.(body, mode, vantage);
  }
  function endCourse() {
    if (!course) return;
    const fn = course;
    course = null;
    fn(null);
  }
  function stop() {
    direct.cancel();
    endCourse();
    lastInput = 0;
    inputs.clear();
    path = [];
    aiming = null;
    stick = { x: 0, z: 0 };
    pointers.clear();
    goal = null;
    pointerHide();
    hooks.target?.(null);
    canvas.classList.remove('dragging');
  }
  function pointerHide() {
    if (pointerMark) pointerMark.hidden = true;
  }
  function recheckRoom() {
    if (!moved) return;
    const r = roomAt(body.x, body.z, planFor(loaded.cfg).roomRects);
    // The main two views look across the open space from just outside
    // their named areas. Leave room for a step without changing the controls.
    if (loc === 'living' && r === 'kitchen' && body.z > 3.32) return;
    if (loc === 'kitchen' && r === 'living' && body.z < 4.88) return;
    const crossed = r !== loc;
    if (crossed) {
      loc = r;
      vantage = -1;
      hooks.enter?.(loc);
    }
    // Maintain intentional wheel, pinch and slider settings. Automatic
    // close-ups relax once a walk starts, including keyboard and touch.
    if (!zoomed && customFov === null && (crossed || (startedAt && dist(body, startedAt) > 0.25))) {
      startedAt = null;
      walkFov = walkingFraming(loc);
    }
  }
  // Integrate up to each input change as well as each displayed frame.
  // A tap that starts and ends while the GPU is busy still moves the eye.
  function advanceInput(now) {
    const dt = clamp((now - lastInput) * 0.001, 0, 0.074);
    lastInput = Math.max(now, lastInput);
    const down = (k) => (inputs.has(k) ? 1 : 0);
    const fore = (down('KeyW') || down('ArrowUp')) - (down('KeyS') || down('ArrowDown')) - stick.z;
    const across = down('KeyD') - down('KeyA') + stick.x;
    const turn = (down('KeyE') || down('ArrowRight')) - (down('KeyQ') || down('ArrowLeft'));
    if (!turn && !fore && !across) return false;
    vantage = -1;
    if (turn) body.yaw += turn * dt * 1.63;
    if (fore || across) {
      if (seated) rise(true);
      const speed =
        ((down('ShiftLeft') || down('ShiftRight') ? 2.36 : 1.48) * dt) /
        Math.max(1, Math.hypot(fore, across));
      const s = Math.sin(body.yaw),
        c = Math.cos(body.yaw);
      Object.assign(body, nav.step(body, (fore * s + across * c) * speed, (-fore * c + across * s) * speed));
      moved = true;
    }
    return true;
  }
  function frame(now) {
    raf = 0;
    if (paused || mode === 'plan') return;
    const elapsed = then ? (now - then) * 0.001 : 0.016;
    const dt = clamp(elapsed, 0.001, 0.044);
    then = now;
    let active = false;
    if (mode === 'walk' && !outlook) {
      if (advanceInput(now)) {
        active = dirty = true;
        moving();
      } else if (path.length) {
        const target = path[0],
          distance = dist(body, target);
        const t = Math.min(1, (dt * (course ? 0.93 : 2.35)) / Math.max(distance, 0.000001));
        if (course) {
          // Look ahead through corners. Ignore very short last segments
          // instead of snapping the eye sideways at the final station.
          const ahead = path.find((q) => dist(body, q) > 0.675) || path.at(-1);
          if (dist(body, ahead) > 0.29) {
            const yaw = Math.atan2(ahead.x - body.x, body.z - ahead.z);
            body.yaw += bearingDiff(body.yaw, yaw) * Math.min(1, dt * 4.05);
          }
        }
        body.x += (target.x - body.x) * t;
        body.z += (target.z - body.z) * t;
        if (t === 1) path.shift();
        course?.(body);
        if (!path.length) {
          endCourse();
          goal = null;
          hooks.target?.(null);
        }
        active = dirty = moved = true;
        moving();
      }
      if (aiming) {
        const dx = bearingDiff(body.yaw, aiming.yaw),
          dy = aiming.pitch - body.pitch,
          a = 1 - Math.exp(-dt * 12.5);
        body.yaw += dx * a;
        body.pitch += dy * a;
        if (Math.abs(dx) + Math.abs(dy) < 0.003) aiming = null;
        active = dirty = true;
      }
      const targetHeight = eyeLevel() + ground(body.x, body.z);
      if (Math.abs(targetHeight - lastHeight) > 0.002) {
        lastHeight += (targetHeight - lastHeight) * Math.min(1, dt * 13);
        active = dirty = true;
      }
      if (!resetFrame && model.openDoors(body, dt)) active = dirty = true;
      recheckRoom();
      if (walkFov !== null) {
        const delta = walkFov - fov;
        if (reduced.matches || Math.abs(delta) < 0.04) {
          fov = walkFov;
          walkFov = null;
        } else {
          fov += delta * (1 - Math.exp(-dt * 6.8));
          active = true;
        }
        dirty = true;
      }
    }
    if (model.vehicle.tick(clamp(elapsed, 0.001, 0.105))) {
      active = dirty = true;
      moving();
    }
    if (trial?.tick(clamp(elapsed, 0.001, 0.092))) {
      refreshPath();
      trial.onStep?.();
      active = dirty = true;
      moving();
      if (!trial.moving) {
        app.prepare(app.scene);
        trial.onStop?.();
      } else app.movingFurniture();
    }
    if (model.tickSofa(clamp(elapsed, 0.001, 0.083))) {
      active = dirty = true;
      moving();
    }
    if (dirty) draw();
    if (active) request();
  }
  function update(d, { keep = false, drive = false, slide = false } = {}) {
    if (d === loaded) return;
    if (d.pieces === loaded.pieces && sceneSignature(d, false) === sceneSignature(loaded, false)) {
      if (sceneSignature(d) !== sceneSignature(loaded)) {
        app.controlLights(d);
        invalidate();
      }
      loaded = d;
      return;
    }
    direct.cancel();
    nav = trial ? navMesh(d, trial.barriers(), trial.hide) : navMesh(d);
    loaded = d;
    const animate = drive && !keep && !reduced.matches && mode !== 'plan';
    model.update(d, animate, slide && !keep && !reduced.matches && mode !== 'plan');
    path = [];
    if (animate || model.sofaMoving) then = performance.now();
    if (!keep && seated) {
      const nextSeat = resolveSeat(d, seated.id, true);
      if (nextSeat) {
        if (seated.room !== nextSeat.room) returnPoint = null;
        body = relativeView(seated, nextSeat, body);
        seated = nextSeat;
        loc = nextSeat.room;
        lastHeight = eyeLevel() + ground(body.x, body.z);
      } else rise();
    }
    if (!keep && !seated && !nav.open(body.x, body.z)) {
      const p = nav.nearest(body.x, body.z, 0.98);
      if (p) Object.assign(body, p);
      else body = nav.station(loc, 0);
    }
    invalidate();
  }
  function go(id, i = 0, fade = true) {
    if (!Object.hasOwn(rooms, id)) return;
    stop();
    moved = false;
    seated = returnPoint = seatHeight = null;
    loc = id;
    vantage = (i + rooms[id].views.length) % rooms[id].views.length;
    body = nav.station(id, vantage);
    lastHeight = camHeight + ground(body.x, body.z);
    fov = customFov ?? framing(id, vantage);
    zoomed = false;
    walkFov = null;
    startedAt = xy(body.x, body.z);
    model.openDoors(body, 0, true);
    if (fade && !reduced.matches && canvas.animate)
      canvas.animate([{ opacity: 0.34 }, { opacity: 1 }], { duration: 226, easing: 'ease-out' });
    invalidate();
  }
  function findProduct(p, force = false) {
    if (mode !== 'walk' || !p) return;
    if (!force) {
      position();
      const centre = new T.Vector3(p.x, ground(p.x, p.z) + 0.49, p.z).project(camera);
      if (
        centre.z >= -1 &&
        centre.z <= 1 &&
        Math.abs(centre.x) < 0.64 &&
        Math.abs(centre.y) < 0.68 &&
        lineOfSight(body, p, loaded.cfg)
      )
        return;
    }
    const pose = productView(loaded, p, nav, camHeight, ground);
    if (!pose) return;
    stop();
    moved = false;
    seated = returnPoint = seatHeight = null;
    loc = p.r;
    vantage = -1;
    body = pose;
    lastHeight = camHeight + ground(body.x, body.z);
    zoomed = false;
    walkFov = null;
    fov = customFov ?? 62;
    startedAt = xy(body.x, body.z);
    model.openDoors(body, 0, true);
    invalidate();
    hooks.position?.(body, mode, vantage);
  }
  const lastOrbit = new Map();
  function setMode(next, area = loc) {
    const was = mode;
    if (next !== 'walk' && seated) rise();
    if (was !== next) {
      if (was === 'doll' || was === 'exterior') lastOrbit.set(was, { ...orbit });
      cancelPhoto();
      model.finishSofa();
    }
    if (was !== next && model.vehicle.moving) model.vehicle.settle();
    mode = next;
    stop();
    if (next === 'plan') return;
    model.setMode(next);
    if ((next === 'exterior' || next === 'doll') && was !== next) {
      const previous = lastOrbit.get(next);
      if (previous) orbit = { ...previous };
      else resetOrbit(next === 'doll' && ['garden', 'front', 'side'].includes(area), area);
    }
    if (next === 'walk') model.openDoors(body, 0, true);
    else model.openDoors({ x: 20, z: 20 }, 0, true);
    resize();
  }
  function resetOrbit(plot = orbit.plot || false, area = loc) {
    const vertical = canvas.clientWidth < canvas.clientHeight * 0.94;
    const back = area === 'deck' || area === 'garden';
    orbit =
      mode === 'exterior'
        ? area === 'side'
          ? { x: 6.14, z: 6.38, y: 0.81, heading: 1.07, tilt: 0.512, scale: 1.1 }
          : back
            ? { x: 3.34, z: 3.3, y: 0.81, heading: 2.706, tilt: 0.46, scale: 1.12 }
            : area === 'front'
              ? { x: 3.74, z: 10.18, y: 0.98, heading: 0.72, tilt: 0.47, scale: 1.06 }
              : { x: 2.61, z: 6.62, y: 1.05, heading: 0.423, tilt: 0.408, scale: 1.04 }
        : {
            x: plot ? 5.83 : 4.29,
            z: plot ? 5.7 : 4.055,
            y: 0.351,
            heading: vertical ? 0.104 : 1.338,
            tilt: 1.06,
            scale: 1,
            plot,
            vertical,
          };
    invalidate();
  }
  function zoom(factor) {
    if (outlook) {
      if (outlook.over) outlook.distance = clamp(outlook.distance / factor, 24, 213);
      else outlook.fov = clamp(outlook.fov / factor, 23, 87);
    } else if (mode === 'walk') {
      zoomed = true;
      walkFov = null;
      fov = clamp(fov / factor, 32, 93);
    } else orbit.scale = clamp(orbit.scale * factor, 0.59, mode === 'doll' ? 5.35 : 2.2);
    pointerHide();
    invalidate();
  }
  function setTime(i, sky = app.weather) {
    time = i;
    app.lighting(i, effectiveMode(), sky);
    model.vehicle.refresh();
    invalidate();
  }
  function hot(k, isDown, stamp = performance.now()) {
    if (paused || outlook || mode !== 'walk' || inputs.has(k) === isDown) return;
    const now = stamp > performance.now() + 1000 ? performance.now() : stamp;
    if (inputs.size || stick.x || stick.z) advanceInput(now);
    else lastInput = now;
    if (isDown) {
      trial?.detach?.();
      endCourse();
      path = [];
      aiming = null;
      pointerHide();
      inputs.add(k);
      moving();
    } else inputs.delete(k);
    invalidate();
  }
  function setStick(x, z) {
    if (paused || mode !== 'walk') return;
    const now = performance.now();
    if (inputs.size || stick.x || stick.z) advanceInput(now);
    else lastInput = now;
    if (x || z) trial?.detach?.();
    endCourse();
    stick = { x, z };
    path = [];
    invalidate();
  }
  // A seated eye can occupy an otherwise solid seat. Never feed that
  // point to walking collision detection or try to route out through it.
  function sit(id) {
    if (mode !== 'walk') return false;
    const target = resolveSeat(loaded, id);
    if (!target) return false;
    stop();
    if (!seated || target.room !== loc) {
      returnPoint = target.room === loc && nav.open(body.x, body.z) ? { ...body } : null;
    }
    seated = target;
    seatHeight = null;
    loc = target.room;
    vantage = -1;
    body = { x: target.x, z: target.z, pitch: target.pitch, yaw: target.yaw };
    lastHeight = target.eye + ground(body.x, body.z);
    zoomed = moved = false;
    walkFov = startedAt = null;
    fov = customFov ?? (target.screen?.label === 'TV' ? 61 : 66);
    model.openDoors(body, 0, true);
    invalidate();
    return true;
  }
  function rise(walking = false) {
    if (!seated) return false;
    if (!walking) stop();
    const areas = planFor(loaded.cfg).roomRects;
    const beside = () =>
      nav.nearest(
        body.x,
        body.z,
        2.4,
        (x, z) => roomAt(x, z, areas) === loc && lineOfSight(body, { x, z }, loaded.cfg),
      );
    const prev =
      returnPoint &&
      roomAt(returnPoint.x, returnPoint.z, areas) === loc &&
      nav.open(returnPoint.x, returnPoint.z)
        ? returnPoint
        : null;
    const landing = walking ? beside() || prev : prev || beside();
    const place =
      !walking && seated.id === 'ride.saddle' && !prev ? nav.station(loc, 0) : landing || nav.station(loc, 0);
    body = {
      x: place.x,
      z: place.z,
      yaw: walking ? body.yaw : (place.yaw ?? body.yaw),
      pitch: walking ? body.pitch : (place.pitch ?? -0.14),
    };
    seated = seatHeight = returnPoint = null;
    vantage = -1;
    zoomed = moved = false;
    walkFov = null;
    startedAt = xy(body.x, body.z);
    fov = customFov ?? walkingFraming(loc);
    if (!walking || reduced.matches) lastHeight = camHeight + ground(body.x, body.z);
    model.openDoors(body, 0, true);
    invalidate();
    return true;
  }
  function faceScreen() {
    if (!seated?.screen) return;
    const { x, y, z, yaw } = seated.screen;
    const pitch = Math.atan2(y - lastHeight, Math.hypot(body.x - x, body.z - z));
    stop();
    if (reduced.matches) Object.assign(body, { pitch, yaw });
    else aiming = { pitch, yaw };
    invalidate();
  }
  function stand(v) {
    if (seated) seatHeight = clamp(v, 0.95, 1.55);
    else camHeight = clamp(v, 0.95, 1.9);
    invalidate();
  }
  function lens(prefs) {
    if (typeof prefs.photo === 'boolean') quality(prefs.photo);
    if (Number.isFinite(prefs.eye)) stand(prefs.eye);
    if (typeof prefs.verticals === 'boolean') verticals = prefs.verticals;
    if (photographicLens(prefs.focalLength)) {
      focalLength = prefs.focalLength;
      zoomed = false;
      walkFov = null;
      adaptLens();
    } else if (prefs.customFov === null || Number.isFinite(prefs.customFov)) {
      focalLength = null;
      customFov = prefs.customFov === null ? null : clamp(prefs.customFov, 32, 93);
      zoomed = false;
      walkFov = null;
      fov = customFov ?? (vantage < 0 ? walkingFraming(loc) : framing(loc, vantage));
    }
    invalidate();
  }
  function field() {
    return cameraAngles(fov, camera.aspect);
  }
  function walkCourse(points, callback) {
    if (mode !== 'walk' || points.length < 2 || seated || dist(body, points[0]) > 0.025) return false;
    if (!points.every((p, i) => i === 0 || nav.direct(points[i - 1], p))) return false;
    stop();
    model.finishSofa();
    pointerHide();
    vantage = -1;
    course = callback;
    path = points.slice(1);
    goal = path.at(-1);
    body.pitch = -0.425;
    const target = points.find((p) => dist(p, body) > 0.68) || goal;
    body.yaw = Math.atan2(target.x - body.x, body.z - target.z);
    if (reduced.matches) {
      Object.assign(body, goal);
      moved = true;
      recheckRoom();
      model.openDoors(body, 0, true);
      course(body);
      endCourse();
      path = [];
      goal = null;
    }
    then = performance.now();
    invalidate();
    return true;
  }
  function walkTo(p, fromMap = false) {
    trial?.detach?.();
    if (seated) rise(true);
    const dest = nav.nearest(p.x, p.z, fromMap ? 0.95 : 0.53);
    if (!dest || dist(dest, p) > (fromMap ? 1.2 : 0.55)) return false;
    const points = nav.route(body, dest);
    if (!points.length) return false;
    const direct = dist(body, dest),
      travel = points.reduce((s, p, i) => s + dist(i ? points[i - 1] : body, p), 0);
    if (!fromMap && travel > direct * 2.2 + 1.2) return false;
    stop();
    pointerHide();
    vantage = -1;
    if (reduced.matches || (fromMap && travel > 6.36)) {
      Object.assign(body, dest);
      moved = true;
      recheckRoom();
      model.openDoors(body, 0, true);
    } else {
      path = points;
      goal = dest;
      if (fromMap) aiming = { yaw: Math.atan2(dest.x - body.x, body.z - dest.z), pitch: body.pitch };
    }
    invalidate();
    return true;
  }
  function project(e) {
    const b = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2),
      camera,
    );
    const v = ray.ray.direction;
    if (v.y >= -0.025) return null;
    const floor = ground(body.x, body.z);
    const t = (floor - camera.position.y) / v.y;
    const hit = ray.ray.at(t, point(0, 0, 0));
    return { x: hit.x, z: hit.z, t };
  }
  function widthGuides() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    // Fixed sections between built surfaces. Show only sections ahead of
    // the camera, keeping both ends anchored to their actual floor points.
    const result = [];
    const contours = planFor(loaded.cfg).roomRects;
    const spans =
      loc === 'hall'
        ? [
            [contours.study.X + 0.097, 4.496, [8.78, 9.97]],
            [2.498, contours.hall.X, [7.415, 7.216, 5.641, 4.83]],
          ]
        : loc === 'side' && loaded.cfg.southHedge !== 2
          ? [[8.624, 11.07, [9.2, 7.17, 5.094, 3.45]]]
          : [];
    for (const [x, X, levels] of spans) {
      const candidates = [];
      for (const z of levels) {
        const y = loc === 'side' ? -0.177 : 0.037;
        const a = point(x, y, z).project(camera),
          b = point(X, y, z).project(camera);
        if ([a, b].some((p) => p.z >= 1 || p.z < 0 || Math.abs(p.y) > 0.864 || Math.abs(p.x) > 0.986))
          continue;
        if (
          !lineOfSight(body, xy(x + 0.01, z), loaded.cfg) ||
          !lineOfSight(body, xy(X - 0.01, z), loaded.cfg)
        )
          continue;
        const u = ((1 + a.x) * w) / 2,
          v = ((1 - a.y) * h) / 2,
          U = ((1 + b.x) * w) / 2,
          V = ((1 - b.y) * h) / 2;
        if (Math.hypot(U - u, V - v) < 78 || result.some((r) => Math.abs((v + V - r.v - r.V) / 2) < 43))
          continue;
        candidates.push({
          u,
          v,
          U,
          V,
          label:
            loc === 'hall' && (x > 2.48 && X < 4 ? loaded.cfg.survey?.hall : loaded.cfg.survey?.study)
              ? (X - x).toFixed(3) + ' m'
              : '≈ ' + (X - x + 1e-6).toFixed(2) + ' m',
        });
      }
      candidates.sort((a, b) => Math.abs(a.v + a.V - 1.42 * h) - Math.abs(b.v + b.V - 1.42 * h));
      if (candidates.length) result.push(candidates[0]);
    }
    return result;
  }
  function shortcuts() {
    if (mode !== 'walk' || seated || path.length || pointers.size || inputs.size || stick.x || stick.z)
      return [];
    const result = [];
    for (const exit of exits(loc, loaded.cfg)) {
      const range = dist(body, exit);
      const doorway = exit.z === 11.074 || exit.z === -0.17;
      if (range < 1.12 || range > (doorway ? 10.2 : 7.23) || !lineOfSight(body, exit, loaded.cfg)) continue;
      const pos = point(exit.x, ground(exit.x, exit.z) + (doorway ? 1.12 : 0.245), exit.z).project(camera);
      if (pos.z > 1 || pos.z < 0 || pos.y < -0.75 || pos.y > 0.61 || Math.abs(pos.x) > 0.85) continue;
      // Do not suggest walking through a couch or table hiding a door.
      if (!doorway && nav.blocks.some((w) => fractionAlong(body, exit, w) < 0.977)) continue;
      const x = (1 + pos.x) * 0.5 * canvas.clientWidth,
        y = (1 - pos.y) * 0.5 * canvas.clientHeight;
      if (x < 40 || x > canvas.clientWidth - 77 || y < 72 || y > canvas.clientHeight - 53) continue;
      if (result.some((q) => Math.hypot(q.x - x, q.y - y) < 48)) continue;
      result.push({ ...exit, x, y });
    }
    return result;
  }
  function hover(e) {
    if (outlook || seated || e.pointerType === 'touch' || mode !== 'walk' || !pointerMark || paused) return;
    const dst = project(e);
    if (!dst || dst.t > 7.5 || !nav.open(dst.x, dst.z) || !nav.direct(body, dst)) {
      pointerHide();
      return;
    }
    const b = canvas.getBoundingClientRect();
    const scale = clamp(3.2 / dst.t, 0.57, 1.35);
    pointerMark.hidden = false;
    pointerMark.style.left = e.clientX - b.left + 'px';
    pointerMark.style.top = e.clientY - b.top + 'px';
    pointerMark.style.transform =
      'translate(-50%,-50%) scale(' + scale + ') scaleY(' + clamp(1.7 / dst.t, 0.3, 0.85) + ')';
  }
  const span = () => {
    const [a, b] = Array.from(pointers.values());
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  function drag(e) {
    const prev = pointers.get(e.pointerId);
    if (!prev) {
      if (!direct.enabled()) hover(e);
      return;
    }
    const pinch = pointers.size === 2,
      startDistance = pinch ? span() : 0;
    const dx = e.clientX - prev.x,
      dy = e.clientY - prev.y;
    prev.travel += Math.hypot(dx, dy);
    prev.x = e.clientX;
    prev.y = e.clientY;
    if (!pinch && direct.move(e)) return;
    if (prev.travel < 3 && !pinch) return;
    trial?.detach?.();
    moving();
    if (pinch) {
      if (startDistance > 0) zoom(span() / startDistance);
      for (const p of pointers.values()) p.travel = 100;
    } else if (outlook) {
      const o = outlook,
        k = o.over ? 0.005 : rad(camera.fov) / canvas.clientHeight;
      if (prev.pan && o.over) {
        const step = (o.distance / canvas.clientHeight) * 0.92,
          co = Math.cos(o.yaw),
          si = Math.sin(o.yaw);
        o.x = clamp(o.x - step * (dx * co + dy * si), -69, 18);
        o.z = clamp(o.z - step * (-dx * si + dy * co), -6, 88);
      } else {
        o.yaw -= dx * k;
        o.pitch = clamp(o.pitch + dy * k, o.over ? 0.19 : -1.38, o.over ? 1.56 : 1.26);
      }
      hooks.lookMoved?.();
    } else if (mode === 'walk') {
      vantage = -1;
      const sensitivity = (rad(camera.fov) / canvas.clientHeight) * 1.17;
      body.yaw -= dx * sensitivity;
      body.pitch = clamp(body.pitch + dy * sensitivity, -1.34, 1.22);
    } else if (prev.pan) {
      const s = 0.018 / orbit.scale,
        co = Math.cos(orbit.heading),
        si = Math.sin(orbit.heading);
      orbit.x = clamp(orbit.x - s * (dx * co + dy * si), -4, 15);
      orbit.z = clamp(orbit.z - s * (-dx * si + dy * co), -6, 19);
    } else {
      orbit.heading -= dx * 0.006;
      orbit.tilt = clamp(orbit.tilt + dy * 0.005, mode === 'doll' ? 0.37 : 0.115, 1.56);
    }
    invalidate();
  }
  canvas.addEventListener('pointermove', drag);
  canvas.addEventListener('pointerdown', (e) => {
    if (paused) return;
    e.preventDefault();
    focus();
    endCourse();
    path = [];
    aiming = null;
    goal = null;
    pointerHide();
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, travel: 0, pan: e.shiftKey || e.button > 0 });
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('dragging');
    if (pointers.size === 1) direct.begin(e);
    else direct.cancel();
  });
  function up(e) {
    const prev = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if (!pointers.size) {
      canvas.classList.remove('dragging');
      hooks.position?.(body, mode, vantage);
    }
    if (prev && direct.end(e, prev.travel)) return;
    if (!prev || prev.travel > 6 || e.type !== 'pointerup' || prev.pan) return;
    if (outlook || tryPart(e)) return;
    const hit = project(e);
    if (mode === 'walk') {
      if (hit && hit.t < 8.23 && lineOfSight(body, hit, loaded.cfg) && walkTo(hit)) return;
      if (seated) {
        rise();
        return;
      }
      ray.setFromCamera(
        new T.Vector2(
          ((e.clientX - canvas.getBoundingClientRect().left) / canvas.clientWidth) * 2 - 1,
          1 - ((e.clientY - canvas.getBoundingClientRect().top) / canvas.clientHeight) * 2,
        ),
        camera,
      );
      const dir = ray.ray.direction;
      if (dir.y > -0.36) {
        const t = 1.0 / Math.max(0.13, Math.hypot(dir.x, dir.z));
        const p = xy(body.x + t * dir.x, body.z + t * dir.z);
        if (nav.direct(body, p) && walkTo(p)) return;
      }
      hooks.onBlocked?.();
    } else if (hit && onPlot(hit.x, hit.z)) {
      hooks.jump?.(roomAt(hit.x, hit.z, planFor(loaded.cfg).roomRects));
    }
  }
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('lostpointercapture', (e) => {
    if (pointers.has(e.pointerId)) up(e);
  });
  canvas.addEventListener('pointerleave', pointerHide);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (paused) return;
      e.preventDefault();
      if (direct.busy) return;
      moving();
      zoom(Math.exp(-clamp(e.deltaY, -95, 95) * (e.ctrlKey ? 0.012 : 0.0024)));
    },
    { passive: false },
  );
  window.addEventListener('blur', stop);
  function capture(full = false) {
    if (model.vehicle.moving) model.vehicle.settle();
    model.finishSofa();
    finishTrial();
    if (quick) {
      quick = false;
      resize();
    }
    const { width, height, ratio } = app.size;
    const sharper = full && ratio < 1.88;
    if (sharper) app.resize(width, height, 2);
    try {
      draw();
      return canvas.toDataURL('image/png');
    } finally {
      if (sharper) {
        resize();
        draw();
      }
    }
  }
  // Comparison leaves the main view paused under two instant previews.
  // Time-slice the sharper frames so the divider stays responsive and the
  // user can leave, choose a room or apply the design at any point.
  async function compareStill(current, progress) {
    if (!paused || !current()) return null;
    position();
    model.vehicle.face(camera);
    let sample = 0;
    while (sample < app.samples) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      if (!paused || !current() || mode === 'plan') return null;
      const start = performance.now();
      do {
        app.draw(sample++);
      } while (sample < app.samples && performance.now() - start < 5);
      progress(sample / app.samples);
    }
    const image = new Image();
    image.src = canvas.toDataURL('image/png');
    await image.decode();
    return image;
  }
  function setPaused(state) {
    paused = state;
    stop();
    cancelPhoto();
    if (!paused) invalidate();
  }
  function stageDrive() {
    if (mode === 'plan') return;
    if (mode !== 'walk') {
      // Keep the chosen viewpoint when the bay is visible. A cutaway
      // showing only the rooms needs the full plot to see the manoeuvre.
      position();
      const p = point(superb.x, 0.6, superb.z).project(camera);
      if (
        (mode === 'doll' && !orbit.plot) ||
        Math.abs(p.x) > 0.92 ||
        Math.abs(p.y) > 0.92 ||
        Math.abs(p.z) > 1
      )
        resetOrbit(mode === 'doll', 'front');
      return;
    }
    if (reduced.matches) return;
    const x = body.x,
      z = body.z;
    const dx = superb.x - x,
      dz = superb.z - z;
    // Leave the user's camera alone unless the car would drive through
    // it or the bay is out of frame. Keep the two close-ups and wide view.
    if (
      vantage === 2 ||
      loc !== 'front' ||
      drivingThrough(x, z) ||
      z < 17.3 ||
      Math.abs(bearingDiff(body.yaw, Math.atan2(dx, -dz))) >
        cameraAngles(fov, camera.aspect).horizontal * 0.0076 ||
      Math.abs(body.pitch) > 0.68
    )
      go('front', 0, true);
  }
  function setView(v) {
    if (!v) return;
    if (seated) rise();
    lens({ ...v, eye: v.seat ? v.standingEye : v.eye });
    const anchored = !!v.seat && sit(v.seat);
    if (anchored) {
      if (Number.isFinite(v.eye) && Math.abs(v.eye - seated.eye) > 0.001) stand(v.eye);
      lastHeight = eyeLevel() + ground(body.x, body.z);
      if (Number.isFinite(v.body?.yaw) && Number.isFinite(v.body?.pitch)) {
        body.yaw = v.body.yaw;
        body.pitch = clamp(v.body.pitch, -1.34, 1.22);
      }
      if (Number.isFinite(v.fov)) fov = clamp(v.fov, 32, 93);
    } else if (
      v.body &&
      [v.body.x, v.body.z, v.body.yaw, v.body.pitch].every(Number.isFinite) &&
      nav.open(v.body.x, v.body.z)
    ) {
      Object.assign(body, {
        x: v.body.x,
        z: v.body.z,
        yaw: v.body.yaw,
        pitch: clamp(v.body.pitch, -1.34, 1.22),
      });
      if (Number.isFinite(v.fov)) fov = clamp(v.fov, 32, 93);
      lastHeight = camHeight + ground(body.x, body.z);
    }
    if (
      v.orbit &&
      Object.entries(v.orbit).every(([k, n]) =>
        ['plot', 'vertical'].includes(k) ? typeof n === 'boolean' : Number.isFinite(n),
      )
    )
      orbit = { ...orbit, ...v.orbit };
    if (Object.hasOwn(rooms, v.loc) && mode !== 'walk') loc = v.loc;
    if (Number.isInteger(v.vantage) && v.vantage >= -1 && v.vantage < rooms[loc].views.length)
      vantage = v.vantage;
    zoomed = v.zoomed === true;
    adaptLens();
    startedAt = xy(body.x, body.z);
    if (mode === 'walk') model.openDoors(body, 0, true);
    invalidate();
  }
  function view() {
    return {
      body: { ...body },
      eye: eyeLevel(),
      ...(seated ? { seat: seated.id, standingEye: camHeight } : {}),
      fov,
      verticals,
      customFov,
      ...(focalLength ? { focalLength } : {}),
      zoomed,
      photo,
      loc,
      vantage,
      orbit: { ...orbit },
    };
  }
  const ro = new ResizeObserver(() => {
    if (mode !== 'plan' && !paused) resize();
  });
  ro.observe(canvas);
  resize();
  go('living', 0, false);
  return {
    app,
    model,
    direct,
    setWind,
    get wind() {
      return wind;
    },
    setOutlook,
    get inOutlook() {
      return !!outlook;
    },
    outlookView,
    outlookTarget,
    curtainCrossings,
    findProduct,
    proof,
    takeFrame,
    canProof,
    installTrial,
    driveTrial,
    inspect,
    get trial() {
      return trial;
    },
    resize,
    go,
    draw,
    capture,
    photoFile,
    subjectDistance,
    abortPrint,
    compareStill,
    quality,
    get photo() {
      return photo;
    },
    get passes() {
      return progress;
    },
    stageDrive,
    invalidate,
    update,
    setTime,
    setMode,
    zoom,
    stop,
    walkTo,
    walkCourse,
    stand,
    sit,
    rise,
    faceScreen,
    get seated() {
      return seated;
    },
    lens,
    field,
    hot,
    setStick,
    resetOrbit,
    view,
    setView,
    setPaused,
    shortcuts,
    widthGuides,
    get wholePlot() {
      return !!orbit.plot;
    },
    get nav() {
      return nav;
    },
    get pos() {
      return body;
    },
    get location() {
      return loc;
    },
    get mode() {
      return mode;
    },
    get vantage() {
      return vantage;
    },
    get loaded() {
      return loaded;
    },
  };
}
