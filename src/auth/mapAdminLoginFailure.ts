/**
 * Map Firebase Auth / RTDB failures to safe admin UI reasons.
 * Never include passwords. Prefer codes over raw vendor strings that may
 * over-share account existence details.
 */
export function mapAdminLoginFailure(err: unknown): string {
  const code = extractFirebaseCode(err);
  const message = err instanceof Error ? err.message : '';

  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/invalid-login-credentials' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found' ||
    code === 'auth/invalid-email'
  ) {
    return 'Invalid admin credentials.';
  }

  if (code === 'auth/unauthorized-domain') {
    return 'Unauthorized domain: add this host under Firebase Authentication → Settings → Authorized domains.';
  }

  if (code === 'auth/too-many-requests') {
    return 'Too many failed admin login attempts. Try again later.';
  }

  if (code === 'auth/network-request-failed') {
    return 'Network error reaching Firebase Auth. Check connectivity and VITE_FIREBASE_AUTH_DOMAIN.';
  }

  if (code === 'auth/user-disabled') {
    return 'This admin account is disabled in Firebase Authentication.';
  }

  if (
    code === 'PERMISSION_DENIED' ||
    /permission[_ ]denied/i.test(code) ||
    /permission[_ ]denied/i.test(message)
  ) {
    return 'RTDB permission denied reading admins/{uid}. Authenticated users need .read when auth.uid === $uid (see README / database.rules.json).';
  }

  if (code) {
    return `Admin login failed (${code}).`;
  }

  return 'Admin login failed.';
}

function extractFirebaseCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err) {
    const code = (err as { code: unknown }).code;
    if (typeof code === 'string' && code.trim()) return code.trim();
  }
  if (err instanceof Error) {
    const match = err.message.match(/\(([^)]+)\)/);
    if (match?.[1]) return match[1].trim();
  }
  return '';
}
