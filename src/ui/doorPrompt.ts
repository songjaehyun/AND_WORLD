type DoorChoice = 'yes' | 'no';

type PromptOpts = {
  message: string;
  onChoose: (choice: DoorChoice) => void;
};

let active: PromptOpts | null = null;
let root: HTMLElement | null = null;

function ensureRoot(): HTMLElement {
  if (root) return root;
  root = document.createElement('div');
  root.id = 'door-prompt';
  root.className = 'door-prompt';
  root.hidden = true;
  root.innerHTML = `
    <div class="door-prompt__card" role="dialog" aria-modal="true" aria-labelledby="door-prompt-msg">
      <p id="door-prompt-msg" class="door-prompt__msg"></p>
      <div class="door-prompt__actions">
        <button type="button" data-door-choice="yes" class="door-prompt__yes">예</button>
        <button type="button" data-door-choice="no" class="door-prompt__no">아니오</button>
      </div>
    </div>
  `;
  document.querySelector('#shell')?.appendChild(root);

  root.addEventListener('click', (ev) => {
    const btn = (ev.target as HTMLElement | null)?.closest<HTMLButtonElement>(
      '[data-door-choice]',
    );
    if (!btn || !active) return;
    const choice = btn.dataset.doorChoice === 'yes' ? 'yes' : 'no';
    const opts = active;
    hideDoorPrompt();
    opts.onChoose(choice);
  });

  return root;
}

export function isDoorPromptOpen(): boolean {
  return active !== null;
}

export function showDoorPrompt(opts: PromptOpts): void {
  const el = ensureRoot();
  active = opts;
  const msg = el.querySelector<HTMLElement>('#door-prompt-msg');
  if (msg) msg.textContent = opts.message;
  el.hidden = false;
  el.classList.add('is-visible');
  el.querySelector<HTMLButtonElement>('[data-door-choice="yes"]')?.focus();
}

export function hideDoorPrompt(): void {
  active = null;
  if (!root) return;
  root.hidden = true;
  root.classList.remove('is-visible');
  // Return focus to the game so WASD is not trapped on a hidden button.
  const focused = document.activeElement;
  if (focused instanceof HTMLElement && root.contains(focused)) {
    focused.blur();
  }
}
