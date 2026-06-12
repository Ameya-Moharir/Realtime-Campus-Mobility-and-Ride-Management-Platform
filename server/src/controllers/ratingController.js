const pool = require('../../config/db');
const { asyncHandler } = require('../middleware/errorHandler');
const logger = require('../utils/logger');

exports.submitRating = asyncHandler(async (req, res) => {
  const { rating, feedback } = req.body;
  const { id: rideId } = req.params;

  const { rows } = await pool.query('SELECT * FROM rides WHERE id = $1', [rideId]);
  const ride = rows[0];
  if (!ride) return res.status(404).json({ error: 'Ride not found' });
  if (ride.status !== 'completed') return res.status(400).json({ error: 'Can only rate completed rides' });
  if (ride.passenger_id !== req.user.id) return res.status(403).json({ error: 'Not authorized' });

  const existing = await pool.query('SELECT id FROM ratings WHERE ride_id = $1', [rideId]);
  if (existing.rows[0]) return res.status(409).json({ error: 'Ride already rated' });

  await pool.query(
    'INSERT INTO ratings (ride_id, passenger_id, driver_id, rating, feedback) VALUES ($1,$2,$3,$4,$5)',
    [rideId, ride.passenger_id, ride.driver_id, rating, feedback]
  );

  // Recalculate driver average from all ratings (not a running average — avoids drift)
  const avg = await pool.query(
    'SELECT AVG(rating)::DECIMAL(3,2) as avg FROM ratings WHERE driver_id = $1',
    [ride.driver_id]
  );
  await pool.query(
    'UPDATE driver_profiles SET avg_rating = $1 WHERE user_id = $2',
    [avg.rows[0].avg, ride.driver_id]
  );

  logger.info('Rating submitted', { ride_id: rideId, rating, driver_id: ride.driver_id });
  res.status(201).json({ success: true });
});
