import { isFirebaseConfigured } from '../config/env';
import type { ConnectionMode, PlayerState } from '../net/types';

const hud = () => document.querySelector<HTMLElement>('#hud');
const statusEl = () => document.querySelector<HTMLElement>('#hud-status');
const playersEl = () => document.querySelector<HTMLElement>('#hud-players');
const joinScreen = () => document.querySelector<HTMLElement>('#join-screen');
const joinHint = () => document.querySelector<HTMLElement>('#join-hint');
const minimap = () => document.querySelector<HTMLElement>('#minimap');

export function setJoinHint(): void {
  const hint = joinHint();
  if (!hint) return;
  if (isFirebaseConfigured()) {
    hint.textContent =
      'Firebase env detected — you will join the shared room when online auth succeeds.';
  } else {
    hint.textContent =
      'Solo mode: move freely now. Copy .env.example → .env for shared multiplayer. Same-browser tabs sync via BroadcastChannel.';
  }
}

export function showHud(mode: ConnectionMode): void {
  const bar = hud();
  const status = statusEl();
  if (!bar || !status) return;
  bar.hidden = false;
  status.dataset.mode = mode;
  status.textContent = mode === 'online' ? 'connected' : 'solo / local';
}

export function hideJoinScreen(): void {
  joinScreen()?.classList.add('is-hidden');
  minimap()?.classList.add('is-visible');
}

export function setPlayerCount(players: PlayerState[]): void {
  const el = playersEl();
  if (!el) return;
  const n = players.length;
  el.textContent = n === 1 ? '1 here' : `${n} here`;
  renderMinimap(players);
}

function renderMinimap(players: PlayerState[]): void {
  const list = minimap();
  if (!list) return;
  list.replaceChildren();
  const sorted = [...players].sort((a, b) => (a.isSelf ? -1 : b.isSelf ? 1 : 0));
  for (const p of sorted.slice(0, 8)) {
    const li = document.createElement('li');
    if (p.isSelf) li.classList.add('is-you');
    li.textContent = p.isSelf ? `${p.name} (you)` : p.name;
    list.appendChild(li);
  }
}