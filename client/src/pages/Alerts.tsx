import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AlertCircle, CheckCircle2, XCircle, ChevronDown, ChevronUp, ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";

type AlertStatus = "active" | "acknowledged" | "resolved" | undefined;

const ALERT_ICONS: Record<string, string> = {
  low_feed: "🌾", no_motion: "🚫", high_temperature: "🌡️", device_offline: "📡", custom: "⚠️",
};

const STATUS_TABS: { value: AlertStatus; label: string }[] = [
  { value: "active",       label: "Active" },
  { value: "acknowledged", label: "Acknowledged" },
  { value: "resolved",     label: "Resolved" },
  { value: undefined,      label: "All" },
];

const PAGE_SIZE = 20;

export default function Alerts() {
  const [status, setStatus] = useState<AlertStatus>("active");
  const [page, setPage] = useState(1);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const { data, isLoading, refetch } = trpc.alerts.list.useQuery(
    { status, limit: PAGE_SIZE, page },
    { refetchInterval: 5000 }
  );
  const { data: summary } = trpc.alerts.summary.useQuery(undefined, { refetchInterval: 10000 });

  const alerts = data?.alerts ?? [];
  const hasNextPage = data?.hasNextPage ?? false;

  const handleStatusChange = (s: AlertStatus) => {
    setStatus(s);
    setPage(1);
    setExpandedId(null);
  };

  const acknowledgeMutation = trpc.alerts.acknowledge.useMutation({
    onSuccess: () => { toast.success("Alert acknowledged"); refetch(); },
    onError: (e) => toast.error(e.message),
  });
  const resolveMutation = trpc.alerts.resolve.useMutation({
    onSuccess: () => { toast.success("Alert resolved"); refetch(); },
    onError: (e) => toast.error(e.message),
  });

  return (
    <div className="space-y-6">
      <div className="page-header">
        <h1 className="page-title">Alerts</h1>
        <p className="page-subtitle">Monitor and manage all system alerts</p>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: "Active",       value: summary?.active ?? 0,       color: "text-destructive" },
          { label: "Acknowledged", value: summary?.acknowledged ?? 0, color: "text-blue-400" },
          { label: "Resolved",     value: summary?.resolved ?? 0,     color: "text-emerald-400" },
        ].map(s => (
          <div key={s.label} className="stat-card text-center">
            <p className={`text-3xl font-bold ${s.color}`}>{s.value}</p>
            <p className="text-xs text-muted-foreground mt-1">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Filter tabs */}
      <div className="flex gap-1 p-1 bg-muted rounded-lg w-fit">
        {STATUS_TABS.map(tab => (
          <button key={String(tab.value)} onClick={() => handleStatusChange(tab.value)}
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${
              status === tab.value
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}>
            {tab.label}
            {tab.value === "active" && summary?.active ? (
              <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold">
                {summary.active > 99 ? "99+" : summary.active}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      {/* Alert list */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">
              {alerts.length} alert{alerts.length !== 1 ? "s" : ""}
              {page > 1 ? ` (page ${page})` : ""}
            </CardTitle>
            {/* Pagination controls */}
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" className="h-7 w-7 p-0"
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}>
                <ChevronLeft className="w-3.5 h-3.5" />
              </Button>
              <span className="text-xs text-muted-foreground min-w-[3rem] text-center">
                Page {page}
              </span>
              <Button size="sm" variant="outline" className="h-7 w-7 p-0"
                onClick={() => setPage(p => p + 1)}
                disabled={!hasNextPage}>
                <ChevronRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="w-6 h-6 rounded-full border-2 border-border border-t-accent animate-spin" />
            </div>
          ) : !alerts.length ? (
            <div className="text-center py-12">
              <AlertCircle className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">No alerts found</p>
            </div>
          ) : (
            <>
              <div className="space-y-2">
                {alerts.map(alert => {
                  const expanded = expandedId === alert.id;
                  return (
                    <div key={alert.id}
                      className={`rounded-xl border transition-all ${
                        expanded ? "border-accent/40 bg-accent/5" : "border-border hover:border-border/80"
                      }`}>
                      <button className="w-full flex items-start gap-4 p-4 text-left"
                        onClick={() => setExpandedId(expanded ? null : alert.id)}>
                        <span className="text-xl shrink-0 mt-0.5">{ALERT_ICONS[alert.type] ?? "⚠️"}</span>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-semibold text-foreground capitalize">
                              {alert.type.replace(/_/g, " ")}
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              alert.severity === "critical" ? "bg-red-500/15 text-red-400" :
                              alert.severity === "warning"  ? "bg-amber-500/15 text-amber-400" :
                              "bg-blue-500/15 text-blue-400"
                            }`}>{alert.severity}</span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                              alert.status === "active"       ? "bg-red-500/10 text-red-400" :
                              alert.status === "acknowledged" ? "bg-amber-500/10 text-amber-400" :
                              "bg-emerald-500/10 text-emerald-400"
                            }`}>{alert.status}</span>
                          </div>
                          <p className="text-sm text-muted-foreground mt-1 truncate">{alert.message}</p>
                          <p className="text-xs text-muted-foreground mt-1">
                            {new Date(alert.triggeredAt).toLocaleString()}
                          </p>
                        </div>
                        {expanded
                          ? <ChevronUp className="w-4 h-4 text-muted-foreground shrink-0 mt-1" />
                          : <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0 mt-1" />}
                      </button>

                      {expanded && (
                        <div className="px-4 pb-4 border-t border-border/50">
                          <div className="flex items-center gap-2 pt-3">
                            {alert.status === "active" && (
                              <>
                                <Button size="sm" variant="outline" className="gap-1.5 text-xs"
                                  onClick={() => acknowledgeMutation.mutate({ alertId: alert.id })}
                                  disabled={acknowledgeMutation.isPending}>
                                  <CheckCircle2 className="w-3.5 h-3.5" />Acknowledge
                                </Button>
                                <Button size="sm" variant="outline" className="gap-1.5 text-xs"
                                  onClick={() => resolveMutation.mutate({ alertId: alert.id })}
                                  disabled={resolveMutation.isPending}>
                                  <XCircle className="w-3.5 h-3.5" />Resolve
                                </Button>
                              </>
                            )}
                            {alert.status === "acknowledged" && (
                              <Button size="sm" variant="outline" className="gap-1.5 text-xs"
                                onClick={() => resolveMutation.mutate({ alertId: alert.id })}
                                disabled={resolveMutation.isPending}>
                                <XCircle className="w-3.5 h-3.5" />Resolve
                              </Button>
                            )}
                            <div className="flex-1" />
                            {alert.acknowledgedAt && (
                              <span className="text-xs text-muted-foreground">
                                Acknowledged {new Date(alert.acknowledgedAt).toLocaleString()}
                              </span>
                            )}
                            {alert.resolvedAt && (
                              <span className="text-xs text-muted-foreground">
                                Resolved {new Date(alert.resolvedAt).toLocaleString()}
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Bottom pagination */}
              {(page > 1 || hasNextPage) && (
                <div className="flex items-center justify-center gap-3 mt-4 pt-4 border-t border-border">
                  <Button size="sm" variant="outline" className="gap-1.5 text-xs"
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    disabled={page === 1}>
                    <ChevronLeft className="w-3.5 h-3.5" />Previous
                  </Button>
                  <span className="text-sm text-muted-foreground">Page {page}</span>
                  <Button size="sm" variant="outline" className="gap-1.5 text-xs"
                    onClick={() => setPage(p => p + 1)}
                    disabled={!hasNextPage}>
                    Next<ChevronRight className="w-3.5 h-3.5" />
                  </Button>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
