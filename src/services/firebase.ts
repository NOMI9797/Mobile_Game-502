/**
 * firebase.ts
 * Starts Firebase once and hands out the Realtime Database.
 * Uses the official Firebase JavaScript SDK – plain JavaScript, so no native
 * code / pod install is needed.
 */
import { FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import { Database, getDatabase } from 'firebase/database';
import { firebaseConfig, isFirebaseConfigured } from './firebaseConfig';

let db: Database | null = null;

/** The Realtime Database, or null if Firebase isn't configured yet. */
export function getDb(): Database | null {
  if (!isFirebaseConfigured) return null;
  if (!db) {
    const app: FirebaseApp = getApps().length
      ? getApp()
      : initializeApp(firebaseConfig);
    db = getDatabase(app);
  }
  return db;
}
