import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import {
  getDevicesByUserId,
  getLatestReadingByDeviceId,
  getReadingsByDeviceIdAndTimeRange,
  getAlertSummary,
  getActiveAlertsByDeviceId,
} from "../dbAdapter";
import { cache } from "../services/cache";

const SUMMARY_TTL  = 10_000; // 10 seconds
const DEVICES_TTL  = 15_000; // 15 seconds
const READINGS_TTL =  5_000; //  5 seconds

export const dashboardRouter = router({
  /**
   * Get current readings for all user devices (cached 5s)
   */
  getCurrentReadings: protectedProcedure.query(async ({ ctx }) => {
    const devices = await cache.wrap(
      `devices:${ctx.user.id}`,
      DEVICES_TTL,
      () => getDevicesByUserId(ctx.user.id)
    );
    const readings = await Promise.all(
      devices.map(async (device) => {
        const latestReading = await cache.wrap(
          `reading:latest:${device.id}`,
          READINGS_TTL,
          () => getLatestReadingByDeviceId(device.id)
        );
        return { device, reading: latestReading };
      })
    );
    return readings;
  }),

  /**
   * Get readings for a specific device over a time range
   */
  getDeviceReadings: protectedProcedure
    .input(z.object({
      deviceId: z.number(),
      startTime: z.string(),
      endTime: z.string(),
    }))
    .query(async ({ ctx, input }) => {
      const devices = await cache.wrap(
        `devices:${ctx.user.id}`,
        DEVICES_TTL,
        () => getDevicesByUserId(ctx.user.id)
      );
      if (!devices.find((d) => d.id === input.deviceId)) {
        throw new Error("Device not found or unauthorized");
      }
      return getReadingsByDeviceIdAndTimeRange(
        input.deviceId,
        new Date(input.startTime),
        new Date(input.endTime)
      );
    }),

  /**
   * Get alert summary (cached 10s)
   */
  getAlertSummary: protectedProcedure.query(async () => {
    return cache.wrap("alert:summary", SUMMARY_TTL, () => getAlertSummary());
  }),

  /**
   * Get active alerts for all user devices (cached 10s)
   */
  getActiveAlerts: protectedProcedure.query(async ({ ctx }) => {
    const devices = await cache.wrap(
      `devices:${ctx.user.id}`,
      DEVICES_TTL,
      () => getDevicesByUserId(ctx.user.id)
    );
    return cache.wrap(
      `alerts:active:${ctx.user.id}`,
      SUMMARY_TTL,
      async () => {
        const all = await Promise.all(
          devices.map((d) => getActiveAlertsByDeviceId(d.id))
        );
        return all.flat();
      }
    );
  }),

  /**
   * Get device status summary (cached 15s)
   */
  getDeviceStatus: protectedProcedure.query(async ({ ctx }) => {
    const devices = await cache.wrap(
      `devices:${ctx.user.id}`,
      DEVICES_TTL,
      () => getDevicesByUserId(ctx.user.id)
    );
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
    return devices.map((device) => ({
      id: device.id,
      name: device.name,
      location: device.location,
      status: device.status,
      isOnline: device.lastHeartbeat && device.lastHeartbeat > fiveMinutesAgo,
      lastHeartbeat: device.lastHeartbeat,
      createdAt: device.createdAt,
    }));
  }),
});
