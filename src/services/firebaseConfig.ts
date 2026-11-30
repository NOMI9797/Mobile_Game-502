/**
 * firebaseConfig.ts
 * Your Firebase project's settings. Get them in the Firebase console:
 *   Project settings → General → Your apps → Web app → "SDK setup and configuration" → Config
 * Leave a value empty and the app still works – it just doesn't save history
 * (the History screen then explains that Firebase isn't set up).
 */
export const firebaseConfig = {
  apiKey: '',
  authDomain: '',
  // Realtime Database → Data tab → the URL at the top,
  // e.g. https://your-project-default-rtdb.firebaseio.com
  databaseURL: '',
  projectId: '',
  storageBucket: '',
  messagingSenderId: '',
  appId: '',
};

/** True once the values needed for the Realtime Database are filled in. */
export const isFirebaseConfigured =
  firebaseConfig.apiKey !== '' &&
  firebaseConfig.databaseURL !== '' &&
  firebaseConfig.projectId !== '' &&
  firebaseConfig.appId !== '';
