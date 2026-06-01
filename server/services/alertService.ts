import {
  getThresholdsByDeviceId,
  getLatestReadingByDeviceId,
  getActiveAlertsByDeviceId,
  createAlert,
  updateAlert,
  getDeviceById,
} from "../dbAdapter";
import type { SensorReading, Device } from "../../drizzle/schema";
import { notifyAlert } from "./notificationService";

/**
 * Alert Service: Handles alert generation and threshold evaluation
 */

export interface AlertEvaluationResult {
  alertsTriggered: Array<{ type: string; severity: string; message: string }>;
  alertsResolved: Array<{ id: number; type: string }>;
}

/**
 * Evaluate sensor reading against thresholds and generate/resolve alerts
 */
export async function evaluateSensorReading(
  deviceId: number,
  reading: SensorReading
): Promise<AlertEvaluationResult> {
  const thresholds = await getThresholdsByDeviceId(deviceId);
  const activeAlerts = await getActiveAlertsByDeviceId(deviceId);
  const device = await getDeviceById(deviceId);

  if (!device) {
    throw new Error(`Device ${deviceId} not found`);
  }

  const alertsTriggered: AlertEvaluationResult["alertsTriggered"] = [];
  const alertsResolved: AlertEvaluationResult["alertsResolved"] = [];

  // Evaluate each threshold
  for (const threshold of thresholds) {
    if (!threshold.enabled) continue;

    const existingAlert = activeAlerts.find((a) => a.type === threshold.type);

    switch (threshold.type) {
      case "low_feed":
        if (reading.feedLevel !== null && reading.feedLevel < (threshold.threshold || 20)) {
          if (!existingAlert) {
            const alert = await createAlert({
              deviceId, type: "low_feed", severity: "warning",
              message: `Feed level critically low: ${reading.feedLevel}%`,
              status: "active", triggeredAt: new Date(),
            });
            notifyAlert({ type: "low_feed", severity: "warning", message: alert.message || "", deviceName: device.name, deviceId, alertId: alert.id, triggeredAt: new Date() }).catch(() => {});
            alertsTriggered.push({ type: "low_feed", severity: "warning", message: alert.message || "" });
          }
        } else if (existingAlert && reading.feedLevel !== null && reading.feedLevel >= (threshold.threshold || 20) + 10) {
          await updateAlert(existingAlert.id, { status: "resolved", resolvedAt: new Date() });
          alertsResolved.push({ id: existingAlert.id, type: "low_feed" });
        }
        break;

      case "no_motion":
        if (reading.motionLevel !== null && reading.motionLevel < (threshold.threshold || 10)) {
          if (!existingAlert) {
            const alert = await createAlert({
              deviceId, type: "no_motion", severity: "warning",
              message: `No motion detected. Motion level: ${reading.motionLevel}%`,
              status: "active", triggeredAt: new Date(),
            });
            notifyAlert({ type: "no_motion", severity: "warning", message: alert.message || "", deviceName: device.name, deviceId, alertId: alert.id, triggeredAt: new Date() }).catch(() => {});
            alertsTriggered.push({ type: "no_motion", severity: "warning", message: alert.message || "" });
          }
        } else if (existingAlert && reading.motionLevel !== null && reading.motionLevel >= (threshold.threshold || 10) + 5) {
          await updateAlert(existingAlert.id, { status: "resolved", resolvedAt: new Date() });
          alertsResolved.push({ id: existingAlert.id, type: "no_motion" });
        }
        break;

      case "high_temperature":
        if (reading.temperature !== null && Number(reading.temperature) > (threshold.threshold || 35)) {
          if (!existingAlert) {
            const alert = await createAlert({
              deviceId, type: "high_temperature", severity: "critical",
              message: `Temperature exceeds safe range: ${reading.temperature}°C`,
              status: "active", triggeredAt: new Date(),
            });
            notifyAlert({ type: "high_temperature", severity: "critical", message: alert.message || "", deviceName: device.name, deviceId, alertId: alert.id, triggeredAt: new Date() }).catch(() => {});
            alertsTriggered.push({ type: "high_temperature", severity: "critical", message: alert.message || "" });
          }
        } else if (existingAlert && reading.temperature !== null && Number(reading.temperature) <= (threshold.threshold || 35) - 2) {
          await updateAlert(existingAlert.id, { status: "resolved", resolvedAt: new Date() });
          alertsResolved.push({ id: existingAlert.id, type: "high_temperature" });
        }
        break;
    }
  }

  return { alertsTriggered, alertsResolved };
}

/**
 * Check device heartbeat and create offline alert if needed
 */
export async function checkDeviceHeartbeat(device: Device): Promise<void> {
  const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
  const isOffline = !device.lastHeartbeat || device.lastHeartbeat < fiveMinutesAgo;

  const activeAlerts = await getActiveAlertsByDeviceId(device.id);
  const offlineAlert = activeAlerts.find((a) => a.type === "device_offline");

  if (isOffline && !offlineAlert) {
    const alert = await createAlert({
      deviceId: device.id,
      type: "device_offline",
      severity: "critical",
      message: `Device ${device.name} is offline. Last heartbeat: ${device.lastHeartbeat?.toISOString() || "never"}`,
      status: "active",
      triggeredAt: new Date(),
    });
    notifyAlert({ type: "device_offline", severity: "critical", message: alert.message || "", deviceName: device.name, deviceId: device.id, alertId: alert.id, triggeredAt: new Date() }).catch(() => {});
  } else if (!isOffline && offlineAlert) {
    // Device is back online, resolve alert
    await updateAlert(offlineAlert.id, { status: "resolved", resolvedAt: new Date() });
  }
}

/**
 * Get default thresholds for a new device
 */
export function getDefaultThresholds() {
  return [
    { type: "low_feed" as const, threshold: 20, duration: 60, enabled: true },
    { type: "no_motion" as const, threshold: 10, duration: 300, enabled: true },
    { type: "high_temperature" as const, threshold: 35, duration: 120, enabled: true },
  ];
}
