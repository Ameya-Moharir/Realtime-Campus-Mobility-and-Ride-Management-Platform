const pool = require('../../config/db');
const { asyncHandler } = require('../middleware/errorHandler');

exports.getAnalytics = asyncHandler(async (req, res) => {
  const [overview, hourlyDemand, popularPickups, popularDestinations, dailyRides, statusBreakdown] = await Promise.all([
    pool.query(`
      SELECT
        COUNT(*) as total_rides,
        COUNT(*) FILTER (WHERE status='completed') as completed_rides,
        COUNT(*) FILTER (WHERE status='cancelled') as cancelled_rides,
        COUNT(*) FILTER (WHERE status IN ('requested','accepted','in_progress')) as active_rides,
        COUNT(DISTINCT passenger_id) as unique_passengers,
        COUNT(DISTINCT driver_id) FILTER (WHERE driver_id IS NOT NULL) as unique_drivers,
        ROUND(AVG(CASE WHEN status='completed' AND started_at IS NOT NULL AND completed_at IS NOT NULL
          THEN EXTRACT(EPOCH FROM (completed_at - started_at))/60 END)::NUMERIC, 1) as avg_ride_duration_min
      FROM rides
    `),
    pool.query(`
      SELECT EXTRACT(HOUR FROM requested_at) as hour, COUNT(*) as ride_count
      FROM rides WHERE requested_at > NOW()-INTERVAL '7 days'
      GROUP BY hour ORDER BY hour
    `),
    pool.query(`
      SELECT pickup_location, COUNT(*) as count
      FROM rides GROUP BY pickup_location ORDER BY count DESC LIMIT 8
    `),
    pool.query(`
      SELECT destination, COUNT(*) as count
      FROM rides GROUP BY destination ORDER BY count DESC LIMIT 8
    `),
    pool.query(`
      SELECT DATE(requested_at) as date,
        COUNT(*) as ride_count,
        COUNT(*) FILTER (WHERE status='completed') as completed_count
      FROM rides WHERE requested_at > NOW()-INTERVAL '14 days'
      GROUP BY DATE(requested_at) ORDER BY date
    `),
    pool.query(`SELECT status, COUNT(*) as count FROM rides GROUP BY status`),
  ]);

  res.json({
    overview: overview.rows[0],
    hourlyDemand: hourlyDemand.rows,
    popularPickups: popularPickups.rows,
    popularDestinations: popularDestinations.rows,
    dailyRides: dailyRides.rows,
    statusBreakdown: statusBreakdown.rows,
  });
});

exports.getDriverAnalytics = asyncHandler(async (req, res) => {
  const driverId = req.user.id;
  const [hourlyPerformance, weeklyRides] = await Promise.all([
    pool.query(`
      SELECT EXTRACT(HOUR FROM requested_at) as hour, COUNT(*) as count
      FROM rides WHERE driver_id=$1 AND status='completed' AND requested_at > NOW()-INTERVAL '30 days'
      GROUP BY hour ORDER BY hour
    `, [driverId]),
    pool.query(`
      SELECT DATE(requested_at) as date, COUNT(*) as count
      FROM rides WHERE driver_id=$1 AND status='completed' AND requested_at > NOW()-INTERVAL '7 days'
      GROUP BY DATE(requested_at) ORDER BY date
    `, [driverId]),
  ]);
  res.json({ hourlyPerformance: hourlyPerformance.rows, weeklyRides: weeklyRides.rows });
});

exports.getForecastData = asyncHandler(async (req, res) => {
  const [hourlyByDow, dailyLast60] = await Promise.all([
    pool.query(`
      SELECT EXTRACT(DOW FROM requested_at) as dow, EXTRACT(HOUR FROM requested_at) as hour, COUNT(*) as count
      FROM rides WHERE requested_at > NOW()-INTERVAL '30 days'
      GROUP BY dow, hour ORDER BY dow, hour
    `),
    pool.query(`
      SELECT DATE(requested_at) as date, COUNT(*) as count
      FROM rides WHERE requested_at > NOW()-INTERVAL '60 days'
      GROUP BY DATE(requested_at) ORDER BY date
    `),
  ]);
  res.json({ hourlyByDow: hourlyByDow.rows, dailySeries: dailyLast60.rows });
});
