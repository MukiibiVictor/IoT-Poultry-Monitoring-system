/**
 * Simple in-memory sliding-window rate limiter.
 * Keyed by device API key (or any string identifier).
 *
 * Default: 60 requests per 60 seconds per device.
 * This prevents a malfunctioning ESP32 from flooding the DB.
 */

interface Window {
  timestamps: number[];
}

const windows = new Map<string, Window>();

// Clean up stale entries every 5 minutes to avoid memory leaks
setInterval(() => {
  const now = Date.now();
  const keysToDelete: string[] = [];
  windows.forEach((win, key) => {
    if (win.timestamps.length === 0 || now - win.timestamps[win.timestamps.length - 1] > 120_000) {
      keysToDelete.push(key);
    }
  });
  keysToDelete.forEach((k) => windows.delete(k));
}, 5 * 60 * 1000);

/**
 * Returns true if the request is allowed, false if rate limit exceeded.
 * @param key      Unique identifier (e.g. device API key)
 * @param limit    Max requests allowed in the window (default 60)
 * @param windowMs Window size in milliseconds (default 60 000 = 1 min)
 */
export function checkRateLimit(key: string, limit = 60, windowMs = 60_000): boolean {
  const now = Date.now();
  const cutoff = now - windowMs;

  let win = windows.get(key);
  if (!win) {
    win = { timestamps: [] };
    windows.set(key, win);
  }

  // Drop timestamps outside the window
  win.timestamps = win.timestamps.filter((t) => t > cutoff);

  if (win.timestamps.length >= limit) {
    return false; // rate limit exceeded
  }

  win.timestamps.push(now);
  return true;
}
