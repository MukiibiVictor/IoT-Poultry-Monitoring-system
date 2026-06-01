import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Plus, Wifi, WifiOff, Settings, Trash2, X, Code2,
  Activity, Thermometer, Droplet, Camera, Play, Copy, Check
} from "lucide-react";
import { toast } from "sonner";

type ThresholdType = "low_feed" | "no_motion" | "high_temperature";
interface ThresholdConfig { id: number; type: ThresholdType; threshold: number | null; duration: number | null; enabled: boolean; }

const THRESHOLD_LABELS: Record<ThresholdType, { label: string; unit: string; hint: string }> = {
  low_feed: { label: "Low Feed Alert", unit: "%", hint: "Trigger when feed level drops below this %" },
  no_motion: { label: "No Motion Alert", unit: "%", hint: "Trigger when motion level stays below this %" },
  high_temperature: { label: "High Temperature Alert", unit: "°C", hint: "Trigger when temperature exceeds this value" },
};

// ── Threshold Config Panel ────────────────────────────────────────────────────
function ThresholdPanel({ deviceId, onClose }: { deviceId: number; onClose: () => void }) {
  const { data: thresholds, isLoading, refetch } = trpc.devices.getThresholds.useQuery({ deviceId });
  const updateMutation = trpc.devices.updateThreshold.useMutation({
    onSuccess: () => { toast.success("Threshold updated"); refetch(); },
    onError: (e) => toast.error(e.message || "Failed to update threshold"),
  });

  const handleUpdate = (t: ThresholdConfig, field: "threshold" | "duration" | "enabled", value: number | boolean) => {
    updateMutation.mutate({ deviceId, thresholdId: t.id, [field]: value });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <Card className="bg-card border-border w-full max-w-lg mx-4 shadow-2xl max-h-[90vh] overflow-y-auto">
        <CardHeader className="flex flex-row items-center justify-between sticky top-0 bg-card z-10">
          <div>
            <CardTitle>Alert Thresholds</CardTitle>
            <CardDescription>Configure when alerts are triggered</CardDescription>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="w-5 h-5" /></button>
        </CardHeader>
        <CardContent className="space-y-4">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="w-6 h-6 rounded-full border-2 border-border border-t-accent animate-spin" />
            </div>
          ) : thresholds?.map((t) => {
            const meta = THRESHOLD_LABELS[t.type as ThresholdType];
            if (!meta) return null;
            return (
              <div key={t.id} className="p-4 rounded-lg border border-border bg-background/50 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-foreground">{meta.label}</span>
                  <div onClick={() => handleUpdate(t as ThresholdConfig, "enabled", !t.enabled)}
                    className={`w-10 h-5 rounded-full transition-colors cursor-pointer ${t.enabled ? "bg-accent" : "bg-border"}`}>
                    <div className={`w-4 h-4 rounded-full bg-white mt-0.5 transition-transform ${t.enabled ? "translate-x-5" : "translate-x-0.5"}`} />
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">{meta.hint}</p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-muted-foreground block mb-1">Threshold ({meta.unit})</label>
                    <input type="number" defaultValue={t.threshold ?? ""} onBlur={(e) => {
                      const val = Number(e.target.value);
                      if (!isNaN(val) && val !== t.threshold) handleUpdate(t as ThresholdConfig, "threshold", val);
                    }} className="w-full px-2 py-1.5 rounded bg-background border border-border text-foreground text-sm focus:outline-none focus:ring-1 focus:ring-accent" />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground block mb-1">Duration (seconds)</label>
                    <input type="number" defaultValue={t.duration ?? ""} onBlur={(e) => {
                      const val = Number(e.target.value);
                      if (!isNaN(val) && val !== t.duration) handleUpdate(t as ThresholdConfig, "duration", val);
                    }} className="w-full px-2 py-1.5 rounded bg-background border border-border text-foreground text-sm focus:outline-none focus:ring-1 focus:ring-accent" />
                  </div>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}

// ── Device Detail Panel ───────────────────────────────────────────────────────
function DeviceDetailPanel({ device, onClose }: { device: any; onClose: () => void }) {
  const [tab, setTab] = useState<"live" | "camera" | "guide">("live");
  const [cameraUrl, setCameraUrl] = useState((device as any).cameraUrl ?? "");
  const [copied, setCopied] = useState(false);

  const { data: latestReading, refetch: refetchReading } = trpc.devices.getLatestReading.useQuery(
    { deviceId: device.id }, { refetchInterval: 5000 }
  );

  const simulateMutation = trpc.devices.simulateReading.useMutation({
    onSuccess: (data) => {
      toast.success(`Simulated reading sent${data.alerts.length ? ` — ${data.alerts.length} alert(s) triggered` : ""}`);
      refetchReading();
    },
    onError: (e) => toast.error(e.message),
  });

  const updateMutation = trpc.devices.update.useMutation({
    onSuccess: () => toast.success("Camera URL saved"),
    onError: (e) => toast.error(e.message),
  });

  const serverUrl = window.location.origin;
  const firmwareCode = `#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>

const char* ssid = "YOUR_WIFI_SSID";
const char* password = "YOUR_WIFI_PASSWORD";
const char* serverUrl = "${serverUrl}/api/trpc/sensor.ingest";
const char* apiKey = "${device.apiKey}";

// Sensor pins
#define PIR_PIN 13        // Motion sensor (PIR)
#define FEED_TRIG_PIN 5   // Ultrasonic trigger (feed level)
#define FEED_ECHO_PIN 18  // Ultrasonic echo
#define TEMP_PIN 4        // DHT22 temperature sensor

void setup() {
  Serial.begin(115200);
  WiFi.begin(ssid, password);
  while (WiFi.status() != WL_CONNECTED) delay(500);
  Serial.println("WiFi connected");
}

void loop() {
  if (WiFi.status() == WL_CONNECTED) {
    HTTPClient http;
    http.begin(serverUrl);
    http.addHeader("Content-Type", "application/json");

    // Read sensors
    int motionLevel = digitalRead(PIR_PIN) ? 80 : 10;
    int feedLevel = getFeedLevel();   // implement per your sensor
    float temperature = getTemperature(); // implement per your sensor

    // Build JSON payload
    StaticJsonDocument<256> doc;
    doc["0"]["json"]["apiKey"] = apiKey;
    doc["0"]["json"]["motionLevel"] = motionLevel;
    doc["0"]["json"]["feedLevel"] = feedLevel;
    doc["0"]["json"]["temperature"] = temperature;

    String payload;
    serializeJson(doc, payload);

    int httpCode = http.POST(payload);
    Serial.printf("Response: %d\\n", httpCode);
    http.end();
  }
  delay(30000); // Send every 30 seconds
}`;

  const copyCode = () => {
    navigator.clipboard.writeText(firmwareCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <Card className="bg-card border-border w-full max-w-2xl shadow-2xl max-h-[90vh] flex flex-col">
        <CardHeader className="flex flex-row items-center justify-between shrink-0">
          <div>
            <CardTitle>{device.name}</CardTitle>
            <CardDescription className="text-xs font-mono">{device.deviceId}</CardDescription>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="w-5 h-5" /></button>
        </CardHeader>

        {/* Tabs */}
        <div className="flex border-b border-border px-6 shrink-0">
          {[
            { id: "live", label: "Live Data", icon: Activity },
            { id: "camera", label: "Camera", icon: Camera },
            { id: "guide", label: "ESP32 Guide", icon: Code2 },
          ].map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => setTab(id as any)}
              className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                tab === id ? "border-accent text-accent" : "border-transparent text-muted-foreground hover:text-foreground"
              }`}>
              <Icon className="w-4 h-4" />{label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {/* Live Data Tab */}
          {tab === "live" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  {latestReading
                    ? `Last reading: ${new Date(latestReading.timestamp).toLocaleString()}`
                    : "No readings yet"}
                </p>
                <Button size="sm" onClick={() => simulateMutation.mutate({ deviceId: device.id })}
                  disabled={simulateMutation.isPending}
                  className="gap-2 bg-accent hover:bg-accent/90 text-accent-foreground text-xs">
                  <Play className="w-3 h-3" />
                  {simulateMutation.isPending ? "Sending..." : "Simulate Reading"}
                </Button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: "Motion Level", value: latestReading?.motionLevel != null ? `${latestReading.motionLevel}%` : "—", icon: Activity, color: "text-blue-400" },
                  { label: "Feed Level", value: latestReading?.feedLevel != null ? `${latestReading.feedLevel}%` : "—", icon: Droplet, color: "text-green-400" },
                  { label: "Temperature", value: latestReading?.temperature != null ? `${Number(latestReading.temperature).toFixed(1)}°C` : "—", icon: Thermometer, color: "text-red-400" },
                  { label: "Humidity", value: latestReading?.humidity != null ? `${Number(latestReading.humidity).toFixed(1)}%` : "—", icon: Droplet, color: "text-cyan-400" },
                ].map(({ label, value, icon: Icon, color }) => (
                  <div key={label} className="p-4 rounded-lg border border-border bg-background/50">
                    <div className="flex items-center gap-2 mb-2">
                      <Icon className={`w-4 h-4 ${color}`} />
                      <span className="text-xs text-muted-foreground">{label}</span>
                    </div>
                    <p className="text-2xl font-bold text-foreground">{value}</p>
                  </div>
                ))}
              </div>

              <div className="p-3 rounded-lg bg-background/50 border border-border">
                <p className="text-xs text-muted-foreground mb-1">API Key (use in ESP32 firmware)</p>
                <p className="text-xs font-mono text-foreground break-all select-all">{device.apiKey}</p>
              </div>
            </div>
          )}

          {/* Camera Tab */}
          {tab === "camera" && (
            <div className="space-y-4">
              <div>
                <p className="text-sm text-muted-foreground mb-3">
                  Enter the MJPEG stream URL from your ESP32-CAM. The camera broadcasts a live stream on your local network.
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={cameraUrl}
                    onChange={(e) => setCameraUrl(e.target.value)}
                    placeholder="http://192.168.1.x:81/stream"
                    className="flex-1 px-3 py-2 rounded-lg bg-background border border-border text-foreground text-sm placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-accent"
                  />
                  <Button size="sm" onClick={() => updateMutation.mutate({ deviceId: device.id, cameraUrl })}
                    disabled={updateMutation.isPending}
                    className="bg-accent hover:bg-accent/90 text-accent-foreground">
                    Save
                  </Button>
                </div>
              </div>

              {cameraUrl ? (
                <div className="rounded-lg overflow-hidden border border-border bg-black">
                  <img
                    src={cameraUrl}
                    alt="Camera stream"
                    className="w-full"
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = "none";
                      toast.error("Cannot connect to camera stream. Check the URL and ensure the ESP32-CAM is on the same network.");
                    }}
                  />
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-12 border border-dashed border-border rounded-lg">
                  <Camera className="w-10 h-10 text-muted-foreground/40 mb-3" />
                  <p className="text-sm text-muted-foreground">No camera URL configured</p>
                  <p className="text-xs text-muted-foreground mt-1">ESP32-CAM default stream: http://&lt;device-ip&gt;:81/stream</p>
                </div>
              )}

              <div className="p-3 rounded-lg bg-accent/10 border border-accent/20 text-xs text-muted-foreground space-y-1">
                <p className="font-medium text-foreground">ESP32-CAM Setup</p>
                <p>1. Flash the CameraWebServer example from Arduino IDE</p>
                <p>2. Set your WiFi credentials in the sketch</p>
                <p>3. Open Serial Monitor to find the device IP address</p>
                <p>4. Enter http://&lt;ip&gt;:81/stream as the stream URL above</p>
              </div>
            </div>
          )}

          {/* ESP32 Guide Tab */}
          {tab === "guide" && (
            <div className="space-y-4">
              <div className="p-3 rounded-lg bg-accent/10 border border-accent/20 text-xs space-y-1">
                <p className="font-medium text-foreground text-sm">Required Hardware</p>
                <p className="text-muted-foreground">• ESP32 or ESP32-CAM board</p>
                <p className="text-muted-foreground">• PIR motion sensor (e.g. HC-SR501)</p>
                <p className="text-muted-foreground">• Ultrasonic sensor for feed level (e.g. HC-SR04)</p>
                <p className="text-muted-foreground">• DHT22 temperature/humidity sensor</p>
              </div>

              <div className="p-3 rounded-lg bg-accent/10 border border-accent/20 text-xs space-y-1">
                <p className="font-medium text-foreground text-sm">Required Libraries (Arduino IDE)</p>
                <p className="text-muted-foreground">• WiFi.h (built-in)</p>
                <p className="text-muted-foreground">• HTTPClient.h (built-in)</p>
                <p className="text-muted-foreground">• ArduinoJson (install via Library Manager)</p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm font-medium text-foreground">Firmware Code</p>
                  <Button size="sm" variant="outline" onClick={copyCode} className="gap-1 text-xs">
                    {copied ? <><Check className="w-3 h-3" />Copied</> : <><Copy className="w-3 h-3" />Copy</>}
                  </Button>
                </div>
                <pre className="text-xs bg-background border border-border rounded-lg p-4 overflow-x-auto text-green-400 font-mono leading-relaxed">
                  {firmwareCode}
                </pre>
              </div>

              <div className="p-3 rounded-lg bg-background/50 border border-border text-xs space-y-1">
                <p className="font-medium text-foreground">Endpoint</p>
                <p className="font-mono text-accent">{serverUrl}/api/trpc/sensor.ingest</p>
                <p className="text-muted-foreground mt-2 font-medium">Your API Key</p>
                <p className="font-mono text-foreground break-all select-all">{device.apiKey}</p>
              </div>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}

// ── Main Devices Page ─────────────────────────────────────────────────────────
export default function Devices() {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [formData, setFormData] = useState({ name: "", location: "" });
  const [configuringDeviceId, setConfiguringDeviceId] = useState<number | null>(null);
  const [detailDevice, setDetailDevice] = useState<any | null>(null);

  const { data: devices, isLoading, refetch } = trpc.devices.list.useQuery(undefined, { refetchInterval: 5000 });

  const createDeviceMutation = trpc.devices.create.useMutation({
    onSuccess: () => {
      toast.success("Device created successfully");
      setFormData({ name: "", location: "" });
      setShowCreateForm(false);
      refetch();
    },
    onError: (e) => toast.error(e.message || "Failed to create device"),
  });

  const deleteDeviceMutation = trpc.devices.delete.useMutation({
    onSuccess: () => { toast.success("Device deleted"); refetch(); },
    onError: (e) => toast.error(e.message || "Failed to delete device"),
  });

  const handleCreateDevice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) { toast.error("Device name is required"); return; }
    createDeviceMutation.mutate(formData);
  };

  const getDeviceStatus = (lastHeartbeat: Date | null) => {
    if (!lastHeartbeat) return { isOnline: false };
    return { isOnline: new Date(lastHeartbeat) > new Date(Date.now() - 5 * 60 * 1000) };
  };

  return (
    <div className="space-y-6">
      {configuringDeviceId !== null && (
        <ThresholdPanel deviceId={configuringDeviceId} onClose={() => setConfiguringDeviceId(null)} />
      )}
      {detailDevice !== null && (
        <DeviceDetailPanel device={detailDevice} onClose={() => setDetailDevice(null)} />
      )}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Devices</h1>
          <p className="text-muted-foreground mt-1">Manage your ESP32 sensor nodes and cameras</p>
        </div>
        <Button onClick={() => setShowCreateForm(!showCreateForm)}
          className="gap-2 bg-accent hover:bg-accent/90 text-accent-foreground">
          <Plus className="w-4 h-4" />Add Device
        </Button>
      </div>

      {showCreateForm && (
        <Card className="bg-card/50 border-accent/30">
          <CardHeader>
            <CardTitle>Register New Device</CardTitle>
            <CardDescription>Add a new ESP32 sensor node to your farm</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateDevice} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">Device Name *</label>
                <input type="text" value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g., House A - North Wing"
                  className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-accent" />
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">Location (Optional)</label>
                <input type="text" value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  placeholder="e.g., Building 1, Zone 3"
                  className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-accent" />
              </div>
              <div className="flex gap-2">
                <Button type="submit" disabled={createDeviceMutation.isPending}
                  className="bg-accent hover:bg-accent/90 text-accent-foreground">
                  {createDeviceMutation.isPending ? "Creating..." : "Create Device"}
                </Button>
                <Button type="button" onClick={() => setShowCreateForm(false)} variant="outline">Cancel</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {isLoading ? (
          <div className="col-span-full flex items-center justify-center py-12">
            <div className="w-8 h-8 rounded-full border-2 border-border border-t-accent animate-spin mx-auto" />
          </div>
        ) : devices && devices.length > 0 ? (
          devices.map((device) => {
            const { isOnline } = getDeviceStatus(device.lastHeartbeat);
            return (
              <Card key={device.id}
                className="bg-card/50 border-border hover:border-accent/30 transition-colors cursor-pointer"
                onClick={() => setDetailDevice(device)}>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <CardTitle className="text-lg">{device.name}</CardTitle>
                      <CardDescription className="text-xs mt-1 font-mono truncate">{device.deviceId}</CardDescription>
                    </div>
                    <div className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-medium whitespace-nowrap ${
                      isOnline ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"
                    }`}>
                      {isOnline ? <><Wifi className="w-3 h-3" />Online</> : <><WifiOff className="w-3 h-3" />Offline</>}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {device.location && (
                    <div>
                      <p className="text-xs text-muted-foreground">Location</p>
                      <p className="text-sm text-foreground font-medium">{device.location}</p>
                    </div>
                  )}
                  <div>
                    <p className="text-xs text-muted-foreground">Last Heartbeat</p>
                    <p className="text-sm text-foreground font-medium">
                      {device.lastHeartbeat ? new Date(device.lastHeartbeat).toLocaleTimeString() : "Never"}
                    </p>
                  </div>
                  <div className="flex gap-2 pt-2 border-t border-border" onClick={(e) => e.stopPropagation()}>
                    <Button size="sm" variant="outline"
                      onClick={() => setConfiguringDeviceId(device.id)}
                      className="flex-1 text-xs gap-1">
                      <Settings className="w-3 h-3" />Thresholds
                    </Button>
                    <Button size="sm" variant="outline"
                      onClick={() => setDetailDevice(device)}
                      className="flex-1 text-xs gap-1">
                      <Activity className="w-3 h-3" />Details
                    </Button>
                    <Button size="sm" variant="outline"
                      onClick={() => {
                        if (confirm("Delete this device?")) deleteDeviceMutation.mutate({ deviceId: device.id });
                      }}
                      disabled={deleteDeviceMutation.isPending}
                      className="text-xs text-destructive hover:text-destructive">
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })
        ) : (
          <div className="col-span-full text-center py-12">
            <p className="text-muted-foreground mb-4">No devices registered yet</p>
            <Button onClick={() => setShowCreateForm(true)}
              className="gap-2 bg-accent hover:bg-accent/90 text-accent-foreground">
              <Plus className="w-4 h-4" />Create Your First Device
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
