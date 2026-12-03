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
    return 'Username: 3–20 letters, numbers, or underscore.';
  }
  if (input.password.length < 6) {
    return 'Password must be at least 6 characters.';
  }
  if (input.password.length > 72) {
    return 'Password is too long.';
  }
  const nick = input.nickname.trim();
  if (nick.length < 1 || nick.length > 24) {
    return 'Nickname must be 1–24 characters.';
  }
  if (!EMAIL_RE.test(input.email.trim())) {
    return 'Enter a valid email (stored for later recovery).';
  }
  return null;
}

export function validateLogin(input: {
  username: string;
  password: string;
}): string | null {
  if (!input.username.trim()) return 'Enter your username.';
  if (!input.password) return 'Enter your password.';
  return null;
}
