import { pruneOldSensorReadings, pruneOldResolvedAlerts } from "../dbAdapter";
import { logger } from "./logger";

/**
 * Starts a daily background job to prune old sensor readings and resolved alerts.
 * Call once at server startup.
 */
export function startRetentionScheduler(): void {
  const run = async () => {
    try {
      const readings = await pruneOldSensorReadings(30);
      const alerts = await pruneOldResolvedAlerts(90);
      if (readings > 0 || alerts > 0) {
        logger.info("Retention pruned old data", { readings, alerts });
      }
    } catch (err) {
      logger.error("Retention scheduler error", { error: String(err) });
    }
  };

  setTimeout(run, 60 * 1000);
  setInterval(run, 24 * 60 * 60 * 1000);
  logger.info("Retention scheduler started (runs daily, first run in 60s)");
}
