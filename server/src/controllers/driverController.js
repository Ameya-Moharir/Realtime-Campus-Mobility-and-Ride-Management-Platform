const pool = require('../../config/db');
const { asyncHandler } = require('../middleware/errorHandler');
const logger = require('../utils/logger');

exports.toggleAvailability = asyncHandler(async (req, res) => {
  const { is_online } = req.body;
  const { rows } = await pool.query(
    'UPDATE driver_profiles SET is_online=$1 WHERE user_id=$2 RETURNING *',
    [is_online, req.user.id]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Driver profile not found' });

  logger.info('Driver availability changed', { driver_id: req.user.id, is_online });
  req.app.get('io').to('passengers').emit('driver_availability_changed', {
    driver_id: req.user.id,
    is_online,
  });
  res.json(rows[0]);
});

exports.updateLocation = asyncHandler(async (req, res) => {
  const { lat, lng } = req.body;
  await pool.query(
    'UPDATE driver_profiles SET current_lat=$1, current_lng=$2, location_updated_at=NOW() WHERE user_id=$3',
    [lat, lng, req.user.id]
  );
  req.app.get('io').to(`driver_location_${req.user.id}`).emit('driver_location_update', {
    driver_id: req.user.id, lat, lng,
  });
  res.json({ success: true });
});

exports.getOnlineDrivers = asyncHandler(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT dp.user_id as id, u.name, dp.vehicle_type, dp.vehicle_number,
            dp.avg_rating, dp.current_lat, dp.current_lng, dp.total_rides
     FROM driver_profiles dp
     JOIN users u ON dp.user_id = u.id
     WHERE dp.is_online = true`
  );
  res.json(rows);
});

exports.getDriverDashboard = asyncHandler(async (req, res) => {
  const driverId = req.user.id;
  const [profile, stats, recentRides, ratings] = await Promise.all([
    pool.query('SELECT * FROM driver_profiles WHERE user_id = $1', [driverId]),
    pool.query(
      `SELECT
        COUNT(*) FILTER (WHERE status='completed') as total_completed,
        COUNT(*) FILTER (WHERE status='cancelled') as total_cancelled,
        COUNT(*) FILTER (WHERE status IN ('accepted','in_progress')) as active_rides,
        COUNT(*) FILTER (WHERE status='completed' AND completed_at > NOW()-INTERVAL '7 days') as rides_this_week,
        COUNT(*) FILTER (WHERE status='completed' AND completed_at > NOW()-INTERVAL '30 days') as rides_this_month
       FROM rides WHERE driver_id = $1`,
      [driverId]
    ),
    pool.query(
      `SELECT r.*, u.name as passenger_name, rat.rating
       FROM rides r
       JOIN users u ON r.passenger_id = u.id
       LEFT JOIN ratings rat ON r.id = rat.ride_id
       WHERE r.driver_id = $1 ORDER BY r.created_at DESC LIMIT 10`,
      [driverId]
    ),
    pool.query(
      `SELECT rat.rating, rat.feedback, rat.created_at, u.name as passenger_name
       FROM ratings rat
       JOIN users u ON rat.passenger_id = u.id
       WHERE rat.driver_id = $1 ORDER BY rat.created_at DESC LIMIT 5`,
      [driverId]
    ),
  ]);

  res.json({
    profile: profile.rows[0],
    stats: stats.rows[0],
    recentRides: recentRides.rows,
    recentRatings: ratings.rows,
  });
});
