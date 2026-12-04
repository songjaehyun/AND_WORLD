import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { get, ref, set } from 'firebase/database';
import { getFirebaseOrNull } from '../config/firebase';
import { mapAdminLoginFailure } from './mapAdminLoginFailure';
import { requestAccountRecoveryStub } from './recoveryStub';
import type {
  AuthResult,
  AuthSession,
  LoginInput,
  RecoveryStubResult,
  SignupInput,
} from './types';
import { normalizeUsername, validateLogin, validateSignup } from './validate';

type UsernameIndex = {
  uid: string;
  email: string;
};

type ProfileRow = {
  username: string;
  nickname: string;
  email: string;
  createdAt: number;
};

/**
 * Player accounts use Firebase Email/Password.
 * Login id is username: we resolve `usernames/{username}` → email, then sign in.
 */
export async function firebaseSignup(input: SignupInput): Promise<AuthResult> {
  const fb = getFirebaseOrNull();
  if (!fb) return { ok: false, reason: 'Firebase is not configured.' };

  const error = validateSignup(input);
  if (error) return { ok: false, reason: error };

  const usernameKey = normalizeUsername(input.username);
  const email = input.email.trim();
  const nickname = input.nickname.trim();
  const username = input.username.trim();

  const indexRef = ref(fb.db, `usernames/${usernameKey}`);
  const existing = await get(indexRef);
  if (existing.exists()) {
    return { ok: false, reason: 'That username is already taken.' };
  }

  try {
    const cred = await createUserWithEmailAndPassword(
      fb.auth,
      email,
      input.password,
    );
    await updateProfile(cred.user, { displayName: nickname });

    const profile: ProfileRow = {
      username,
      nickname,
      email,
      createdAt: Date.now(),
    };
    await set(ref(fb.db, `users/${cred.user.uid}/profile`), profile);

    const index: UsernameIndex = { uid: cred.user.uid, email };
    await set(indexRef, index);

    const session: AuthSession = {
      kind: 'player',
      uid: cred.user.uid,
      username,
      nickname,
      email,
    };
    return { ok: true, session };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Signup failed.';
    return { ok: false, reason: message };
  }
}

export async function firebaseLogin(input: LoginInput): Promise<AuthResult> {
  const fb = getFirebaseOrNull();
  if (!fb) return { ok: false, reason: 'Firebase is not configured.' };

  const error = validateLogin(input);
  if (error) return { ok: false, reason: error };

  const usernameKey = normalizeUsername(input.username);
  try {
    const indexSnap = await get(ref(fb.db, `usernames/${usernameKey}`));
    const index = indexSnap.val() as UsernameIndex | null;
    if (!index?.email) {
      return { ok: false, reason: 'Wrong username or password.' };
    }

    const cred = await signInWithEmailAndPassword(
      fb.auth,
      index.email,
      input.password,
    );

    const profileSnap = await get(
      ref(fb.db, `users/${cred.user.uid}/profile`),
    );
    const profile = profileSnap.val() as ProfileRow | null;
    const session: AuthSession = {
      kind: 'player',
      uid: cred.user.uid,
      username: profile?.username ?? input.username.trim(),
      nickname: profile?.nickname ?? cred.user.displayName ?? input.username.trim(),
      email: profile?.email ?? index.email,
    };
    return { ok: true, session };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Login failed.';
    // Avoid leaking whether username exists beyond the lookup miss above.
    if (/auth\/invalid-credential|auth\/wrong-password|auth\/user-not-found/i.test(message)) {
      return { ok: false, reason: 'Wrong username or password.' };
    }
    return { ok: false, reason: message };
  }
}

export async function firebaseAdminLogin(
  email: string,
  password: string,
): Promise<AuthResult> {
  const fb = getFirebaseOrNull();
  if (!fb) return { ok: false, reason: 'Firebase is not configured.' };

  try {
    const cred = await signInWithEmailAndPassword(
      fb.auth,
      email.trim(),
      password,
    );
    const adminSnap = await get(ref(fb.db, `admins/${cred.user.uid}`));
    if (adminSnap.val() !== true) {
      await signOut(fb.auth);
      return {
        ok: false,
        reason:
          'Signed in, but this account is not in RTDB admins/{uid} (expected true).',
      };
    }
    return {
      ok: true,
      session: {
        kind: 'admin',
        uid: cred.user.uid,
        nickname: 'Admin',
        email: email.trim(),
      },
    };
  } catch (err) {
    // Never log password; map Auth / RTDB codes to safe UI reasons.
    return { ok: false, reason: mapAdminLoginFailure(err) };
  }
}

export async function firebaseRecoveryStub(
  usernameOrEmail: string,
): Promise<RecoveryStubResult> {
  return requestAccountRecoveryStub({ usernameOrEmail });
}

export async function firebaseSignOut(): Promise<void> {
  const fb = getFirebaseOrNull();
  if (!fb) return;
  await signOut(fb.auth);
}
