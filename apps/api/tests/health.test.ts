import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import type { HealthService } from '../src/modules/health/health.types';

function buildHealthService(overrides: Partial<HealthService> = {}): HealthService {
  return {
    getLiveness: () => ({
      status: 'ok',
      service: 'landsadda-api',
      version: '0.1.0',
      environment: 'test',
      timestamp: '2026-01-01T00:00:00.000Z',
      uptimeSeconds: 12,
    }),
    getReadiness: async () => ({
      status: 'ok',
      version: '0.1.0',
      timestamp: '2026-01-01T00:00:00.000Z',
      uptimeSeconds: 12,
      checks: {
        database: { status: 'up', latencyMs: 1.2 },
        redis: { status: 'skipped', latencyMs: null },
      },
    }),
    ...overrides,
  };
}

describe('LANDSADDA API foundation', () => {
  it('returns a liveness envelope with request metadata', async () => {
    const app = createApp({ healthService: buildHealthService() });

    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      success: true,
      data: {
        status: 'ok',
        service: 'landsadda-api',
        version: '0.1.0',
        environment: 'test',
      },
    });
    expect(typeof response.body.meta.requestId).toBe('string');
    expect(response.headers['x-request-id']).toBe(response.body.meta.requestId);
    expect(response.headers['x-powered-by']).toBeUndefined();
  });

  it('echoes a safe incoming request id and replaces an unsafe one', async () => {
    const app = createApp({ healthService: buildHealthService() });

    const accepted = await request(app)
      .get('/api/v1/health')
      .set('X-Request-Id', 'client-trace-123');
    expect(accepted.headers['x-request-id']).toBe('client-trace-123');

    const rejected = await request(app)
      .get('/api/v1/health')
      .set('X-Request-Id', '<script>alert(1)</script>');
    expect(rejected.headers['x-request-id']).not.toContain('<script>');
    expect(rejected.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('serves the same liveness check on the unversioned operations alias', async () => {
    const app = createApp({ healthService: buildHealthService() });

    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.status).toBe('ok');
  });

  it('reports ready when MySQL is up and Redis is not configured', async () => {
    const app = createApp({ healthService: buildHealthService() });

    const response = await request(app).get('/api/v1/health/ready');

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      success: true,
      data: {
        status: 'ok',
        checks: {
          database: { status: 'up', latencyMs: 1.2 },
          redis: { status: 'skipped', latencyMs: null },
        },
      },
    });
  });

  it('returns 503 with dependency details when MySQL is down', async () => {
    const app = createApp({
      healthService: buildHealthService({
        getReadiness: async () => ({
          status: 'not_ready',
          version: '0.1.0',
          timestamp: '2026-01-01T00:00:00.000Z',
          uptimeSeconds: 12,
          checks: {
            database: { status: 'down', latencyMs: 30.5 },
            redis: { status: 'skipped', latencyMs: null },
          },
        }),
      }),
    });

    const response = await request(app).get('/api/v1/health/ready');

    expect(response.status).toBe(503);
    expect(response.body.success).toBe(false);
    expect(response.body.data.status).toBe('not_ready');
    expect(response.body.data.checks.database).toEqual({ status: 'down', latencyMs: 30.5 });
    expect(response.body.meta.requestId).toBeTypeOf('string');
  });

  it('returns 503 when a configured Redis instance is down', async () => {
    const app = createApp({
      healthService: buildHealthService({
        getReadiness: async () => ({
          status: 'not_ready',
          version: '0.1.0',
          timestamp: '2026-01-01T00:00:00.000Z',
          uptimeSeconds: 12,
          checks: {
            database: { status: 'up', latencyMs: 1.2 },
            redis: { status: 'down', latencyMs: 1500 },
          },
        }),
      }),
    });

    const response = await request(app).get('/health/ready');

    expect(response.status).toBe(503);
    expect(response.body.data.checks.redis.status).toBe('down');
  });

  it('returns the standard failure envelope for an unknown route', async () => {
    const app = createApp({ healthService: buildHealthService() });

    const response = await request(app).get('/api/v1/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({
      success: false,
      error: {
        code: 'ROUTE_NOT_FOUND',
        message: 'Route GET /api/v1/does-not-exist was not found.',
      },
    });
    expect(response.body.meta.requestId).toBeTypeOf('string');
  });

  it('returns 400 for malformed JSON without leaking parser internals', async () => {
    const app = createApp({ healthService: buildHealthService() });

    const response = await request(app)
      .post('/api/v1/enquiries')
      .set('Content-Type', 'application/json')
      .send('{"name": "Asha"');

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      success: false,
      error: {
        code: 'INVALID_JSON',
        message: 'The request body is not valid JSON.',
      },
    });
  });

  it('builds the default health service without touching dependencies for liveness', async () => {
    // No healthService override here: this proves the real wiring compiles and
    // runs. Liveness must not call Prisma or Redis.
    const app = createApp();

    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(200);
    expect(response.body.data.service).toBe('landsadda-api');
  });
});

describe('health service', () => {
  it('skips Redis when the checker reports it is not configured', async () => {
    const { createHealthService } = await import('../src/modules/health/health.service');
    const checkDatabase = vi.fn().mockResolvedValue(undefined);
    const checkRedis = vi.fn().mockResolvedValue('skipped');
    const service = createHealthService({ checkDatabase, checkRedis });

    const readiness = await service.getReadiness();

    expect(readiness.status).toBe('ok');
    expect(readiness.checks.database.status).toBe('up');
    expect(readiness.checks.redis).toEqual({ status: 'skipped', latencyMs: null });
    expect(checkDatabase).toHaveBeenCalledOnce();
    expect(checkRedis).toHaveBeenCalledOnce();
  });
});
