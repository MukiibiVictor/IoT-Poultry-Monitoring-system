import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { skipToken } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { Calendar, Download, AlertTriangle } from "lucide-react";

type TimeRange = "1h" | "24h" | "7d";

export default function Analytics() {
  const [selectedDevice, setSelectedDevice] = useState<number | null>(null);
  const [timeRange, setTimeRange] = useState<TimeRange>("24h");

  const { data: devices } = trpc.devices.list.useQuery();

  const getTimeRange = () => {
    const now = new Date();
    const start = new Date();
    if (timeRange === "1h") start.setHours(start.getHours() - 1);
    else if (timeRange === "24h") start.setDate(start.getDate() - 1);
    else start.setDate(start.getDate() - 7);
    return { startTime: start.toISOString(), endTime: now.toISOString() };
  };

  const timeRangeData = selectedDevice ? getTimeRange() : null;

  const { data: trendsData, isLoading } = trpc.analytics.getSensorTrends.useQuery(
    timeRangeData ? { deviceId: selectedDevice!, ...timeRangeData } : skipToken,
    { refetchInterval: 30000 }
  );

  const { data: anomalies } = trpc.analytics.getAnomalies.useQuery(
    timeRangeData ? { deviceId: selectedDevice!, ...timeRangeData } : skipToken,
    { refetchInterval: 30000 }
  );

  const chartData =
    trendsData?.readings.map((r) => ({
      timestamp: new Date(r.timestamp).toLocaleTimeString(),
      motion: r.motionLevel,
      feed: r.feedLevel,
      temperature: r.temperature ? Number(r.temperature) : null,
    })) || [];

  const handleExport = () => {
    if (!chartData.length) return;
    const csv = [
      ["Timestamp", "Motion Level (%)", "Feed Level (%)", "Temperature (°C)"],
      ...chartData.map((row) => [row.timestamp, row.motion ?? "", row.feed ?? "", row.temperature ?? ""]),
    ]
      .map((row) => row.join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `analytics-${selectedDevice}-${timeRange}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const stats = trendsData?.stats;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground">Analytics</h1>
        <p className="text-muted-foreground mt-1">Historical sensor data and trends</p>
      </div>

      {/* Controls */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="bg-card/50 border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Select Device</CardTitle>
          </CardHeader>
          <CardContent>
            <select
              value={selectedDevice || ""}
              onChange={(e) => setSelectedDevice(e.target.value ? Number(e.target.value) : null)}
              className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground focus:outline-none focus:ring-2 focus:ring-accent"
            >
              <option value="">Choose a device...</option>
              {devices?.map((device) => (
                <option key={device.id} value={device.id}>{device.name}</option>
              ))}
            </select>
          </CardContent>
        </Card>

        <Card className="bg-card/50 border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Time Range</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex gap-2">
              {(["1h", "24h", "7d"] as const).map((range) => (
                <button
                  key={range}
                  onClick={() => setTimeRange(range)}
                  className={`flex-1 px-2 py-2 rounded text-xs font-medium transition-all ${
                    timeRange === range
                      ? "bg-accent text-accent-foreground"
                      : "bg-border/50 text-muted-foreground hover:bg-border"
                  }`}
                >
                  {range}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/50 border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Export</CardTitle>
          </CardHeader>
          <CardContent>
            <Button
              onClick={handleExport}
              disabled={!selectedDevice || !chartData.length}
              className="w-full gap-2 bg-accent hover:bg-accent/90 text-accent-foreground text-xs"
            >
              <Download className="w-3 h-3" />
              Download CSV
            </Button>
          </CardContent>
        </Card>
      </div>

      {selectedDevice && (
        <>
          {/* Stats Summary */}
          {stats && (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {[
                { label: "Avg Motion", value: stats.motion.avg?.toFixed(1) + "%" },
                { label: "Min Motion", value: stats.motion.min + "%" },
                { label: "Max Motion", value: stats.motion.max + "%" },
                { label: "Avg Feed", value: stats.feed.avg?.toFixed(1) + "%" },
                { label: "Min Feed", value: stats.feed.min + "%" },
                { label: "Max Feed", value: stats.feed.max + "%" },
                ...(stats.temperature
                  ? [
                      { label: "Avg Temp", value: stats.temperature.avg?.toFixed(1) + "°C" },
                      { label: "Min Temp", value: stats.temperature.min + "°C" },
                      { label: "Max Temp", value: stats.temperature.max + "°C" },
                    ]
                  : []),
              ].map((s) => (
                <Card key={s.label} className="bg-card/50 border-border">
                  <CardContent className="pt-4 pb-3">
                    <p className="text-xs text-muted-foreground">{s.label}</p>
                    <p className="text-xl font-bold text-foreground mt-1">{s.value ?? "—"}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {/* Motion & Feed Chart */}
          <Card className="bg-card/50 border-border">
            <CardHeader>
              <CardTitle>Motion & Feed Level</CardTitle>
              <CardDescription>Percentage over time</CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="flex items-center justify-center h-80">
                  <div className="w-8 h-8 rounded-full border-2 border-border border-t-accent animate-spin" />
                </div>
              ) : chartData.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                    <XAxis dataKey="timestamp" stroke="rgba(255,255,255,0.5)" style={{ fontSize: "12px" }} />
                    <YAxis stroke="rgba(255,255,255,0.5)" style={{ fontSize: "12px" }} />
                    <Tooltip
                      contentStyle={{ backgroundColor: "rgba(20,20,40,0.95)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "8px" }}
                      labelStyle={{ color: "rgba(255,255,255,0.8)" }}
                    />
                    <Legend />
                    <Line type="monotone" dataKey="motion" stroke="rgb(59,130,246)" dot={false} isAnimationActive={false} name="Motion Level (%)" />
                    <Line type="monotone" dataKey="feed" stroke="rgb(34,197,94)" dot={false} isAnimationActive={false} name="Feed Level (%)" />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-80 text-muted-foreground">
                  No data available for selected time range
                </div>
              )}
            </CardContent>
          </Card>

          {/* Temperature Chart */}
          {chartData.some((d) => d.temperature !== null) && (
            <Card className="bg-card/50 border-border">
              <CardHeader>
                <CardTitle>Temperature</CardTitle>
                <CardDescription>Degrees Celsius over time</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                    <XAxis dataKey="timestamp" stroke="rgba(255,255,255,0.5)" style={{ fontSize: "12px" }} />
                    <YAxis stroke="rgba(255,255,255,0.5)" style={{ fontSize: "12px" }} />
                    <Tooltip
                      contentStyle={{ backgroundColor: "rgba(20,20,40,0.95)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "8px" }}
                      labelStyle={{ color: "rgba(255,255,255,0.8)" }}
                    />
                    <Legend />
                    <Line type="monotone" dataKey="temperature" stroke="rgb(239,68,68)" dot={false} isAnimationActive={false} name="Temperature (°C)" />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          {/* Anomalies */}
          {anomalies && anomalies.length > 0 && (
            <Card className="bg-card/50 border-yellow-500/30">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-yellow-400">
                  <AlertTriangle className="w-5 h-5" />
                  Detected Anomalies ({anomalies.length})
                </CardTitle>
                <CardDescription>Readings that deviate significantly from the average</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {anomalies.map((a) => (
                    <div key={a.id} className="flex items-center justify-between p-3 rounded-lg bg-yellow-500/10 border border-yellow-500/20 text-sm">
                      <div>
                        <span className="text-yellow-400 font-medium">{a.reason}</span>
                        <span className="text-muted-foreground ml-2">
                          Motion: {a.motionLevel ?? "—"}% | Feed: {a.feedLevel ?? "—"}%
                          {a.temperature ? ` | Temp: ${Number(a.temperature).toFixed(1)}°C` : ""}
                        </span>
                      </div>
                      <span className="text-xs text-muted-foreground whitespace-nowrap ml-4">
                        {new Date(a.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}

      {!selectedDevice && (
        <Card className="bg-card/50 border-border">
          <CardContent className="pt-8">
            <div className="text-center py-12">
              <Calendar className="w-12 h-12 text-muted-foreground/50 mx-auto mb-3" />
              <p className="text-muted-foreground">Select a device to view analytics</p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
