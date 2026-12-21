import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    env: {
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      // The health unit tests replace these dependencies with stubs.
      DATABASE_URL: 'mysql://landsadda:test@localhost:3306/landsadda_test',
      REDIS_URL: '',
    },
  },
});
