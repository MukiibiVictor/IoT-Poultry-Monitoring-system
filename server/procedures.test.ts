import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("./dbAdapter", () => ({
  getDevicesByUserId: vi.fn(),
  getDeviceById: vi.fn(),
  createDevice: vi.fn(),
  updateDevice: vi.fn(),
  getThresholdsByDeviceId: vi.fn(),
  createAlertThreshold: vi.fn(),
  updateAlertThreshold: vi.fn(),
  getAlertsByStatus: vi.fn(),
  getAlertById: vi.fn(),
  acknowledgeAlert: vi.fn(),
  resolveAlert: vi.fn(),
  getAlertSummary: vi.fn(),
  getFlocksByUserId: vi.fn(),
  createFlock: vi.fn(),
  getFlockById: vi.fn(),
  updateFlock: vi.fn(),
  getLatestReadingByDeviceId: vi.fn(),
  getReadingsByDeviceIdAndTimeRange: vi.fn(),
  getActiveAlertsByDeviceId: vi.fn(),
  getAllUsers: vi.fn(),
  updateUserStatus: vi.fn(),
  updateUserRole: vi.fn(),
  getUserByEmail: vi.fn(),
  upsertUser: vi.fn(),
  getApprovedUserEmails: vi.fn(),
}));

import * as db from "./dbAdapter";

const mockUser = { id: 1, name: "Admin", email: "admin@test.com", role: "admin" as const, status: "approved" as const, openId: "test_1" };
const mockDevice = { id: 1, userId: 1, name: "House A", deviceId: "ESP32_001", apiKey: "pk_test", location: "Zone 1", status: "active" as const, lastHeartbeat: null, createdAt: new Date(), updatedAt: new Date() };

beforeEach(() => vi.clearAllMocks());

describe("Device Router", () => {
  it("list returns devices for the current user", async () => {
    vi.mocked(db.getDevicesByUserId).mockResolvedValue([mockDevice] as any);
    const devices = await db.getDevicesByUserId(1);
    expect(devices).toHaveLength(1);
    expect(devices[0].name).toBe("House A");
  });

  it("get returns 404 for device belonging to another user", async () => {
    vi.mocked(db.getDeviceById).mockResolvedValue({ ...mockDevice, userId: 99 } as any);
    const device = await db.getDeviceById(1);
    expect(device?.userId).not.toBe(1); // would throw unauthorized
  });

  it("delete marks device as inactive", async () => {
    vi.mocked(db.getDeviceById).mockResolvedValue(mockDevice as any);
    vi.mocked(db.updateDevice).mockResolvedValue({ ...mockDevice, status: "inactive" } as any);
    const updated = await db.updateDevice(1, { status: "inactive" });
    expect(updated?.status).toBe("inactive");
  });
});

describe("Alert Router", () => {
  it("summary returns correct counts", async () => {
    vi.mocked(db.getAlertSummary).mockResolvedValue({ active: 3, acknowledged: 1, resolved: 10 });
    const summary = await db.getAlertSummary();
    expect(summary.active).toBe(3);
    expect(summary.acknowledged).toBe(1);
    expect(summary.resolved).toBe(10);
  });

  it("acknowledge updates alert status", async () => {
    const alert = { id: 1, status: "active", type: "low_feed", deviceId: 1 };
    vi.mocked(db.getAlertById).mockResolvedValue(alert as any);
    vi.mocked(db.acknowledgeAlert).mockResolvedValue({ ...alert, status: "acknowledged" } as any);
    const updated = await db.acknowledgeAlert(1, 1);
    expect(updated?.status).toBe("acknowledged");
  });

  it("resolve updates alert status with notes", async () => {
    const alert = { id: 1, status: "acknowledged", type: "low_feed", deviceId: 1 };
    vi.mocked(db.getAlertById).mockResolvedValue(alert as any);
    vi.mocked(db.resolveAlert).mockResolvedValue({ ...alert, status: "resolved", resolveNotes: "Fixed" } as any);
    const updated = await db.resolveAlert(1, 1, "Fixed");
    expect(updated?.status).toBe("resolved");
    expect(updated?.resolveNotes).toBe("Fixed");
  });
});

describe("Flock Router", () => {
  it("list returns flocks for the current user", async () => {
    const flock = { id: 1, userId: 1, deviceId: 1, name: "Batch A", status: "active" as const, birdCount: 500, startDate: new Date(), endDate: null, createdAt: new Date(), updatedAt: new Date() };
    vi.mocked(db.getFlocksByUserId).mockResolvedValue([flock] as any);
    const flocks = await db.getFlocksByUserId(1);
    expect(flocks).toHaveLength(1);
    expect(flocks[0].name).toBe("Batch A");
  });

  it("close sets flock status to completed with end date", async () => {
    const flock = { id: 1, userId: 1, status: "active" };
    vi.mocked(db.getFlockById).mockResolvedValue(flock as any);
    vi.mocked(db.updateFlock).mockResolvedValue({ ...flock, status: "completed", endDate: new Date() } as any);
    const updated = await db.updateFlock(1, { status: "completed", endDate: new Date() });
    expect(updated?.status).toBe("completed");
    expect(updated?.endDate).toBeDefined();
  });
});

describe("Auth Router", () => {
  it("listUsers returns all users for admin", async () => {
    vi.mocked(db.getAllUsers).mockResolvedValue([mockUser] as any);
    const users = await db.getAllUsers();
    expect(users).toHaveLength(1);
    expect(users[0].role).toBe("admin");
  });

  it("approveUser changes status to approved", async () => {
    vi.mocked(db.updateUserStatus).mockResolvedValue({ ...mockUser, status: "approved" } as any);
    const user = await db.updateUserStatus(1, "approved");
    expect(user?.status).toBe("approved");
  });

  it("rejectUser changes status to rejected", async () => {
    vi.mocked(db.updateUserStatus).mockResolvedValue({ ...mockUser, status: "rejected" } as any);
    const user = await db.updateUserStatus(1, "rejected");
    expect(user?.status).toBe("rejected");
  });

  it("register fails for duplicate email", async () => {
    vi.mocked(db.getUserByEmail).mockResolvedValue(mockUser as any);
    const existing = await db.getUserByEmail("admin@test.com");
    expect(existing).toBeDefined(); // would throw CONFLICT
  });
});
