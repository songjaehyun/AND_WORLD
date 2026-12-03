import { clearMockAdminFlag, readMockAdminFlag } from '../economy/adminAuth';
import { requestAccountRecoveryStub } from './recoveryStub';
import type {
  AuthResult,
  AuthSession,
  LoginInput,
  RecoveryStubResult,
  SignupInput,
} from './types';
import { normalizeUsername, validateLogin, validateSignup } from './validate';

const ACCOUNTS_KEY = 'and-world-accounts-v1';
const SESSION_KEY = 'and-world-session-v1';

type StoredAccount = {
  uid: string;
  username: string;
  usernameKey: string;
  password: string;
  nickname: string;
  email: string;
  createdAt: number;
};

type Store = {
  byUsername: Record<string, StoredAccount>;
  byEmail: Record<string, string>;
};

function readStore(): Store {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return { byUsername: {}, byEmail: {} };
    const parsed = JSON.parse(raw) as Store;
    return {
      byUsername: parsed.byUsername ?? {},
      byEmail: parsed.byEmail ?? {},
    };
  } catch {
    return { byUsername: {}, byEmail: {} };
  }
}

function writeStore(store: Store): void {
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(store));
}

function saveSession(session: AuthSession): void {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function readMockSession(): AuthSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AuthSession;
  } catch {
    return null;
  }
}

export function clearMockSession(): void {
  sessionStorage.removeItem(SESSION_KEY);
  clearMockAdminFlag();
}

export async function mockSignup(input: SignupInput): Promise<AuthResult> {
  const error = validateSignup(input);
  if (error) return { ok: false, reason: error };

  const usernameKey = normalizeUsername(input.username);
  const emailKey = input.email.trim().toLowerCase();
  const store = readStore();

  if (store.byUsername[usernameKey]) {
    return { ok: false, reason: 'That username is already taken.' };
  }
  if (store.byEmail[emailKey]) {
    return { ok: false, reason: 'That email is already registered.' };
  }

  const account: StoredAccount = {
    uid: `local-${crypto.randomUUID().slice(0, 10)}`,
    username: input.username.trim(),
    usernameKey,
    password: input.password,
    nickname: input.nickname.trim(),
    email: input.email.trim(),
    createdAt: Date.now(),
  };
  store.byUsername[usernameKey] = account;
  store.byEmail[emailKey] = usernameKey;
  writeStore(store);

  const session: AuthSession = {
    kind: 'player',
    uid: account.uid,
    username: account.username,
    nickname: account.nickname,
    email: account.email,
  };
  saveSession(session);
  return { ok: true, session };
}

export async function mockLogin(input: LoginInput): Promise<AuthResult> {
  const error = validateLogin(input);
  if (error) return { ok: false, reason: error };

  const store = readStore();
  const account = store.byUsername[normalizeUsername(input.username)];
  if (!account || account.password !== input.password) {
    return { ok: false, reason: 'Wrong username or password.' };
  }

  const session: AuthSession = {
    kind: 'player',
    uid: account.uid,
    username: account.username,
    nickname: account.nickname,
    email: account.email,
  };
  saveSession(session);
  return { ok: true, session };
}

export async function mockAdminSession(
  email: string,
  _password: string,
): Promise<AuthSession | null> {
  if (!readMockAdminFlag()) return null;
  const session: AuthSession = {
    kind: 'admin',
    uid: 'mock-admin',
    nickname: 'Admin',
    email: email.trim() || 'admin@local.test',
  };
  saveSession(session);
  return session;
}

export async function mockRecoveryStub(
  usernameOrEmail: string,
): Promise<RecoveryStubResult> {
  return requestAccountRecoveryStub({ usernameOrEmail });
}
