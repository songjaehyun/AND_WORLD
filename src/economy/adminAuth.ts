import { get, ref } from 'firebase/database';
import { envString, isFirebaseConfigured } from '../config/env';
import { getFirebaseOrNull } from '../config/firebase';

const LOCK_KEY = 'and-world-admin-lock';
const FAIL_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILS = 5;

type LockState = { fails: number; firstFailAt: number; lockedUntil?: number };

/**
 * Resolve admin login id → email for Firebase Email/Password.
 * Dedicated admin username defaults to `kohom0` (override with VITE_ADMIN_USERNAME).
 * Password never lives in source — only local `.env` / Actions secrets.
 */
export function resolveAdminIdentity(
  usernameOrEmail: string,
): { ok: true; email: string } | { ok: false; reason: string } {
  const configuredUser = envString('VITE_ADMIN_USERNAME') ?? 'kohom0';
  const configuredEmail = envString('VITE_ADMIN_EMAIL');
  const raw = usernameOrEmail.trim();
  const lower = raw.toLowerCase();

  if (lower === configuredUser.toLowerCase()) {
    if (isFirebaseConfigured()) {
      if (!configuredEmail) {
        return {
          ok: false,
          reason:
            'Set VITE_ADMIN_EMAIL to the Firebase admin account email (password only in secrets / local .env).',
        };
      }
      return { ok: true, email: configuredEmail };
    }
    return {
      ok: true,
      email: configuredEmail ?? `${configuredUser}@admin.local`,
    };
  }

  if (configuredEmail && lower === configuredEmail.toLowerCase()) {
    return { ok: true, email: configuredEmail };
  }

  if (isFirebaseConfigured() && raw.includes('@')) {
    return { ok: true, email: raw };
  }

  // Unknown username / email — do not reveal which admin ids exist.
  return { ok: false, reason: 'Invalid admin credentials.' };
}

/** Client-side lockout messaging (weak alone — production must use Firebase + RTDB rules). */
export function adminLockMessage(): string | null {
  const lock = readLock();
  if (lock.lockedUntil && Date.now() < lock.lockedUntil) {
    const mins = Math.ceil((lock.lockedUntil - Date.now()) / 60000);
    return `Admin login locked. Try again in ~${mins} min.`;
  }
  return null;
}

export function recordAdminFail(): void {
  const now = Date.now();
  let state = readLock();
  if (now - state.firstFailAt > FAIL_WINDOW_MS) {
    state = { fails: 0, firstFailAt: now };
  }
  state.fails += 1;
  if (state.fails >= MAX_FAILS) {
    state.lockedUntil = now + FAIL_WINDOW_MS;
  }
  writeLock(state);
}

export function clearAdminLock(): void {
  try {
    sessionStorage.removeItem(LOCK_KEY);
  } catch {
    /* ignore */
  }
}

export function readMockAdminFlag(): boolean {
  try {
    return sessionStorage.getItem('and-world-mock-admin') === '1';
  } catch {
    return false;
  }
}

export function clearMockAdminFlag(): void {
  try {
    sessionStorage.removeItem('and-world-mock-admin');
  } catch {
    /* ignore */
  }
}

/**
 * Mock/dev admin credential check against env only.
 * Never log the password. Not safe as the sole gate on public Pages.
 */
export function verifyMockAdminCredentials(
  emailOrUser: string,
  password: string,
): { ok: true } | { ok: false; reason: string } {
  const expectedUser = envString('VITE_ADMIN_USERNAME') ?? 'kohom0';
  const expectedPass =
    envString('VITE_ADMIN_PASSWORD') ?? envString('VITE_MOCK_ADMIN_PASSWORD');
  const expectedEmail =
    envString('VITE_ADMIN_EMAIL') ??
    envString('VITE_MOCK_ADMIN_EMAIL') ??
    `${expectedUser}@admin.local`;

  if (!expectedPass) {
    return {
      ok: false,
      reason:
        'Set VITE_ADMIN_PASSWORD in local .env for mock admin (never commit). Prefer Firebase admin + RTDB admins/{uid} for production.',
    };
  }

  const id = emailOrUser.trim().toLowerCase();
  const idOk =
    id === expectedEmail.toLowerCase() ||
    id === expectedUser.toLowerCase() ||
    id === `${expectedUser}@admin.local`;

  if (!idOk || password !== expectedPass) {
    return { ok: false, reason: 'Invalid admin credentials.' };
  }

  sessionStorage.setItem('and-world-mock-admin', '1');
  return { ok: true };
}

export async function isCurrentUserAdmin(): Promise<boolean> {
  if (!isFirebaseConfigured()) return readMockAdminFlag();
  const fb = getFirebaseOrNull();
  if (!fb?.auth.currentUser) return false;
  if (fb.auth.currentUser.isAnonymous) return false;
  const snap = await get(ref(fb.db, `admins/${fb.auth.currentUser.uid}`));
  return snap.val() === true;
}

function readLock(): LockState {
  try {
    const raw = sessionStorage.getItem(LOCK_KEY);
    if (!raw) return { fails: 0, firstFailAt: Date.now() };
    return JSON.parse(raw) as LockState;
  } catch {
    return { fails: 0, firstFailAt: Date.now() };
  }
}

function writeLock(state: LockState): void {
  try {
    sessionStorage.setItem(LOCK_KEY, JSON.stringify(state));
  } catch {
    /* ignore */
  }
}
