// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier/flat');

module.exports = defineConfig([
  expoConfig,
  prettierConfig,
  {
    ignores: [
      'dist/*',
      '.expo/*',
      'node_modules/*',
      'convex/_generated/*',
      'convex/adminKit/**',
      'scripts/**/*.mjs',
      'frontend-review-part-1/**/*.mjs',
      'apps/landing/**',
    ],
  },
]);
