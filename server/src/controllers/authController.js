const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../../config/db');
const { asyncHandler } = require('../middleware/errorHandler');
const logger = require('../utils/logger');

const generateToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });

exports.register = asyncHandler(async (req, res) => {
  const { name, email, password, role, phone, vehicle_number, license_number, vehicle_type } = req.body;

  const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
  if (existing.rows[0]) return res.status(409).json({ error: 'Email already registered' });

  const password_hash = await bcrypt.hash(password, 10);
  const { rows } = await pool.query(
    'INSERT INTO users (name, email, password_hash, role, phone) VALUES ($1,$2,$3,$4,$5) RETURNING id, name, email, role, phone',
    [name, email, password_hash, role, phone]
  );
  const user = rows[0];

  if (role === 'driver') {
    await pool.query(
      'INSERT INTO driver_profiles (user_id, vehicle_number, license_number, vehicle_type) VALUES ($1,$2,$3,$4)',
      [user.id, vehicle_number, license_number, vehicle_type || 'e-rickshaw']
    );
  }

  logger.info('User registered', { user_id: user.id, role });
  res.status(201).json({ token: generateToken(user.id), user });
});

exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const { rows } = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
  const user = rows[0];

  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  let profile = null;
  if (user.role === 'driver') {
    const dp = await pool.query('SELECT * FROM driver_profiles WHERE user_id = $1', [user.id]);
    profile = dp.rows[0];
  }

  logger.info('User logged in', { user_id: user.id, role: user.role });
  const { password_hash, ...safeUser } = user;
  res.json({ token: generateToken(user.id), user: safeUser, profile });
});

exports.getMe = asyncHandler(async (req, res) => {
  const { rows } = await pool.query(
    'SELECT id, name, email, role, phone, created_at FROM users WHERE id = $1',
    [req.user.id]
  );
  let profile = null;
  if (req.user.role === 'driver') {
    const dp = await pool.query('SELECT * FROM driver_profiles WHERE user_id = $1', [req.user.id]);
    profile = dp.rows[0];
  }
  res.json({ user: rows[0], profile });
});

exports.updateProfile = asyncHandler(async (req, res) => {
  const { name, phone, vehicle_number, license_number, vehicle_type } = req.body;
  const { rows } = await pool.query(
    'UPDATE users SET name=$1, phone=$2 WHERE id=$3 RETURNING id, name, email, role, phone',
    [name, phone, req.user.id]
  );
  let profile = null;
  if (req.user.role === 'driver') {
    const dp = await pool.query(
      'UPDATE driver_profiles SET vehicle_number=$1, license_number=$2, vehicle_type=$3 WHERE user_id=$4 RETURNING *',
      [vehicle_number, license_number, vehicle_type, req.user.id]
    );
    profile = dp.rows[0];
  }
  res.json({ user: rows[0], profile });
});

exports.changePassword = asyncHandler(async (req, res) => {
  const { current_password, new_password } = req.body;
  const { rows } = await pool.query('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
  if (!(await bcrypt.compare(current_password, rows[0].password_hash))) {
    return res.status(400).json({ error: 'Current password is incorrect' });
  }
  const password_hash = await bcrypt.hash(new_password, 10);
  await pool.query('UPDATE users SET password_hash=$1 WHERE id=$2', [password_hash, req.user.id]);
  logger.info('Password changed', { user_id: req.user.id });
  res.json({ success: true });
});
