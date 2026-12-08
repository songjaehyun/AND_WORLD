type SitActionMode = 'sit' | 'stand' | 'hidden';

type SitActionHandlers = {
  onSit: () => void;
  onStand: () => void;
};

let root: HTMLButtonElement | null = null;
let mode: SitActionMode = 'hidden';
let handlers: SitActionHandlers | null = null;

function ensureRoot(): HTMLButtonElement {
  if (root) return root;
  root = document.createElement('button');
  root.id = 'sit-action';
  root.type = 'button';
  root.className = 'sit-action';
  root.hidden = true;
  root.setAttribute('aria-live', 'polite');
  document.querySelector('#shell')?.appendChild(root);

  root.addEventListener('click', (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    if (!handlers) return;
    if (mode === 'sit') handlers.onSit();
    else if (mode === 'stand') handlers.onStand();
  });

  // Keep touch from falling through to the joystick / canvas.
  root.addEventListener(
    'pointerdown',
    (ev) => {
      ev.stopPropagation();
    },
    { passive: true },
  );

  return root;
}

export function wireSitAction(next: SitActionHandlers): () => void {
  handlers = next;
  ensureRoot();
  setSitAction('hidden');
  return () => {
    handlers = null;
    setSitAction('hidden');
    root?.remove();
    root = null;
  };
}

export function setSitAction(next: SitActionMode): void {
  const el = ensureRoot();
  mode = next;
  if (next === 'hidden') {
    el.hidden = true;
    el.classList.remove('is-visible', 'is-stand');
    el.textContent = '';
    return;
  }
  el.hidden = false;
  el.classList.add('is-visible');
  el.classList.toggle('is-stand', next === 'stand');
  el.textContent = next === 'sit' ? '앉기' : '일어서기';
  el.setAttribute('aria-label', el.textContent);
}

export function hideSitAction(): void {
  setSitAction('hidden');
}

export function isSitActionVisible(): boolean {
  return mode !== 'hidden';
}
