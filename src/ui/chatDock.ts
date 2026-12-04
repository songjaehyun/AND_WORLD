import { CHAT_MAX_LEN, CHAT_PROXIMITY_RADIUS, type ChatMessage } from '../net/chatTypes';

type SendHandler = (text: string) => void | Promise<void>;

let onSend: SendHandler | null = null;
let focusListeners = new Set<(focused: boolean) => void>();

export function isChatInputFocused(): boolean {
  return document.activeElement?.id === 'chat-input';
}

export function onChatFocusChange(listener: (focused: boolean) => void): () => void {
  focusListeners.add(listener);
  return () => focusListeners.delete(listener);
}

function emitFocus(focused: boolean): void {
  for (const listener of focusListeners) listener(focused);
}

export function showChatDock(): void {
  const dock = document.querySelector<HTMLElement>('#chat-dock');
  if (!dock) return;
  dock.hidden = false;
  dock.classList.add('is-visible');
}

export function wireChatDock(send: SendHandler): void {
  onSend = send;
  const form = document.querySelector<HTMLFormElement>('#chat-form');
  const input = document.querySelector<HTMLInputElement>('#chat-input');
  const hint = document.querySelector<HTMLElement>('#chat-hint');
  if (!form || !input) return;

  input.maxLength = CHAT_MAX_LEN;
  if (hint) {
    hint.textContent = `약 ${CHAT_PROXIMITY_RADIUS} 이내 · Enter로 말하기 · Esc로 이동`;
  }

  input.addEventListener('focus', () => emitFocus(true));
  input.addEventListener('blur', () => emitFocus(false));

  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const text = input.value;
    input.value = '';
    void onSend?.(text);
  });

  window.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && isChatInputFocused()) {
      input.blur();
      return;
    }
    if (ev.key !== 'Enter') return;
    if (isChatInputFocused()) return;
    const tag = (ev.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') return;
    if (document.querySelector('#join-screen:not(.is-hidden)')) return;
    if (document.querySelector('.side-panel.is-open')) return;
    if (document.querySelector('#door-prompt.is-visible')) return;
    if (document.querySelector('#saju-panel.is-visible')) return;
    ev.preventDefault();
    input.focus();
  });
}

export function renderChatLog(messages: ChatMessage[], selfId: string): void {
  const log = document.querySelector<HTMLElement>('#chat-log');
  if (!log) return;
  const recent = messages.slice(-8);
  log.replaceChildren();
  for (const msg of recent) {
    const row = document.createElement('div');
    row.className = 'chat-log__row';
    if (msg.senderId === selfId) row.classList.add('is-you');
    const name = document.createElement('span');
    name.className = 'chat-log__name';
    name.textContent = msg.senderName;
    const body = document.createElement('span');
    body.className = 'chat-log__text';
    body.textContent = msg.text;
    row.append(name, body);
    log.appendChild(row);
  }
  log.scrollTop = log.scrollHeight;
}
