import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import {
  createDevice,
  getDevicesByUserId,
  getDeviceById,
  updateDevice,
  getThresholdsByDeviceId,
  updateAlertThreshold,
  createAlertThreshold,
} from "../dbAdapter";
import { getDefaultThresholds } from "../services/alertService";

export const deviceRouter = router({
  /**
   * List all devices for the current user
   */
  list: protectedProcedure.query(async ({ ctx }) => {
    return getDevicesByUserId(ctx.user.id);
  }),

  /**
   * Create a new device
   */
  create: protectedProcedure
    .input(
      z.object({
        name: z.string().min(1).max(255),
        location: z.string().max(255).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const deviceId = `ESP32_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const apiKey = `pk_${crypto.randomUUID().replace(/-/g, "")}`;

      const device = await createDevice({
        userId: ctx.user.id,
        name: input.name,
        deviceId,
        apiKey,
        location: input.location,
        status: "active",
      });

      // Initialize default thresholds
      const defaults = getDefaultThresholds();
      for (const threshold of defaults) {
        await createAlertThreshold({
          deviceId: device.id,
          type: threshold.type,
          threshold: threshold.threshold,
          duration: threshold.duration,
          enabled: threshold.enabled,
        });
      }

      return device;
    }),

  /**
   * Get device details
   */
  get: protectedProcedure
    .input(z.object({ deviceId: z.number() }))
    .query(async ({ ctx, input }) => {
      const device = await getDeviceById(input.deviceId);
      if (!device || device.userId !== ctx.user.id) {
        throw new Error("Device not found or unauthorized");
      }
      return device;
    }),

  /**
   * Update device details
   */
  update: protectedProcedure
    .input(
      z.object({
        deviceId: z.number(),
        name: z.string().min(1).max(255).optional(),
        location: z.string().max(255).optional(),
        status: z.enum(["active", "inactive", "error"]).optional(),
        cameraUrl: z.string().url().optional().or(z.literal("")),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const device = await getDeviceById(input.deviceId);
      if (!device || device.userId !== ctx.user.id) {
        throw new Error("Device not found or unauthorized");
      }

      const updates: Record<string, unknown> = {};
      if (input.name !== undefined) updates.name = input.name;
      if (input.location !== undefined) updates.location = input.location;
      if (input.status !== undefined) updates.status = input.status;
      if (input.cameraUrl !== undefined) updates.cameraUrl = input.cameraUrl;

      return updateDevice(input.deviceId, updates);
    }),

  /**
   * Delete/deactivate a device
   */
  delete: protectedProcedure
    .input(z.object({ deviceId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const device = await getDeviceById(input.deviceId);
      if (!device || device.userId !== ctx.user.id) {
        throw new Error("Device not found or unauthorized");
      }

      return updateDevice(input.deviceId, { status: "inactive" });
    }),

  /**
   * Get alert thresholds for a device
   */
  getThresholds: protectedProcedure
    .input(z.object({ deviceId: z.number() }))
    .query(async ({ ctx, input }) => {
      const device = await getDeviceById(input.deviceId);
      if (!device || device.userId !== ctx.user.id) {
        throw new Error("Device not found or unauthorized");
      }

      return getThresholdsByDeviceId(input.deviceId);
    }),

  /**
   * Update alert threshold
   */
  updateThreshold: protectedProcedure
    .input(
      z.object({
        deviceId: z.number(),
        thresholdId: z.number(),
        threshold: z.number().optional(),
        duration: z.number().optional(),
        enabled: z.boolean().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const device = await getDeviceById(input.deviceId);
      if (!device || device.userId !== ctx.user.id) {
        throw new Error("Device not found or unauthorized");
      }

      const updates: Record<string, unknown> = {};
      if (input.threshold !== undefined) updates.threshold = input.threshold;
      if (input.duration !== undefined) updates.duration = input.duration;
      if (input.enabled !== undefined) updates.enabled = input.enabled;

      return updateAlertThreshold(input.thresholdId, updates);
    }),

  /**
   * Get latest sensor reading for a device
   */
  getLatestReading: protectedProcedure
    .input(z.object({ deviceId: z.number() }))
    .query(async ({ ctx, input }) => {
      const device = await getDeviceById(input.deviceId);
      if (!device || device.userId !== ctx.user.id) {
        throw new Error("Device not found or unauthorized");
      }

      const { getLatestReadingByDeviceId } = await import("../dbAdapter");
      return getLatestReadingByDeviceId(input.deviceId);
    }),

  /**
   * Simulate a sensor reading for testing (dev only)
   */
  simulateReading: protectedProcedure
    .input(z.object({ deviceId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const device = await getDeviceById(input.deviceId);
      if (!device || device.userId !== ctx.user.id) {
        throw new Error("Device not found or unauthorized");
      }

      const { createSensorReading } = await import("../dbAdapter");
      const { evaluateSensorReading } = await import("../services/alertService");

      // Generate random but realistic values
      const reading = await createSensorReading({
        deviceId: input.deviceId,
        motionLevel: Math.floor(Math.random() * 60) + 20, // 20-80%
        feedLevel: Math.floor(Math.random() * 70) + 15,   // 15-85%
        temperature: String((Math.random() * 10 + 22).toFixed(1)), // 22-32°C
        humidity: String((Math.random() * 20 + 50).toFixed(1)),    // 50-70%
        timestamp: new Date(),
      });

      await updateDevice(input.deviceId, { lastHeartbeat: new Date(), status: "active" });
      const evaluation = await evaluateSensorReading(input.deviceId, reading);

      return { reading, alerts: evaluation.alertsTriggered };
    }),
});
