const PLACEHOLDER_MARKERS = ['your-', '000000000000', 'replace-me'];

export function envString(key: keyof ImportMetaEnv): string | undefined {
  const value = import.meta.env[key];
  if (typeof value !== 'string' || value.trim() === '') {
    return undefined;
  }
  return value.trim();
}

export function isFirebaseConfigured(): boolean {
  const required = [
    'VITE_FIREBASE_API_KEY',
    'VITE_FIREBASE_AUTH_DOMAIN',
    'VITE_FIREBASE_DATABASE_URL',
    'VITE_FIREBASE_PROJECT_ID',
    'VITE_FIREBASE_APP_ID',
  ] as const;

  return required.every((key) => {
    const value = envString(key);
    if (!value) return false;
    const lower = value.toLowerCase();
    return !PLACEHOLDER_MARKERS.some((marker) => lower.includes(marker));
  });
}

export function roomId(): string {
  return envString('VITE_ROOM_ID') ?? 'lobby';
}