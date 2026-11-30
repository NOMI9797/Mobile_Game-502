module.exports = {
  preset: '@react-native/jest-preset',
  // Tests use a stand-in for Firebase (see __mocks__/firebase.js).
  moduleNameMapper: {
    '^firebase/(app|database)$': '<rootDir>/__mocks__/firebase.js',
  },
};
