import { useAuth } from "@/_core/hooks/useAuth";
import {
  LayoutDashboard, Zap, AlertCircle, Settings, LogOut,
  Menu, X, Layers, Thermometer, Wifi, ShieldCheck, Users,
} from "lucide-react";
import { Link, useLocation } from "wouter";
import { useState, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { useAlertNotifications } from "@/hooks/useAlertNotifications";
import { RoosterLogo } from "@/components/RoosterLogo";

function LiveClock() {
  const [now, setNow] = useState(new Date());
  const [tz, setTz] = useState<"EAT" | "CAT">(() =>
    (localStorage.getItem("preferred-tz") as "EAT" | "CAT") || "EAT"
  );

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const toggleTz = () => {
    const next = tz === "EAT" ? "CAT" : "EAT";
    setTz(next);
    localStorage.setItem("preferred-tz", next);
  };

  const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
  const eat = new Date(utcMs + 3 * 3600000);

  const dateStr = eat.toLocaleDateString("en-UG", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  });
  const timeStr = eat.toLocaleTimeString("en-UG", {
    hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true,
  });

  return (
    <div className="hidden md:flex items-center gap-2">
      <div className="flex flex-col items-end leading-tight">
        <span className="text-xs font-semibold text-foreground">{dateStr}</span>
        <span className="text-[11px] text-muted-foreground">{timeStr}</span>
      </div>
      <button onClick={toggleTz} title="Switch timezone"
        className="px-2 py-1 rounded-md text-[11px] font-bold border border-border
                   text-muted-foreground hover:text-accent hover:border-accent/60
                   transition-colors select-none">
        {tz}
      </button>
    </div>
  );
}

interface DashboardLayoutProps { children: React.ReactNode; }

const navItems = [
  { href: "/",            label: "Dashboard",   icon: LayoutDashboard, section: "main",    adminOnly: false },
  { href: "/devices",     label: "Devices",     icon: Wifi,            section: "main",    adminOnly: false },
  { href: "/flocks",      label: "Flocks",      icon: Layers,          section: "main",    adminOnly: false },
  { href: "/temperature", label: "Temperature", icon: Thermometer,     section: "monitor", adminOnly: false },
  { href: "/alerts",      label: "Alerts",      icon: AlertCircle,     section: "monitor", adminOnly: false },
  { href: "/analytics",   label: "Analytics",   icon: Zap,             section: "monitor", adminOnly: false },
  { href: "/staff",       label: "Staff",       icon: Users,           section: "system",  adminOnly: false },
  { href: "/admin",       label: "Users",       icon: ShieldCheck,     section: "system",  adminOnly: true  },
  { href: "/settings",    label: "Settings",    icon: Settings,        section: "system",  adminOnly: false },
];

const sections = [
  { id: "main",    label: "Farm Management" },
  { id: "monitor", label: "Monitoring" },
  { id: "system",  label: "System" },
];

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  const { user, logout, loading } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [location] = useLocation();

  const { data: alertSummary } = trpc.dashboard.getAlertSummary.useQuery(undefined, {
    refetchInterval: 15000,
    enabled: !!user,
  });

  useAlertNotifications();

  if (loading) {
    return (
      <div className="flex h-screen bg-background items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 rounded-full border-2 border-accent/30 border-t-accent animate-spin" />
          <p className="text-sm text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    window.location.replace("/landing");
    return (
      <div className="flex h-screen bg-background items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-accent/30 border-t-accent animate-spin" />
      </div>
    );
  }

  const isActive = (href: string) =>
    href === "/" ? location === "/" : location.startsWith(href);

  const handleLogout = async () => {
    await logout();
    window.location.href = "/";
  };

  return (
    <div className="flex h-screen bg-background text-foreground overflow-hidden">

      {/* ── Sidebar ─────────────────────────────────────────────────── */}
      <aside className={`
        fixed inset-y-0 left-0 z-50 flex flex-col w-62 bg-sidebar
        border-r border-sidebar-border shadow-xl
        transition-transform duration-300 ease-in-out
        lg:static lg:translate-x-0 lg:shadow-none
        ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
      `} style={{ width: "15.5rem" }}>

        {/* Logo */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-sidebar-border shrink-0">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="w-9 h-9 rounded-xl bg-accent flex items-center justify-center shrink-0 shadow-md group-hover:scale-105 transition-transform overflow-hidden">
              <RoosterLogo size={36} className="w-full h-full object-cover rounded-xl" />
            </div>
            <div className="leading-tight">
              <p className="text-sm font-bold text-sidebar-foreground tracking-tight">PoultryIoT</p>
              <p className="text-[10px] text-sidebar-foreground/50 font-medium">Farm Monitor</p>
            </div>
          </Link>
          <button onClick={() => setSidebarOpen(false)}
            className="lg:hidden text-sidebar-foreground/50 hover:text-sidebar-foreground p-1 rounded-lg hover:bg-sidebar-border/40 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-4">
          {sections.map(section => {
            const items = navItems.filter(n =>
              n.section === section.id && (!n.adminOnly || user.role === "admin")
            );
            if (items.length === 0) return null;
            return (
              <div key={section.id}>
                <p className="section-label">{section.label}</p>
                <div className="space-y-0.5">
                  {items.map(item => {
                    const Icon = item.icon;
                    const active = isActive(item.href);
                    const alertCount = item.href === "/alerts" ? alertSummary?.active : 0;
                    return (
                      <Link key={item.href} href={item.href}
                        onClick={() => setSidebarOpen(false)}
                        className={`
                          flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium
                          transition-all duration-150
                          ${active
                            ? "bg-accent text-accent-foreground shadow-sm"
                            : "text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-border/50"
                          }
                        `}>
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="flex-1">{item.label}</span>
                        {alertCount ? (
                          <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold flex items-center justify-center">
                            {alertCount > 99 ? "99+" : alertCount}
                          </span>
                        ) : null}
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {/* User footer */}
        <div className="px-3 py-4 border-t border-sidebar-border shrink-0 space-y-1">
          <div className="flex items-center gap-3 px-3 py-2.5 rounded-lg bg-sidebar-border/30">
            <div className="w-8 h-8 rounded-full bg-accent/25 flex items-center justify-center shrink-0 border border-accent/30">
              <span className="text-xs font-bold text-accent-foreground">
                {(user.name || user.email || "U")[0].toUpperCase()}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-sidebar-foreground truncate">{user.name || user.email}</p>
              <p className="text-[10px] text-sidebar-foreground/50 capitalize">{user.role}</p>
            </div>
          </div>
          <button onClick={handleLogout}
            className="flex items-center gap-3 w-full px-3 py-2 rounded-lg text-sm
                       text-sidebar-foreground/60 hover:text-sidebar-foreground
                       hover:bg-sidebar-border/50 transition-colors">
            <LogOut className="w-4 h-4" />
            Sign out
          </button>
        </div>
      </aside>

      {/* ── Main ────────────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">

        {/* Topbar */}
        <header className="flex items-center h-14 px-6 border-b border-border bg-card/80 backdrop-blur-sm shrink-0 gap-4">
          <button onClick={() => setSidebarOpen(true)}
            className="lg:hidden text-muted-foreground hover:text-foreground p-1.5 rounded-lg hover:bg-muted transition-colors">
            <Menu className="w-5 h-5" />
          </button>

          {/* Breadcrumb */}
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <p className="text-sm font-semibold text-foreground truncate">
              {navItems.find(n => isActive(n.href))?.label ?? "Dashboard"}
            </p>
          </div>

          {/* Right */}
          <div className="flex items-center gap-3">
            <LiveClock />
            {alertSummary?.active ? (
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full
                              bg-destructive/10 border border-destructive/25 text-destructive">
                <span className="w-1.5 h-1.5 rounded-full bg-destructive animate-pulse" />
                <span className="text-xs font-semibold">
                  {alertSummary.active} alert{alertSummary.active !== 1 ? "s" : ""}
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full
                              bg-emerald-500/10 border border-emerald-500/25">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">All clear</span>
              </div>
            )}
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-auto">
          <div className="p-6 max-w-7xl mx-auto w-full">
            {children}
          </div>
        </main>
      </div>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)} />
      )}
    </div>
  );
}
