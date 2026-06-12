# RideX — Campus Mobility & Ride Management Platform

## Demo Video

[![RideX Demo Video](https://img.icons8.com/fluency/240/play-button-circled.png)](https://drive.google.com/file/d/1DQSpPrzVHyD86JIPQXUwNFeBCNxJfk3U/view?usp=sharing)

Click above to watch the full system walkthrough of RideX (Campus Ride Management Platform).

A real-time ride-hailing platform for IIT Roorkee's e-rickshaw network. It connects passengers and drivers through WebSocket-powered live updates, an interactive campus map, and a complete ride lifecycle workflow.

Built for Cultural Council Open Projects 2026.

---

## Tech Stack

| Layer | Technology |
|------|------------|
| Frontend | React 18, Vite, React Router v6, Recharts, React-Leaflet |
| Backend | Node.js 20, Express 4 |
| Real-time | Socket.IO 4 (WebSockets) |
| Database | PostgreSQL 16 |
| Auth | JWT + bcryptjs |
| Validation | Joi |
| Logging | Winston (structured JSON) |
| Security | Helmet, express-rate-limit |
| Maps | OpenStreetMap via Leaflet |
| DevOps | Docker, Docker Compose, Nginx |

---

## Features

### Mandatory Features
- JWT authentication for passengers, drivers, and admin with role-based access
- Profile management — name, phone, password, vehicle info
- Driver online/offline toggle with real-time broadcast
- Passengers browse available drivers on live map before requesting rides
- Ride request workflow — passengers book, drivers accept or skip
- Atomic ride acceptance (`SELECT FOR UPDATE`) — prevents double-booking
- Full ride lifecycle:
  `requested → accepted → in_progress → completed / cancelled`
- Complete ride status audit log
- Driver dashboard — stats cards, hourly/weekly Recharts visualisations, ratings feed
- Ratings & feedback — 1–5 stars + text, driver average auto-recalculated

---

### Bonus Features
- Live Map — Leaflet/OpenStreetMap integration with online driver markers and live GPS tracking during rides
- Demand Analytics — admin dashboard showing daily volume, hourly heatmap, popular routes
- Demand Forecasting — OLS linear regression on 60 days of data with 7-day forecast and peak-hour detection
- Docker Compose — single command spins up full stack

---

## Demo Accounts

| Role | Email | Password |
|------|------|----------|
| Admin | admin@ridex.in | admin123 |
| Passenger | rohan@iitr.ac.in | password |
| Driver | driver@iitr.ac.in | password |

---

## Setup Instructions

## Option 1: Docker (Recommended)

### Prerequisites
- Docker Desktop installed and running

### Steps

```bash
git clone https://github.com/YOUR_USERNAME/ridex.git
cd ridex
docker compose up --build
```

### Services
- Frontend: http://localhost:5173
- API: http://localhost:5000
- Health check: http://localhost:5000/health

### Stop services

```bash
docker compose down
```

### Remove all data (including DB volume)

```bash
docker compose down -v
```

---

## Option 2: Local Development

### Prerequisites
1. Node.js 20+
2. PostgreSQL 16

---

### Steps

### 1. Clone repository

```bash
git clone https://github.com/YOUR_USERNAME/ridex.git
cd ridex
```

---

### 2. Install server dependencies

```bash
cd server
npm install
```

---

### 3. Install client dependencies

```bash
cd client
npm install
```

---

### 4. Setup PostgreSQL database

```bash
psql -U postgres -c "CREATE USER ridex_user WITH PASSWORD 'ridex_pass';"
psql -U postgres -c "CREATE DATABASE ridex_db OWNER ridex_user;"
psql -U ridex_user -d ridex_db -f server/config/schema.sql
```

If `psql` is not recognized on Windows:
```
C:\Program Files\PostgreSQL\16\bin\psql.exe
```

---

### 5. Configure environment variables

Create `server/.env`:

```env
PORT=5000
DATABASE_URL=postgresql://ridex_user:ridex_pass@localhost:5432/ridex_db
JWT_SECRET=any_long_random_string_here
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
NODE_ENV=development
```

---

### 6. Run backend

```bash
cd server
npm run dev
```

---

### 7. Run frontend

```bash
cd client
npm run dev
```

Frontend runs at:
```
http://localhost:5173
```

Vite proxies `/api` and `/socket.io` automatically.

---

## Project Structure

```
ridex/
├── client/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── passenger/
│   │   │   ├── driver/
│   │   │   └── admin/
│   │   ├── context/
│   │   ├── components/
│   │   └── utils/
│   └── Dockerfile
├── server/
│   ├── src/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── socket/
│   │   └── utils/
│   ├── config/
│   │   ├── db.js
│   │   └── schema.sql
│   └── Dockerfile
├── docker-compose.yml
└── README.md
```

---

## API Reference

### Auth APIs

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register user |
| POST | `/api/auth/login` | Login user |
| GET | `/api/auth/me` | Get current user |
| PATCH | `/api/auth/profile` | Update profile |
| PATCH | `/api/auth/password` | Change password |

---

### Ride APIs

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/rides` | Create ride request |
| GET | `/api/rides/active` | Get active ride |
| GET | `/api/rides/pending` | Pending rides (driver) |
| GET | `/api/rides/my` | Ride history |
| POST | `/api/rides/:id/accept` | Accept ride |
| POST | `/api/rides/:id/reject` | Reject ride |
| PATCH | `/api/rides/:id/status` | Update status |
| POST | `/api/rides/:id/rate` | Rate driver |

---

### Driver & Analytics APIs

| Method | Endpoint | Description |
|--------|----------|-------------|
| PATCH | `/api/driver/availability` | Toggle online/offline |
| PATCH | `/api/driver/location` | Update GPS |
| GET | `/api/driver/dashboard` | Driver dashboard |
| GET | `/api/drivers/online` | Online drivers |
| GET | `/api/analytics` | Analytics |
| GET | `/api/analytics/forecast` | Demand forecast |
| GET | `/health` | System health |

---

## Socket Events

- `new_ride_request` → Server → Drivers
- `ride_updated` → Server → Clients
- `ride_taken` → Server → Drivers
- `driver_availability_changed` → Server → Passengers
- `driver_location_update` → Server → Clients
- `driver_status` → Client → Server
- `location_update` → Client → Server
- `join_ride` → Client → Server
- `track_driver` → Client → Server

---

## Key Engineering Decisions

### 1. Race Condition Handling
Used `SELECT FOR UPDATE` to prevent double booking during ride acceptance.

### 2. Socket Architecture
Separate rooms for drivers, passengers, and tracking sessions for efficient real-time updates.

### 3. Auto Driver Offline
Drivers are automatically marked offline on disconnect.

### 4. Scalability
Redis adapter ready for horizontal scaling of Socket.IO.

### 5. Graceful Shutdown
Ensures safe DB disconnect and request draining on shutdown.

---

## License

MIT