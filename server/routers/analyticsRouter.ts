import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { getDevicesByUserId, getReadingsByDeviceIdAndTimeRange } from "../dbAdapter";

export const analyticsRouter = router({
  /**
   * Get sensor trends for a device over a time range
   */
  getSensorTrends: protectedProcedure
    .input(
      z.object({
        deviceId: z.number(),
        startTime: z.string(),
        endTime: z.string(),
      })
    )
    .query(async ({ ctx, input }) => {
      const devices = await getDevicesByUserId(ctx.user.id);
      if (!devices.find((d) => d.id === input.deviceId)) {
        throw new Error("Device not found or unauthorized");
      }

      const readings = await getReadingsByDeviceIdAndTimeRange(
        input.deviceId,
        new Date(input.startTime),
        new Date(input.endTime)
      );

      if (readings.length === 0) return { readings: [], stats: null };

      const motionValues = readings.map((r) => r.motionLevel ?? 0);
      const feedValues = readings.map((r) => r.feedLevel ?? 0);
      const tempValues = readings
        .filter((r) => r.temperature !== null)
        .map((r) => Number(r.temperature));

      const avg = (arr: number[]) =>
        arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null;
      const min = (arr: number[]) => (arr.length ? Math.min(...arr) : null);
      const max = (arr: number[]) => (arr.length ? Math.max(...arr) : null);

      return {
        readings,
        stats: {
          motion: { avg: avg(motionValues), min: min(motionValues), max: max(motionValues) },
          feed: { avg: avg(feedValues), min: min(feedValues), max: max(feedValues) },
          temperature: tempValues.length
            ? { avg: avg(tempValues), min: min(tempValues), max: max(tempValues) }
            : null,
        },
      };
    }),

  /**
   * Detect anomalies: readings that deviate significantly from the rolling average
   */
  getAnomalies: protectedProcedure
    .input(
      z.object({
        deviceId: z.number(),
        startTime: z.string(),
        endTime: z.string(),
      })
    )
    .query(async ({ ctx, input }) => {
      const devices = await getDevicesByUserId(ctx.user.id);
      if (!devices.find((d) => d.id === input.deviceId)) {
        throw new Error("Device not found or unauthorized");
      }

      const readings = await getReadingsByDeviceIdAndTimeRange(
        input.deviceId,
        new Date(input.startTime),
        new Date(input.endTime)
      );

      if (readings.length < 5) return [];

      const motionValues = readings.map((r) => r.motionLevel ?? 0);
      const feedValues = readings.map((r) => r.feedLevel ?? 0);

      const mean = (arr: number[]) => arr.reduce((a, b) => a + b, 0) / arr.length;
      const stddev = (arr: number[], m: number) =>
        Math.sqrt(arr.reduce((sum, v) => sum + Math.pow(v - m, 2), 0) / arr.length);

      const motionMean = mean(motionValues);
      const motionStd = stddev(motionValues, motionMean);
      const feedMean = mean(feedValues);
      const feedStd = stddev(feedValues, feedMean);

      const anomalies = readings
        .filter((r) => {
          const motionZ = motionStd > 0 ? Math.abs((r.motionLevel ?? 0) - motionMean) / motionStd : 0;
          const feedZ = feedStd > 0 ? Math.abs((r.feedLevel ?? 0) - feedMean) / feedStd : 0;
          return motionZ > 2 || feedZ > 2;
        })
        .map((r) => ({
          id: r.id,
          timestamp: r.timestamp,
          motionLevel: r.motionLevel,
          feedLevel: r.feedLevel,
          temperature: r.temperature,
          reason:
            motionStd > 0 && Math.abs((r.motionLevel ?? 0) - motionMean) / motionStd > 2
              ? "Unusual motion level"
              : "Unusual feed level",
        }));

      return anomalies;
    }),
});
