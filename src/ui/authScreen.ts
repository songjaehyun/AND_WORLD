import {
  attemptAdminLogin,
  displayNameFromSession,
  loginPlayer,
  requestRecovery,
  signupPlayer,
} from '../auth/createAuth';
import type { AuthSession } from '../auth/types';
import { isFirebaseConfigured } from '../config/env';

type AuthHandler = (session: AuthSession) => void | Promise<void>;

let onAuthenticated: AuthHandler | null = null;

export function wireAuthScreen(handler: AuthHandler): void {
  onAuthenticated = handler;
  setJoinHint();

  document
    .querySelectorAll<HTMLButtonElement>('[data-auth-tab]')
    .forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.authTab as 'login' | 'signup' | 'admin';
        showAuthTab(tab);
      });
    });

  document
    .querySelector('#player-login-form')
    ?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      void submitLogin();
    });

  document
    .querySelector('#player-signup-form')
    ?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      void submitSignup();
    });

  document
    .querySelector('#admin-login-form')
    ?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      void submitAdmin();
    });

  document
    .querySelector('#recovery-stub-btn')
    ?.addEventListener('click', () => void submitRecovery());

  showAuthTab('login');
}

export function hideAuthScreen(): void {
  document.querySelector('#join-screen')?.classList.add('is-hidden');
}

function showAuthTab(tab: 'login' | 'signup' | 'admin'): void {
  document
    .querySelectorAll<HTMLElement>('[data-auth-panel]')
    .forEach((panel) => {
      panel.hidden = panel.dataset.authPanel !== tab;
    });
  document
    .querySelectorAll<HTMLButtonElement>('[data-auth-tab]')
    .forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.authTab === tab);
    });
  setAuthError('');
}

function setJoinHint(): void {
  const hint = document.querySelector<HTMLElement>('#join-hint');
  if (!hint) return;
  if (isFirebaseConfigured()) {
    hint.textContent =
      'Firebase detected — create an account or log in. Admin uses a separate gate.';
  } else {
    hint.textContent =
      'Local accounts (this browser). Add Firebase .env for shared online multiplayer + real admin Auth.';
  }
}

function setAuthError(message: string): void {
  const el = document.querySelector<HTMLElement>('#auth-error');
  if (!el) return;
  el.textContent = message;
  el.hidden = !message;
}

function setBusy(busy: boolean): void {
  document
    .querySelectorAll<HTMLButtonElement>('.auth-submit')
    .forEach((btn) => {
      btn.disabled = busy;
    });
}

async function submitLogin(): Promise<void> {
  const username =
    document.querySelector<HTMLInputElement>('#login-username')?.value ?? '';
  const password =
    document.querySelector<HTMLInputElement>('#login-password')?.value ?? '';
  setBusy(true);
  setAuthError('');
  try {
    const result = await loginPlayer({ username, password });
    if (!result.ok) {
      setAuthError(result.reason);
      return;
    }
    clearPasswordFields();
    await onAuthenticated?.(result.session);
  } finally {
    setBusy(false);
  }
}

async function submitSignup(): Promise<void> {
  const username =
    document.querySelector<HTMLInputElement>('#signup-username')?.value ?? '';
  const password =
    document.querySelector<HTMLInputElement>('#signup-password')?.value ?? '';
  const nickname =
    document.querySelector<HTMLInputElement>('#signup-nickname')?.value ?? '';
  const email =
    document.querySelector<HTMLInputElement>('#signup-email')?.value ?? '';
  setBusy(true);
  setAuthError('');
  try {
    const result = await signupPlayer({ username, password, nickname, email });
    if (!result.ok) {
      setAuthError(result.reason);
      return;
    }
    clearPasswordFields();
    await onAuthenticated?.(result.session);
  } finally {
    setBusy(false);
  }
}

async function submitAdmin(): Promise<void> {
  const username =
    document.querySelector<HTMLInputElement>('#admin-username')?.value ?? '';
  const password =
    document.querySelector<HTMLInputElement>('#admin-password')?.value ?? '';
  setBusy(true);
  setAuthError('');
  try {
    // Never log credentials.
    const result = await attemptAdminLogin(username, password);
    if (!result.ok) {
      setAuthError(result.reason);
      return;
    }
    clearPasswordFields();
    await onAuthenticated?.(result.session);
  } finally {
    setBusy(false);
  }
}

async function submitRecovery(): Promise<void> {
  const username =
    document.querySelector<HTMLInputElement>('#login-username')?.value ?? '';
  const email =
    document.querySelector<HTMLInputElement>('#signup-email')?.value ?? '';
  const target = username.trim() || email.trim();
  if (!target) {
    setAuthError('Enter your username (or email on signup) first.');
    return;
  }
  const result = await requestRecovery(target);
  setAuthError(result.reason);
}

function clearPasswordFields(): void {
  for (const id of ['#login-password', '#signup-password', '#admin-password']) {
    const el = document.querySelector<HTMLInputElement>(id);
    if (el) el.value = '';
  }
}

export { displayNameFromSession };
