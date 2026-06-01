import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import {
  createFlock,
  getFlocksByUserId,
  getFlocksByDeviceId,
  getFlockById,
  updateFlock,
  getDeviceById,
} from "../dbAdapter";

export const flockRouter = router({
  /**
   * List all flocks for the current user
   */
  list: protectedProcedure
    .input(z.object({ deviceId: z.number().optional() }))
    .query(async ({ ctx, input }) => {
      if (input.deviceId) {
        // Verify device ownership
        const device = await getDeviceById(input.deviceId);
        if (!device || device.userId !== ctx.user.id) {
          throw new Error("Device not found or unauthorized");
        }
        return getFlocksByDeviceId(input.deviceId);
      } else {
        return getFlocksByUserId(ctx.user.id);
      }
    }),

  /**
   * Create a new flock
   */
  create: protectedProcedure
    .input(
      z.object({
        deviceId: z.number(),
        name: z.string().min(1).max(255),
        birdCount: z.number().int().min(1).optional(),
        arrivalAge: z.number().int().min(0).default(1), // age in days when chicks arrived
        startDate: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const device = await getDeviceById(input.deviceId);
      if (!device || device.userId !== ctx.user.id) {
        throw new Error("Device not found or unauthorized");
      }

      return createFlock({
        userId: ctx.user.id,
        deviceId: input.deviceId,
        name: input.name,
        birdCount: input.birdCount,
        arrivalAge: input.arrivalAge,
        startDate: input.startDate ? new Date(input.startDate) : new Date(),
        status: "active",
      });
    }),

  /**
   * Get flock details
   */
  get: protectedProcedure
    .input(z.object({ flockId: z.number() }))
    .query(async ({ ctx, input }) => {
      const flock = await getFlockById(input.flockId);
      if (!flock || flock.userId !== ctx.user.id) {
        throw new Error("Flock not found or unauthorized");
      }
      return flock;
    }),

  /**
   * Update flock details
   */
  update: protectedProcedure
    .input(
      z.object({
        flockId: z.number(),
        name: z.string().min(1).max(255).optional(),
        birdCount: z.number().int().min(1).optional(),
        status: z.enum(["active", "completed", "archived"]).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const flock = await getFlockById(input.flockId);
      if (!flock || flock.userId !== ctx.user.id) {
        throw new Error("Flock not found or unauthorized");
      }

      const updates: Record<string, unknown> = {};
      if (input.name !== undefined) updates.name = input.name;
      if (input.birdCount !== undefined) updates.birdCount = input.birdCount;
      if (input.status !== undefined) {
        updates.status = input.status;
        if (input.status === "completed") {
          updates.endDate = new Date();
        }
      }

      return updateFlock(input.flockId, updates);
    }),

  /**
   * Close/complete a flock
   */
  close: protectedProcedure
    .input(z.object({ flockId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const flock = await getFlockById(input.flockId);
      if (!flock || flock.userId !== ctx.user.id) {
        throw new Error("Flock not found or unauthorized");
      }

      return updateFlock(input.flockId, {
        status: "completed",
        endDate: new Date(),
      });
    }),
});
