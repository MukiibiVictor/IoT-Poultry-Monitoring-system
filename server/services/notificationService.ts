/**
 * Notification Service
 *
 * Delivers alerts through two channels:
 *  1. Email (SMTP via nodemailer) — configure SMTP_* env vars
 *  2. Server-Sent Events (SSE) — browser receives real-time push without polling
 *
 * Email env vars:
 *   SMTP_HOST     e.g. smtp.gmail.com
 *   SMTP_PORT     e.g. 587
 *   SMTP_USER     your email address
 *   SMTP_PASS     app password / SMTP password
 *   SMTP_FROM     display name + address, e.g. "PoultryIoT <you@gmail.com>"
 *   NOTIFY_EMAIL  recipient address (farm manager)
 */

import { EventEmitter } from "events";
import type { Response } from "express";

// ── SSE broadcast ─────────────────────────────────────────────────────────────

class SSEBroadcaster extends EventEmitter {
  private clients = new Set<Response>();

  addClient(res: Response) {
    this.clients.add(res);
    res.on("close", () => this.clients.delete(res));
  }

  broadcast(event: string, data: unknown) {
    const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    this.clients.forEach(res => {
      try { res.write(payload); } catch { this.clients.delete(res); }
    });
  }

  get clientCount() { return this.clients.size; }
}

export const sseBroadcaster = new SSEBroadcaster();

// ── Email ─────────────────────────────────────────────────────────────────────

async function sendEmail(to: string | string[], subject: string, html: string): Promise<boolean> {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) return false;

  const recipients = Array.isArray(to) ? to : [to];
  if (recipients.length === 0) return false;

  try {
    const nodemailer = await import("nodemailer");
    const transporter = nodemailer.createTransport({
      host,
      port: Number(process.env.SMTP_PORT ?? 587),
      secure: process.env.SMTP_PORT === "465",
      auth: { user, pass },
    });

    await transporter.sendMail({
      from: process.env.SMTP_FROM ?? user,
      to: recipients.join(", "),
      subject,
      html,
    });

    console.log(`[Notification] Email sent to ${recipients.length} recipient(s): ${subject}`);
    return true;
  } catch (err: any) {
    console.error("[Notification] Email failed:", err.message);
    return false;
  }
}

// ── Alert email template ──────────────────────────────────────────────────────

function alertEmailHtml(alert: {
  type: string; severity: string; message: string; deviceName: string; triggeredAt: Date;
}): string {
  const severityColor = alert.severity === "critical" ? "#ef4444" : "#f59e0b";
  const icon = { low_feed: "🌾", no_motion: "🚫", high_temperature: "🌡️", device_offline: "📡" }[alert.type] ?? "⚠️";

  return `
<!DOCTYPE html>
<html>
<body style="font-family:sans-serif;background:#0f1117;color:#e2e8f0;margin:0;padding:24px;">
  <div style="max-width:520px;margin:0 auto;background:#1e2130;border-radius:12px;overflow:hidden;border:1px solid #2d3148;">
    <div style="background:${severityColor};padding:16px 24px;">
      <h2 style="margin:0;color:#fff;font-size:18px;">${icon} Poultry IoT Alert</h2>
    </div>
    <div style="padding:24px;">
      <p style="margin:0 0 8px;font-size:13px;color:#94a3b8;text-transform:uppercase;letter-spacing:.05em;">
        ${alert.severity.toUpperCase()} · ${alert.type.replace(/_/g, " ").toUpperCase()}
      </p>
      <p style="margin:0 0 20px;font-size:16px;color:#f1f5f9;">${alert.message}</p>
      <table style="width:100%;border-collapse:collapse;font-size:13px;">
        <tr><td style="padding:6px 0;color:#94a3b8;">Device</td><td style="color:#f1f5f9;">${alert.deviceName}</td></tr>
        <tr><td style="padding:6px 0;color:#94a3b8;">Time</td><td style="color:#f1f5f9;">${alert.triggeredAt.toLocaleString("en-UG", { timeZone: "Africa/Nairobi" })} EAT</td></tr>
      </table>
      <p style="margin:20px 0 0;font-size:12px;color:#64748b;">
        Log in to your Poultry IoT Monitor to acknowledge or resolve this alert.
      </p>
    </div>
  </div>
</body>
</html>`;
}

// ── Public API ────────────────────────────────────────────────────────────────

export interface AlertNotification {
  type: string;
  severity: string;
  message: string;
  deviceName: string;
  deviceId: number;
  alertId: number;
  triggeredAt: Date;
}

/**
 * Send a notification for a newly triggered alert.
 * Broadcasts via SSE (instant browser notification) and email (if configured).
 */
export async function notifyAlert(alert: AlertNotification): Promise<void> {
  // 1. SSE — instant in-browser notification
  sseBroadcaster.broadcast("alert", alert);

  // 2. Email all approved users
  if (alert.severity === "warning" || alert.severity === "critical") {
    const { getApprovedUserEmails } = await import("../dbAdapter");
    const recipients = await getApprovedUserEmails();
    if (recipients.length > 0) {
      const subject = `[${alert.severity.toUpperCase()}] ${alert.type.replace(/_/g, " ")} — ${alert.deviceName}`;
      const html = alertEmailHtml(alert);
      await sendEmail(recipients, subject, html);
    }
  }
}

/**
 * Send a plain email to a list of recipients.
 * Used for account approval notifications etc.
 */
export async function notifyEmail(to: string[], subject: string, html: string): Promise<void> {
  await sendEmail(to, subject, html);
}
