const pool = require('../../config/db');
const { asyncHandler } = require('../middleware/errorHandler');
const logger = require('../utils/logger');

exports.requestRide = asyncHandler(async (req, res) => {
  const { pickup_location, pickup_lat, pickup_lng, destination, destination_lat, destination_lng } = req.body;

  const active = await pool.query(
    "SELECT id FROM rides WHERE passenger_id=$1 AND status IN ('requested','accepted','in_progress')",
    [req.user.id]
  );
  if (active.rows[0]) return res.status(409).json({ error: 'You already have an active ride' });

  const { rows } = await pool.query(
    `INSERT INTO rides (passenger_id, pickup_location, pickup_lat, pickup_lng, destination, destination_lat, destination_lng)
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
    [req.user.id, pickup_location, pickup_lat, pickup_lng, destination, destination_lat, destination_lng]
  );
  const ride = rows[0];

  await pool.query(
    'INSERT INTO ride_status_history (ride_id, status, changed_by) VALUES ($1,$2,$3)',
    [ride.id, 'requested', req.user.id]
  );

  logger.info('Ride requested', { ride_id: ride.id, passenger_id: req.user.id });
  req.app.get('io').to('drivers').emit('new_ride_request', { ...ride, passenger_name: req.user.name });
  res.status(201).json(ride);
});

exports.acceptRide = asyncHandler(async (req, res) => {
  // Serializable transaction prevents race condition where two drivers
  // simultaneously read status='requested', both pass the check, and both accept.
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // SELECT FOR UPDATE acquires a row-level lock.
    // Any concurrent transaction trying to lock the same row blocks here until we COMMIT/ROLLBACK.
    const { rows } = await client.query(
      "SELECT * FROM rides WHERE id=$1 AND status='requested' FOR UPDATE",
      [req.params.id]
    );
    if (!rows[0]) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Ride is no longer available' });
    }

    // Check driver has no active ride
    const driverActive = await client.query(
      "SELECT id FROM rides WHERE driver_id=$1 AND status IN ('accepted','in_progress') FOR UPDATE SKIP LOCKED",
      [req.user.id]
    );
    if (driverActive.rows[0]) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Complete your current ride first' });
    }

    const { rows: updated } = await client.query(
      "UPDATE rides SET status='accepted', driver_id=$1, accepted_at=NOW() WHERE id=$2 RETURNING *",
      [req.user.id, req.params.id]
    );
    await client.query(
      'INSERT INTO ride_status_history (ride_id, status, changed_by) VALUES ($1,$2,$3)',
      [req.params.id, 'accepted', req.user.id]
    );
    await client.query('COMMIT');

    const ride = updated[0];
    const driverInfo = await pool.query(
      `SELECT u.name as driver_name, u.phone as driver_phone,
              dp.vehicle_number, dp.vehicle_type, dp.avg_rating as driver_avg_rating
       FROM users u JOIN driver_profiles dp ON u.id=dp.user_id WHERE u.id=$1`,
      [req.user.id]
    );
    const enriched = { ...ride, ...driverInfo.rows[0] };

    logger.info('Ride accepted', { ride_id: ride.id, driver_id: req.user.id });
    const io = req.app.get('io');
    io.to(`ride_${ride.id}`).emit('ride_updated', enriched);
    io.to(`user_${ride.passenger_id}`).emit('ride_updated', enriched);
    io.to('drivers').emit('ride_taken', { ride_id: ride.id });
    res.json(enriched);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
});

exports.rejectRide = asyncHandler(async (req, res) => {
  const { rows } = await pool.query("SELECT id FROM rides WHERE id=$1 AND status='requested'", [req.params.id]);
  if (!rows[0]) return res.status(404).json({ error: 'Ride not available' });
  // Rejection is local to this driver — ride stays open for others
  req.app.get('io').to(`user_${req.user.id}`).emit('ride_rejected_by_you', { ride_id: req.params.id });
  res.json({ success: true });
});

exports.updateRideStatus = asyncHandler(async (req, res) => {
  const { status, cancellation_reason } = req.body;
  const validTransitions = {
    requested: ['cancelled'],
    accepted: ['in_progress', 'cancelled'],
    in_progress: ['completed', 'cancelled'],
  };

  const { rows } = await pool.query(
    `SELECT r.*, u_p.name as passenger_name, u_d.name as driver_name
     FROM rides r
     LEFT JOIN users u_p ON r.passenger_id=u_p.id
     LEFT JOIN users u_d ON r.driver_id=u_d.id
     WHERE r.id=$1`,
    [req.params.id]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Ride not found' });
  const ride = rows[0];

  const allowed = validTransitions[ride.status] || [];
  if (!allowed.includes(status))
    return res.status(400).json({ error: `Cannot transition from '${ride.status}' to '${status}'` });

  if (ride.driver_id !== req.user.id && ride.passenger_id !== req.user.id)
    return res.status(403).json({ error: 'Not authorized for this ride' });

  const timeField = { in_progress: ', started_at=NOW()', completed: ', completed_at=NOW()', cancelled: ', cancelled_at=NOW()' }[status] || '';
  const { rows: updated } = await pool.query(
    `UPDATE rides SET status=$1${timeField}, cancellation_reason=$2 WHERE id=$3 RETURNING *`,
    [status, cancellation_reason || null, req.params.id]
  );
  await pool.query(
    'INSERT INTO ride_status_history (ride_id, status, changed_by, note) VALUES ($1,$2,$3,$4)',
    [req.params.id, status, req.user.id, cancellation_reason || null]
  );

  if (status === 'completed' && ride.driver_id) {
    await pool.query('UPDATE driver_profiles SET total_rides=total_rides+1 WHERE user_id=$1', [ride.driver_id]);
  }

  logger.info('Ride status updated', { ride_id: ride.id, from: ride.status, to: status, by: req.user.id });
  const broadcast = { ...updated[0], passenger_name: ride.passenger_name, driver_name: ride.driver_name };
  const io = req.app.get('io');
  io.to(`ride_${ride.id}`).emit('ride_updated', broadcast);
  io.to(`user_${ride.passenger_id}`).emit('ride_updated', broadcast);
  if (ride.driver_id) io.to(`user_${ride.driver_id}`).emit('ride_updated', broadcast);
  res.json(broadcast);
});

exports.getRide = asyncHandler(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT r.*, u_p.name as passenger_name, u_p.phone as passenger_phone,
            u_d.name as driver_name, u_d.phone as driver_phone,
            dp.vehicle_number, dp.vehicle_type, dp.avg_rating as driver_avg_rating,
            dp.current_lat as driver_lat, dp.current_lng as driver_lng,
            rat.rating, rat.feedback
     FROM rides r
     LEFT JOIN users u_p ON r.passenger_id=u_p.id
     LEFT JOIN users u_d ON r.driver_id=u_d.id
     LEFT JOIN driver_profiles dp ON r.driver_id=dp.user_id
     LEFT JOIN ratings rat ON r.id=rat.ride_id
     WHERE r.id=$1`,
    [req.params.id]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Ride not found' });
  res.json(rows[0]);
});

exports.getMyRides = asyncHandler(async (req, res) => {
  const field = req.user.role === 'driver' ? 'r.driver_id' : 'r.passenger_id';
  const { rows } = await pool.query(
    `SELECT r.*, u_p.name as passenger_name, u_d.name as driver_name, rat.rating, rat.feedback
     FROM rides r
     LEFT JOIN users u_p ON r.passenger_id=u_p.id
     LEFT JOIN users u_d ON r.driver_id=u_d.id
     LEFT JOIN ratings rat ON r.id=rat.ride_id
     WHERE ${field}=$1 ORDER BY r.created_at DESC LIMIT 50`,
    [req.user.id]
  );
  res.json(rows);
});

exports.getActiveRide = asyncHandler(async (req, res) => {
  const field = req.user.role === 'driver' ? 'r.driver_id' : 'r.passenger_id';
  const { rows } = await pool.query(
    `SELECT r.*, u_p.name as passenger_name, u_p.phone as passenger_phone,
            u_d.name as driver_name, u_d.phone as driver_phone,
            dp.vehicle_number, dp.vehicle_type, dp.avg_rating as driver_avg_rating,
            dp.current_lat as driver_lat, dp.current_lng as driver_lng
     FROM rides r
     LEFT JOIN users u_p ON r.passenger_id=u_p.id
     LEFT JOIN users u_d ON r.driver_id=u_d.id
     LEFT JOIN driver_profiles dp ON r.driver_id=dp.user_id
     WHERE ${field}=$1 AND r.status IN ('requested','accepted','in_progress')
     ORDER BY r.created_at DESC LIMIT 1`,
    [req.user.id]
  );
  res.json(rows[0] || null);
});

exports.getPendingRides = asyncHandler(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT r.*, u_p.name as passenger_name, u_p.phone as passenger_phone
     FROM rides r JOIN users u_p ON r.passenger_id=u_p.id
     WHERE r.status='requested' ORDER BY r.created_at ASC`
  );
  res.json(rows);
});

exports.getPassengerStats = asyncHandler(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT
      COUNT(*) as total_rides,
      COUNT(*) FILTER (WHERE status='completed') as completed,
      COUNT(*) FILTER (WHERE status='cancelled') as cancelled,
      COUNT(*) FILTER (WHERE status='completed' AND requested_at > NOW()-INTERVAL '30 days') as this_month
     FROM rides WHERE passenger_id=$1`,
    [req.user.id]
  );
  res.json(rows[0]);
});
