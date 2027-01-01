import { escape } from './icons.js';
export function versionDialog(dialog, modal, scene, index, onSave) {
  const editing = index >= 0;
  const title = editing ? 'Edit version' : 'Save a version';
  const description = editing
    ? 'Update the name or note on this device.'
    : 'Save the house, furniture, budget and current view together.';
  const label = editing ? 'Update version' : 'Save version';
  const { name, note } = scene;
  modal(`<form id="versionForm"><h2>${title}</h2><p>${description}</p>
      <label>Name<input name="name" maxlength="100" autocomplete="off" value="${escape(name)}" required></label>
      <label>What should we discuss? <span>Optional</span><textarea name="note" maxlength="2000" placeholder="For example, could we walk past the chaise with a tray?">${escape(note)}</textarea></label>
      <div class="dialog-actions"><button type="button" class="wide secondary" data-act="close">Cancel</button><button class="wide primary" type="submit">${label}</button></div></form>`);
  const f = dialog.querySelector('form'),
    input = f.elements.namedItem('name');
  input.focus();
  input.select();
  input.oninput = () => input.setCustomValidity('');
  f.onsubmit = (e) => {
    e.preventDefault();
    const data = new FormData(f),
      name = String(data.get('name')).trim(),
      note = String(data.get('note')).trim();
    if (!name) {
      input.setCustomValidity('Give this version a name.');
      input.reportValidity();
      return;
    }
    onSave({ ...scene, name, note });
  };
}
