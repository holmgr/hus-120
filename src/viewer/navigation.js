import { rooms } from '../house/site.js';
export function navigation({
  state,
  editor,
  viewer,
  closeLab,
  endCheck,
  quitPlace,
  closeMenu,
  header,
  renderPanel,
  controls,
  expandMobile,
  mobile,
  canvas,
  plan,
}) {
  const onPlan = () => state.mode === 'plan',
    onFoot = () => state.mode === 'walk';
  let overview = state.mode === 'exterior' ? 'exterior' : 'doll';
  function switchView(mode) {
    setMode(mode === 'doll' ? overview : mode);
  }
  function goRoom(room, angleIndex = 0, walk = false) {
    const view = viewer();
    if (!rooms[room]) return;
    closeLab();
    const keepItem = room === state.room && state.panel === 'item' && state.selected;
    state.room = room;
    if (!keepItem) {
      state.panel = 'room';
      state.selected = null;
    }
    if (walk && !state.flat && state.mode !== 'walk') {
      setMode('walk', true);
    }
    if (onPlan()) {
      if (!keepItem && editor.selected) editor.select(null);
      if (rooms[room].outside && room !== 'deck' && !editor.plot) editor.togglePlot(true);
      editor.show(state.d, state.selected);
      if (view) {
        view.update(state.d);
        view.go(room, angleIndex, false);
      }
    } else if (onFoot()) view?.go(room, angleIndex);
    else {
      view?.go(room, angleIndex, false);
      if (state.mode === 'exterior') {
        if (rooms[room].outside) view.resetOrbit(false, room);
        else setMode('doll');
      } else if (['garden', 'front', 'side'].includes(room) && !view.wholePlot) view.resetOrbit(true);
    }
    renderPanel();
    controls();
    if (mobile.matches) expandMobile(false);
  }
  function setMode(mode, skip = false) {
    const view = viewer();
    if (state.flat && mode !== 'plan') return;
    endCheck();
    if (state.panel === 'place') quitPlace();
    if (mode === state.mode && document.body.dataset.ready === 'true' && !state.flat) return;
    closeMenu();
    if (state.editing) {
      view?.direct.cancel();
      state.editing = false;
      state.surface = null;
    }
    const old = state.mode;
    state.mode = mode;
    if (mode === 'doll' || mode === 'exterior') overview = mode;
    if (state.panel !== 'item' || !state.d.pieces.some((p) => p.id === state.selected)) {
      state.selected = null;
      if (state.panel !== 'designs' || mode === 'plan') state.panel = 'room';
    }
    document.body.dataset.view = mode;
    canvas.hidden = onPlan();
    plan.hidden = !onPlan();
    if (view) {
      view.stop();
      view.setMode(mode, state.room);
      if (!onPlan()) {
        view.update(state.d);
        view.setTime(state.time, state.weather);
        view.resize();
        if (mode === 'walk' && old !== 'walk' && !skip && view.location !== state.room)
          view.go(state.room, 0, true);
      }
    }
    if (onPlan()) {
      editor.show(state.d, state.selected);
      if (rooms[state.room].outside && state.room !== 'deck' && !editor.plot) editor.togglePlot(true);
    } else editor.hide();
    header();
    renderPanel();
    controls();
    if (mobile.matches) expandMobile(false);
  }
  return { goRoom, setMode, switchView };
}
