# IoT Poultry Behavior Monitoring System — Architecture

**Project:** IoT-Based Poultry Behavior Monitoring System
**Author:** Mukiibi John Victor
**Date:** April 2026

---

## 1. System Overview

The IoT Poultry Behavior Monitoring System is a comprehensive web-based platform designed to help poultry farm managers monitor bird behavior in real-time across multiple poultry houses and zones. The system collects motion and feeding data from ESP32 microcontroller-based sensors, processes it on a backend server, and presents insights through an elegant, dark-themed monitoring dashboard.

**Core Objectives:**
- Enable real-time visibility into sensor data from distributed ESP32 devices
- Detect abnormal feeding and motion patterns through threshold-based alerts
- Provide historical analytics with configurable time-range views (hourly, daily, weekly)
- Maintain a complete audit trail of all alerts and their lifecycle (acknowledged, resolved)
- Offer intuitive device and flock management for farm personnel

---

## 2. System Architecture

### 2.1 High-Level Architecture Diagram

The system follows a three-tier architecture:

```
┌─────────────────────────────────────────────────────────────────┐
│                        Frontend Layer                            │
│  React 19 + Tailwind 4 + Dark Theme + Sidebar Navigation        │
│  - Real-time Dashboard                                           │
│  - Alert Management Panel                                        │
│  - Device & Flock Management                                     │
│  - Historical Analytics & Charts                                 │
└────────────────────────────┬────────────────────────────────────┘
                             │
                    tRPC + WebSocket
                             │
┌────────────────────────────▼────────────────────────────────────┐
│                      Backend Layer                               │
│  Express 4 + tRPC 11 + Node.js                                   │
│  - Sensor Data Ingestion API (/api/sensors/ingest)              │
│  - Real-time Procedures (subscriptions)                          │
│  - Alert Generation & Management Logic                           │
│  - Device & Flock CRUD Operations                                │
│  - Authentication & Authorization                                │
└────────────────────────────┬────────────────────────────────────┘
                             │
                    MySQL/TiDB
                             │
┌────────────────────────────▼────────────────────────────────────┐
│                      Data Layer                                  │
│  MySQL/TiDB Database                                             │
│  - Users & Authentication                                        │
│  - Devices (ESP32 nodes)                                         │
│  - Flocks (Poultry batches)                                      │
│  - Sensor Readings (Time-series)                                 │
│  - Alerts & Alert History                                        │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                      External: ESP32 Devices                     │
│  - Motion Sensor (PIR/Accelerometer)                             │
│  - Feed Level Sensor (Ultrasonic/Load Cell)                      │
│  - HTTP POST to /api/sensors/ingest                              │
└─────────────────────────────────────────────────────────────────┘
```

### 2.2 Technology Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **Frontend** | React 19 | UI framework with modern hooks and features |
| | Tailwind CSS 4 | Utility-first styling with dark theme support |
| | Recharts | Time-series charting and visualization |
| | shadcn/ui | Pre-built accessible component library |
| | tRPC Client | Type-safe API communication |
| **Backend** | Express 4 | HTTP server and routing |
| | tRPC 11 | Type-safe RPC framework with procedures |
| | Node.js | JavaScript runtime |
| | Drizzle ORM | Type-safe database queries |
| **Database** | MySQL/TiDB | Relational data storage |
| | | Time-series optimized for sensor readings |
| **Authentication** | Manus OAuth | User authentication and session management |
| **Real-time** | WebSocket | Live dashboard updates and subscriptions |

---

## 3. Data Model & Schema

### 3.1 Core Entities

The system manages the following core entities:

**Users:** Farm personnel with role-based access control (admin, user).

**Devices:** ESP32 microcontroller nodes, each uniquely identified and associated with a poultry house or zone.

**Flocks:** Poultry batches (groups of birds), tracked per device or house for lifecycle management.

**Sensor Readings:** Time-series data points capturing motion activity and feed level from each device.

**Alerts:** Threshold-based notifications triggered by abnormal patterns, with full lifecycle tracking (active, acknowledged, resolved).

### 3.2 Database Schema Overview

```sql
-- Users (Core authentication)
CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  openId VARCHAR(64) UNIQUE NOT NULL,
  name TEXT,
  email VARCHAR(320),
  role ENUM('user', 'admin') DEFAULT 'user',
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  lastSignedIn TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Devices (ESP32 nodes)
CREATE TABLE devices (
  id INT AUTO_INCREMENT PRIMARY KEY,
  userId INT NOT NULL,
  name VARCHAR(255) NOT NULL,
  deviceId VARCHAR(64) UNIQUE NOT NULL,
  location VARCHAR(255),
  status ENUM('active', 'inactive', 'error') DEFAULT 'active',
  lastHeartbeat TIMESTAMP,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
);

-- Flocks (Poultry batches)
CREATE TABLE flocks (
  id INT AUTO_INCREMENT PRIMARY KEY,
  userId INT NOT NULL,
  deviceId INT NOT NULL,
  name VARCHAR(255) NOT NULL,
  birdCount INT,
  startDate DATE,
  endDate DATE,
  status ENUM('active', 'completed', 'archived') DEFAULT 'active',
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (deviceId) REFERENCES devices(id) ON DELETE CASCADE
);

-- Sensor Readings (Time-series data)
CREATE TABLE sensorReadings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  deviceId INT NOT NULL,
  motionLevel INT,
  feedLevel INT,
  temperature DECIMAL(5, 2),
  humidity DECIMAL(5, 2),
  timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (deviceId) REFERENCES devices(id) ON DELETE CASCADE,
  INDEX (deviceId, timestamp)
);

-- Alerts (Threshold-based notifications)
CREATE TABLE alerts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  deviceId INT NOT NULL,
  flockId INT,
  type ENUM('low_feed', 'no_motion', 'high_temperature', 'custom') NOT NULL,
  severity ENUM('info', 'warning', 'critical') DEFAULT 'warning',
  message TEXT,
  status ENUM('active', 'acknowledged', 'resolved') DEFAULT 'active',
  triggeredAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  acknowledgedAt TIMESTAMP,
  resolvedAt TIMESTAMP,
  acknowledgedBy INT,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (deviceId) REFERENCES devices(id) ON DELETE CASCADE,
  FOREIGN KEY (flockId) REFERENCES flocks(id) ON DELETE SET NULL,
  FOREIGN KEY (acknowledgedBy) REFERENCES users(id) ON DELETE SET NULL
);

-- Alert Thresholds (Configurable per device)
CREATE TABLE alertThresholds (
  id INT AUTO_INCREMENT PRIMARY KEY,
  deviceId INT NOT NULL,
  type ENUM('low_feed', 'no_motion', 'high_temperature') NOT NULL,
  threshold INT,
  duration INT,
  enabled BOOLEAN DEFAULT TRUE,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (deviceId) REFERENCES devices(id) ON DELETE CASCADE
);
```

---

## 4. API Specification

### 4.1 Sensor Data Ingestion Endpoint

**Endpoint:** `POST /api/sensors/ingest`

**Purpose:** Accept sensor readings from ESP32 microcontrollers.

**Request Body:**
```json
{
  "deviceId": "ESP32_001",
  "motionLevel": 75,
  "feedLevel": 45,
  "temperature": 28.5,
  "humidity": 65,
  "timestamp": "2026-04-13T10:30:00Z"
}
```

**Response:**
```json
{
  "success": true,
  "readingId": 12345,
  "alerts": [
    {
      "id": 1001,
      "type": "low_feed",
      "severity": "warning",
      "message": "Feed level below threshold"
    }
  ]
}
```

**Error Handling:**
- `400 Bad Request`: Invalid payload or missing required fields
- `401 Unauthorized`: Missing or invalid device authentication
- `500 Internal Server Error`: Database or processing error

### 4.2 tRPC Procedures

The backend exposes the following tRPC procedures for frontend consumption:

#### Dashboard Procedures
- `dashboard.getCurrentReadings(deviceIds)` — Get latest sensor readings for specified devices
- `dashboard.getDeviceStatus()` — Get status of all user devices
- `dashboard.getAlertSummary()` — Get count of active, acknowledged, and resolved alerts

#### Alert Procedures
- `alerts.list(filters)` — List alerts with optional filtering (status, device, date range)
- `alerts.acknowledge(alertId)` — Mark alert as acknowledged
- `alerts.resolve(alertId, notes?)` — Mark alert as resolved with optional notes
- `alerts.getHistory(deviceId, limit?)` — Get alert history for a device

#### Analytics Procedures
- `analytics.getSensorTrends(deviceId, timeRange)` — Get motion and feed trends (hourly/daily/weekly)
- `analytics.getAnomalies(deviceId, timeRange)` — Detect and return anomalies in sensor data

#### Device Management Procedures
- `devices.list()` — List all devices for the current user
- `devices.create(name, location)` — Register a new device
- `devices.update(deviceId, updates)` — Update device details
- `devices.delete(deviceId)` — Deactivate a device
- `devices.getThresholds(deviceId)` — Get alert thresholds for a device
- `devices.updateThresholds(deviceId, thresholds)` — Update alert thresholds

#### Flock Management Procedures
- `flocks.list(deviceId?)` — List flocks, optionally filtered by device
- `flocks.create(deviceId, name, birdCount, startDate)` — Create a new flock
- `flocks.update(flockId, updates)` — Update flock details
- `flocks.close(flockId)` — Mark flock as completed

---

## 5. Alert System Design

### 5.1 Alert Lifecycle

Alerts follow a three-state lifecycle:

1. **Active:** Alert is triggered and requires attention
2. **Acknowledged:** Farm personnel has reviewed the alert and taken note
3. **Resolved:** Issue has been addressed and alert is closed

### 5.2 Alert Types & Thresholds

| Alert Type | Trigger | Severity | Action |
|-----------|---------|----------|--------|
| **Low Feed** | Feed level drops below configured threshold | Warning | Refill hopper |
| **No Motion** | Motion level remains below threshold for configured duration | Warning | Investigate bird health |
| **High Temperature** | Temperature exceeds safe range | Critical | Adjust ventilation |
| **Device Offline** | No heartbeat for > 5 minutes | Critical | Check device connection |

### 5.3 Alert Generation Logic

The backend continuously monitors incoming sensor readings and evaluates them against configured thresholds. When a threshold is breached, an alert is created with the following logic:

- **Deduplication:** Only one active alert per device per alert type
- **Severity Escalation:** Critical alerts trigger immediate notifications
- **Auto-Resolution:** Some alerts auto-resolve when conditions normalize (e.g., feed level rises above threshold)

---

## 6. Frontend Architecture

### 6.1 Layout & Navigation

The frontend uses a **sidebar navigation layout** optimized for professional IoT operations:

```
┌─────────────────────────────────────────────────────┐
│  Sidebar                │  Main Content Area        │
│  ─────────────────────  │  ──────────────────────   │
│  Logo                   │  Dashboard                │
│  Home                   │  - Real-time Readings     │
│  Devices                │  - Alert Summary          │
│  Alerts                 │  - Quick Stats            │
│  Analytics              │                           │
│  Settings               │  Charts & Visualizations  │
│  Logout                 │                           │
└─────────────────────────────────────────────────────┘
```

### 6.2 Key Pages

**Dashboard:** Real-time sensor readings, alert summary, device status, quick actions.

**Devices:** Register, view, and manage ESP32 nodes; configure alert thresholds.

**Alerts:** View active/acknowledged/resolved alerts; filter by device, date range, severity.

**Analytics:** Historical trends with time-range selectors (hourly, daily, weekly); anomaly detection.

**Settings:** User profile, notification preferences, system configuration.

### 6.3 Dark Theme Implementation

The application uses a carefully crafted dark color palette:

- **Background:** Deep charcoal (#0f1419)
- **Surface:** Slightly lighter (#1a1f2e)
- **Accent:** Vibrant blue (#3b82f6) for interactive elements
- **Text:** Off-white (#f0f4f8) for primary, muted gray (#9ca3af) for secondary

---

## 7. Real-Time Communication

### 7.1 WebSocket Integration

The frontend establishes a WebSocket connection to receive real-time updates:

- **Sensor Reading Updates:** New readings pushed to dashboard every 5-10 seconds
- **Alert Notifications:** Immediate notification when new alerts are triggered
- **Device Status Changes:** Live updates on device connectivity

### 7.2 Subscription Pattern

```typescript
// Frontend subscribes to real-time updates
trpc.dashboard.onSensorUpdate.subscribe(
  { deviceIds: [1, 2, 3] },
  {
    onData: (reading) => {
      // Update dashboard with new reading
      updateChart(reading);
    },
    onError: (error) => console.error(error),
  }
);
```

---

## 8. Development Workflow

### 8.1 Getting Started

1. **Clone & Install:** The project scaffold is already initialized with all dependencies
2. **Environment Setup:** Configure database connection and OAuth credentials (pre-configured by Manus)
3. **Database Migration:** Run `pnpm drizzle-kit generate` and apply migrations
4. **Start Dev Server:** Run `pnpm dev` to start the development server
5. **Access Dashboard:** Navigate to `http://localhost:3000` and authenticate

### 8.2 Feature Development Checklist

For each feature, follow this workflow:

1. **Schema Design:** Update `drizzle/schema.ts` with new tables or columns
2. **Migration:** Run `pnpm drizzle-kit generate` to produce SQL migration
3. **Database Helpers:** Add query functions in `server/db.ts`
4. **Backend Procedures:** Implement tRPC procedures in `server/routers.ts`
5. **Frontend UI:** Build React components in `client/src/pages/` or `client/src/components/`
6. **Testing:** Write Vitest specs in `server/*.test.ts`
7. **Integration:** Connect frontend to backend via tRPC hooks

### 8.3 Code Organization

```
iot_poultry_system/
├── client/                    # React frontend
│   ├── public/                # Static assets (favicon, robots.txt only)
│   ├── src/
│   │   ├── pages/             # Page components (Dashboard, Devices, Alerts, etc.)
│   │   ├── components/        # Reusable UI components
│   │   ├── contexts/          # React contexts (Theme, Auth)
│   │   ├── hooks/             # Custom hooks
│   │   ├── lib/               # Utilities (tRPC client, helpers)
│   │   ├── App.tsx            # Main app component with routing
│   │   ├── main.tsx           # Entry point with providers
│   │   └── index.css          # Global styles and theme
│   └── index.html             # HTML template
├── server/                    # Express backend
│   ├── db.ts                  # Database query helpers
│   ├── routers.ts             # tRPC procedure definitions
│   ├── auth.logout.test.ts    # Example test file
│   └── _core/                 # Framework plumbing (OAuth, context, etc.)
├── drizzle/                   # Database schema
│   ├── schema.ts              # Table definitions
│   └── migrations/            # Generated SQL migrations
├── storage/                   # S3 file storage helpers
├── shared/                    # Shared constants and types
├── package.json               # Dependencies and scripts
├── tsconfig.json              # TypeScript configuration
├── vite.config.ts             # Vite bundler configuration
└── README.md                  # Project documentation
```

---

## 9. Deployment Considerations

### 9.1 Environment Variables

All sensitive configuration is managed through environment variables:

```bash
# Database
DATABASE_URL=mysql://user:password@host:port/database

# OAuth
VITE_APP_ID=your_app_id
OAUTH_SERVER_URL=https://api.manus.im
VITE_OAUTH_PORTAL_URL=https://portal.manus.im

# API Keys
JWT_SECRET=your_secret_key
BUILT_IN_FORGE_API_KEY=your_forge_key
```

### 9.2 Performance Optimization

- **Database Indexing:** Sensor readings table indexed on `(deviceId, timestamp)` for fast queries
- **Caching:** Recent readings cached in memory to reduce database load
- **Pagination:** Alert and device lists paginated to handle large datasets
- **Compression:** WebSocket messages compressed for efficient real-time updates

### 9.3 Security Measures

- **Authentication:** All endpoints protected by Manus OAuth
- **Authorization:** Role-based access control (admin vs. user)
- **Input Validation:** All sensor data validated before storage
- **Rate Limiting:** API endpoints rate-limited to prevent abuse
- **HTTPS Only:** All communication encrypted in transit

---

## 10. Next Steps

1. **Database Setup:** Review and finalize the schema in `drizzle/schema.ts`
2. **Backend Implementation:** Build tRPC procedures for sensor ingestion and alert management
3. **Frontend Development:** Create dashboard and management pages with dark theme
4. **Testing:** Write comprehensive tests for critical paths
5. **Deployment:** Configure hosting and domain settings

---

## References

This architecture is based on industry best practices for IoT monitoring systems and leverages the Manus web development platform for rapid, type-safe development.

**Key Technologies:**
- [React 19 Documentation](https://react.dev)
- [Tailwind CSS 4 Documentation](https://tailwindcss.com)
- [tRPC Documentation](https://trpc.io)
- [Drizzle ORM Documentation](https://orm.drizzle.team)
- [Express.js Documentation](https://expressjs.com)
