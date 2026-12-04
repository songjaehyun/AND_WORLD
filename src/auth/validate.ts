const USERNAME_RE = /^[a-zA-Z0-9_]{3,20}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function validateSignup(input: {
  username: string;
  password: string;
  nickname: string;
  email: string;
}): string | null {
  const username = input.username.trim();
  if (!USERNAME_RE.test(username)) {
    return '아이디: 3–20자의 영문, 숫자, 밑줄만 가능합니다.';
  }
  if (input.password.length < 6) {
    return '비밀번호는 6자 이상이어야 합니다.';
  }
  if (input.password.length > 72) {
    return '비밀번호가 너무 깁니다.';
  }
  const nick = input.nickname.trim();
  if (nick.length < 1 || nick.length > 24) {
    return '닉네임은 1–24자여야 합니다.';
  }
  if (!EMAIL_RE.test(input.email.trim())) {
    return '올바른 이메일을 입력하세요 (나중에 찾기에 사용).';
  }
  return null;
}

export function validateLogin(input: {
  username: string;
  password: string;
}): string | null {
  if (!input.username.trim()) return '아이디를 입력하세요.';
  if (!input.password) return '비밀번호를 입력하세요.';
  return null;
}
