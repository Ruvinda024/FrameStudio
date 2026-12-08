import http from 'node:http';
import { createApp } from './app.js';
import { checkDatabaseConnection, pool } from './config/db.js';
import { env, validateEnvironment } from './config/env.js';
import { processEmailQueueBatch, runScheduledEmailReminders } from './services/mail.service.js';
import { initSocketIO } from './socket/index.js';

const envCheck = validateEnvironment();
for (const warn of envCheck.warnings) {
  console.warn(`[env] ${warn}`);
}

const app = createApp();
const server = http.createServer(app);
const io = initSocketIO(server);

app.set('io', io);

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`[server] Port ${env.port} is already in use. Stop the conflicting process or set PORT in .env.`);
    process.exit(1);
  }
  console.error('[server] HTTP server error:', error);
  process.exit(1);
});

let shuttingDown = false;
async function gracefulShutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[server] Received ${signal}, draining connections cleanly...`);
  io.close();
  server.close(async () => {
    await pool.end().catch(() => {});
    console.log('[server] Shutdown complete.');
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
}

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('unhandledRejection', (reason) => {
  console.error('[server] Unhandled promise rejection:', reason);
});

async function start() {
  server.listen(env.port, () => {
    console.log(`[server] FrameStudio API listening on ${env.serverUrl}`);
  });

  try {
    await checkDatabaseConnection();
    console.log(`[db] Connected to MySQL (${env.db.database})`);

    if (env.nodeEnv !== 'test') {
      const queueTimer = setInterval(() => {
        processEmailQueueBatch(20, 'server-loop').catch((err) => {
          console.error('[mail-loop] Queue tick error:', err.message);
        });
      }, 60 * 1000);
      queueTimer.unref();

      const reminderTimer = setInterval(() => {
        runScheduledEmailReminders().catch((err) => {
          console.error('[mail-loop] Reminder sweep error:', err.message);
        });
      }, 60 * 60 * 1000);
      reminderTimer.unref();
    }
  } catch (error) {
    console.warn(`[db] MySQL not reachable at startup (${error.code || error.message}). Healthcheck will report 503 until MySQL is started.`);
  }
}

start();
