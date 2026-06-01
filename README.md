# IoT-Based Poultry Behavior Monitoring System

A real-time web application for monitoring poultry farm conditions using ESP32 sensor nodes. Tracks motion, feed levels, temperature, and humidity — generating alerts when thresholds are breached.

**Author:** Mukiibi John Victor  
**Program:** Bachelor of Software Engineering  

---

## Features

- **Real-time Dashboard** — live sensor readings, device status, alert summary
- **Device Management** — register ESP32 nodes, configure alert thresholds, view API keys
- **Flock Tracking** — register poultry batches, track age and growth stages automatically
- **Alert System** — threshold-based alerts (low feed, no motion, high temperature, device offline) with acknowledge/resolve workflow
- **Analytics** — historical charts, min/avg/max stats, anomaly detection, CSV export
- **Live Temperature** — USB serial connection to Arduino/ESP32 for real-time brooder monitoring
- **Camera Feed** — ESP32-CAM MJPEG stream viewer per device
- **Notifications** — browser push (SSE) + email to all approved users when alerts fire
- **User Management** — email/password registration with admin approval workflow

---

## Quick Start

### Prerequisites

- Node.js 18+
- pnpm (`npm install -g pnpm`)

### 1. Install dependencies

```bash
pnpm install
```

### 2. Configure environment

Copy `.env.example` to `.env` — the defaults work for local development:

```bash
cp .env.example .env
```

Key settings in `.env`:

| Variable | Description | Default |
|----------|-------------|---------|
| `JWT_SECRET` | Secret for signing session tokens | `poultry-iot-dev-secret-change-in-production` |
| `DATABASE_URL` | MySQL connection string (leave empty for local file store) | empty |
| `SMTP_HOST` | SMTP server for email alerts (optional) | empty |
| `NOTIFY_EMAIL` | Recipient for alert emails (optional) | empty |

### 3. Start the server

**Windows (PowerShell):**
```powershell
$env:NODE_ENV="development"; npm run dev:win
```

**Linux / Mac:**
```bash
npm run dev
```

### 4. Open the app

```
http://localhost:3001
```

### 5. Login

| Field | Value |
|-------|-------|
| Email | `mukiibiroinuj@gmail.com` |
| Password | `mukiibijunior` |

---

## Project Structure

```
├── client/src/
│   ├── pages/          # Dashboard, Devices, Alerts, Flocks, Analytics, Temperature, Settings, Admin, Login
│   ├── components/     # DashboardLayout, UI components
│   └── hooks/          # useAlertNotifications (SSE)
├── server/
│   ├── routers/        # tRPC routers (auth, devices, alerts, flocks, analytics, serial, notifications)
│   ├── services/       # alertService, notificationService, rateLimiter, retentionScheduler, serialService
│   └── _core/          # Express server, tRPC context, JWT auth, cookies
├── drizzle/            # Database schema and migrations
├── shared/             # Shared types and constants
├── dev-data.json       # Local file-backed database (auto-created, gitignored)
└── .env                # Environment variables
```

---

## ESP32 Integration

### Sensor Data (HTTP)

Each registered device gets a unique API key. Flash this to your ESP32:

```cpp
#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>

const char* ssid = "YOUR_WIFI";
const char* password = "YOUR_PASSWORD";
const char* serverUrl = "http://YOUR_SERVER_IP:3001/api/trpc/sensor.ingest";
const char* apiKey = "pk_YOUR_DEVICE_API_KEY";  // from Devices page

void loop() {
  HTTPClient http;
  http.begin(serverUrl);
  http.addHeader("Content-Type", "application/json");

  StaticJsonDocument<256> doc;
  doc["0"]["json"]["apiKey"] = apiKey;
  doc["0"]["json"]["motionLevel"] = 75;   // 0-100%
  doc["0"]["json"]["feedLevel"] = 45;     // 0-100%
  doc["0"]["json"]["temperature"] = 28.5; // °C
  doc["0"]["json"]["humidity"] = 65.0;    // %

  String payload;
  serializeJson(doc, payload);
  http.POST(payload);
  http.end();
  delay(30000); // every 30 seconds
}
```

### Temperature via USB Serial

Connect an Arduino/ESP32 with a DHT22 sensor via USB. Go to **Temperature** page, select the COM port, and connect. The device should send JSON over Serial:

```cpp
#include <DHT.h>
DHT dht(4, DHT22);

void setup() { Serial.begin(9600); dht.begin(); }

void loop() {
  float temp = dht.readTemperature();
  float hum  = dht.readHumidity();
  if (!isnan(temp)) {
    Serial.print("{\"temperature\":");
    Serial.print(temp, 1);
    Serial.print(",\"humidity\":");
    Serial.print(hum, 1);
    Serial.println("}");
  }
  delay(2000);
}
```

### Camera Feed (ESP32-CAM)

1. Flash the **CameraWebServer** example from Arduino IDE
2. Set your WiFi credentials
3. Find the device IP from Serial Monitor
4. In the app: Devices → click a device → Camera tab → enter `http://<ip>:81/stream`

---

## Alert Thresholds (defaults)

| Alert | Trigger | Severity |
|-------|---------|----------|
| Low Feed | Feed level < 20% | Warning |
| No Motion | Motion level < 10% for 5 min | Warning |
| High Temperature | Temperature > 30°C | Critical |
| Device Offline | No heartbeat for 5 min | Critical |

Configure per-device from **Devices → Configure**.

---

## Email Notifications (optional)

Add to `.env`:

```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your@gmail.com
SMTP_PASS=your-app-password   # from myaccount.google.com/apppasswords
SMTP_FROM=PoultryIoT <your@gmail.com>
```

All approved users receive email alerts when warning/critical thresholds are breached.

---

## Production Deployment

### Build

```bash
npm run build
```

### Run

```bash
NODE_ENV=production DATABASE_URL=mysql://... JWT_SECRET=... node dist/index.js
```

### With MySQL

Set `DATABASE_URL` in `.env`:

```env
DATABASE_URL=mysql://user:password@localhost:3306/poultry_iot
```

Then run migrations:

```bash
npm run db:push
```

---

## Running Tests

```bash
npm test
```

Tests cover: alert service threshold evaluation, rate limiter sliding window.
