import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock the db module so tests run without a real database
vi.mock("./db", () => ({
  getThresholdsByDeviceId: vi.fn(),
  getActiveAlertsByDeviceId: vi.fn(),
  getDeviceById: vi.fn(),
  createAlert: vi.fn(),
  updateAlert: vi.fn(),
}));

import * as db from "./db";
import { evaluateSensorReading, getDefaultThresholds } from "./services/alertService";
import type { SensorReading } from "../drizzle/schema";

const mockDevice = { id: 1, name: "Test Device", status: "active" } as any;

const makeReading = (overrides: Partial<SensorReading> = {}): SensorReading => ({
  id: 1,
  deviceId: 1,
  motionLevel: 50,
  feedLevel: 50,
  temperature: "25.00",
  humidity: "60.00",
  timestamp: new Date(),
  ...overrides,
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(db.getDeviceById).mockResolvedValue(mockDevice);
  vi.mocked(db.getActiveAlertsByDeviceId).mockResolvedValue([]);
  vi.mocked(db.createAlert).mockImplementation(async (data) => ({ id: 99, ...data } as any));
  vi.mocked(db.updateAlert).mockResolvedValue(undefined as any);
});

describe("getDefaultThresholds", () => {
  it("returns three threshold types", () => {
    const defaults = getDefaultThresholds();
    expect(defaults).toHaveLength(3);
    const types = defaults.map((d) => d.type);
    expect(types).toContain("low_feed");
    expect(types).toContain("no_motion");
    expect(types).toContain("high_temperature");
  });

  it("all thresholds are enabled by default", () => {
    const defaults = getDefaultThresholds();
    expect(defaults.every((d) => d.enabled)).toBe(true);
  });
});

describe("evaluateSensorReading — low_feed", () => {
  const threshold = { id: 1, deviceId: 1, type: "low_feed", threshold: 20, duration: 60, enabled: true };

  it("triggers low_feed alert when feed level is below threshold", async () => {
    vi.mocked(db.getThresholdsByDeviceId).mockResolvedValue([threshold] as any);
    const result = await evaluateSensorReading(1, makeReading({ feedLevel: 10 }));
    expect(result.alertsTriggered).toHaveLength(1);
    expect(result.alertsTriggered[0].type).toBe("low_feed");
    expect(db.createAlert).toHaveBeenCalledOnce();
  });

  it("does not duplicate alert when one is already active", async () => {
    vi.mocked(db.getThresholdsByDeviceId).mockResolvedValue([threshold] as any);
    vi.mocked(db.getActiveAlertsByDeviceId).mockResolvedValue([
      { id: 5, type: "low_feed", status: "active" },
    ] as any);
    const result = await evaluateSensorReading(1, makeReading({ feedLevel: 10 }));
    expect(result.alertsTriggered).toHaveLength(0);
    expect(db.createAlert).not.toHaveBeenCalled();
  });

  it("auto-resolves low_feed alert when feed recovers", async () => {
    vi.mocked(db.getThresholdsByDeviceId).mockResolvedValue([threshold] as any);
    vi.mocked(db.getActiveAlertsByDeviceId).mockResolvedValue([
      { id: 5, type: "low_feed", status: "active" },
    ] as any);
    // Feed level is threshold (20) + 10 = 30, should resolve
    const result = await evaluateSensorReading(1, makeReading({ feedLevel: 30 }));
    expect(result.alertsResolved).toHaveLength(1);
    expect(db.updateAlert).toHaveBeenCalledWith(5, expect.objectContaining({ status: "resolved" }));
  });

  it("does not trigger alert when feed is above threshold", async () => {
    vi.mocked(db.getThresholdsByDeviceId).mockResolvedValue([threshold] as any);
    const result = await evaluateSensorReading(1, makeReading({ feedLevel: 80 }));
    expect(result.alertsTriggered).toHaveLength(0);
  });
});

describe("evaluateSensorReading — no_motion", () => {
  const threshold = { id: 2, deviceId: 1, type: "no_motion", threshold: 10, duration: 300, enabled: true };

  it("triggers no_motion alert when motion is below threshold", async () => {
    vi.mocked(db.getThresholdsByDeviceId).mockResolvedValue([threshold] as any);
    const result = await evaluateSensorReading(1, makeReading({ motionLevel: 5 }));
    expect(result.alertsTriggered).toHaveLength(1);
    expect(result.alertsTriggered[0].type).toBe("no_motion");
  });

  it("auto-resolves when motion resumes", async () => {
    vi.mocked(db.getThresholdsByDeviceId).mockResolvedValue([threshold] as any);
    vi.mocked(db.getActiveAlertsByDeviceId).mockResolvedValue([
      { id: 6, type: "no_motion", status: "active" },
    ] as any);
    // threshold (10) + 5 = 15, motion at 20 should resolve
    const result = await evaluateSensorReading(1, makeReading({ motionLevel: 20 }));
    expect(result.alertsResolved).toHaveLength(1);
  });
});

describe("evaluateSensorReading — high_temperature", () => {
  const threshold = { id: 3, deviceId: 1, type: "high_temperature", threshold: 30, duration: 120, enabled: true };

  it("triggers critical alert when temperature exceeds threshold", async () => {
    vi.mocked(db.getThresholdsByDeviceId).mockResolvedValue([threshold] as any);
    const result = await evaluateSensorReading(1, makeReading({ temperature: "35.00" }));
    expect(result.alertsTriggered).toHaveLength(1);
    expect(result.alertsTriggered[0].severity).toBe("critical");
  });

  it("does not trigger when temperature is within range", async () => {
    vi.mocked(db.getThresholdsByDeviceId).mockResolvedValue([threshold] as any);
    const result = await evaluateSensorReading(1, makeReading({ temperature: "28.00" }));
    expect(result.alertsTriggered).toHaveLength(0);
  });
});

describe("evaluateSensorReading — disabled threshold", () => {
  it("skips disabled thresholds", async () => {
    const disabled = { id: 1, deviceId: 1, type: "low_feed", threshold: 20, duration: 60, enabled: false };
    vi.mocked(db.getThresholdsByDeviceId).mockResolvedValue([disabled] as any);
    const result = await evaluateSensorReading(1, makeReading({ feedLevel: 5 }));
    expect(result.alertsTriggered).toHaveLength(0);
  });
});
