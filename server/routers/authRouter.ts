/**
 * Email/password authentication router.
 * Handles user registration, login, and admin approval workflow.
 */

import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { publicProcedure, protectedProcedure, adminProcedure, managerProcedure, router } from "../_core/trpc";
import { getUserByEmail, upsertUser, getAllUsers, updateUserStatus, updateUserRole, getApprovedUserEmails, getUsersByRole, deleteUser } from "../dbAdapter";
import { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";
import { getSessionCookieOptions } from "../_core/cookies";
import { sdk } from "../_core/sdk";
import { notifyEmail } from "../services/notificationService";

// ── Helpers ───────────────────────────────────────────────────────────────────

async function hashPassword(password: string): Promise<string> {
  const { createHash } = await import("crypto");
  return createHash("sha256").update(password + process.env.JWT_SECRET).digest("hex");
}

async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return (await hashPassword(password)) === hash;
}

// ── Router ────────────────────────────────────────────────────────────────────

export const authRouter = router({
  /**
   * Register a new user with email + password.
   * Account starts as "pending" until an admin approves it.
   */
  register: publicProcedure
    .input(z.object({
      name: z.string().min(2).max(100),
      email: z.string().email(),
      phone: z.string().min(7).max(20).optional(),
      password: z.string()
        .min(8, "Password must be at least 8 characters")
        .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
        .regex(/[0-9]/, "Password must contain at least one number"),
    }))
    .mutation(async ({ input }) => {
      const existing = await getUserByEmail(input.email);
      if (existing) {
        throw new TRPCError({ code: "CONFLICT", message: "An account with this email already exists." });
      }

      const passwordHash = await hashPassword(input.password);
      const openId = `email_${input.email.toLowerCase().replace(/[^a-z0-9]/g, "_")}`;

      await upsertUser({
        openId,
        name: input.name,
        email: input.email,
        phone: input.phone ?? null,
        passwordHash,
        loginMethod: "email",
        role: "worker",
        status: "pending",
        lastSignedIn: new Date(),
      });

      // Notify admins about the new registration
      await notifyAdminsOfNewUser(input.name, input.email);

      // Notify the registering user that their account is pending
      await notifyEmail(
        [input.email],
        "Your PoultryIoT registration is pending approval",
        pendingEmailHtml(input.name)
      ).catch(() => {});

      return { success: true, message: "Registration successful. Your account is pending admin approval." };
    }),

  /**
   * Login with email + password.
   * Only approved accounts can log in.
   */
  login: publicProcedure
    .input(z.object({
      email: z.string().email(),
      password: z.string().min(1),
    }))
    .mutation(async ({ ctx, input }) => {
      const user = await getUserByEmail(input.email);

      if (!user || !user.passwordHash) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Invalid email or password." });
      }

      const valid = await verifyPassword(input.password, user.passwordHash);
      if (!valid) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Invalid email or password." });
      }

      if (user.status === "pending") {
        throw new TRPCError({ code: "FORBIDDEN", message: "Your account is pending admin approval. You will be notified by email once approved." });
      }

      if (user.status === "rejected") {
        throw new TRPCError({ code: "FORBIDDEN", message: "Your account has been rejected. Contact the system administrator." });
      }

      // Update last signed in
      await upsertUser({ ...user, lastSignedIn: new Date() });

      // Create session token
      const sessionToken = await sdk.createSessionToken(user.openId, {
        name: user.name || "",
        expiresInMs: ONE_YEAR_MS,
      });

      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.cookie(COOKIE_NAME, sessionToken, { ...cookieOptions, maxAge: ONE_YEAR_MS });

      return { success: true, user: { id: user.id, name: user.name, email: user.email, role: user.role } };
    }),

  // ── Admin procedures ────────────────────────────────────────────────────────

  /**
   * List all registered users (admin only)
   */
  listUsers: adminProcedure.query(async () => {
    const users = await getAllUsers();
    return users.map(u => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      status: u.status,
      loginMethod: u.loginMethod,
      createdAt: u.createdAt,
      lastSignedIn: u.lastSignedIn,
      isSuperAdmin: u.openId === process.env.OWNER_OPEN_ID,
    }));
  }),

  /**
   * Approve a pending user with a role assignment (admin only)
   */
  approveUser: adminProcedure
    .input(z.object({
      userId: z.number(),
      role: z.enum(["worker", "manager", "admin"]).default("worker"),
    }))
    .mutation(async ({ input }) => {
      // Set role first, then approve
      await updateUserRole(input.userId, input.role);
      const user = await updateUserStatus(input.userId, "approved");
      if (!user) throw new TRPCError({ code: "NOT_FOUND", message: "User not found" });

      // Email the user with their assigned role and a link to the system
      if (user.email) {
        await notifyEmail(
          [user.email],
          "Your PoultryIoT account has been approved",
          approvalEmailHtml(user.name || user.email, input.role)
        );
      }

      return { success: true };
    }),

  /**
   * Reject a pending user (admin only)
   */
  rejectUser: adminProcedure
    .input(z.object({ userId: z.number() }))
    .mutation(async ({ input }) => {
      const user = await updateUserStatus(input.userId, "rejected");
      if (!user) throw new TRPCError({ code: "NOT_FOUND", message: "User not found" });
      return { success: true };
    }),

  /**
   * Change a user's role (admin only).
   * The owner/super-admin account's role cannot be changed.
   */
  setRole: adminProcedure
    .input(z.object({ userId: z.number(), role: z.enum(["worker", "manager", "admin"]) }))
    .mutation(async ({ input }) => {
      // Guard: prevent changing the owner's role
      const target = (await getAllUsers()).find(u => u.id === input.userId);
      if (target && target.openId === process.env.OWNER_OPEN_ID) {
        throw new TRPCError({ code: "FORBIDDEN", message: "The super admin account's role cannot be changed." });
      }
      const user = await updateUserRole(input.userId, input.role);
      if (!user) throw new TRPCError({ code: "NOT_FOUND", message: "User not found" });
      return { success: true };
    }),

  /**
   * Permanently delete a user account (admin only).
   * Cannot delete yourself or the owner/super-admin account.
   */
  deleteUser: adminProcedure
    .input(z.object({ userId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user.id === input.userId) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "You cannot delete your own account." });
      }
      // Guard: prevent deleting the owner account
      const target = (await getAllUsers()).find(u => u.id === input.userId);
      if (target && target.openId === process.env.OWNER_OPEN_ID) {
        throw new TRPCError({ code: "FORBIDDEN", message: "The super admin account cannot be deleted." });
      }
      const deleted = await deleteUser(input.userId);
      if (!deleted) throw new TRPCError({ code: "NOT_FOUND", message: "User not found" });
      return { success: true };
    }),

  /**
   * List staff directory — filtered by caller's role:
   * - worker: sees managers and admins only
   * - manager: sees all approved users
   * - admin: sees all users (including pending/rejected)
   */
  listStaff: protectedProcedure.query(async ({ ctx }) => {
    const role = ctx.user.role as string;
    const allUsers = await getAllUsers();

    let visible: typeof allUsers;
    if (role === "admin") {
      visible = allUsers;
    } else if (role === "manager") {
      visible = allUsers.filter(u => u.status === "approved");
    } else {
      // worker — only sees managers and admins
      visible = allUsers.filter(u => u.status === "approved" && (u.role === "manager" || u.role === "admin"));
    }

    return visible.map(u => ({
      id: u.id,
      name: u.name,
      email: u.email,
      phone: (u as any).phone ?? null,
      role: u.role,
      status: u.status,
      createdAt: u.createdAt,
      lastSignedIn: u.lastSignedIn,
    }));
  }),
});

// ── Email helpers ─────────────────────────────────────────────────────────────

const APP_URL = () => process.env.APP_URL || "http://localhost:3001";

async function notifyAdminsOfNewUser(name: string, email: string) {
  try {
    const { getAllUsers } = await import("../dbAdapter");
    const admins = (await getAllUsers())
      .filter(u => u.role === "admin" && u.status === "approved" && u.email)
      .map(u => u.email!);

    if (admins.length === 0) return;

    await notifyEmail(
      admins,
      "New user registration — approval required",
      `<!DOCTYPE html>
<html>
<body style="font-family:sans-serif;background:#0f1117;color:#e2e8f0;margin:0;padding:24px;">
  <div style="max-width:520px;margin:0 auto;background:#1e2130;border-radius:12px;overflow:hidden;border:1px solid #2d3148;">
    <div style="background:#3b82f6;padding:16px 24px;">
      <h2 style="margin:0;color:#fff;font-size:18px;">👤 New Registration</h2>
    </div>
    <div style="padding:24px;">
      <p><strong>${name}</strong> (${email}) has registered and is awaiting your approval.</p>
      <p>Log in to the PoultryIoT Monitor and go to <strong>User Management</strong> to approve or reject this account and assign their role.</p>
      <a href="${APP_URL()}/landing" style="display:inline-block;margin-top:16px;padding:10px 20px;background:#3b82f6;color:#fff;border-radius:8px;text-decoration:none;font-weight:600;">
        Open PoultryIoT Monitor
      </a>
    </div>
  </div>
</body>
</html>`
    );
  } catch { /* non-critical */ }
}

function pendingEmailHtml(name: string): string {
  return `<!DOCTYPE html>
<html>
<body style="font-family:sans-serif;background:#0f1117;color:#e2e8f0;margin:0;padding:24px;">
  <div style="max-width:520px;margin:0 auto;background:#1e2130;border-radius:12px;overflow:hidden;border:1px solid #2d3148;">
    <div style="background:#f59e0b;padding:16px 24px;">
      <h2 style="margin:0;color:#fff;font-size:18px;">⏳ Registration Received</h2>
    </div>
    <div style="padding:24px;">
      <p>Hi <strong>${name}</strong>,</p>
      <p>Thank you for registering on the <strong>PoultryIoT Monitor</strong>. Your account has been submitted and is currently <strong>pending approval</strong> by the system administrator.</p>
      <p>You will receive another email once your account has been reviewed and approved. This usually happens within 24 hours.</p>
      <p style="margin-top:20px;font-size:12px;color:#64748b;">
        If you did not register for this account, please ignore this email.
      </p>
    </div>
  </div>
</body>
</html>`;
}

const ROLE_DESCRIPTIONS: Record<string, string> = {
  worker:  "Farm Worker — you can monitor farm data, view alerts, and access the dashboard.",
  manager: "Farm Manager — you can manage devices, flocks, staff, and oversee farm operations.",
  admin:   "System Administrator — you have full access including user management and system settings.",
};

function approvalEmailHtml(name: string, role: string): string {
  const roleLabel = role.charAt(0).toUpperCase() + role.slice(1);
  const roleDesc = ROLE_DESCRIPTIONS[role] ?? "You have been granted access to the system.";
  const appUrl = APP_URL();

  return `<!DOCTYPE html>
<html>
<body style="font-family:sans-serif;background:#0f1117;color:#e2e8f0;margin:0;padding:24px;">
  <div style="max-width:520px;margin:0 auto;background:#1e2130;border-radius:12px;overflow:hidden;border:1px solid #2d3148;">
    <div style="background:#22c55e;padding:16px 24px;">
      <h2 style="margin:0;color:#fff;font-size:18px;">✅ Account Approved</h2>
    </div>
    <div style="padding:24px;">
      <p>Hi <strong>${name}</strong>,</p>
      <p>Your <strong>PoultryIoT Monitor</strong> account has been approved by the administrator.</p>
      <div style="background:#0f1117;border:1px solid #2d3148;border-radius:8px;padding:16px;margin:16px 0;">
        <p style="margin:0 0 4px;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:.05em;">Your Role</p>
        <p style="margin:0 0 8px;font-size:18px;font-weight:700;color:#22c55e;">${roleLabel}</p>
        <p style="margin:0;font-size:13px;color:#94a3b8;">${roleDesc}</p>
      </div>
      <p>You can now sign in and start using the system.</p>
      <a href="${appUrl}/landing" style="display:inline-block;margin-top:8px;padding:12px 24px;background:#22c55e;color:#fff;border-radius:8px;text-decoration:none;font-weight:700;font-size:15px;">
        Sign In to PoultryIoT Monitor →
      </a>
      <p style="margin-top:20px;font-size:12px;color:#64748b;">
        If the button doesn't work, copy this link: <a href="${appUrl}/landing" style="color:#60a5fa;">${appUrl}/landing</a>
      </p>
    </div>
  </div>
</body>
</html>`;
}
