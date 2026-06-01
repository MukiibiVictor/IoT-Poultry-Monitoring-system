import { useState, useEffect, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Thermometer, Usb, AlertTriangle, CheckCircle2, PlugZap } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from "recharts";
import { toast } from "sonner";

interface TempPoint { time: string; temp: number; }

// Recommended temperature ranges for poultry by age (weeks)
const TEMP_GUIDE = [
  { week: "Week 1", min: 32, max: 35, label: "32–35°C" },
  { week: "Week 2", min: 29, max: 32, label: "29–32°C" },
  { week: "Week 3", min: 27, max: 29, label: "27–29°C" },
  { week: "Week 4", min: 24, max: 27, label: "24–27°C" },
  { week: "Week 5+", min: 21, max: 24, label: "21–24°C" },
];

export default function Temperature() {
  const [selectedPort, setSelectedPort] = useState("");
  const [baudRate, setBaudRate] = useState(9600);
  const [linkedDeviceId, setLinkedDeviceId] = useState<number | undefined>();
  const [history, setHistory] = useState<TempPoint[]>([]);
  const historyRef = useRef(history);
  historyRef.current = history;

  const { data: ports, refetch: refetchPorts } = trpc.serial.listPorts.useQuery(undefined, {
    refetchInterval: 5000,
  });

  const { data: status, refetch: refetchStatus } = trpc.serial.getStatus.useQuery(undefined, {
    refetchInterval: 1000, // poll every second for live updates
  });

  const { data: devices } = trpc.devices.list.useQuery();

  const connectMutation = trpc.serial.connect.useMutation({
    onSuccess: () => {
      toast.success(`Connected to ${selectedPort}`);
      refetchStatus();
    },
    onError: (e) => toast.error(e.message),
  });

  const disconnectMutation = trpc.serial.disconnect.useMutation({
    onSuccess: () => {
      toast.success("Disconnected");
      refetchStatus();
    },
    onError: (e) => toast.error(e.message),
  });

  // Build temperature history from polled status
  useEffect(() => {
    if (status?.latestReading?.temperature !== undefined) {
      const point: TempPoint = {
        time: new Date(status.latestReading.timestamp).toLocaleTimeString(),
        temp: status.latestReading.temperature,
      };
      // Only add if it's a new reading (different timestamp)
      const last = historyRef.current[historyRef.current.length - 1];
      if (!last || last.time !== point.time) {
        setHistory(prev => [...prev.slice(-59), point]); // keep last 60 points
      }
    }
  }, [status?.latestReading]);

  const currentTemp = status?.latestReading?.temperature;
  const isConnected = status?.connected;

  // Fire toast alerts when temperature crosses thresholds
  const prevTempRef = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (currentTemp === undefined) return;
    const prev = prevTempRef.current;
    prevTempRef.current = currentTemp;

    // Only alert on transition (not every poll)
    const wasOk = prev !== undefined && prev <= 35 && prev >= 21;
    const isHot = currentTemp > 35;
    const isCold = currentTemp < 21;

    if (isHot && (prev === undefined || prev <= 35)) {
      toast.error(
        `🚨 Temperature Too High: ${currentTemp.toFixed(1)}°C — exceeds safe maximum of 35°C. Increase ventilation immediately.`,
        { duration: 10000 }
      );
    } else if (isCold && (prev === undefined || prev >= 21)) {
      toast.warning(
        `⚠️ Temperature Too Low: ${currentTemp.toFixed(1)}°C — below safe minimum of 21°C. Move heat source closer.`,
        { duration: 10000 }
      );
    } else if (wasOk === false && currentTemp >= 21 && currentTemp <= 35) {
      toast.success(`✅ Temperature back to normal: ${currentTemp.toFixed(1)}°C`, { duration: 5000 });
    }
  }, [currentTemp]);

  const getTempStatus = (temp: number) => {
    if (temp > 35) return { label: "Too Hot", color: "text-red-400", bg: "bg-red-500/20" };
    if (temp < 21) return { label: "Too Cold", color: "text-blue-400", bg: "bg-blue-500/20" };
    if (temp >= 32) return { label: "Week 1 Range", color: "text-green-400", bg: "bg-green-500/20" };
    if (temp >= 29) return { label: "Week 2 Range", color: "text-green-400", bg: "bg-green-500/20" };
    if (temp >= 27) return { label: "Week 3 Range", color: "text-green-400", bg: "bg-green-500/20" };
    if (temp >= 24) return { label: "Week 4 Range", color: "text-green-400", bg: "bg-green-500/20" };
    return { label: "Week 5+ Range", color: "text-green-400", bg: "bg-green-500/20" };
  };

  const tempStatus = currentTemp !== undefined ? getTempStatus(currentTemp) : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground">Live Temperature</h1>
        <p className="text-muted-foreground mt-1">
          USB serial monitoring for brooder temperature control
        </p>
      </div>

      {/* Connection Panel */}
      <Card className="bg-card/50 border-border">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {isConnected
              ? <><Usb className="w-5 h-5 text-green-400" />Connected</>
              : <><Usb className="w-5 h-5 text-muted-foreground" />Not Connected</>
            }
          </CardTitle>
          <CardDescription>
            Connect your Arduino/ESP32 temperature sensor via USB
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!isConnected ? (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div className="md:col-span-2">
                <label className="text-xs text-muted-foreground block mb-1">COM Port</label>
                <div className="flex gap-2">
                  <select
                    value={selectedPort}
                    onChange={(e) => setSelectedPort(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-lg bg-background border border-border text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-accent"
                  >
                    <option value="">Select port...</option>
                    {ports?.map((p) => (
                      <option key={p.path} value={p.path}>
                        {p.path}{p.manufacturer ? ` — ${p.manufacturer}` : ""}
                      </option>
                    ))}
                  </select>
                  <Button size="sm" variant="outline" onClick={() => refetchPorts()} className="text-xs">
                    Refresh
                  </Button>
                </div>
              </div>
              <div>
                <label className="text-xs text-muted-foreground block mb-1">Baud Rate</label>
                <select
                  value={baudRate}
                  onChange={(e) => setBaudRate(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-accent"
                >
                  {[9600, 19200, 38400, 57600, 115200].map(b => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-muted-foreground block mb-1">Link to Device (optional)</label>
                <select
                  value={linkedDeviceId ?? ""}
                  onChange={(e) => setLinkedDeviceId(e.target.value ? Number(e.target.value) : undefined)}
                  className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-accent"
                >
                  <option value="">None</option>
                  {devices?.map(d => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-4">
                <Button
                  onClick={() => connectMutation.mutate({ port: selectedPort, baudRate, deviceId: linkedDeviceId })}
                  disabled={!selectedPort || connectMutation.isPending}
                  className="gap-2 bg-accent hover:bg-accent/90 text-accent-foreground"
                >
                  <Usb className="w-4 h-4" />
                  {connectMutation.isPending ? "Connecting..." : "Connect"}
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-foreground font-medium">Port: <span className="font-mono text-accent">{status.port}</span></p>
                <p className="text-xs text-muted-foreground mt-1">Receiving data — readings stored every update</p>
              </div>
              <Button
                variant="outline"
                onClick={() => disconnectMutation.mutate()}
                disabled={disconnectMutation.isPending}
                className="gap-2 text-destructive border-destructive/50 hover:bg-destructive/10"
              >
                <PlugZap className="w-4 h-4" />
                Disconnect
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Live Temperature Display */}
      {isConnected && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Big temp display */}
            <Card className={`bg-card/50 border-border md:col-span-1 ${currentTemp !== undefined && currentTemp > 35 ? "border-red-500/50" : ""}`}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm text-muted-foreground flex items-center gap-2">
                  <Thermometer className="w-4 h-4" />
                  Current Temperature
                </CardTitle>
              </CardHeader>
              <CardContent>
                {currentTemp !== undefined ? (
                  <div className="space-y-2">
                    <div className="text-6xl font-bold text-foreground">
                      {currentTemp.toFixed(1)}
                      <span className="text-2xl text-muted-foreground">°C</span>
                    </div>
                    {tempStatus && (
                      <span className={`inline-block px-3 py-1 rounded-full text-xs font-medium ${tempStatus.bg} ${tempStatus.color}`}>
                        {tempStatus.label}
                      </span>
                    )}
                    <p className="text-xs text-muted-foreground">
                      Updated: {new Date(status.latestReading!.timestamp).toLocaleTimeString()}
                    </p>
                  </div>
                ) : (
                  <p className="text-muted-foreground text-sm">Waiting for data...</p>
                )}
              </CardContent>
            </Card>

            {/* Alert if too hot */}
            {currentTemp !== undefined && currentTemp > 35 && (
              <Card className="bg-red-500/10 border-red-500/40 md:col-span-2">
                <CardContent className="pt-6">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="w-6 h-6 text-red-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-red-400">Temperature Too High</p>
                      <p className="text-sm text-muted-foreground mt-1">
                        Current temperature ({currentTemp.toFixed(1)}°C) exceeds the safe maximum of 35°C.
                        Chicks can suffer heat stress. Increase ventilation or move the heat source further away.
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {currentTemp !== undefined && currentTemp < 21 && (
              <Card className="bg-blue-500/10 border-blue-500/40 md:col-span-2">
                <CardContent className="pt-6">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="w-6 h-6 text-blue-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-blue-400">Temperature Too Low</p>
                      <p className="text-sm text-muted-foreground mt-1">
                        Current temperature ({currentTemp.toFixed(1)}°C) is below the safe minimum of 21°C.
                        Chicks will huddle and may die from cold stress. Move the heat source closer.
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {currentTemp !== undefined && currentTemp >= 21 && currentTemp <= 35 && (
              <Card className="bg-green-500/10 border-green-500/40 md:col-span-2">
                <CardContent className="pt-6">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-6 h-6 text-green-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-green-400">Temperature Normal</p>
                      <p className="text-sm text-muted-foreground mt-1">
                        Temperature is within the safe range. Monitor regularly and adjust as chicks grow older.
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Live Chart */}
          {history.length > 1 && (
            <Card className="bg-card/50 border-border">
              <CardHeader>
                <CardTitle>Temperature History</CardTitle>
                <CardDescription>Last {history.length} readings from USB sensor</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={280}>
                  <LineChart data={history}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                    <XAxis dataKey="time" stroke="rgba(255,255,255,0.5)" style={{ fontSize: "11px" }} />
                    <YAxis domain={["auto", "auto"]} stroke="rgba(255,255,255,0.5)" style={{ fontSize: "11px" }} unit="°C" />
                    <Tooltip
                      contentStyle={{ backgroundColor: "rgba(20,20,40,0.95)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "8px" }}
                      formatter={(v: number) => [`${v.toFixed(1)}°C`, "Temperature"]}
                    />
                    <ReferenceLine y={35} stroke="rgb(239,68,68)" strokeDasharray="4 4" label={{ value: "Max 35°C", fill: "rgb(239,68,68)", fontSize: 11 }} />
                    <ReferenceLine y={21} stroke="rgb(59,130,246)" strokeDasharray="4 4" label={{ value: "Min 21°C", fill: "rgb(59,130,246)", fontSize: 11 }} />
                    <Line type="monotone" dataKey="temp" stroke="rgb(251,146,60)" dot={false} strokeWidth={2} isAnimationActive={false} name="Temperature" />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}
        </>
      )}

      {/* Temperature Guide */}
      <Card className="bg-card/50 border-border">
        <CardHeader>
          <CardTitle>Brooder Temperature Guide</CardTitle>
          <CardDescription>Recommended temperatures for chicks by age</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {TEMP_GUIDE.map((g) => {
              const isCurrent = currentTemp !== undefined && currentTemp >= g.min && currentTemp < g.max;
              return (
                <div key={g.week} className={`p-3 rounded-lg border text-center transition-colors ${
                  isCurrent ? "border-accent bg-accent/10" : "border-border bg-background/50"
                }`}>
                  <p className="text-xs text-muted-foreground">{g.week}</p>
                  <p className={`text-lg font-bold mt-1 ${isCurrent ? "text-accent" : "text-foreground"}`}>{g.label}</p>
                </div>
              );
            })}
          </div>
          <div className="mt-4 p-3 rounded-lg bg-background/50 border border-border text-xs text-muted-foreground space-y-1">
            <p className="font-medium text-foreground">Arduino/ESP32 Firmware (send JSON over Serial)</p>
            <pre className="text-green-400 font-mono mt-2 overflow-x-auto">{`#include <DHT.h>
DHT dht(4, DHT22); // pin 4, DHT22 sensor

void setup() {
  Serial.begin(9600);
  dht.begin();
}

void loop() {
  float temp = dht.readTemperature();
  float hum  = dht.readHumidity();
  if (!isnan(temp)) {
    Serial.print("{\\"temperature\\":");
    Serial.print(temp, 1);
    Serial.print(",\\"humidity\\":");
    Serial.print(hum, 1);
    Serial.println("}");
  }
  delay(2000); // every 2 seconds
}`}</pre>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
