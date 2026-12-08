import { checkDatabaseConnection, pool } from '../config/db.js';
import { getQueueDriverName, processEmailQueueBatch, runScheduledEmailReminders } from '../services/mail.service.js';

const POLL_MS = Number(process.env.EMAIL_WORKER_POLL_MS) || 15000;
const REMINDER_EVERY_TICKS = 40; // ~10 mins at 15s poll

async function runWorker() {
  await checkDatabaseConnection();
  console.log(`[email-worker] Started (driver=${getQueueDriverName()}, poll=${POLL_MS}ms)`);

  let ticks = 0;
  let running = true;

  const stop = async () => {
    if (!running) return;
    running = false;
    console.log('[email-worker] Shutting down...');
    await pool.end();
    process.exit(0);
  };

  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);

  while (running) {
    try {
      const batch = await processEmailQueueBatch(25, 'standalone-email-worker');
      if (batch.processed > 0) {
        console.log(`[email-worker] Processed ${batch.processed} queued email job(s).`);
      }

      if (ticks % REMINDER_EVERY_TICKS === 0) {
        const rem = await runScheduledEmailReminders();
        const totalRem = rem.bookingReminders + rem.balanceReminders + rem.galleryExpiring + rem.galleryExpired;
        if (totalRem > 0) {
          console.log('[email-worker] Scheduled reminders queued:', rem);
        }
      }
      ticks += 1;
    } catch (err) {
      console.error('[email-worker] Cycle error:', err.message);
    }

    await new Promise((r) => setTimeout(r, POLL_MS));
  }
}

runWorker().catch((err) => {
  console.error('[email-worker] Fatal startup error:', err);
  process.exit(1);
});
