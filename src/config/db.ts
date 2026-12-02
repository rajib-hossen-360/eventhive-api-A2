import { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';
import { env } from './env';

const isLocalDatabase =
  env.DATABASE_URL.includes('localhost') || env.DATABASE_URL.includes('127.0.0.1');

const requiresSsl =
  env.DATABASE_URL.includes('sslmode=require') ||
  env.DATABASE_URL.includes('neon.tech') ||
  env.DATABASE_URL.includes('supabase.co') ||
  env.DATABASE_URL.includes('aivencloud.com') ||
  (!isLocalDatabase && env.NODE_ENV === 'production');

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  ssl: requiresSsl ? { rejectUnauthorized: false } : undefined,
});

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err);
});

/**
 * Execute a parameterized SQL query against the connection pool.
 */
export const query = <T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = []
): Promise<QueryResult<T>> => {
  return pool.query<T>(text, params);
};

/**
 * Execute a callback inside an atomic PostgreSQL transaction.
 */
export const withTransaction = async <T>(
  callback: (client: PoolClient) => Promise<T>
): Promise<T> => {
  const client = await pool.connect();
  let transactionStarted = false;
  try {
    await client.query('BEGIN');
    transactionStarted = true;
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    if (transactionStarted) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        if (process.env.NODE_ENV !== 'test') {
          console.error(
            'Failed to rollback PostgreSQL transaction:',
            rollbackError instanceof Error ? rollbackError.message : 'Unknown error'
          );
        }
      }
    }
    throw error;
  } finally {
    client.release();
  }
};
