import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";

export const notificationRouter = router({
  /**
   * Get notification configuration status (are email notifications set up?)
   */
  getConfig: protectedProcedure.query(() => {
    return {
      emailConfigured: !!(
        process.env.SMTP_HOST &&
        process.env.SMTP_USER &&
        process.env.SMTP_PASS &&
        process.env.NOTIFY_EMAIL
      ),
      notifyEmail: process.env.NOTIFY_EMAIL
        ? process.env.NOTIFY_EMAIL.replace(/(.{2}).+(@.+)/, "$1***$2")
        : null,
    };
  }),

  /**
   * Send a test notification to verify email config
   */
  sendTest: protectedProcedure.mutation(async () => {
    const { notifyAlert } = await import("../services/notificationService");
    await notifyAlert({
      type: "custom",
      severity: "info",
      message: "This is a test notification from your Poultry IoT Monitor.",
      deviceName: "Test",
      deviceId: 0,
      alertId: 0,
      triggeredAt: new Date(),
    });
    return { success: true };
  }),
});
