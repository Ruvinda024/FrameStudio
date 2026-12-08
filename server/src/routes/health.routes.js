import { Router } from 'express';
import { checkDatabaseConnection } from '../config/db.js';
import { getIntegrationReadinessSummary } from '../config/env.js';

const router = Router();

router.get('/', async (_req, res) => {
  let database = 'connected';
  let statusCode = 200;

  try {
    await checkDatabaseConnection();
  } catch (error) {
    database = `disconnected (${error.code || error.message})`;
    statusCode = 503;
  }

  res.status(statusCode).json({
    success: statusCode === 200,
    service: 'FrameStudio API',
    phase: 10,
    environment: process.env.NODE_ENV || 'development',
    database,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

router.get('/readiness', async (_req, res) => {
  let databaseConnected = true;
  try {
    await checkDatabaseConnection();
  } catch {
    databaseConnected = false;
  }

  const integrations = getIntegrationReadinessSummary();
  const ready = databaseConnected && integrations.jwtReady;

  res.status(ready ? 200 : 503).json({
    success: ready,
    databaseConnected,
    integrations,
    timestamp: new Date().toISOString(),
  });
});

export default router;
