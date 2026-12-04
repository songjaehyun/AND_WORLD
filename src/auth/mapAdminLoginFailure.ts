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
    return '관리자 자격 증명이 올바르지 않습니다.';
  }

  if (code === 'auth/unauthorized-domain') {
    return '허용되지 않은 도메인입니다. Firebase Authentication → Settings → Authorized domains에 이 호스트를 추가하세요.';
  }

  if (code === 'auth/too-many-requests') {
    return '관리자 로그인 실패가 너무 많습니다. 나중에 다시 시도하세요.';
  }

  if (code === 'auth/network-request-failed') {
    return 'Firebase Auth 네트워크 오류. 연결과 VITE_FIREBASE_AUTH_DOMAIN을 확인하세요.';
  }

  if (code === 'auth/user-disabled') {
    return '이 관리자 계정은 Firebase Authentication에서 비활성화되어 있습니다.';
  }

  if (
    code === 'PERMISSION_DENIED' ||
    /permission[_ ]denied/i.test(code) ||
    /permission[_ ]denied/i.test(message)
  ) {
    return 'admins/{uid} 읽기 RTDB 권한 거부. auth.uid === $uid일 때 .read가 필요합니다 (README / database.rules.json 참고).';
  }

  if (code) {
    return `관리자 로그인 실패 (${code}).`;
  }

  return '관리자 로그인에 실패했습니다.';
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
