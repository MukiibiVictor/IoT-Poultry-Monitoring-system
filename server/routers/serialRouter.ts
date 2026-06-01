import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { serialService } from "../services/serialService";
import { getDevicesByUserId, createSensorReading } from "../dbAdapter";
import { evaluateSensorReading } from "../services/alertService";

export const serialRouter = router({
  /**
   * List available serial/COM ports on the server machine
   */
  listPorts: protectedProcedure.query(async () => {
    return serialService.listPorts();
  }),

  /**
   * Get current serial connection status and latest reading
   */
  getStatus: protectedProcedure.query(async () => {
    return serialService.getStatus();
  }),

  /**
   * Connect to a serial port and start reading temperature data.
   * Optionally link to a device so readings are stored and alerts fire.
   */
  connect: protectedProcedure
    .input(z.object({
      port: z.string().min(1),
      baudRate: z.number().int().default(9600),
      deviceId: z.number().int().optional(), // link to a registered device
    }))
    .mutation(async ({ ctx, input }) => {
      // Verify device ownership if linking
      if (input.deviceId) {
        const devices = await getDevicesByUserId(ctx.user.id);
        if (!devices.find(d => d.id === input.deviceId)) {
          throw new Error("Device not found or unauthorized");
        }
      }

      await serialService.connect(input.port, input.baudRate);

      // If linked to a device, store every reading and evaluate alerts
      if (input.deviceId) {
        const deviceId = input.deviceId;
        serialService.on("reading", async (reading) => {
          try {
            const stored = await createSensorReading({
              deviceId,
              temperature: reading.temperature !== undefined ? String(reading.temperature) : undefined,
              humidity: reading.humidity !== undefined ? String(reading.humidity) : undefined,
              motionLevel: reading.motionLevel,
              feedLevel: reading.feedLevel,
              timestamp: reading.timestamp,
            });
            await evaluateSensorReading(deviceId, stored);
          } catch (err) {
            console.error("[Serial] Failed to store reading:", err);
          }
        });
      }

      return { success: true, port: input.port };
    }),

  /**
   * Disconnect from the current serial port
   */
  disconnect: protectedProcedure.mutation(async () => {
    await serialService.disconnect();
    return { success: true };
  }),
});
