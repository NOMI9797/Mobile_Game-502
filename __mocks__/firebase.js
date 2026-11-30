// Jest stand-in for the Firebase JS SDK (firebase/app + firebase/database):
// tests never talk to the real database. Each function is a jest.fn so tests
// can check how it was called or make it return something.
const unsubscribe = jest.fn();
module.exports = {
  // firebase/app
  initializeApp: jest.fn(() => ({ name: '[DEFAULT]' })),
  getApps: jest.fn(() => []),
  getApp: jest.fn(() => ({ name: '[DEFAULT]' })),
  // firebase/database
  getDatabase: jest.fn(() => ({ db: true })),
  ref: jest.fn((db, path) => ({ path })),
  push: jest.fn(() => Promise.resolve({ key: 'new-id' })),
  query: jest.fn((r, ...constraints) => ({ ...r, constraints })),
  orderByChild: jest.fn(key => ({ orderByChild: key })),
  limitToLast: jest.fn(n => ({ limitToLast: n })),
  serverTimestamp: jest.fn(() => ({ '.sv': 'timestamp' })),
  onValue: jest.fn(() => unsubscribe),
  __unsubscribe: unsubscribe,
};
