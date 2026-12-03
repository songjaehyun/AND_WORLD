import './style.css';
import { bootGame } from './game/bootGame';
import { SPAWN } from './game/constants';
import { createPresenceClient } from './net/createPresence';
import type { PresenceClient } from './net/types';
import { hideJoinScreen, setJoinHint, setPlayerCount, showHud } from './ui/shell';

let presence: PresenceClient | null = null;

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
    await presence.connect(name, SPAWN);
    showHud(presence.mode);
    hideJoinScreen();
    bootGame(presence);
    presence.subscribe((players) => setPlayerCount(players));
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
  void presence?.disconnect();
});