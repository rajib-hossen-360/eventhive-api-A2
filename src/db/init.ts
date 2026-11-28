import { pool } from '../config/db';
import { initializeDatabase } from './schema';

const run = async (): Promise<void> => {
  try {
    await initializeDatabase();
    console.log('Database tables initialized successfully.');
  } finally {
    await pool.end();
  }
};

run().catch((error) => {
  console.error('Failed to initialize database:', error);
  process.exit(1);
});
