-- RideX Database Schema
-- Run once: psql -U ridex_user -d ridex_db -f schema.sql

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ── Users ─────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role          VARCHAR(20) NOT NULL CHECK (role IN ('passenger', 'driver', 'admin')),
  phone         VARCHAR(20),
  created_at    TIMESTAMP DEFAULT NOW(),
  updated_at    TIMESTAMP DEFAULT NOW()
);

-- ── Driver profiles ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS driver_profiles (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id             UUID UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  vehicle_type        VARCHAR(50) DEFAULT 'e-rickshaw',
  vehicle_number      VARCHAR(30) NOT NULL,
  vehicle_capacity    INTEGER DEFAULT 3,
  license_number      VARCHAR(50) NOT NULL,
  is_verified         BOOLEAN DEFAULT FALSE,
  is_online           BOOLEAN DEFAULT FALSE,
  current_lat         DECIMAL(10,8),
  current_lng         DECIMAL(11,8),
  location_updated_at TIMESTAMP,
  total_rides         INTEGER DEFAULT 0,
  avg_rating          DECIMAL(3,2) DEFAULT 0.0,
  created_at          TIMESTAMP DEFAULT NOW(),
  updated_at          TIMESTAMP DEFAULT NOW()
);

-- ── Rides ─────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS rides (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  passenger_id        UUID REFERENCES users(id) ON DELETE SET NULL,
  driver_id           UUID REFERENCES users(id) ON DELETE SET NULL,
  status              VARCHAR(30) NOT NULL DEFAULT 'requested'
                        CHECK (status IN ('requested','accepted','in_progress','completed','cancelled')),
  pickup_location     VARCHAR(255) NOT NULL,
  pickup_lat          DECIMAL(10,8),
  pickup_lng          DECIMAL(11,8),
  destination         VARCHAR(255) NOT NULL,
  destination_lat     DECIMAL(10,8),
  destination_lng     DECIMAL(11,8),
  requested_at        TIMESTAMP DEFAULT NOW(),
  accepted_at         TIMESTAMP,
  started_at          TIMESTAMP,
  completed_at        TIMESTAMP,
  cancelled_at        TIMESTAMP,
  cancellation_reason VARCHAR(255),
  created_at          TIMESTAMP DEFAULT NOW(),
  updated_at          TIMESTAMP DEFAULT NOW()
);

-- ── Ratings ───────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS ratings (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  ride_id      UUID UNIQUE REFERENCES rides(id) ON DELETE CASCADE,
  passenger_id UUID REFERENCES users(id) ON DELETE SET NULL,
  driver_id    UUID REFERENCES users(id) ON DELETE SET NULL,
  rating       INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  feedback     TEXT,
  created_at   TIMESTAMP DEFAULT NOW()
);

-- ── Ride status audit log ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS ride_status_history (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  ride_id    UUID REFERENCES rides(id) ON DELETE CASCADE,
  status     VARCHAR(30) NOT NULL,
  changed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  changed_at TIMESTAMP DEFAULT NOW(),
  note       VARCHAR(255)
);

-- ── Indexes ───────────────────────────────────────────────────────────────────
-- Passenger active ride lookup (called on every booking attempt)
CREATE INDEX IF NOT EXISTS idx_rides_passenger_status ON rides(passenger_id, status);
-- Driver active ride lookup (called on every accept attempt)
CREATE INDEX IF NOT EXISTS idx_rides_driver_status    ON rides(driver_id, status);
-- Analytics: date-range scans on requested_at
CREATE INDEX IF NOT EXISTS idx_rides_requested_at     ON rides(requested_at DESC);
-- Online driver map query
CREATE INDEX IF NOT EXISTS idx_driver_online          ON driver_profiles(is_online) WHERE is_online = TRUE;
-- Ratings lookup by driver (for avg recalculation)
CREATE INDEX IF NOT EXISTS idx_ratings_driver         ON ratings(driver_id);
-- Status history by ride (for audit trail queries)
CREATE INDEX IF NOT EXISTS idx_status_history_ride    ON ride_status_history(ride_id);

-- ── updated_at trigger ────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$ BEGIN NEW.updated_at = NOW(); RETURN NEW; END; $$ LANGUAGE plpgsql;

CREATE TRIGGER trg_users_updated_at BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER trg_driver_profiles_updated_at BEFORE UPDATE ON driver_profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER trg_rides_updated_at BEFORE UPDATE ON rides
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ── Seed data ─────────────────────────────────────────────────────────────────
-- Admin: admin@ridex.in / admin123
INSERT INTO users (name, email, password_hash, role, phone) VALUES (
  'Admin', 'admin@ridex.in',
  '$2a$10$kZBcvlaTkrwafIb5KGB7/OyTElLQ8PW/lKah87OPNoZAjpmjuFQHO',
  'admin', '9999999999'
) ON CONFLICT (email) DO NOTHING;

-- Demo passenger: rohan@iitr.ac.in / password
INSERT INTO users (name, email, password_hash, role, phone) VALUES (
  'Rohan Sharma', 'rohan@iitr.ac.in',
  '$2a$10$RABAL9A.aTuS0K.r5BfZpOMx6q5tbQtVH2mIelo7Y8zuctcdN/Xym',
  'passenger', '9876543210'
) ON CONFLICT (email) DO NOTHING;
-- Demo driver: driver@iitr.ac.in / password
INSERT INTO users (name, email, password_hash, role, phone) VALUES (
  'Ravi Kumar', 'driver@iitr.ac.in',
  '$2a$10$RABAL9A.aTuS0K.r5BfZpOMx6q5tbQtVH2mIelo7Y8zuctcdN/Xym',
  'driver', '9123456789'
) ON CONFLICT (email) DO NOTHING;

INSERT INTO driver_profiles (user_id, vehicle_number, license_number, vehicle_type, is_verified)
SELECT id, 'UK07E1234', 'UK-0420230012345', 'e-rickshaw', true
FROM users WHERE email = 'driver@iitr.ac.in'
ON CONFLICT (user_id) DO NOTHING;