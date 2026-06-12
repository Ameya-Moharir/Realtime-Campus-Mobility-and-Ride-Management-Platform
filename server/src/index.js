require('dotenv').config();
const http = require('http');
const { Server } = require('socket.io');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');

const logger = require('./utils/logger');
const pool = require('../config/db');
const routes = require('./routes');
const socketHandler = require('./socket');
const { errorHandler } = require('./middleware/errorHandler');
const { apiLimiter } = require('./middleware/rateLimiter');

// ─── App & HTTP server ────────────────────────────────────────────────────────
const app = express();
const server = http.createServer(app);

// ─── Security middleware ──────────────────────────────────────────────────────
app.use(helmet({
  crossOriginEmbedderPolicy: false, // needed for Leaflet map tiles
}));
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true,
}));
app.set('trust proxy', 1); // trust X-Forwarded-For from nginx/load balancer

// ─── Request processing ───────────────────────────────────────────────────────
app.use(express.json({ limit: '10kb' })); // reject oversized payloads
app.use(express.urlencoded({ extended: false }));
app.use(logger.httpMiddleware);
app.use('/api', apiLimiter);

// ─── Socket.IO ────────────────────────────────────────────────────────────────
/**
 * SCALABILITY NOTE:
 * In a multi-instance deployment (e.g. 3 Node pods behind a load balancer),
 * Socket.IO events emitted from instance A would NOT reach clients connected
 * to instance B/C. The fix is a Redis adapter:
 *
 *   const { createAdapter } = require('@socket.io/redis-adapter');
 *   const { createClient } = require('redis');
 *   const pubClient = createClient({ url: process.env.REDIS_URL });
 *   const subClient = pubClient.duplicate();
 *   await Promise.all([pubClient.connect(), subClient.connect()]);
 *   io.adapter(createAdapter(pubClient, subClient));
 *
 * This makes all instances share the same pub/sub channel, enabling horizontal
 * scaling without changing any application logic.
 */
const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    methods: ['GET', 'POST'],
    credentials: true,
  },
  pingTimeout: 20_000,
  pingInterval: 10_000,
  transports: ['websocket', 'polling'],
});

app.set('io', io);
socketHandler(io);

// ─── API routes ───────────────────────────────────────────────────────────────
app.use('/api/v1', routes);
// Backwards-compatible alias
app.use('/api', routes);

// ─── Health check ─────────────────────────────────────────────────────────────
app.get('/health', async (req, res) => {
  try {
    const db = await pool.healthCheck();
    res.json({
      status: 'ok',
      version: process.env.npm_package_version || '1.0.0',
      environment: process.env.NODE_ENV,
      timestamp: new Date().toISOString(),
      uptime_s: Math.floor(process.uptime()),
      database: db,
    });
  } catch (err) {
    logger.error('Health check failed', { error: err.message });
    res.status(503).json({ status: 'degraded', error: 'Database unreachable' });
  }
});

// ─── 404 handler ─────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.originalUrl} not found` });
});

// ─── Centralized error handler (must be last) ─────────────────────────────────
app.use(errorHandler);

// ─── Graceful shutdown ────────────────────────────────────────────────────────
/**
 * On SIGTERM (sent by Docker/Kubernetes on scale-down):
 *   1. Stop accepting new HTTP connections
 *   2. Wait for in-flight requests to complete (30s timeout)
 *   3. Close DB pool (flushes pending queries)
 *   4. Exit cleanly — no zombie processes, no dropped transactions
 */
const gracefulShutdown = (signal) => {
  logger.info(`${signal} received — starting graceful shutdown`);
  server.close(async () => {
    logger.info('HTTP server closed');
    try {
      await pool.end();
      logger.info('Database pool closed');
    } catch (err) {
      logger.error('Error closing DB pool', { error: err.message });
    }
    process.exit(0);
  });

  // Force-kill after 30s if shutdown hangs
  setTimeout(() => {
    logger.error('Forced shutdown after 30s timeout');
    process.exit(1);
  }, 30_000);
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Log unhandled errors — never silently swallow
process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled promise rejection', { reason: String(reason) });
});
process.on('uncaughtException', (err) => {
  logger.error('Uncaught exception', { error: err.message, stack: err.stack });
  process.exit(1); // state is now undefined — crash and let process manager restart
});

// ─── Start ────────────────────────────────────────────────────────────────────
const PORT = parseInt(process.env.PORT, 10) || 5000;
server.listen(PORT, () => {
  logger.info(`🚀 RideX server started`, {
    port: PORT,
    env: process.env.NODE_ENV,
    pid: process.pid,
  });
});
