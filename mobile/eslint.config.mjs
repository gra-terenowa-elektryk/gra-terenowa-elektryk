import { defineConfig } from 'eslint/config';
import expoConfig from 'eslint-config-expo/flat.js';
export default defineConfig([
  expoConfig,
  {
    ignores: [
      'src/api/generated/**',
      'src/api/model/**',
      'dist/**',
      '.expo/**',
      'test-results/**',
      'playwright-report/**',
    ],
  },
]);
