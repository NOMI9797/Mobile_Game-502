/**
 * firebaseConfig.ts
 * Your Firebase project's settings. Get them in the Firebase console:
 *   Project settings → General → Your apps → Web app → "SDK setup and configuration" → Config
 * Leave a value empty and the app still works – it just doesn't save history
 * (the History screen then explains that Firebase isn't set up).
 */
export const firebaseConfig = {
  apiKey: 'AIzaSyAPqsGcpxMfJ4DDNnY_ml9e3wTNp5TOcbs',
  authDomain: 'game502-f17ad.firebaseapp.com',
  // Realtime Database → Data tab → the URL at the top,
  // e.g. https://your-project-default-rtdb.firebaseio.com
  databaseURL: 'https://game502-f17ad-default-rtdb.firebaseio.com',
  projectId: 'game502-f17ad',
  storageBucket: 'game502-f17ad.firebasestorage.app',
  messagingSenderId: '496602788554',
  appId: '1:496602788554:web:4b4f06daa9c3c49f597a33',
};

/** True once the values needed for the Realtime Database are filled in. */
export const isFirebaseConfigured =
  firebaseConfig.apiKey !== '' &&
  firebaseConfig.databaseURL !== '' &&
  firebaseConfig.projectId !== '' &&
  firebaseConfig.appId !== '';
