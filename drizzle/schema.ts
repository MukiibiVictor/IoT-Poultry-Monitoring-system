import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, decimal, date, boolean, index } from "drizzle-orm/mysql-core";
import { relations } from "drizzle-orm";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** OAuth provider identifier or email-based unique ID. Unique per user. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  passwordHash: varchar("passwordHash", { length: 255 }), // set for email/password users
  loginMethod: varchar("loginMethod", { length: 64 }),
  phone: varchar("phone", { length: 32 }),
  role: mysqlEnum("role", ["worker", "manager", "admin"]).default("worker").notNull(),
  status: mysqlEnum("status", ["pending", "approved", "rejected"]).default("pending").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * Devices: ESP32 microcontroller nodes for sensor data collection
 */
export const devices = mysqlTable("devices", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  deviceId: varchar("deviceId", { length: 64 }).notNull().unique(),
  apiKey: varchar("apiKey", { length: 64 }).notNull().unique(),
  location: varchar("location", { length: 255 }),
  status: mysqlEnum("status", ["active", "inactive", "error"]).default("active").notNull(),
  lastHeartbeat: timestamp("lastHeartbeat"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => ({
  userIdIdx: index("devices_userId_idx").on(table.userId),
  apiKeyIdx: index("devices_apiKey_idx").on(table.apiKey),
}));

export type Device = typeof devices.$inferSelect;
export type InsertDevice = typeof devices.$inferInsert;

/**
 * Flocks: Poultry batches associated with devices
 */
export const flocks = mysqlTable("flocks", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  deviceId: int("deviceId").notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  birdCount: int("birdCount"),
  startDate: date("startDate"),
  endDate: date("endDate"),
  status: mysqlEnum("status", ["active", "completed", "archived"]).default("active").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => ({
  userIdIdx: index("flocks_userId_idx").on(table.userId),
  deviceIdIdx: index("flocks_deviceId_idx").on(table.deviceId),
}));

export type Flock = typeof flocks.$inferSelect;
export type InsertFlock = typeof flocks.$inferInsert;

/**
 * Sensor Readings: Time-series data from devices
 */
export const sensorReadings = mysqlTable("sensorReadings", {
  id: int("id").autoincrement().primaryKey(),
  deviceId: int("deviceId").notNull(),
  motionLevel: int("motionLevel"),
  feedLevel: int("feedLevel"),
  temperature: decimal("temperature", { precision: 5, scale: 2 }),
  humidity: decimal("humidity", { precision: 5, scale: 2 }),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
}, (table) => ({
  deviceTimestampIdx: index("sensorReadings_deviceId_timestamp_idx").on(table.deviceId, table.timestamp),
}));

export type SensorReading = typeof sensorReadings.$inferSelect;
export type InsertSensorReading = typeof sensorReadings.$inferInsert;

/**
 * Alert Thresholds: Configurable thresholds per device
 */
export const alertThresholds = mysqlTable("alertThresholds", {
  id: int("id").autoincrement().primaryKey(),
  deviceId: int("deviceId").notNull(),
  type: mysqlEnum("type", ["low_feed", "no_motion", "high_temperature"]).notNull(),
  threshold: int("threshold"),
  duration: int("duration"),
  enabled: boolean("enabled").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => ({
  deviceIdIdx: index("alertThresholds_deviceId_idx").on(table.deviceId),
}));

export type AlertThreshold = typeof alertThresholds.$inferSelect;
export type InsertAlertThreshold = typeof alertThresholds.$inferInsert;

/**
 * Alerts: Threshold-based notifications with lifecycle tracking
 */
export const alerts = mysqlTable("alerts", {
  id: int("id").autoincrement().primaryKey(),
  deviceId: int("deviceId").notNull(),
  flockId: int("flockId"),
  type: mysqlEnum("type", ["low_feed", "no_motion", "high_temperature", "device_offline", "custom"]).notNull(),
  severity: mysqlEnum("severity", ["info", "warning", "critical"]).default("warning").notNull(),
  message: text("message"),
  status: mysqlEnum("status", ["active", "acknowledged", "resolved"]).default("active").notNull(),
  triggeredAt: timestamp("triggeredAt").defaultNow().notNull(),
  acknowledgedAt: timestamp("acknowledgedAt"),
  resolvedAt: timestamp("resolvedAt"),
  acknowledgedBy: int("acknowledgedBy"),
  resolvedBy: int("resolvedBy"),
  resolveNotes: text("resolveNotes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => ({
  deviceIdIdx: index("alerts_deviceId_idx").on(table.deviceId),
  statusIdx: index("alerts_status_idx").on(table.status),
  triggeredAtIdx: index("alerts_triggeredAt_idx").on(table.triggeredAt),
}));

export type Alert = typeof alerts.$inferSelect;
export type InsertAlert = typeof alerts.$inferInsert;

/**
 * Relations for type-safe queries
 */
export const usersRelations = relations(users, ({ many }) => ({
  devices: many(devices),
  flocks: many(flocks),
  alerts: many(alerts),
}));

export const devicesRelations = relations(devices, ({ one, many }) => ({
  user: one(users, { fields: [devices.userId], references: [users.id] }),
  flocks: many(flocks),
  readings: many(sensorReadings),
  thresholds: many(alertThresholds),
  alerts: many(alerts),
}));

export const flocksRelations = relations(flocks, ({ one, many }) => ({
  user: one(users, { fields: [flocks.userId], references: [users.id] }),
  device: one(devices, { fields: [flocks.deviceId], references: [devices.id] }),
  alerts: many(alerts),
}));

export const sensorReadingsRelations = relations(sensorReadings, ({ one }) => ({
  device: one(devices, { fields: [sensorReadings.deviceId], references: [devices.id] }),
}));

export const alertThresholdsRelations = relations(alertThresholds, ({ one }) => ({
  device: one(devices, { fields: [alertThresholds.deviceId], references: [devices.id] }),
}));

export const alertsRelations = relations(alerts, ({ one }) => ({
  device: one(devices, { fields: [alerts.deviceId], references: [devices.id] }),
  flock: one(flocks, { fields: [alerts.flockId], references: [flocks.id] }),
  acknowledgedByUser: one(users, { fields: [alerts.acknowledgedBy], references: [users.id] }),
  resolvedByUser: one(users, { fields: [alerts.resolvedBy], references: [users.id] }),
}));