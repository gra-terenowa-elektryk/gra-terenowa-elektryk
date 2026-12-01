import { defineConfig } from 'orval';

export default defineConfig({
  graMobileTeams: {
    input: {
      target: '../admin/openapi.json',
      filters: {
        tags: ['teams'],
      },
    },
    output: {
      mode: 'split',
      target: './src/api/generated/teams.ts',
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