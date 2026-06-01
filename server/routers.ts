import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import { sensorRouter } from "./routers/sensorRouter";
import { deviceRouter } from "./routers/deviceRouter";
import { alertRouter } from "./routers/alertRouter";
import { flockRouter } from "./routers/flockRouter";
import { dashboardRouter } from "./routers/dashboardRouter";
import { analyticsRouter } from "./routers/analyticsRouter";
import { serialRouter } from "./routers/serialRouter";
import { notificationRouter } from "./routers/notificationRouter";
import { authRouter } from "./routers/authRouter";

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
    register: authRouter.register,
    login: authRouter.login,
    listUsers: authRouter.listUsers,
    approveUser: authRouter.approveUser,
    rejectUser: authRouter.rejectUser,
    setRole: authRouter.setRole,
    deleteUser: authRouter.deleteUser,
    listStaff: authRouter.listStaff,
  }),
  sensor: sensorRouter,
  devices: deviceRouter,
  alerts: alertRouter,
  flocks: flockRouter,
  dashboard: dashboardRouter,
  analytics: analyticsRouter,
  serial: serialRouter,
  notifications: notificationRouter,
});

export type AppRouter = typeof appRouter;
