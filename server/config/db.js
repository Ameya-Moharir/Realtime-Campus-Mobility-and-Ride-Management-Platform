const { Pool } = require('pg');
const logger = require('../src/utils/logger');

/**
 * PostgreSQL connection pool — shared across the entire application.
 *
 * Sizing rationale:
 *   max: 20  — A single Node process handles I/O async; 20 concurrent DB ops
 *              is plenty for a single instance. Scale horizontally before increasing.
 *   idleTimeoutMillis: 30s — Release idle connections back to the OS promptly.
 *   connectionTimeoutMillis: 5s — Fail fast; don't let requests queue indefinitely.
 *   statement_timeout: 10s — Prevent runaway queries from blocking the pool.
 */
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 20,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
  ssl: false,
  application_name: 'ridex-server',
});

pool.on('connect', (client) => {
  // Set per-connection defaults
  client.query("SET statement_timeout = '10s'");
  client.query("SET lock_timeout = '5s'");
});

pool.on('error', (err) => {
  logger.error('Unexpected PostgreSQL pool error', { error: err.message });
});

// Health check — tests liveness of DB connection
pool.healthCheck = async () => {
  const client = await pool.connect();
  try {
    await client.query('SELECT 1');
    return { status: 'ok', pool: { total: pool.totalCount, idle: pool.idleCount, waiting: pool.waitingCount } };
  } finally {
    client.release();
  }
};

module.exports = pool;
