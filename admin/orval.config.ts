import { defineConfig } from 'orval';

export default defineConfig({
  graAdmin: {
    input: './openapi.json',
    output: {
      mode: 'split',
      target: './src/api/generated/endpoints.ts',
      schemas: './src/api/model',
      client: 'fetch',
      clean: true,
      override: {
        mutator: {
          path: './src/api/orvalMutator.ts',
          name: 'customInstance',
        },
      },
    },
  },
});