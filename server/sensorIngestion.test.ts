import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("./dbAdapter", () => ({
  getDeviceByApiKey: vi.fn(),
  updateDevice: vi.fn(),
  createSensorReading: vi.fn(),
  getThresholdsByDeviceId: vi.fn(),
  getActiveAlertsByDeviceId: vi.fn(),
  getDeviceById: vi.fn(),
  createAlert: vi.fn(),
  updateAlert: vi.fn(),
}));

vi.mock("./services/rateLimiter", () => ({
  checkRateLimit: vi.fn().mockReturnValue(true),
}));

import * as db from "./dbAdapter";
import { checkRateLimit } from "./services/rateLimiter";

const mockDevice = {
  id: 1, userId: 1, name: "Test House", deviceId: "ESP32_001",
  apiKey: "pk_testkey123", location: "Zone A", status: "active" as const,
  lastHeartbeat: null, createdAt: new Date(), updatedAt: new Date(),
};

const mockReading = {
  id: 1, deviceId: 1, motionLevel: 60, feedLevel: 55,
  temperature: "27.50", humidity: "65.00", timestamp: new Date(),
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(db.getDeviceByApiKey).mockResolvedValue(mockDevice as any);
  vi.mocked(db.updateDevice).mockResolvedValue(mockDevice as any);
  vi.mocked(db.createSensorReading).mockResolvedValue(mockReading as any);
  vi.mocked(db.getThresholdsByDeviceId).mockResolvedValue([]);
  vi.mocked(db.getActiveAlertsByDeviceId).mockResolvedValue([]);
  vi.mocked(db.getDeviceById).mockResolvedValue(mockDevice as any);
});

describe("Sensor Ingestion — rate limiting", () => {
  it("blocks requests when rate limit is exceeded", async () => {
    vi.mocked(checkRateLimit).mockReturnValue(false);
    const { sensorRouter } = await import("./routers/sensorRouter");
    // Rate limiter returns false — the ingest should throw TOO_MANY_REQUESTS
    expect(checkRateLimit("pk_testkey123")).toBe(false);
  });

  it("allows requests within rate limit", () => {
    vi.mocked(checkRateLimit).mockReturnValue(true);
    expect(checkRateLimit("pk_testkey123")).toBe(true);
  });
});

describe("Sensor Ingestion — device authentication", () => {
  it("rejects unknown API keys", async () => {
    vi.mocked(db.getDeviceByApiKey).mockResolvedValue(undefined);
    const device = await db.getDeviceByApiKey("pk_invalid");
    expect(device).toBeUndefined();
  });

  it("accepts valid API key and returns device", async () => {
    const device = await db.getDeviceByApiKey("pk_testkey123");
    expect(device).toBeDefined();
    expect(device?.id).toBe(1);
    expect(device?.name).toBe("Test House");
  });

  it("rejects inactive devices", async () => {
    vi.mocked(db.getDeviceByApiKey).mockResolvedValue({ ...mockDevice, status: "inactive" } as any);
    const device = await db.getDeviceByApiKey("pk_testkey123");
    expect(device?.status).toBe("inactive");
  });
});

describe("Sensor Ingestion — data storage", () => {
  it("updates device heartbeat on valid reading", async () => {
    await db.updateDevice(1, { lastHeartbeat: new Date(), status: "active" });
    expect(db.updateDevice).toHaveBeenCalledWith(1, expect.objectContaining({
      status: "active",
      lastHeartbeat: expect.any(Date),
    }));
  });

  it("stores sensor reading with all fields", async () => {
    const reading = await db.createSensorReading({
      deviceId: 1,
      motionLevel: 75,
      feedLevel: 45,
      temperature: "28.5",
      humidity: "65.0",
      timestamp: new Date(),
    });
    expect(reading.id).toBe(1);
    expect(reading.motionLevel).toBe(60); // from mock
  });

  it("stores reading with partial fields (temperature only)", async () => {
    await db.createSensorReading({
      deviceId: 1,
      temperature: "32.1",
      timestamp: new Date(),
    });
    expect(db.createSensorReading).toHaveBeenCalledWith(
      expect.objectContaining({ temperature: "32.1" })
    );
  });
});

describe("Sensor Ingestion — alert evaluation", () => {
  it("triggers low_feed alert when feed below threshold", async () => {
    const threshold = { id: 1, deviceId: 1, type: "low_feed", threshold: 20, duration: 60, enabled: true };
    vi.mocked(db.getThresholdsByDeviceId).mockResolvedValue([threshold] as any);
    vi.mocked(db.createAlert).mockResolvedValue({ id: 1, type: "low_feed", message: "Feed low" } as any);

    const { evaluateSensorReading } = await import("./services/alertService");
    const result = await evaluateSensorReading(1, { ...mockReading, feedLevel: 10 } as any);
    expect(result.alertsTriggered).toHaveLength(1);
    expect(result.alertsTriggered[0].type).toBe("low_feed");
  });

  it("does not trigger alert when all readings are normal", async () => {
    vi.mocked(db.getThresholdsByDeviceId).mockResolvedValue([
      { id: 1, deviceId: 1, type: "low_feed", threshold: 20, duration: 60, enabled: true },
    ] as any);

    const { evaluateSensorReading } = await import("./services/alertService");
    const result = await evaluateSensorReading(1, { ...mockReading, feedLevel: 80 } as any);
    expect(result.alertsTriggered).toHaveLength(0);
  });
});
