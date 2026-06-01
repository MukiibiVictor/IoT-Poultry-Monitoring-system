import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertCircle, Activity, Droplet, Thermometer, Wifi, WifiOff, RefreshCw, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { Link } from "wouter";

function StatCard({ label, value, sub, color, icon: Icon }: {
  label: string; value: number; sub: string; color: string; icon: React.ElementType;
}) {
  return (
    <div className="stat-card group">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{label}</p>
          <p className={`text-4xl font-bold mt-2 ${color}`}>{value}</p>
          <p className="text-xs text-muted-foreground mt-1.5">{sub}</p>
        </div>
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center opacity-20 group-hover:opacity-30 transition-opacity ${color.replace("text-", "bg-")}`}>
          <Icon className="w-5 h-5 text-current" />
        </div>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [autoRefresh, setAutoRefresh] = useState(true);

  const { data: readings, isLoading } = trpc.dashboard.getCurrentReadings.useQuery(undefined, {
    refetchInterval: autoRefresh ? 5000 : false,
  });
  const { data: alertSummary } = trpc.dashboard.getAlertSummary.useQuery(undefined, {
    refetchInterval: autoRefresh ? 10000 : false,
  });
  const { data: deviceStatus } = trpc.dashboard.getDeviceStatus.useQuery(undefined, {
    refetchInterval: autoRefresh ? 5000 : false,
  });
  const { data: activeAlerts } = trpc.dashboard.getActiveAlerts.useQuery(undefined, {
    refetchInterval: autoRefresh ? 10000 : false,
  });

  const onlineCount = deviceStatus?.filter(d => d.isOnline).length ?? 0;
  const totalCount = deviceStatus?.length ?? 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between page-header">
        <div>
          <h1 className="page-title">Farm Dashboard</h1>
          <p className="page-subtitle">Real-time overview of your poultry farm operations</p>
        </div>
        <button onClick={() => setAutoRefresh(v => !v)}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all ${
            autoRefresh
              ? "border-accent/40 bg-accent/10 text-accent"
              : "border-border text-muted-foreground hover:border-accent/30"
          }`}>
          <RefreshCw className={`w-3 h-3 ${autoRefresh ? "animate-spin" : ""}`} style={{ animationDuration: "3s" }} />
          {autoRefresh ? "Live" : "Paused"}
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Active Alerts" value={alertSummary?.active ?? 0} sub="Require attention" color="text-destructive" icon={AlertCircle} />
        <StatCard label="Acknowledged" value={alertSummary?.acknowledged ?? 0} sub="Being addressed" color="text-amber-600 dark:text-amber-400" icon={TrendingDown} />
        <StatCard label="Resolved" value={alertSummary?.resolved ?? 0} sub="Closed" color="text-emerald-600 dark:text-emerald-400" icon={TrendingUp} />
        <StatCard label="Devices Online" value={onlineCount} sub={`of ${totalCount} registered`} color="text-accent" icon={Wifi} />
      </div>

      {/* Device Status */}
      <Card className="border-border">
        <CardHeader className="pb-3 border-b border-border/60">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base font-semibold">Device Status</CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">Real-time connectivity</p>
            </div>
            <Link href="/devices" className="text-xs font-medium text-accent hover:text-accent/80 transition-colors">
              Manage devices →
            </Link>
          </div>
        </CardHeader>
        <CardContent className="pt-4">
          {!deviceStatus || deviceStatus.length === 0 ? (
            <div className="text-center py-10 space-y-2">
              <Wifi className="w-10 h-10 text-muted-foreground/30 mx-auto" />
              <p className="text-sm text-muted-foreground">No devices registered yet</p>
              <Link href="/devices" className="text-xs text-accent hover:underline">Add your first device →</Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {deviceStatus.map(device => (
                <div key={device.id}
                  className="flex items-center gap-3 p-3 rounded-xl border border-border bg-muted/30 hover:bg-muted/50 hover:border-accent/30 transition-all">
                  <div className={`w-2.5 h-2.5 rounded-full shrink-0 shadow-sm ${
                    device.isOnline ? "bg-emerald-500 shadow-emerald-500/50" : "bg-red-400"
                  }`} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">{device.name}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {device.location || "No location"} · {device.lastHeartbeat
                        ? new Date(device.lastHeartbeat).toLocaleTimeString()
                        : "Never connected"}
                    </p>
                  </div>
                  <span className={device.isOnline ? "badge-online" : "badge-offline"}>
                    {device.isOnline
                      ? <><Wifi className="w-3 h-3" />Online</>
                      : <><WifiOff className="w-3 h-3" />Offline</>}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Live Readings */}
      <Card className="border-border">
        <CardHeader className="pb-3 border-b border-border/60">
          <CardTitle className="text-base font-semibold">Live Sensor Readings</CardTitle>
          <p className="text-xs text-muted-foreground mt-0.5">Current metrics from all active devices</p>
        </CardHeader>
        <CardContent className="pt-4">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="w-6 h-6 rounded-full border-2 border-accent/30 border-t-accent animate-spin" />
            </div>
          ) : !readings || readings.length === 0 ? (
            <div className="text-center py-10">
              <Activity className="w-10 h-10 text-muted-foreground/30 mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">No sensor readings available</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {readings.map(({ device, reading }) => (
                <div key={device.id} className="p-4 rounded-xl border border-border bg-muted/20 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-foreground">{device.name}</p>
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { icon: Activity, label: "Motion", value: reading?.motionLevel != null ? `${reading.motionLevel}%` : "—", color: "text-blue-500 dark:text-blue-400" },
                      { icon: Droplet, label: "Feed", value: reading?.feedLevel != null ? `${reading.feedLevel}%` : "—", color: "text-accent" },
                      ...(reading?.temperature ? [{ icon: Thermometer, label: "Temp", value: `${Number(reading.temperature).toFixed(1)}°C`, color: "text-amber-600 dark:text-amber-400" }] : []),
                    ].map(({ icon: Icon, label, value, color }) => (
                      <div key={label} className="flex items-center gap-2 p-2 rounded-lg bg-background/60">
                        <Icon className={`w-3.5 h-3.5 shrink-0 ${color}`} />
                        <div>
                          <p className="text-[10px] text-muted-foreground">{label}</p>
                          <p className="text-sm font-bold text-foreground">{value}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Active Alerts */}
      {activeAlerts && activeAlerts.length > 0 && (
        <Card className="border-destructive/25">
          <CardHeader className="pb-3 border-b border-destructive/15">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-semibold flex items-center gap-2 text-destructive">
                <AlertCircle className="w-4 h-4" />Active Alerts
              </CardTitle>
              <Link href="/alerts" className="text-xs font-medium text-accent hover:text-accent/80 transition-colors">
                View all →
              </Link>
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="space-y-2">
              {activeAlerts.slice(0, 5).map(alert => (
                <div key={alert.id}
                  className="flex items-start gap-3 p-3 rounded-xl bg-destructive/6 border border-destructive/15">
                  <span className={`mt-0.5 shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    alert.severity === "critical"
                      ? "bg-red-500/20 text-red-600 dark:text-red-400"
                      : "bg-amber-500/20 text-amber-700 dark:text-amber-400"
                  }`}>{alert.severity}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-foreground font-medium">{alert.message}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {new Date(alert.triggeredAt).toLocaleString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
