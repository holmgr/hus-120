import { Raycaster, Vector2, Vector3 } from 'three';
import { clamp, round, translate } from '../house/site.js';
import { conflict, kindName } from '../planner/design.js';
import { pullRect, isSleeper } from '../furniture/sweef.js';
import { partAt, previewPiece } from './pick-geometry.js';
import { offerMove, turnFrom, wallAt } from '../planner/arrange.js';
import { icon } from '../ui/icons.js';

const level = (p) =>
  p.z < -0.335 && p.z >= -3.33 && p.x <= 9.92
    ? -0.044
    : p.x > 8.62 || p.z < -0.335 || p.z > 11.228
      ? -0.206
      : 0;
const same = (a, b) => a.x === b.x && a.z === b.z && a.a === b.a;
const point = (x, y) => x.toFixed(1) + ',' + y.toFixed(1);

export function createDirect({ app, model, canvas, design, hooks, invalidate, moving }) {
  const scene = app.scene,
    cam = app.camera,
    ray = new Raycaster(),
    vec = new Vector3();
  const outline = document.querySelector('#editOutline'),
    handle = document.querySelector('#turnHandle'),
    hint = document.querySelector('#editFeedback');
  const enabled = () => !!hooks.editing?.();
  let touch = null,
    spin = false;
  function project(p, y = level(p) + 0.014) {
    const v = vec.set(p.x, y, p.z).project(cam);
    return {
      x: ((1 + v.x) * canvas.clientWidth) / 2,
      y: ((1 - v.y) * canvas.clientHeight) / 2,
      visible: v.z < 1 && v.z >= -1,
    };
  }
  function cast(x, y) {
    ray.setFromCamera(new Vector2((2 * x) / canvas.clientWidth - 1, 1 - (2 * y) / canvas.clientHeight), cam);
  }
  function actual(e) {
    const b = canvas.getBoundingClientRect();
    return { x: e.clientX - b.left, y: e.clientY - b.top };
  }
  function pick(p) {
    model.finishSofa();
    cast(p.x, p.y);
    const candidates = [];
    scene.traverseVisible((o) => {
      if (
        !o.isMesh ||
        o.userData.reflect ||
        !o.material.visible ||
        o.material.isMeshBasicMaterial ||
        (o.material.transparent && o.material.opacity < 0.49)
      )
        return;
      candidates.push(o);
    });
    const first = ray.intersectObjects(candidates, false)[0];
    if (!first) return {};
    const tag = partAt(first),
      where = first.point;
    if (tag?.startsWith('p:')) return { p: design().pieces.find((v) => v.id === tag.slice(2)), where };
    if (tag?.startsWith('f:')) return { field: tag.slice(2), where };
    return { field: wallAt(design().cfg, where), where };
  }
  function plane(x, y, height) {
    cast(x, y);
    const slope = ray.ray.direction.y;
    if (slope > -0.025) return null;
    const t = (height - cam.position.y) / slope;
    if (t <= 0 || t > 115) return null;
    const v = ray.ray.at(t, vec);
    return { x: v.x, z: v.z };
  }
  function draw() {
    const a = touch?.result,
      p = a?.piece || hooks.selection?.();
    const show = enabled() && !!p;
    outline.toggleAttribute('hidden', !show);
    handle.hidden = !show;
    hint.hidden = !a;
    if (!show) {
      outline.innerHTML = '';
      return;
    }
    const h = level(p) + 0.026;
    function perimeter(w, d, dx = 0, dz = 0) {
      const xy = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([i, j]) => project(translate(p, dx + (i * w) / 2, dz + (j * d) / 2), h));
      if (xy.some((v) => !v.visible)) return '';
      return '<polygon points="' + xy.map((v) => point(v.x, v.y)).join(' ') + '"/>';
    }
    let html = perimeter(p.w, p.d);
    if (p.k === 'sofa' && p.ch) html += perimeter(p.w * 0.372, p.d * 0.68, p.ch * p.w * 0.313, p.d * 0.835);
    const reach = isSleeper(p) && pullRect(p);
    if (reach) html += perimeter(reach.w, reach.d, reach.x, reach.z);
    const anchor = project(p, h),
      front = project(translate(p, 0, p.d * 0.5 + 0.15), h);
    const dx = front.x - anchor.x,
      dy = front.y - anchor.y;
    const factor = Math.max(1, 48 / Math.max(1, Math.hypot(dx, dy)));
    const X = anchor.x + dx * factor,
      Y = anchor.y + dy * factor;
    const w = canvas.clientWidth,
      H = canvas.clientHeight;
    if (!spin) {
      handle.hidden = !anchor.visible || !front.visible || X < 24 || X > w - 24 || Y < 30 || Y > H - 76;
      handle.style.left = X + 'px';
      handle.style.top = Y + 'px';
    }
    if (!handle.hidden && !spin)
      html += '<line x1="' + anchor.x + '" y1="' + anchor.y + '" x2="' + X + '" y2="' + Y + '"/>';
    for (const g of a?.guides || []) {
      const pt = (t) => project(g.axis === 'x' ? { x: g.at, z: t } : { x: t, z: g.at }, h + 0.01);
      const u = pt(g.from - 0.17),
        v = pt(g.to + 0.17);
      if (u.visible && v.visible)
        html += '<line class="align" x1="' + u.x + '" y1="' + u.y + '" x2="' + v.x + '" y2="' + v.y + '"/>';
    }
    outline.classList.toggle('blocked', !!a?.reason);
    outline.setAttribute('viewBox', '0 0 ' + w + ' ' + H);
    outline.innerHTML = html;
    if (a) {
      const tags = { wall: 'Wall · 3.5 cm', edge: 'Aligned edges', centre: 'Aligned centres' };
      const cm = Math.round(100 * Math.hypot(p.x - touch.p.x, p.z - touch.p.z));
      const guides = [...new Set((a.guides || []).map((g) => tags[g.kind]))].join(' · ');
      hint.classList.toggle('blocked', !!a.reason);
      hint.textContent =
        a.reason ||
        (spin ? ((360 - (p.a % 360)) % 360) + '°' : (guides ? guides + '  ·  ' : '') + cm + ' cm moved');
    }
  }
  function begin(e, turn = false) {
    if (!enabled() || e.button > 0 || e.shiftKey) return;
    const start = actual(e),
      hit = turn ? { p: hooks.selection?.() } : pick(start);
    touch = { ...hit, start, id: e.pointerId };
    if (!hit.p) return;
    const p = hit.p;
    spin = turn;
    if (turn) {
      const pos = plane(start.x, start.y, level(p) + 0.026);
      touch.theta = pos ? Math.atan2(pos.x - p.x, pos.z - p.z) : 0;
      return;
    }
    // A tall shelf picked above the eye still has a stable floor anchor.
    if (hit.where.y > cam.position.y - 0.36) {
      touch.origin = { x: p.x, z: p.z, y: level(p) + 0.32 };
      touch.reference = project(p, touch.origin.y);
    } else {
      touch.origin = hit.where;
      touch.reference = start;
    }
  }
  function move(e) {
    if (!touch?.p || e.pointerId !== touch.id) return false;
    const a = touch,
      p = a.p,
      pos = actual(e);
    const dx = pos.x - a.start.x,
      dy = pos.y - a.start.y;
    if (!a.result && Math.hypot(dx, dy) < (e.pointerType === 'touch' ? 6 : 4)) return true;
    const snap = hooks.snap?.() && !e.altKey;
    if (spin) {
      const at = plane(pos.x, pos.y, level(p) + 0.026);
      if (!at) return true;
      const q = { ...p, a: turnFrom(p.a, Math.atan2(at.x - p.x, at.z - p.z) - a.theta, snap) };
      a.result = { piece: q, reason: conflict(q, design()), guides: [] };
    } else {
      const at = plane(a.reference.x + dx, a.reference.y + dy, a.origin.y);
      if (!at) return true;
      const q = {
        ...p,
        x: round(clamp(p.x + at.x - a.origin.x, -1, 13)),
        z: round(clamp(p.z + at.z - a.origin.z, -7, 19)),
      };
      a.result = offerMove(q, design(), snap);
    }
    // Update on the next frame, never once for every raw trackpad event.
    if (!a.frame)
      a.frame = requestAnimationFrame(() => {
        if (touch !== a) return;
        a.frame = 0;
        moving();
        a.preview ??= previewPiece(scene, p);
        const q = a.result.piece;
        a.preview.move(q, level(q) - level(p));
        app.renderer.shadowMap.needsUpdate = true;
        invalidate();
        draw();
      });
    return true;
  }
  function cancel() {
    if (!touch) return false;
    const { frame, preview } = touch;
    touch = null;
    spin = false;
    if (frame) cancelAnimationFrame(frame);
    if (preview) {
      preview.restore();
      app.renderer.shadowMap.needsUpdate = true;
      invalidate();
    }
    draw();
    return true;
  }
  function end(e, travel = 0) {
    if (!enabled()) return false;
    if (!touch || e.pointerId !== touch.id) return true;
    const a = touch,
      turn = spin;
    if (e.type === 'pointerup' && a.result) move(e);
    cancel();
    if (e.type !== 'pointerup') return true;
    if (a.result) {
      const { piece, reason } = a.result;
      if (reason) hooks.warning?.(reason + '. ' + kindName(a.p) + ' returned to its original position.');
      else if (!same(a.p, piece)) {
        hooks.placed?.(piece);
        draw();
        return true;
      }
    } else if (turn) {
      hooks.rotate?.(15);
      draw();
      return true;
    } else if (travel > 6) return true;
    hooks.choose?.(a.p?.id || null, a.field || null);
    draw();
    return true;
  }
  handle.innerHTML = icon('rotate', 20);
  handle.addEventListener('pointerdown', (e) => {
    if (!enabled()) return;
    e.preventDefault();
    handle.setPointerCapture(e.pointerId);
    begin(e, true);
  });
  handle.addEventListener('pointermove', (e) => {
    if (spin) move(e);
  });
  for (const name of ['pointerup', 'pointercancel'])
    handle.addEventListener(name, (e) => {
      if (spin) end(e);
    });
  handle.addEventListener('lostpointercapture', () => {
    if (spin) cancel();
  });
  handle.addEventListener('click', (e) => {
    if (e.detail === 0 && enabled()) hooks.rotate?.(15);
  });
  return {
    begin,
    move,
    end,
    draw,
    cancel,
    enabled,
    get busy() {
      return !!touch;
    },
  };
}
