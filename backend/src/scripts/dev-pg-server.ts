import path from 'path';
import fs from 'fs';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';

async function main() {
  const dataDir = path.resolve(process.cwd(), '.pgdata');
  fs.mkdirSync(dataDir, { recursive: true });

  const db = new PGlite(dataDir);
  await db.waitReady;

  const server = new PGLiteSocketServer({
    db,
    port: 5432,
    host: '127.0.0.1',
  });

  server.addEventListener('error', (event: Event) => {
    const detail = (event as CustomEvent).detail;
    if (detail?.code !== 'ECONNRESET') {
      console.warn('[PGlite] Socket warning:', detail?.message || detail);
    }
  });

  process.on('uncaughtException', (err: any) => {
    if (err?.code === 'ECONNRESET') return;
    console.error('[PGlite] Uncaught exception:', err);
  });

  process.on('unhandledRejection', (reason: any) => {
    if (reason?.code === 'ECONNRESET') return;
    console.error('[PGlite] Unhandled rejection:', reason);
  });

  await server.start();
  console.log(`[PGlite] PostgreSQL-compatible server listening on 127.0.0.1:5432 (data: ${dataDir})`);

  const shutdown = async () => {
    console.log('\n[PGlite] Shutting down...');
    await server.stop();
    await db.close();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('[PGlite] Failed to start:', err);
  process.exit(1);
});
