import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import {
  getAlertsByDeviceId,
  getAlertsByStatus,
  getAlertById,
  acknowledgeAlert,
  resolveAlert,
  getAlertSummary,
  getDeviceById,
} from "../dbAdapter";
import { cache } from "../services/cache";

export const alertRouter = router({
  /**
   * Get alert summary (counts by status)
   */
  summary: protectedProcedure.query(async () => {
    return getAlertSummary();
  }),

  /**
   * List alerts with optional filtering and pagination
   */
  list: protectedProcedure
    .input(z.object({
      deviceId: z.number().optional(),
      status: z.enum(["active", "acknowledged", "resolved"]).optional(),
      limit: z.number().int().min(1).max(100).default(20),
      page: z.number().int().min(1).default(1),
    }))
    .query(async ({ ctx, input }) => {
      const offset = (input.page - 1) * input.limit;
      const fetchLimit = input.limit + 1; // fetch one extra to detect next page

      let alerts: Awaited<ReturnType<typeof getAlertsByStatus>>;

      if (input.deviceId) {
        const device = await getDeviceById(input.deviceId);
        if (!device || device.userId !== ctx.user.id) {
          throw new Error("Device not found or unauthorized");
        }
        const all = await getAlertsByDeviceId(input.deviceId, fetchLimit + offset);
        alerts = all.slice(offset);
        if (input.status) alerts = alerts.filter((a) => a.status === input.status);
      } else if (input.status) {
        const all = await getAlertsByStatus(input.status, fetchLimit + offset);
        alerts = all.slice(offset);
      } else {
        const active = await getAlertsByStatus("active", fetchLimit + offset);
        const acknowledged = await getAlertsByStatus("acknowledged", fetchLimit + offset);
        const combined = [...active, ...acknowledged]
          .sort((a, b) => new Date(b.triggeredAt).getTime() - new Date(a.triggeredAt).getTime());
        alerts = combined.slice(offset);
      }

      const hasNextPage = alerts.length > input.limit;
      return {
        alerts: alerts.slice(0, input.limit),
        hasNextPage,
        page: input.page,
        limit: input.limit,
      };
    }),

  /**
   * Get alert details
   */
  get: protectedProcedure
    .input(z.object({ alertId: z.number() }))
    .query(async ({ input }) => {
      return getAlertById(input.alertId);
    }),

  /**
   * Acknowledge an alert
   */
  acknowledge: protectedProcedure
    .input(z.object({ alertId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const alert = await getAlertById(input.alertId);
      if (!alert) throw new Error("Alert not found");
      const result = await acknowledgeAlert(input.alertId, ctx.user.id);
      cache.invalidate("alert:summary");
      cache.invalidate("alerts:active");
      return result;
    }),

  /**
   * Resolve an alert
   */
  resolve: protectedProcedure
    .input(z.object({
      alertId: z.number(),
      notes: z.string().max(1000).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const alert = await getAlertById(input.alertId);
      if (!alert) throw new Error("Alert not found");
      const result = await resolveAlert(input.alertId, ctx.user.id, input.notes);
      cache.invalidate("alert:summary");
      cache.invalidate("alerts:active");
      return result;
    }),

  /**
   * Get alert history for a device
   */
  history: protectedProcedure
    .input(
      z.object({
        deviceId: z.number(),
        limit: z.number().int().min(1).max(500).default(100),
      })
    )
    .query(async ({ ctx, input }) => {
      const device = await getDeviceById(input.deviceId);
      if (!device || device.userId !== ctx.user.id) {
        throw new Error("Device not found or unauthorized");
      }

      return getAlertsByDeviceId(input.deviceId, input.limit);
    }),
});
