import './style.css';
import { ensureAdsenseLoaded } from './economy/ads';
import type { AuthSession } from './auth/types';

void ensureAdsenseLoaded();
import { displayNameFromSession } from './auth/createAuth';
import { createEconomyClient } from './economy/createEconomy';
import type { EconomyClient } from './economy/types';
import { SPAWN } from './world/constants';
import { bootWorld, getWorld } from './world/bootWorld';
import { createChatClient } from './net/createChat';
import { createPresenceClient } from './net/createPresence';
import { createCodedRoomStore } from './rooms/createCodedRooms';
import type { CodedRoomStore } from './rooms/types';
import type { ChatClient } from './net/chatTypes';
import type { PresenceClient } from './net/types';
import { showChatDock, wireChatDock } from './ui/chatDock';
import { hideAuthScreen, wireAuthScreen } from './ui/authScreen';
import { wireCafeMenu } from './ui/cafeMenu';
import { wireEconomyPanels } from './ui/economyPanels';
import { wireWeddingAdminPanel } from './ui/weddingAdminPanel';
import { hideJoinScreen, setPlayerCount, showHud } from './ui/shell';

let presence: PresenceClient | null = null;
let chat: ChatClient | null = null;
let economy: EconomyClient | null = null;
let codedRooms: CodedRoomStore | null = null;
let unsubEconomyUi: (() => void) | null = null;
let unsubCafeMenu: (() => void) | null = null;
let unsubWeddingAdmin: (() => void) | null = null;

async function enterWorld(session: AuthSession): Promise<void> {
  const nickname = displayNameFromSession(session);

  presence = await createPresenceClient(session.uid);
  const spawn = {
    x: SPAWN.x + (Math.random() * 80 - 40),
    y: SPAWN.y + (Math.random() * 80 - 40),
  };
  await presence.connect(nickname, spawn);

  chat = await createChatClient(presence.selfId, presence.mode === 'online');
  economy = await createEconomyClient(
    presence.selfId,
    presence.mode === 'online',
  );
  codedRooms = await createCodedRoomStore(presence.mode === 'online');

  // Restore equipped look into presence before the world boots remotes.
  const state = economy.getState();
  presence.publishLoadout(state.equipped);

  showHud(presence.mode);
  setHudUser(session);
  hideJoinScreen();
  hideAuthScreen();
  showChatDock();
  showEconomyChrome();

  bootWorld(presence, chat, nickname, codedRooms);
  presence.subscribe((players) => setPlayerCount(players));

  unsubEconomyUi?.();
  unsubEconomyUi = wireEconomyPanels(economy, {
    onLoadoutChange: (next) => {
      getWorld()?.setLocalLoadout(next.equipped);
    },
  });

  unsubCafeMenu?.();
  unsubCafeMenu = wireCafeMenu(economy);

  unsubWeddingAdmin?.();
  unsubWeddingAdmin = null;
  if (session.kind === 'admin') {
    unsubWeddingAdmin = wireWeddingAdminPanel(codedRooms, session.uid);
  }

  // Apply restored loadout to local mesh once world exists.
  getWorld()?.setLocalLoadout(state.equipped);

  wireChatDock((text) => {
    getWorld()?.sendChat(text);
  });
}

function setHudUser(session: AuthSession): void {
  const el = document.querySelector<HTMLElement>('#hud-user');
  if (!el) return;
  el.textContent =
    session.kind === 'admin'
      ? `관리자 · ${session.nickname}`
      : session.nickname;
}

function showEconomyChrome(): void {
  const hud = document.querySelector<HTMLElement>('#economy-hud');
  if (!hud) return;
  hud.hidden = false;
  hud.classList.add('is-visible');
}

wireAuthScreen((session) => enterWorld(session));

window.addEventListener('beforeunload', () => {
  unsubEconomyUi?.();
  unsubCafeMenu?.();
  unsubWeddingAdmin?.();
  void economy?.disconnect();
  void chat?.disconnect();
  void presence?.disconnect();
});
