import { Server } from 'http';
import app from './app';
import { pool } from './config/db';
import { env } from './config/env';
import { initializeDatabase } from './db/schema';

let server: Server | undefined;

const startServer = async (): Promise<void> => {
  await initializeDatabase();

  server = app.listen(env.PORT, () => {
    console.log(`EventHive API server listening on port ${env.PORT}`);
  });
};

const shutdown = (signal: string): void => {
  console.log(`${signal} received. Shutting down gracefully...`);
  if (server) {
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  } else {
    void pool.end().finally(() => process.exit(0));
  }
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

startServer().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
