import { eq, desc, and, gte, lte, isNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  InsertUser,
  users,
  devices,
  flocks,
  sensorReadings,
  alerts,
  alertThresholds,
  type Device,
  type Flock,
  type SensorReading,
  type Alert,
  type AlertThreshold,
  type InsertDevice,
  type InsertFlock,
  type InsertSensorReading,
  type InsertAlert,
  type InsertAlertThreshold,
} from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

export async function getAllUsers() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(users);
}

export async function getUserByEmail(email: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.email, email)).limit(1);
  return result[0];
}

export async function updateUserStatus(userId: number, status: "pending" | "approved" | "rejected") {
  const db = await getDb();
  if (!db) return undefined;
  await db.update(users).set({ status }).where(eq(users.id, userId));
  const result = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  return result[0];
}

export async function updateUserRole(userId: number, role: "worker" | "manager" | "admin") {
  const db = await getDb();
  if (!db) return undefined;
  await db.update(users).set({ role }).where(eq(users.id, userId));
  const result = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  return result[0];
}

export async function getUsersByRole(roles: Array<"worker" | "manager" | "admin">) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(users).where(eq(users.status, "approved"));
}

export async function getApprovedUserEmails(): Promise<string[]> {
  const db = await getDb();
  if (!db) return [];
  const result = await db.select().from(users).where(eq(users.status, "approved"));
  return result.filter(u => u.email).map(u => u.email!);
}

export async function deleteUser(userId: number): Promise<boolean> {
  const db = await getDb();
  if (!db) return false;
  const result = await db.delete(users).where(eq(users.id, userId));
  return ((result[0] as any).affectedRows ?? 0) > 0;
}

// ============ Device Queries ============

export async function createDevice(data: InsertDevice): Promise<Device> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(devices).values(data);
  const newDevice = await db.select().from(devices).where(eq(devices.id, Number(result[0].insertId))).limit(1);
  return newDevice[0]!;
}

export async function getDevicesByUserId(userId: number): Promise<Device[]> {
  const db = await getDb();
  if (!db) return [];
  
  return db.select().from(devices).where(eq(devices.userId, userId));
}

export async function getDeviceById(deviceId: number): Promise<Device | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  
  const result = await db.select().from(devices).where(eq(devices.id, deviceId)).limit(1);
  return result[0];
}

export async function getDeviceByDeviceId(deviceId: string): Promise<Device | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  
  const result = await db.select().from(devices).where(eq(devices.deviceId, deviceId)).limit(1);
  return result[0];
}

export async function getDeviceByApiKey(apiKey: string): Promise<Device | undefined> {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db.select().from(devices).where(eq(devices.apiKey, apiKey)).limit(1);
  return result[0];
}

export async function updateDevice(deviceId: number, updates: Partial<Device>): Promise<Device | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  
  await db.update(devices).set(updates).where(eq(devices.id, deviceId));
  return getDeviceById(deviceId);
}

// ============ Flock Queries ============

export async function createFlock(data: InsertFlock): Promise<Flock> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(flocks).values(data);
  const newFlock = await db.select().from(flocks).where(eq(flocks.id, Number(result[0].insertId))).limit(1);
  return newFlock[0]!;
}

export async function getFlocksByUserId(userId: number): Promise<Flock[]> {
  const db = await getDb();
  if (!db) return [];
  
  return db.select().from(flocks).where(eq(flocks.userId, userId));
}

export async function getFlocksByDeviceId(deviceId: number): Promise<Flock[]> {
  const db = await getDb();
  if (!db) return [];
  
  return db.select().from(flocks).where(eq(flocks.deviceId, deviceId));
}

export async function getFlockById(flockId: number): Promise<Flock | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  
  const result = await db.select().from(flocks).where(eq(flocks.id, flockId)).limit(1);
  return result[0];
}

export async function updateFlock(flockId: number, updates: Partial<Flock>): Promise<Flock | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  
  await db.update(flocks).set(updates).where(eq(flocks.id, flockId));
  return getFlockById(flockId);
}

// ============ Sensor Reading Queries ============

export async function createSensorReading(data: InsertSensorReading): Promise<SensorReading> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(sensorReadings).values(data);
  const newReading = await db.select().from(sensorReadings).where(eq(sensorReadings.id, Number(result[0].insertId))).limit(1);
  return newReading[0]!;
}

export async function getLatestReadingByDeviceId(deviceId: number): Promise<SensorReading | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  
  const result = await db
    .select()
    .from(sensorReadings)
    .where(eq(sensorReadings.deviceId, deviceId))
    .orderBy(desc(sensorReadings.timestamp))
    .limit(1);
  
  return result[0];
}

export async function getReadingsByDeviceIdAndTimeRange(
  deviceId: number,
  startTime: Date,
  endTime: Date
): Promise<SensorReading[]> {
  const db = await getDb();
  if (!db) return [];
  
  return db
    .select()
    .from(sensorReadings)
    .where(
      and(
        eq(sensorReadings.deviceId, deviceId),
        gte(sensorReadings.timestamp, startTime),
        lte(sensorReadings.timestamp, endTime)
      )
    )
    .orderBy(sensorReadings.timestamp);
}

// ============ Alert Threshold Queries ============

export async function createAlertThreshold(data: InsertAlertThreshold): Promise<AlertThreshold> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(alertThresholds).values(data);
  const newThreshold = await db.select().from(alertThresholds).where(eq(alertThresholds.id, Number(result[0].insertId))).limit(1);
  return newThreshold[0]!;
}

export async function getThresholdsByDeviceId(deviceId: number): Promise<AlertThreshold[]> {
  const db = await getDb();
  if (!db) return [];
  
  return db.select().from(alertThresholds).where(eq(alertThresholds.deviceId, deviceId));
}

export async function updateAlertThreshold(thresholdId: number, updates: Partial<AlertThreshold>): Promise<AlertThreshold | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  
  await db.update(alertThresholds).set(updates).where(eq(alertThresholds.id, thresholdId));
  const result = await db.select().from(alertThresholds).where(eq(alertThresholds.id, thresholdId)).limit(1);
  return result[0];
}

// ============ Alert Queries ============

export async function createAlert(data: InsertAlert): Promise<Alert> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(alerts).values(data);
  const newAlert = await db.select().from(alerts).where(eq(alerts.id, Number(result[0].insertId))).limit(1);
  return newAlert[0]!;
}

export async function getAlertById(alertId: number): Promise<Alert | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  
  const result = await db.select().from(alerts).where(eq(alerts.id, alertId)).limit(1);
  return result[0];
}

export async function getAlertsByDeviceId(deviceId: number, limit = 50): Promise<Alert[]> {
  const db = await getDb();
  if (!db) return [];
  
  return db
    .select()
    .from(alerts)
    .where(eq(alerts.deviceId, deviceId))
    .orderBy(desc(alerts.triggeredAt))
    .limit(limit);
}

export async function getActiveAlertsByDeviceId(deviceId: number): Promise<Alert[]> {
  const db = await getDb();
  if (!db) return [];
  
  return db
    .select()
    .from(alerts)
    .where(and(eq(alerts.deviceId, deviceId), eq(alerts.status, "active")))
    .orderBy(desc(alerts.triggeredAt));
}

export async function getAlertsByStatus(status: "active" | "acknowledged" | "resolved", limit = 100): Promise<Alert[]> {
  const db = await getDb();
  if (!db) return [];
  
  return db
    .select()
    .from(alerts)
    .where(eq(alerts.status, status))
    .orderBy(desc(alerts.triggeredAt))
    .limit(limit);
}

export async function updateAlert(alertId: number, updates: Partial<Alert>): Promise<Alert | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  
  await db.update(alerts).set(updates).where(eq(alerts.id, alertId));
  return getAlertById(alertId);
}

export async function acknowledgeAlert(alertId: number, userId: number): Promise<Alert | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  
  await db
    .update(alerts)
    .set({
      status: "acknowledged",
      acknowledgedAt: new Date(),
      acknowledgedBy: userId,
    })
    .where(eq(alerts.id, alertId));
  
  return getAlertById(alertId);
}

export async function resolveAlert(alertId: number, userId: number, notes?: string): Promise<Alert | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  
  await db
    .update(alerts)
    .set({
      status: "resolved",
      resolvedAt: new Date(),
      resolvedBy: userId,
      resolveNotes: notes,
    })
    .where(eq(alerts.id, alertId));
  
  return getAlertById(alertId);
}

export async function getAlertSummary(): Promise<{ active: number; acknowledged: number; resolved: number }> {
  const db = await getDb();
  if (!db) return { active: 0, acknowledged: 0, resolved: 0 };
  
  const activeAlerts = await db.select().from(alerts).where(eq(alerts.status, "active"));
  const acknowledgedAlerts = await db.select().from(alerts).where(eq(alerts.status, "acknowledged"));
  const resolvedAlerts = await db.select().from(alerts).where(eq(alerts.status, "resolved"));
  
  return {
    active: activeAlerts.length,
    acknowledged: acknowledgedAlerts.length,
    resolved: resolvedAlerts.length,
  };
}

// ============ Data Retention ============

/**
 * Delete sensor readings older than `daysToKeep` days.
 * Run periodically (e.g. daily) to prevent unbounded table growth.
 */
export async function pruneOldSensorReadings(daysToKeep = 30): Promise<number> {
  const db = await getDb();
  if (!db) return 0;

  const cutoff = new Date(Date.now() - daysToKeep * 24 * 60 * 60 * 1000);
  const result = await db
    .delete(sensorReadings)
    .where(lte(sensorReadings.timestamp, cutoff));

  const deleted = (result[0] as any).affectedRows ?? 0;
  console.log(`[Retention] Pruned ${deleted} sensor readings older than ${daysToKeep} days`);
  return deleted;
}

/**
 * Delete resolved alerts older than `daysToKeep` days.
 */
export async function pruneOldResolvedAlerts(daysToKeep = 90): Promise<number> {
  const db = await getDb();
  if (!db) return 0;

  const cutoff = new Date(Date.now() - daysToKeep * 24 * 60 * 60 * 1000);
  const result = await db
    .delete(alerts)
    .where(and(eq(alerts.status, "resolved"), lte(alerts.resolvedAt!, cutoff)));

  const deleted = (result[0] as any).affectedRows ?? 0;
  console.log(`[Retention] Pruned ${deleted} resolved alerts older than ${daysToKeep} days`);
  return deleted;
}
