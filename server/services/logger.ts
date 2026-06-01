/**
 * Structured logger for the PoultryIoT server.
 * Outputs JSON in production, human-readable in development.
 */

type LogLevel = "info" | "warn" | "error" | "debug";

const isDev = process.env.NODE_ENV !== "production";

function log(level: LogLevel, message: string, meta?: Record<string, unknown>) {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...meta,
  };

  if (isDev) {
    const prefix = { info: "ℹ", warn: "⚠", error: "✖", debug: "·" }[level];
    const metaStr = meta ? " " + JSON.stringify(meta) : "";
    const line = `${entry.timestamp.slice(11, 19)} ${prefix} ${message}${metaStr}`;
    if (level === "error") console.error(line);
    else if (level === "warn") console.warn(line);
    else console.log(line);
  } else {
    // JSON for log aggregators (Datadog, CloudWatch, etc.)
    const output = JSON.stringify(entry);
    if (level === "error") console.error(output);
    else console.log(output);
  }
}

export const logger = {
  info:  (msg: string, meta?: Record<string, unknown>) => log("info",  msg, meta),
  warn:  (msg: string, meta?: Record<string, unknown>) => log("warn",  msg, meta),
  error: (msg: string, meta?: Record<string, unknown>) => log("error", msg, meta),
  debug: (msg: string, meta?: Record<string, unknown>) => log("debug", msg, meta),
};
