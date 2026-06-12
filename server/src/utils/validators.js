const Joi = require('joi');

// Reusable field definitions
const password = Joi.string().min(6).max(100).required();
const email = Joi.string().email().lowercase().trim().required();
const uuid = Joi.string().uuid({ version: 'uuidv4' });
const latLng = {
  lat: Joi.number().min(-90).max(90),
  lng: Joi.number().min(-180).max(180),
};

const schemas = {
  register: Joi.object({
    name: Joi.string().min(2).max(100).trim().required(),
    email,
    password,
    role: Joi.string().valid('passenger', 'driver').required(),
    phone: Joi.string().pattern(/^[0-9+\-\s]{7,15}$/).optional().allow(''),
    // Driver fields
    vehicle_number: Joi.when('role', {
      is: 'driver',
      then: Joi.string().min(4).max(20).uppercase().required(),
      otherwise: Joi.string().optional().allow(''),
    }),
    license_number: Joi.when('role', {
      is: 'driver',
      then: Joi.string().min(6).max(30).required(),
      otherwise: Joi.string().optional().allow(''),
    }),
    vehicle_type: Joi.string().valid('e-rickshaw', 'cycle-rickshaw', 'golf-cart').default('e-rickshaw'),
  }),

  login: Joi.object({
    email,
    password: Joi.string().required(),
  }),

  updateProfile: Joi.object({
    name: Joi.string().min(2).max(100).trim().required(),
    phone: Joi.string().pattern(/^[0-9+\-\s]{7,15}$/).optional().allow(''),
    vehicle_number: Joi.string().min(4).max(20).uppercase().optional(),
    license_number: Joi.string().min(6).max(30).optional(),
    vehicle_type: Joi.string().valid('e-rickshaw', 'cycle-rickshaw', 'golf-cart').optional(),
  }),

  changePassword: Joi.object({
    current_password: Joi.string().required(),
    new_password: password,
  }),

  requestRide: Joi.object({
    pickup_location: Joi.string().min(2).max(255).trim().required(),
    destination: Joi.string().min(2).max(255).trim().required(),
    pickup_lat: latLng.lat.optional(),
    pickup_lng: latLng.lng.optional(),
    destination_lat: latLng.lat.optional(),
    destination_lng: latLng.lng.optional(),
  }),

  updateRideStatus: Joi.object({
    status: Joi.string().valid('in_progress', 'completed', 'cancelled').required(),
    cancellation_reason: Joi.string().max(255).optional().allow(''),
  }),

  submitRating: Joi.object({
    rating: Joi.number().integer().min(1).max(5).required(),
    feedback: Joi.string().max(500).optional().allow(''),
  }),

  toggleAvailability: Joi.object({
    is_online: Joi.boolean().required(),
  }),

  updateLocation: Joi.object({
    lat: latLng.lat.required(),
    lng: latLng.lng.required(),
  }),
};

module.exports = schemas;
