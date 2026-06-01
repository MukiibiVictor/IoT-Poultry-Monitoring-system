import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { User, Shield, Info, LogOut, Bell, CheckCircle2, XCircle } from "lucide-react";
import { toast } from "sonner";

function SectionCard({ icon: Icon, title, description, children }: {
  icon: React.ElementType; title: string; description?: string; children: React.ReactNode;
}) {
  return (
    <Card className="border-border">
      <CardHeader className="pb-3 border-b border-border/60">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-accent/15 flex items-center justify-center shrink-0">
            <Icon className="w-4 h-4 text-accent" />
          </div>
          <div>
            <CardTitle className="text-base font-semibold">{title}</CardTitle>
            {description && <p className="text-xs text-muted-foreground mt-0.5">{description}</p>}
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-4">{children}</CardContent>
    </Card>
  );
}

export default function Settings() {
  const { user, logout } = useAuth();

  const { data: notifConfig } = trpc.notifications.getConfig.useQuery();
  const testMutation = trpc.notifications.sendTest.useMutation({
    onSuccess: () => toast.success("Test notification sent"),
    onError: (e) => toast.error(e.message),
  });

  const handleLogout = async () => {
    await logout();
    window.location.href = "/";
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="page-header">
        <h1 className="page-title">Settings</h1>
        <p className="page-subtitle">Account and system configuration</p>
      </div>

      {/* Profile */}
      <SectionCard icon={User} title="Profile" description="Your account information">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[
            { label: "Name",  value: user?.name  || "—" },
            { label: "Email", value: user?.email || "—" },
            { label: "Phone", value: (user as any)?.phone || "—" },
            { label: "Role",  value: user?.role  || "worker" },
          ].map(f => (
            <div key={f.label} className="p-3 rounded-lg bg-muted/40 border border-border/60">
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide mb-1">{f.label}</p>
              <p className="text-sm font-semibold text-foreground capitalize">{f.value}</p>
            </div>
          ))}
        </div>
      </SectionCard>

      {/* Thresholds */}
      <SectionCard icon={Shield} title="Default Alert Thresholds"
        description="Applied to new devices. Configure per-device from the Devices page.">
        <div className="space-y-1">
          {[
            { label: "Low Feed",         value: "Below 20%",           severity: "warning"  },
            { label: "No Motion",        value: "Below 10% for 5 min", severity: "warning"  },
            { label: "High Temperature", value: "Above 30°C",          severity: "critical" },
            { label: "Device Offline",   value: "No heartbeat 5 min",  severity: "critical" },
          ].map((t, i, arr) => (
            <div key={t.label} className={`flex items-center justify-between py-3 ${i < arr.length - 1 ? "border-b border-border/50" : ""}`}>
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-accent/60 shrink-0" />
                <span className="text-sm font-medium text-foreground">{t.label}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">{t.value}</span>
                <span className={t.severity === "critical" ? "badge-offline" : "badge-warning"}>
                  {t.severity}
                </span>
              </div>
            </div>
          ))}
        </div>
      </SectionCard>

      {/* Notifications */}
      <SectionCard icon={Bell} title="Notifications" description="Alert delivery channels">
        <div className="space-y-3">
          {[
            {
              title: "Browser Push",
              desc: "In-app toasts + native notifications when alerts fire",
              configured: true,
              label: "Active",
            },
            {
              title: "Email Notifications",
              desc: notifConfig?.emailConfigured
                ? `Sending to ${notifConfig.notifyEmail}`
                : "Set SMTP_HOST, SMTP_USER, SMTP_PASS in .env to enable",
              configured: notifConfig?.emailConfigured ?? false,
              label: notifConfig?.emailConfigured ? "Configured" : "Not configured",
            },
          ].map(item => (
            <div key={item.title}
              className="flex items-center justify-between p-3 rounded-xl border border-border bg-muted/20">
              <div>
                <p className="text-sm font-semibold text-foreground">{item.title}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{item.desc}</p>
              </div>
              <span className={item.configured ? "badge-success" : "badge-offline"}>
                {item.configured
                  ? <><CheckCircle2 className="w-3 h-3" />{item.label}</>
                  : <><XCircle className="w-3 h-3" />{item.label}</>}
              </span>
            </div>
          ))}
          <Button size="sm" variant="outline" onClick={() => testMutation.mutate()}
            disabled={testMutation.isPending}
            className="gap-2 text-xs border-accent/30 text-accent hover:bg-accent/10">
            <Bell className="w-3.5 h-3.5" />
            {testMutation.isPending ? "Sending..." : "Send Test Notification"}
          </Button>
        </div>
      </SectionCard>

      {/* System */}
      <SectionCard icon={Info} title="System Information">
        <div className="space-y-1">
          {[
            { label: "System",       value: "IoT Poultry Behavior Monitoring" },
            { label: "Version",      value: "1.0.0" },
            { label: "Data Refresh", value: "Every 5 seconds" },
            { label: "Alert Check",  value: "On every sensor reading" },
          ].map((item, i, arr) => (
            <div key={item.label} className={`flex items-center justify-between py-2.5 ${i < arr.length - 1 ? "border-b border-border/50" : ""}`}>
              <span className="text-sm text-muted-foreground">{item.label}</span>
              <span className="text-sm font-semibold text-foreground">{item.value}</span>
            </div>
          ))}
        </div>
      </SectionCard>

      {/* Sign out */}
      <Card className="border-destructive/20 bg-destructive/3">
        <CardContent className="pt-5 pb-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-foreground">Sign out of your account</p>
              <p className="text-xs text-muted-foreground mt-0.5">You will need to sign in again to access the dashboard</p>
            </div>
            <Button onClick={handleLogout} variant="outline" size="sm"
              className="gap-2 border-destructive/40 text-destructive hover:bg-destructive/10 shrink-0">
              <LogOut className="w-4 h-4" />Sign Out
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
