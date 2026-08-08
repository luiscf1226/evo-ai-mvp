module.exports = {
  preset: 'jest-expo',
  clearMocks: true,
  collectCoverageFrom: [
    'app/**/*.{ts,tsx}',
    'lib/**/*.{ts,tsx}',
    'components/**/*.{ts,tsx}',
    'convex/**/*.{ts,tsx}',
    '!**/index.ts',
    '!convex/_generated/**',
    '!convex/schema.ts',
    '!convex/validators.ts',
    '!convex/auth.config.ts',
  ],
  coverageDirectory: 'coverage',
  coverageThreshold: {
    global: {
      branches: 70,
      functions: 80,
      lines: 85,
      statements: 80,
    },
  },
  moduleNameMapper: {
    '^@convex-dev/auth/server$': '<rootDir>/node_modules/@convex-dev/auth/dist/server/index.js',
    '^@convex-dev/auth/providers/(.*)$':
      '<rootDir>/node_modules/@convex-dev/auth/dist/providers/$1.js',
    '^@/(.*)$': '<rootDir>/$1',
  },
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  testPathIgnorePatterns: ['/node_modules/', '/convex/_generated/'],
  transformIgnorePatterns: [
    '/node_modules/(?!(.pnpm|react-native|@react-native|@react-native-community|expo|@expo|@expo-google-fonts|react-navigation|@react-navigation|@sentry/react-native|native-base|standard-navigation|convex-test|@convex-dev/auth|@auth/core|@oslojs|jose|oauth4webapi|lucia))',
    '/node_modules/react-native-reanimated/plugin/',
    '/node_modules/@react-native/babel-preset/',
  ],
};
