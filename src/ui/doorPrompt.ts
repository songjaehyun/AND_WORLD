type DoorChoice = 'yes' | 'no';

type PromptOpts = {
  message: string;
  onChoose: (choice: DoorChoice) => void;
};

export type CodeEntryMode = 'wedding-join' | 'karaoke';

export type CodeEntryResult =
  | { action: 'cancel' }
  | { action: 'join'; code: string }
  | { action: 'create' };

type CodeEntryOpts = {
  mode: CodeEntryMode;
  title: string;
  initialError?: string;
  onDone: (result: CodeEntryResult) => void;
};

let active: PromptOpts | null = null;
let codeActive: CodeEntryOpts | null = null;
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
      <div id="door-prompt-confirm" class="door-prompt__actions">
        <button type="button" data-door-choice="yes" class="door-prompt__yes">예</button>
        <button type="button" data-door-choice="no" class="door-prompt__no">아니오</button>
      </div>
      <div id="door-prompt-code" class="door-prompt__code" hidden>
        <label class="door-prompt__code-label" for="door-code-input">입장 코드</label>
        <input id="door-code-input" class="door-prompt__code-input" type="text" maxlength="8" autocomplete="off" spellcheck="false" />
        <p id="door-prompt-error" class="door-prompt__error" hidden></p>
        <div class="door-prompt__actions door-prompt__actions--code">
          <button type="button" data-code-action="join" class="door-prompt__yes">입장</button>
          <button type="button" data-code-action="create" class="door-prompt__create" hidden>새 방 만들기</button>
          <button type="button" data-code-action="cancel" class="door-prompt__no">취소</button>
        </div>
      </div>
    </div>
  `;
  document.querySelector('#shell')?.appendChild(root);

  root.addEventListener('click', (ev) => {
    const target = (ev.target as HTMLElement | null)?.closest<HTMLButtonElement>(
      'button',
    );
    if (!target || !root) return;

    if (active && target.dataset.doorChoice) {
      const choice = target.dataset.doorChoice === 'yes' ? 'yes' : 'no';
      const opts = active;
      hideDoorPrompt();
      opts.onChoose(choice);
      return;
    }

    if (codeActive && target.dataset.codeAction) {
      const action = target.dataset.codeAction;
      if (action === 'cancel') {
        const opts = codeActive;
        hideDoorPrompt();
        opts.onDone({ action: 'cancel' });
        return;
      }
      if (action === 'create') {
        const opts = codeActive;
        hideDoorPrompt();
        opts.onDone({ action: 'create' });
        return;
      }
      if (action === 'join') {
        const input = root.querySelector<HTMLInputElement>('#door-code-input');
        const code = input?.value ?? '';
        if (!code.trim()) {
          setCodeError('코드를 입력하세요.');
          input?.focus();
          return;
        }
        const opts = codeActive;
        hideDoorPrompt();
        opts.onDone({ action: 'join', code });
      }
    }
  });

  root.addEventListener('keydown', (ev) => {
    if (!codeActive) return;
    if (ev.key === 'Enter') {
      ev.preventDefault();
      root
        ?.querySelector<HTMLButtonElement>('[data-code-action="join"]')
        ?.click();
    } else if (ev.key === 'Escape') {
      ev.preventDefault();
      root
        ?.querySelector<HTMLButtonElement>('[data-code-action="cancel"]')
        ?.click();
    }
  });

  return root;
}

export function isDoorPromptOpen(): boolean {
  return active !== null || codeActive !== null;
}

export function showDoorPrompt(opts: PromptOpts): void {
  const el = ensureRoot();
  active = opts;
  codeActive = null;
  const msg = el.querySelector<HTMLElement>('#door-prompt-msg');
  if (msg) msg.textContent = opts.message;
  const confirm = el.querySelector<HTMLElement>('#door-prompt-confirm');
  if (confirm) confirm.hidden = false;
  const code = el.querySelector<HTMLElement>('#door-prompt-code');
  if (code) code.hidden = true;
  clearCodeError();
  el.hidden = false;
  el.classList.add('is-visible');
  el.querySelector<HTMLButtonElement>('[data-door-choice="yes"]')?.focus();
}

export function showCodeEntryPrompt(opts: CodeEntryOpts): void {
  const el = ensureRoot();
  active = null;
  codeActive = opts;
  const msg = el.querySelector<HTMLElement>('#door-prompt-msg');
  if (msg) msg.textContent = opts.title;
  const confirm = el.querySelector<HTMLElement>('#door-prompt-confirm');
  if (confirm) confirm.hidden = true;
  const code = el.querySelector<HTMLElement>('#door-prompt-code');
  if (code) code.hidden = false;
  const createBtn = el.querySelector<HTMLButtonElement>(
    '[data-code-action="create"]',
  );
  if (createBtn) createBtn.hidden = opts.mode !== 'karaoke';
  const input = el.querySelector<HTMLInputElement>('#door-code-input');
  if (input) {
    input.value = '';
    input.placeholder =
      opts.mode === 'wedding-join' ? '관리자가 만든 코드' : '기존 방 코드';
  }
  clearCodeError();
  if (opts.initialError) setCodeError(opts.initialError);
  el.hidden = false;
  el.classList.add('is-visible');
  input?.focus();
}

export function hideDoorPrompt(): void {
  active = null;
  codeActive = null;
  if (!root) return;
  root.hidden = true;
  root.classList.remove('is-visible');
  clearCodeError();
  const focused = document.activeElement;
  if (focused instanceof HTMLElement && root.contains(focused)) {
    focused.blur();
  }
}

function setCodeError(text: string): void {
  const el = root?.querySelector<HTMLElement>('#door-prompt-error');
  if (!el) return;
  el.textContent = text;
  el.hidden = false;
}

function clearCodeError(): void {
  const el = root?.querySelector<HTMLElement>('#door-prompt-error');
  if (!el) return;
  el.textContent = '';
  el.hidden = true;
}
