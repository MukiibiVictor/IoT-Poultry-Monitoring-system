/**
 * File-backed JSON development database.
 * Implements the same interface as server/db.ts but stores data in dev-data.json.
 * No external dependencies — works on any machine with Node.js.
 */

import fs from "fs";
import path from "path";
import type {
  Device, InsertDevice,
  Flock, InsertFlock,
  SensorReading, InsertSensorReading,
  Alert, InsertAlert,
  AlertThreshold, InsertAlertThreshold,
  User, InsertUser,
} from "../drizzle/schema";

const DATA_FILE = path.resolve(process.cwd(), "dev-data.json");

interface DevData {
  users: User[];
  devices: Device[];
  flocks: Flock[];
  sensorReadings: SensorReading[];
  alerts: Alert[];
  alertThresholds: AlertThreshold[];
  _seq: Record<string, number>;
}

function load(): DevData {
  if (fs.existsSync(DATA_FILE)) {
    try {
      const raw = fs.readFileSync(DATA_FILE, "utf-8");
      const data = JSON.parse(raw);
      // Rehydrate date strings back to Date objects
      const revive = (obj: any): any => {
        if (Array.isArray(obj)) return obj.map(revive);
        if (obj && typeof obj === "object") {
          const out: any = {};
          for (const k of Object.keys(obj)) {
            const v = obj[k];
            if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T/.test(v)) {
              out[k] = new Date(v);
            } else {
              out[k] = revive(v);
            }
          }
          return out;
        }
        return obj;
      };
      return revive(data);
    } catch {
      // corrupted file — start fresh
    }
  }
  return { users: [], devices: [], flocks: [], sensorReadings: [], alerts: [], alertThresholds: [], _seq: {} };
}

function save(data: DevData) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

function nextId(data: DevData, table: string): number {
  data._seq[table] = (data._seq[table] ?? 0) + 1;
  return data._seq[table];
}

// ============ Users ============

export async function upsertUser(user: InsertUser): Promise<void> {
  const data = load();
  const idx = data.users.findIndex(u => u.openId === user.openId);
  const now = new Date();
  if (idx >= 0) {
    data.users[idx] = { ...data.users[idx], ...user, updatedAt: now, lastSignedIn: now } as User;
  } else {
    data.users.push({
      id: nextId(data, "users"),
      role: "worker",
      status: "approved", // OAuth users auto-approved
      createdAt: now, updatedAt: now, lastSignedIn: now,
      name: null, email: null, phone: null, loginMethod: null, passwordHash: null,
      ...user,
    } as User);
  }
  save(data);
}

export async function getUserByOpenId(openId: string): Promise<User | undefined> {
  return load().users.find(u => u.openId === openId);
}

export async function getUserByEmail(email: string): Promise<User | undefined> {
  return load().users.find(u => u.email?.toLowerCase() === email.toLowerCase());
}

export async function getAllUsers(): Promise<User[]> {
  return load().users;
}

export async function updateUserStatus(userId: number, status: "pending" | "approved" | "rejected"): Promise<User | undefined> {
  const data = load();
  const idx = data.users.findIndex(u => u.id === userId);
  if (idx < 0) return undefined;
  data.users[idx] = { ...data.users[idx], status, updatedAt: new Date() };
  save(data);
  return data.users[idx];
}

export async function updateUserRole(userId: number, role: "worker" | "manager" | "admin"): Promise<User | undefined> {
  const data = load();
  const idx = data.users.findIndex(u => u.id === userId);
  if (idx < 0) return undefined;
  data.users[idx] = { ...data.users[idx], role, updatedAt: new Date() };
  save(data);
  return data.users[idx];
}

export async function getUsersByRole(roles: Array<"worker" | "manager" | "admin">): Promise<User[]> {
  return load().users.filter(u => roles.includes(u.role as any) && u.status === "approved");
}

export async function deleteUser(userId: number): Promise<boolean> {
  const data = load();
  const idx = data.users.findIndex(u => u.id === userId);
  if (idx < 0) return false;
  data.users.splice(idx, 1);
  save(data);
  return true;
}

export async function getApprovedUserEmails(): Promise<string[]> {
  return load().users
    .filter(u => u.status === "approved" && u.email)
    .map(u => u.email!);
}

// ============ Devices ============

export async function createDevice(d: InsertDevice): Promise<Device> {
  const data = load();
  const now = new Date();
  const device: Device = { id: nextId(data, "devices"), status: "active", location: null, lastHeartbeat: null, createdAt: now, updatedAt: now, ...d } as Device;
  data.devices.push(device);
  save(data);
  return device;
}

export async function getDevicesByUserId(userId: number): Promise<Device[]> {
  return load().devices.filter(d => d.userId === userId);
}

export async function getDeviceById(id: number): Promise<Device | undefined> {
  return load().devices.find(d => d.id === id);
}

export async function getDeviceByDeviceId(deviceId: string): Promise<Device | undefined> {
  return load().devices.find(d => d.deviceId === deviceId);
}

export async function getDeviceByApiKey(apiKey: string): Promise<Device | undefined> {
  return load().devices.find(d => d.apiKey === apiKey);
}

export async function updateDevice(id: number, updates: Partial<Device> & { cameraUrl?: string }): Promise<Device | undefined> {
  const data = load();
  const idx = data.devices.findIndex(d => d.id === id);
  if (idx < 0) return undefined;
  data.devices[idx] = { ...data.devices[idx], ...updates, updatedAt: new Date() };
  save(data);
  return data.devices[idx];
}

// ============ Flocks ============

export async function createFlock(f: InsertFlock & { arrivalAge?: number }): Promise<Flock> {
  const data = load();
  const now = new Date();
  const flock: Flock = { id: nextId(data, "flocks"), status: "active", birdCount: null, startDate: null, endDate: null, createdAt: now, updatedAt: now, ...f } as Flock;
  // Store arrivalAge as a custom field
  (flock as any).arrivalAge = (f as any).arrivalAge ?? 1;
  data.flocks.push(flock);
  save(data);
  return flock;
}

export async function getFlocksByUserId(userId: number): Promise<Flock[]> {
  return load().flocks.filter(f => f.userId === userId);
}

export async function getFlocksByDeviceId(deviceId: number): Promise<Flock[]> {
  return load().flocks.filter(f => f.deviceId === deviceId);
}

export async function getFlockById(id: number): Promise<Flock | undefined> {
  return load().flocks.find(f => f.id === id);
}

export async function updateFlock(id: number, updates: Partial<Flock>): Promise<Flock | undefined> {
  const data = load();
  const idx = data.flocks.findIndex(f => f.id === id);
  if (idx < 0) return undefined;
  data.flocks[idx] = { ...data.flocks[idx], ...updates, updatedAt: new Date() };
  save(data);
  return data.flocks[idx];
}

// ============ Sensor Readings ============

export async function createSensorReading(r: InsertSensorReading): Promise<SensorReading> {
  const data = load();
  const reading: SensorReading = { id: nextId(data, "sensorReadings"), motionLevel: null, feedLevel: null, temperature: null, humidity: null, timestamp: new Date(), ...r } as SensorReading;
  data.sensorReadings.push(reading);
  // Keep only last 10000 readings to avoid huge files
  if (data.sensorReadings.length > 10000) {
    data.sensorReadings = data.sensorReadings.slice(-10000);
  }
  save(data);
  return reading;
}

export async function getLatestReadingByDeviceId(deviceId: number): Promise<SensorReading | undefined> {
  const readings = load().sensorReadings.filter(r => r.deviceId === deviceId);
  return readings[readings.length - 1];
}

export async function getReadingsByDeviceIdAndTimeRange(deviceId: number, startTime: Date, endTime: Date): Promise<SensorReading[]> {
  return load().sensorReadings.filter(r =>
    r.deviceId === deviceId &&
    new Date(r.timestamp) >= startTime &&
    new Date(r.timestamp) <= endTime
  );
}

// ============ Alert Thresholds ============

export async function createAlertThreshold(t: InsertAlertThreshold): Promise<AlertThreshold> {
  const data = load();
  const now = new Date();
  const threshold: AlertThreshold = { id: nextId(data, "alertThresholds"), threshold: null, duration: null, enabled: true, createdAt: now, updatedAt: now, ...t } as AlertThreshold;
  data.alertThresholds.push(threshold);
  save(data);
  return threshold;
}

export async function getThresholdsByDeviceId(deviceId: number): Promise<AlertThreshold[]> {
  return load().alertThresholds.filter(t => t.deviceId === deviceId);
}

export async function updateAlertThreshold(id: number, updates: Partial<AlertThreshold>): Promise<AlertThreshold | undefined> {
  const data = load();
  const idx = data.alertThresholds.findIndex(t => t.id === id);
  if (idx < 0) return undefined;
  data.alertThresholds[idx] = { ...data.alertThresholds[idx], ...updates, updatedAt: new Date() };
  save(data);
  return data.alertThresholds[idx];
}

// ============ Alerts ============

export async function createAlert(a: InsertAlert): Promise<Alert> {
  const data = load();
  const now = new Date();
  const alert: Alert = { id: nextId(data, "alerts"), severity: "warning", status: "active", flockId: null, message: null, acknowledgedAt: null, resolvedAt: null, acknowledgedBy: null, resolvedBy: null, resolveNotes: null, triggeredAt: now, createdAt: now, updatedAt: now, ...a } as Alert;
  data.alerts.push(alert);
  save(data);
  return alert;
}

export async function getAlertById(id: number): Promise<Alert | undefined> {
  return load().alerts.find(a => a.id === id);
}

export async function getAlertsByDeviceId(deviceId: number, limit = 50): Promise<Alert[]> {
  return load().alerts
    .filter(a => a.deviceId === deviceId)
    .sort((a, b) => new Date(b.triggeredAt).getTime() - new Date(a.triggeredAt).getTime())
    .slice(0, limit);
}

export async function getActiveAlertsByDeviceId(deviceId: number): Promise<Alert[]> {
  return load().alerts.filter(a => a.deviceId === deviceId && a.status === "active");
}

export async function getAlertsByStatus(status: "active" | "acknowledged" | "resolved", limit = 100): Promise<Alert[]> {
  return load().alerts
    .filter(a => a.status === status)
    .sort((a, b) => new Date(b.triggeredAt).getTime() - new Date(a.triggeredAt).getTime())
    .slice(0, limit);
}

export async function updateAlert(id: number, updates: Partial<Alert>): Promise<Alert | undefined> {
  const data = load();
  const idx = data.alerts.findIndex(a => a.id === id);
  if (idx < 0) return undefined;
  data.alerts[idx] = { ...data.alerts[idx], ...updates, updatedAt: new Date() };
  save(data);
  return data.alerts[idx];
}

export async function acknowledgeAlert(id: number, userId: number): Promise<Alert | undefined> {
  return updateAlert(id, { status: "acknowledged", acknowledgedAt: new Date(), acknowledgedBy: userId });
}

export async function resolveAlert(id: number, userId: number, notes?: string): Promise<Alert | undefined> {
  return updateAlert(id, { status: "resolved", resolvedAt: new Date(), resolvedBy: userId, resolveNotes: notes });
}

export async function getAlertSummary(): Promise<{ active: number; acknowledged: number; resolved: number }> {
  const alerts = load().alerts;
  return {
    active: alerts.filter(a => a.status === "active").length,
    acknowledged: alerts.filter(a => a.status === "acknowledged").length,
    resolved: alerts.filter(a => a.status === "resolved").length,
  };
}

// ============ Data Retention ============

export async function pruneOldSensorReadings(daysToKeep = 30): Promise<number> {
  const data = load();
  const cutoff = new Date(Date.now() - daysToKeep * 86400000);
  const before = data.sensorReadings.length;
  data.sensorReadings = data.sensorReadings.filter(r => new Date(r.timestamp) > cutoff);
  save(data);
  return before - data.sensorReadings.length;
}

export async function pruneOldResolvedAlerts(daysToKeep = 90): Promise<number> {
  const data = load();
  const cutoff = new Date(Date.now() - daysToKeep * 86400000);
  const before = data.alerts.length;
  data.alerts = data.alerts.filter(a => !(a.status === "resolved" && a.resolvedAt && new Date(a.resolvedAt) < cutoff));
  save(data);
  return before - data.alerts.length;
}
