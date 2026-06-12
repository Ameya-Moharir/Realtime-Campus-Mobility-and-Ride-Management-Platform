const express = require('express');
const router = express.Router();
const { auth, requireRole } = require('../middleware/auth');
const validate = require('../middleware/validate');

const auth_c   = require('../controllers/authController');
const ride_c   = require('../controllers/rideController');
const driver_c = require('../controllers/driverController');
const rating_c = require('../controllers/ratingController');
const analytics_c = require('../controllers/analyticsController');

// ── Auth ──────────────────────────────────────────────────────────────────────
router.post('/auth/register', validate('register'),       auth_c.register);
router.post('/auth/login',    validate('login'),          auth_c.login);
router.get ('/auth/me',       auth,                       auth_c.getMe);
router.patch('/auth/profile', auth, validate('updateProfile'), auth_c.updateProfile);
router.patch('/auth/password',auth, validate('changePassword'), auth_c.changePassword);

// ── Rides ─────────────────────────────────────────────────────────────────────
router.post  ('/rides',                   auth, requireRole('passenger'), validate('requestRide'),      ride_c.requestRide);
router.get   ('/rides/active',            auth,                                                         ride_c.getActiveRide);
router.get   ('/rides/pending',           auth, requireRole('driver'),                                  ride_c.getPendingRides);
router.get   ('/rides/my',                auth,                                                         ride_c.getMyRides);
router.get   ('/rides/passenger-stats',   auth, requireRole('passenger'),                               ride_c.getPassengerStats);
router.get   ('/rides/:id',               auth,                                                         ride_c.getRide);
router.post  ('/rides/:id/accept',        auth, requireRole('driver'),                                  ride_c.acceptRide);
router.post  ('/rides/:id/reject',        auth, requireRole('driver'),                                  ride_c.rejectRide);
router.patch ('/rides/:id/status',        auth, validate('updateRideStatus'),                           ride_c.updateRideStatus);
router.post  ('/rides/:id/rate',          auth, requireRole('passenger'), validate('submitRating'),      rating_c.submitRating);

// ── Driver ────────────────────────────────────────────────────────────────────
router.patch('/driver/availability', auth, requireRole('driver'), validate('toggleAvailability'), driver_c.toggleAvailability);
router.patch('/driver/location',     auth, requireRole('driver'), validate('updateLocation'),     driver_c.updateLocation);
router.get  ('/driver/dashboard',    auth, requireRole('driver'),                                 driver_c.getDriverDashboard);
router.get  ('/driver/analytics',    auth, requireRole('driver'),                                 analytics_c.getDriverAnalytics);
router.get  ('/drivers/online',      auth,                                                        driver_c.getOnlineDrivers);

// ── Analytics (admin) ─────────────────────────────────────────────────────────
router.get('/analytics',          auth, requireRole('admin'), analytics_c.getAnalytics);
router.get('/analytics/forecast', auth, requireRole('admin'), analytics_c.getForecastData);

module.exports = router;
