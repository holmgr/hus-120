import { clamp } from '../house/site.js';
import { button } from './icons.js';
export function dialogs({ dialog, popup, stopView, stopStudy }) {
  let menuOwner = null;
  function closeMenu(restoreFocus = false) {
    if (menuOwner?.hasAttribute('aria-expanded')) menuOwner.setAttribute('aria-expanded', 'false');
    stopStudy();
    popup.hidden = true;
    if (restoreFocus) menuOwner?.focus({ preventScroll: true });
    menuOwner = null;
  }
  function menu(node, content, align = 'right') {
    if (menuOwner === node && !popup.hidden) {
      closeMenu();
      return;
    }
    popup.innerHTML = content;
    popup.hidden = false;
    popup.scrollTop = 0;
    menuOwner = node;
    if (node.hasAttribute('aria-expanded')) node.setAttribute('aria-expanded', 'true');
    const r = node.getBoundingClientRect(),
      width = popup.offsetWidth,
      h = popup.offsetHeight;
    const x = align === 'left' ? r.left : r.right - width,
      y = r.bottom + 8;
    const below = innerHeight - y - 8;
    popup.style.left = clamp(x, 10, innerWidth - width - 10) + 'px';
    popup.style.top = (h < below ? y : Math.max(9, r.top - 8 - h)) + 'px';
    popup.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' });
    if (node.matches(':focus-visible')) popup.querySelector('button')?.focus({ preventScroll: true });
  }
  function modal(markup, cls = '') {
    stopView();
    closeMenu();
    dialog.innerHTML = button('close', 'Close dialog', 'close', 'tool dialogClose', 18) + markup;
    dialog.className = cls;
    dialog.showModal();
  }
  const actions = (name, action, cl = 'primary') =>
    `<div class="dialog-actions"><button type="button" class="wide secondary" data-act="close">Cancel</button><button type="button" class="wide ${cl}" data-act="${action}">${name}</button></div>`;
  dialog.addEventListener('close', () => {
    if (!dialog.open) dialog.replaceChildren();
  });
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) {
      const b = dialog.getBoundingClientRect();
      if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
        dialog.close();
    }
  });
  document.addEventListener('pointerdown', (event) => {
    if (menuOwner && !popup.contains(event.target) && !menuOwner.contains(event.target)) closeMenu();
  });
  return { menu, closeMenu, modal, actions, ownsMenu: (node) => menuOwner === node };
}
