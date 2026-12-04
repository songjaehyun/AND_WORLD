import { isFirebaseConfigured } from '../config/env';
import type { ConnectionMode, PlayerState } from '../net/types';
import { SCENE_LABELS_KO, type SceneId } from '../world/scenes';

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
      'Firebase 환경 감지 — 온라인 인증 성공 시 공유 방 + 근접 채팅.';
  } else {
    hint.textContent =
      '로컬 행아웃: 계정 + 탭 간 BroadcastChannel 근접 채팅. 공유 온라인은 .env를 추가하세요.';
  }
}

export function showHud(mode: ConnectionMode): void {
  const bar = hud();
  const status = statusEl();
  if (!bar || !status) return;
  bar.hidden = false;
  status.dataset.mode = mode;
  status.textContent = mode === 'online' ? '연결됨' : '솔로 / 로컬';
}

export function hideJoinScreen(): void {
  joinScreen()?.classList.add('is-hidden');
  minimap()?.classList.add('is-visible');
}

export function setPlayerCount(players: PlayerState[]): void {
  const el = playersEl();
  if (!el) return;
  const n = players.length;
  el.textContent = `${n}명`;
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
    const scene = SCENE_LABELS_KO[(p.scene ?? 'park') as SceneId];
    li.textContent = p.isSelf
      ? `${p.name} (나) · ${scene}`
      : `${p.name} · ${scene}`;
    list.appendChild(li);
  }
}
