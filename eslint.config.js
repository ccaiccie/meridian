'use strict';
const js = require('@eslint/js');
const globals = require('globals');
const reactHooks = require('eslint-plugin-react-hooks');

// Backend, scripts and tests (CommonJS / Node). The React apps have their own, smaller rule set.
module.exports = [
  // React apps: only mistakes that are invisible to the build and to unit tests but crash the page at runtime:
  // conditional hooks (a real /tv navigation crash) and missing imports (a real Bulk Add crash), plus leftovers.
  {
    files: ['apps/**/*.{js,jsx}'],
    plugins: { 'react-hooks': reactHooks },
    languageOptions: { ecmaVersion: 2023, sourceType: 'module', parserOptions: { ecmaFeatures: { jsx: true } }, globals: { ...globals.browser } },
    rules: { 'react-hooks/rules-of-hooks': 'error', 'no-undef': 'error', 'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none' }] },
  },
  { ignores: ['node_modules/**', 'apps/*/dist/**', 'data/**', 'docs/**', 'examples/**'] },
  { ...js.configs.recommended, ignores: ['apps/**'] },
  {
    files: ['**/*.js'],
    ignores: ['apps/**'],
    languageOptions: { ecmaVersion: 2023, sourceType: 'commonjs', globals: { ...globals.node } },
    rules: {
      'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none', varsIgnorePattern: '^_' }],
      'no-empty': ['error', { allowEmptyCatch: true }],
      'no-constant-condition': ['error', { checkLoops: false }],
      'no-useless-escape': 'warn',
    },
  },
  { files: ['tests/ui/**/*.mjs', 'tests/ui/**/*.js'], languageOptions: { globals: { ...globals.node, ...globals.browser } } },
];
