/**
 * Serial Port Service
 * Reads temperature (and optionally other sensor) data from a USB-connected
 * Arduino/ESP32 device. The device should send newline-delimited JSON:
 *
 *   {"temperature":32.5,"humidity":65.2,"motionLevel":70,"feedLevel":55}
 *
 * Or plain temperature only:
 *   {"temperature":32.5}
 */

import { EventEmitter } from "events";

export interface SerialReading {
  temperature?: number;
  humidity?: number;
  motionLevel?: number;
  feedLevel?: number;
  timestamp: Date;
  port: string;
}

class SerialService extends EventEmitter {
  private port: any = null;
  private parser: any = null;
  private currentPort: string | null = null;
  private latestReading: SerialReading | null = null;
  private isConnected = false;

  getStatus() {
    return {
      connected: this.isConnected,
      port: this.currentPort,
      latestReading: this.latestReading,
    };
  }

  async listPorts(): Promise<{ path: string; manufacturer?: string; serialNumber?: string }[]> {
    try {
      const { SerialPort } = await import("serialport");
      const ports = await SerialPort.list();
      return ports.map((p: any) => ({
        path: p.path,
        manufacturer: p.manufacturer,
        serialNumber: p.serialNumber,
      }));
    } catch {
      return [];
    }
  }

  async connect(portPath: string, baudRate = 9600): Promise<void> {
    await this.disconnect();

    try {
      const { SerialPort } = await import("serialport");
      const { ReadlineParser } = await import("@serialport/parser-readline");

      this.port = new SerialPort({ path: portPath, baudRate, autoOpen: false });
      this.parser = this.port.pipe(new ReadlineParser({ delimiter: "\n" }));

      await new Promise<void>((resolve, reject) => {
        this.port.open((err: Error | null) => {
          if (err) reject(err);
          else resolve();
        });
      });

      this.currentPort = portPath;
      this.isConnected = true;
      console.log(`[Serial] Connected to ${portPath} at ${baudRate} baud`);

      this.parser.on("data", (line: string) => {
        this.handleLine(line.trim());
      });

      this.port.on("close", () => {
        console.log(`[Serial] Port ${portPath} closed`);
        this.isConnected = false;
        this.currentPort = null;
        this.emit("disconnected");
      });

      this.port.on("error", (err: Error) => {
        console.error(`[Serial] Error on ${portPath}:`, err.message);
        this.isConnected = false;
        this.emit("error", err);
      });

      this.emit("connected", portPath);
    } catch (err: any) {
      this.isConnected = false;
      throw new Error(`Failed to connect to ${portPath}: ${err.message}`);
    }
  }

  async disconnect(): Promise<void> {
    if (this.port && this.isConnected) {
      await new Promise<void>((resolve) => {
        this.port.close(() => resolve());
      });
    }
    this.port = null;
    this.parser = null;
    this.isConnected = false;
    this.currentPort = null;
  }

  private handleLine(line: string) {
    if (!line) return;
    try {
      const data = JSON.parse(line);
      const reading: SerialReading = {
        timestamp: new Date(),
        port: this.currentPort ?? "unknown",
      };

      if (typeof data.temperature === "number") reading.temperature = data.temperature;
      if (typeof data.humidity === "number") reading.humidity = data.humidity;
      if (typeof data.motionLevel === "number") reading.motionLevel = data.motionLevel;
      if (typeof data.feedLevel === "number") reading.feedLevel = data.feedLevel;

      if (reading.temperature !== undefined) {
        this.latestReading = reading;
        this.emit("reading", reading);
      }
    } catch {
      // Not JSON — could be a debug print, ignore
    }
  }
}

export const serialService = new SerialService();
