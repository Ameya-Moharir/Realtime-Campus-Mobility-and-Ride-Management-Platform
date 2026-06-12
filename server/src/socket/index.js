const jwt = require('jsonwebtoken');
const pool = require('../../config/db');
const logger = require('../utils/logger');

module.exports = (io) => {
  // Authenticate every socket connection via JWT
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('Authentication required'));
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const { rows } = await pool.query('SELECT id, name, role FROM users WHERE id = $1', [decoded.id]);
      if (!rows[0]) return next(new Error('User not found'));
      socket.user = rows[0];
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const { id, role, name } = socket.user;
    logger.info('Socket connected', { user_id: id, role, name });

    socket.join(`user_${id}`);
    if (role === 'driver')    socket.join('drivers');
    if (role === 'passenger') socket.join('passengers');

    socket.on('join_ride',      (rideId)   => socket.join(`ride_${rideId}`));
    socket.on('track_driver',   (driverId) => socket.join(`driver_location_${driverId}`));
    socket.on('untrack_driver', (driverId) => socket.leave(`driver_location_${driverId}`));

    // Driver: toggle availability via socket (mirrors REST endpoint)
    socket.on('driver_status', async ({ is_online }) => {
      try {
        await pool.query('UPDATE driver_profiles SET is_online=$1 WHERE user_id=$2', [is_online, id]);
        socket.to('passengers').emit('driver_availability_changed', { driver_id: id, is_online });
        socket.emit('driver_status_confirmed', { is_online });
        logger.info('Driver status via socket', { driver_id: id, is_online });
      } catch (err) {
        socket.emit('error', { message: 'Failed to update status' });
      }
    });

    // Driver: location ping (every ~10s from client)
    socket.on('location_update', async ({ lat, lng }) => {
      try {
        await pool.query(
          'UPDATE driver_profiles SET current_lat=$1, current_lng=$2, location_updated_at=NOW() WHERE user_id=$3',
          [lat, lng, id]
        );
        io.to(`driver_location_${id}`).emit('driver_location_update', { driver_id: id, lat, lng });
      } catch { /* non-critical, skip */ }
    });

    socket.on('disconnect', async (reason) => {
      logger.info('Socket disconnected', { user_id: id, role, reason });
      if (role === 'driver') {
        await pool.query('UPDATE driver_profiles SET is_online=false WHERE user_id=$1', [id]).catch(() => {});
        io.to('passengers').emit('driver_availability_changed', { driver_id: id, is_online: false });
      }
    });
  });
};
