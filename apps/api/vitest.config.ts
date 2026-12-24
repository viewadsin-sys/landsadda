import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    env: {
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      // The health and auth tests replace database access with stubs or an in-memory repository.
      DATABASE_URL: 'mysql://landsadda:test@localhost:3306/landsadda_test',
      REDIS_URL: '',
      JWT_ACCESS_SECRET: 'test-access-secret-that-is-at-least-32-characters-long',
      JWT_REFRESH_SECRET: 'test-refresh-secret-that-is-at-least-32-characters-long',
      JWT_ACCESS_TTL_SECONDS: '900',
      JWT_REFRESH_TTL_DAYS: '30',
      BCRYPT_ROUNDS: '4',
      OTP_TTL_SECONDS: '600',
      OTP_MAX_ATTEMPTS: '5',
      AUTH_RATE_LIMIT_MAX: '1000',
      ENQUIRY_RATE_LIMIT_MAX: '1000',
    },
  },
});
