import './style.css';
import { bootGame, getGame } from './game/bootGame';
import { SPAWN } from './game/constants';
import { createChatClient } from './net/createChat';
import { createPresenceClient } from './net/createPresence';
import type { ChatClient } from './net/chatTypes';
import type { PresenceClient } from './net/types';
import { showChatDock, wireChatDock } from './ui/chatDock';
import { hideJoinScreen, setJoinHint, setPlayerCount, showHud } from './ui/shell';

let presence: PresenceClient | null = null;
let chat: ChatClient | null = null;

function displayNameInput(): HTMLInputElement | null {
  return document.querySelector('#display-name');
}

function joinButton(): HTMLButtonElement | null {
  return document.querySelector('#join-btn');
}

async function onJoin(): Promise<void> {
  const btn = joinButton();
  const nameInput = displayNameInput();
  if (!btn || !nameInput) return;

  btn.disabled = true;
  const name = nameInput.value.trim() || 'wanderer';

  try {
    presence = await createPresenceClient();
    // Light spawn jitter so two clients are not perfectly stacked.
    const spawn = {
      x: SPAWN.x + (Math.random() * 80 - 40),
      y: SPAWN.y + (Math.random() * 80 - 40),
    };
    await presence.connect(name, spawn);
    chat = await createChatClient(presence.selfId, presence.mode === 'online');

    showHud(presence.mode);
    hideJoinScreen();
    showChatDock();
    bootGame(presence, chat, name);
    presence.subscribe((players) => setPlayerCount(players));

    wireChatDock((text) => {
      getGame()?.events.emit('and-world:send-chat', text);
    });
  } catch (err) {
    console.error(err);
    btn.disabled = false;
    btn.textContent = 'Try again';
  }
}

function wireUi(): void {
  setJoinHint();
  joinButton()?.addEventListener('click', () => void onJoin());
  displayNameInput()?.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') void onJoin();
  });
}

wireUi();

window.addEventListener('beforeunload', () => {
  void chat?.disconnect();
  void presence?.disconnect();
});