export default {
  env: {
    node: true,
    browser: true,
    es2021: true,
  },
  extends: [
    'eslint:recommended',
    'prettier',
  ],
  parserOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
  },
  rules: {
    'no-console': process.env.NODE_ENV === 'production' ? 'warn' : 'off',
    'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    'prefer-const': 'error',
    'no-var': 'error',
    complexity: ['warn', 10],
    'max-depth': ['warn', 3],
    'max-params': ['warn', 4],
  },
  ignorePatterns: [
    'node_modules',
    'dist',
    '.vite',
    'coverage',
  ],
};
