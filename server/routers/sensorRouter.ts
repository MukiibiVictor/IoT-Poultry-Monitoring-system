import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { publicProcedure, router } from "../_core/trpc";
import {
  getDeviceByApiKey,
  updateDevice,
  createSensorReading,
  createAlertThreshold,
  getThresholdsByDeviceId,
} from "../dbAdapter";
import { evaluateSensorReading, getDefaultThresholds } from "../services/alertService";
import { checkRateLimit } from "../services/rateLimiter";

export const sensorRouter = router({
  /**
   * Ingest sensor data from ESP32 device.
   * Requires the device's API key in the `x-api-key` header or as `apiKey` in the body.
   * Rate limited to 60 requests/minute per device.
   */
  ingest: publicProcedure
    .input(
      z.object({
        apiKey: z.string().min(1),
        motionLevel: z.number().int().min(0).max(100).optional(),
        feedLevel: z.number().int().min(0).max(100).optional(),
        temperature: z.number().optional(),
        humidity: z.number().optional(),
      })
    )
    .mutation(async ({ input }) => {
      // Rate limit by API key before hitting the DB
      if (!checkRateLimit(input.apiKey)) {
        throw new TRPCError({
          code: "TOO_MANY_REQUESTS",
          message: "Rate limit exceeded. Max 60 requests per minute per device.",
        });
      }

      // Authenticate device by API key
      const device = await getDeviceByApiKey(input.apiKey);
      if (!device) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "Invalid API key",
        });
      }

      if (device.status === "inactive") {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Device is inactive",
        });
      }

      // Update heartbeat
      await updateDevice(device.id, {
        lastHeartbeat: new Date(),
        status: "active",
      });

      // Store reading
      const reading = await createSensorReading({
        deviceId: device.id,
        motionLevel: input.motionLevel,
        feedLevel: input.feedLevel,
        temperature: input.temperature ? String(input.temperature) : undefined,
        humidity: input.humidity ? String(input.humidity) : undefined,
        timestamp: new Date(),
      });

      // Evaluate thresholds and generate alerts
      const evaluation = await evaluateSensorReading(device.id, reading);

      return {
        success: true,
        readingId: reading.id,
        deviceId: device.id,
        alerts: evaluation.alertsTriggered,
      };
    }),

  /**
   * Initialize default thresholds for a new device (authenticated by API key).
   */
  initializeThresholds: publicProcedure
    .input(z.object({ apiKey: z.string().min(1) }))
    .mutation(async ({ input }) => {
      const device = await getDeviceByApiKey(input.apiKey);
      if (!device) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Invalid API key" });
      }

      const existingThresholds = await getThresholdsByDeviceId(device.id);
      if (existingThresholds.length > 0) {
        return { success: false, message: "Thresholds already initialized" };
      }

      const defaults = getDefaultThresholds();
      const created = [];
      for (const threshold of defaults) {
        const t = await createAlertThreshold({
          deviceId: device.id,
          type: threshold.type,
          threshold: threshold.threshold,
          duration: threshold.duration,
          enabled: threshold.enabled,
        });
        created.push(t);
      }

      return { success: true, thresholds: created };
    }),
});
