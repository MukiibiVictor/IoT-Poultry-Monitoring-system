import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Shield, Briefcase, User, Phone, Mail, Users } from "lucide-react";

const ROLE_CONFIG: Record<string, { label: string; color: string; bg: string; icon: React.ElementType }> = {
  admin:   { label: "Admin",   color: "text-red-600 dark:text-red-400",    bg: "bg-red-500/10 border-red-500/20",    icon: Shield },
  manager: { label: "Manager", color: "text-amber-600 dark:text-amber-400", bg: "bg-amber-500/10 border-amber-500/20", icon: Briefcase },
  worker:  { label: "Worker",  color: "text-blue-600 dark:text-blue-400",   bg: "bg-blue-500/10 border-blue-500/20",   icon: User },
};

export default function Staff() {
  const { user: me } = useAuth();
  const { data: staff, isLoading } = trpc.auth.listStaff.useQuery();

  const myRole = me?.role as string;
  const isWorker = myRole === "worker";

  const grouped = {
    admin:   staff?.filter(u => u.role === "admin")   ?? [],
    manager: staff?.filter(u => u.role === "manager") ?? [],
    worker:  staff?.filter(u => u.role === "worker")  ?? [],
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="page-header">
        <h1 className="page-title">Staff Directory</h1>
        <p className="page-subtitle">
          {isWorker
            ? "Showing managers and admins you can contact"
            : "All registered staff members"}
        </p>
      </div>

      {/* Summary counts */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {(["admin", "manager", "worker"] as const)
          .filter(role => !isWorker || role !== "worker")
          .map(role => {
            const cfg = ROLE_CONFIG[role];
            const Icon = cfg.icon;
            return (
              <div key={role} className="stat-card flex items-center gap-4">
                <div className={`w-12 h-12 rounded-xl border flex items-center justify-center shrink-0 ${cfg.bg}`}>
                  <Icon className={`w-6 h-6 ${cfg.color}`} />
                </div>
                <div>
                  <p className={`text-3xl font-bold ${cfg.color}`}>{grouped[role].length}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{cfg.label}s</p>
                </div>
              </div>
            );
          })}
      </div>

      {/* Role sections */}
      {(["admin", "manager", "worker"] as const)
        .filter(role => !isWorker || role !== "worker")
        .map(role => {
          const cfg = ROLE_CONFIG[role];
          const Icon = cfg.icon;
          const members = grouped[role];
          if (members.length === 0) return null;

          return (
            <Card key={role} className="border-border">
              <CardHeader className="pb-3 border-b border-border/60">
                <CardTitle className={`text-base font-semibold flex items-center gap-2 ${cfg.color}`}>
                  <Icon className="w-4 h-4" />
                  {cfg.label}s
                  <span className="ml-1 px-2 py-0.5 rounded-full bg-muted text-muted-foreground text-xs font-semibold">
                    {members.length}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-4">
                {isLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <div className="w-6 h-6 rounded-full border-2 border-accent/30 border-t-accent animate-spin" />
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {members.map(member => (
                      <div key={member.id}
                        className={`flex items-start gap-3 p-4 rounded-xl border ${cfg.bg} transition-colors`}>
                        {/* Avatar */}
                        <div className={`w-10 h-10 rounded-full border flex items-center justify-center shrink-0 ${cfg.bg}`}>
                          <span className={`text-sm font-bold ${cfg.color}`}>
                            {(member.name || member.email || "?")[0].toUpperCase()}
                          </span>
                        </div>
                        {/* Info */}
                        <div className="flex-1 min-w-0 space-y-1">
                          <p className="text-sm font-semibold text-foreground truncate">
                            {member.name || "—"}
                          </p>
                          {member.email && (
                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                              <Mail className="w-3 h-3 shrink-0" />
                              <span className="truncate">{member.email}</span>
                            </div>
                          )}
                          {member.phone && (
                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                              <Phone className="w-3 h-3 shrink-0" />
                              <span>{member.phone}</span>
                            </div>
                          )}
                          <p className="text-[10px] text-muted-foreground">
                            Joined {new Date(member.createdAt).toLocaleDateString("en-UG", {
                              day: "numeric", month: "short", year: "numeric",
                            })}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}

      {!isLoading && staff?.length === 0 && (
        <Card className="border-border">
          <CardContent className="py-12 text-center">
            <Users className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">No staff members found</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
