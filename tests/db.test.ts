import { PoolClient } from 'pg';
import { beforeAll, describe, expect, it, vi } from 'vitest';

process.env.NODE_ENV = 'test';
process.env.PORT = '5000';
process.env.DATABASE_URL = 'postgresql://postgres:postgres@localhost:5432/eventhive_test';
process.env.JWT_SECRET = 'test_jwt_secret_for_eventhive_unit_tests';
process.env.JWT_EXPIRES_IN = '1d';

let pool: typeof import('../src/config/db').pool;
let withTransaction: typeof import('../src/config/db').withTransaction;

beforeAll(async () => {
  const dbModule = await import('../src/config/db');
  pool = dbModule.pool;
  withTransaction = dbModule.withTransaction;
});

describe('withTransaction', () => {
  it('commits and releases client on success', async () => {
    const queryMock = vi.fn().mockResolvedValue({ rows: [] });
    const releaseMock = vi.fn();
    const connectSpy = vi.spyOn(pool, 'connect').mockResolvedValueOnce({
      query: queryMock,
      release: releaseMock,
    } as unknown as PoolClient);

    const result = await withTransaction(async (client) => {
      await client.query('SELECT 1');
      return 'ok';
    });

    expect(result).toBe('ok');
    expect(queryMock.mock.calls.map((c) => c[0])).toEqual([
      'BEGIN',
      'SELECT 1',
      'COMMIT',
    ]);
    expect(releaseMock).toHaveBeenCalledTimes(1);
    connectSpy.mockRestore();
  });

  it('rolls back, rethrows original error, and releases client on failure', async () => {
    const originalError = new Error('Constraint failure');
    const queryMock = vi.fn().mockResolvedValue({ rows: [] });
    const releaseMock = vi.fn();
    const connectSpy = vi.spyOn(pool, 'connect').mockResolvedValueOnce({
      query: queryMock,
      release: releaseMock,
    } as unknown as PoolClient);

    await expect(
      withTransaction(async () => {
        throw originalError;
      })
    ).rejects.toBe(originalError);

    expect(queryMock.mock.calls.map((c) => c[0])).toEqual(['BEGIN', 'ROLLBACK']);
    expect(releaseMock).toHaveBeenCalledTimes(1);
    connectSpy.mockRestore();
  });

  it('preserves original error when ROLLBACK also fails and still releases client', async () => {
    const originalError = new Error('Primary query error');
    const rollbackError = new Error('Connection terminated unexpectedly');
    const queryMock = vi.fn(async (sql: string) => {
      if (sql === 'ROLLBACK') {
        throw rollbackError;
      }
      return { rows: [] };
    });
    const releaseMock = vi.fn();
    const connectSpy = vi.spyOn(pool, 'connect').mockResolvedValueOnce({
      query: queryMock,
      release: releaseMock,
    } as unknown as PoolClient);

    await expect(
      withTransaction(async () => {
        throw originalError;
      })
    ).rejects.toBe(originalError);

    expect(queryMock.mock.calls.map((c) => c[0])).toEqual(['BEGIN', 'ROLLBACK']);
    expect(releaseMock).toHaveBeenCalledTimes(1);
    connectSpy.mockRestore();
  });

  it('skips ROLLBACK and rethrows original error if BEGIN fails', async () => {
    const beginError = new Error('Failed to start transaction');
    const queryMock = vi.fn(async (sql: string) => {
      if (sql === 'BEGIN') {
        throw beginError;
      }
      return { rows: [] };
    });
    const releaseMock = vi.fn();
    const connectSpy = vi.spyOn(pool, 'connect').mockResolvedValueOnce({
      query: queryMock,
      release: releaseMock,
    } as unknown as PoolClient);

    await expect(withTransaction(async () => 'never')).rejects.toBe(beginError);

    expect(queryMock.mock.calls.map((c) => c[0])).toEqual(['BEGIN']);
    expect(releaseMock).toHaveBeenCalledTimes(1);
    connectSpy.mockRestore();
  });
});
