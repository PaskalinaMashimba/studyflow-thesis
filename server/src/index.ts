import { createApp } from './app.js';
import { env } from './config/env.js';
import { runMigrations } from './db/migrate.js';
import { pool } from './db/pool.js';

async function start() {
  await runMigrations();
  const app = createApp();

  const server = app.listen(env.PORT, () => {
    console.log(`[StudyFlow API] Listening on http://localhost:${env.PORT}`);
    console.log(
      `[StudyFlow API] AI engine: ${
        env.GEMINI_API_KEY ? `Gemini API (${env.GEMINI_MODEL})` : 'Local Academic NLP Fallback (set GEMINI_API_KEY for Gemini)'
      }`
    );
  });

  const shutdown = async () => {
    console.log('\n[StudyFlow API] Shutting down gracefully...');
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('[StudyFlow API] Fatal startup error:', err);
  process.exit(1);
});
