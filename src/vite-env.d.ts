/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_FIREBASE_API_KEY: string;
  readonly VITE_FIREBASE_AUTH_DOMAIN: string;
  readonly VITE_FIREBASE_DATABASE_URL: string;
  readonly VITE_FIREBASE_PROJECT_ID: string;
  readonly VITE_FIREBASE_STORAGE_BUCKET: string;
  readonly VITE_FIREBASE_MESSAGING_SENDER_ID: string;
  readonly VITE_FIREBASE_APP_ID: string;
  readonly VITE_ROOM_ID?: string;
  readonly VITE_ADMIN_USERNAME?: string;
  readonly VITE_ADMIN_EMAIL?: string;
  readonly VITE_ADMIN_PASSWORD?: string;
  readonly VITE_MOCK_ADMIN_EMAIL?: string;
  readonly VITE_MOCK_ADMIN_PASSWORD?: string;
  /** AdMob app id (public). Fallback used if unset. */
  readonly VITE_ADMOB_APP_ID?: string;
  /** AdMob rewarded unit (public; used for WebView hosts). */
  readonly VITE_ADMOB_REWARDED_AD_UNIT_ID?: string;
  /** AdSense client / site tag (ca-pub-…). */
  readonly VITE_ADSENSE_CLIENT?: string;
  /** Force local stub earn flow (`true` / `1` / `yes`). */
  readonly VITE_ADS_FORCE_STUB?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
