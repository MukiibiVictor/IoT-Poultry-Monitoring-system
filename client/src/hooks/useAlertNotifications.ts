/**
 * Connects to the SSE stream and shows browser toast notifications
 * whenever a new alert is triggered on the server.
 */

import { useEffect, useRef } from "react";
import { toast } from "sonner";

const SEVERITY_ICONS: Record<string, string> = {
  critical: "🚨",
  warning:  "⚠️",
  info:     "ℹ️",
};

const TYPE_LABELS: Record<string, string> = {
  low_feed:        "Low Feed Level",
  no_motion:       "No Motion Detected",
  high_temperature:"High Temperature",
  device_offline:  "Device Offline",
  custom:          "Alert",
};

export function useAlertNotifications() {
  const esRef = useRef<EventSource | null>(null);

  useEffect(() => {
    // Request browser notification permission
    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission().catch(() => {});
    }

    let es: EventSource;
    try {
      es = new EventSource("/api/notifications/stream");
    } catch {
      return; // SSE not supported or blocked
    }
    esRef.current = es;

    es.addEventListener("alert", (e: MessageEvent) => {
      try {
        const alert = JSON.parse(e.data);
        const icon = SEVERITY_ICONS[alert.severity] ?? "⚠️";
        const label = TYPE_LABELS[alert.type] ?? "Alert";
        const msg = `${icon} ${label}: ${alert.message}`;

        // In-app toast
        if (alert.severity === "critical") {
          toast.error(msg, { duration: 8000 });
        } else {
          toast.warning(msg, { duration: 6000 });
        }

        // Native browser notification (if permission granted)
        if ("Notification" in window && Notification.permission === "granted") {
          new Notification(`PoultryIoT — ${label}`, {
            body: `${alert.deviceName}: ${alert.message}`,
            icon: "/favicon.ico",
            tag: `alert-${alert.alertId}`,
          });
        }
      } catch {
        // ignore malformed events
      }
    });

    es.onerror = () => {
      // EventSource auto-reconnects — no action needed
    };

    return () => {
      if (es) es.close();
      esRef.current = null;
    };
  }, []);
}
