import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { getDatabase, type Database } from 'firebase/database';
import { envString, isFirebaseConfigured } from './env';

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Database | null = null;

export function getFirebaseOrNull(): {
  app: FirebaseApp;
  auth: Auth;
  db: Database;
} | null {
  if (!isFirebaseConfigured()) {
    return null;
  }
  if (!app) {
    app = initializeApp({
      apiKey: envString('VITE_FIREBASE_API_KEY'),
      authDomain: envString('VITE_FIREBASE_AUTH_DOMAIN'),
      databaseURL: envString('VITE_FIREBASE_DATABASE_URL'),
      projectId: envString('VITE_FIREBASE_PROJECT_ID'),
      storageBucket: envString('VITE_FIREBASE_STORAGE_BUCKET'),
      messagingSenderId: envString('VITE_FIREBASE_MESSAGING_SENDER_ID'),
      appId: envString('VITE_FIREBASE_APP_ID'),
    });
    auth = getAuth(app);
    db = getDatabase(app);
  }
  return { app, auth: auth!, db: db! };
}