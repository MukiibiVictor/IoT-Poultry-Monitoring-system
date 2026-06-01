import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { CheckCircle2, XCircle, Shield, Clock, Users, UserCheck, Briefcase, HardHat, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useState } from "react";

const STATUS_STYLES: Record<string, string> = {
  pending:  "badge-warning",
  approved: "badge-success",
  rejected: "badge-offline",
};

const ROLE_STYLES: Record<string, string> = {
  worker:  "badge-info",
  manager: "badge-warning",
  admin:   "badge-offline",
};

type Role = "worker" | "manager" | "admin";

export default function Admin() {
  const { data: users, isLoading, refetch } = trpc.auth.listUsers.useQuery();
  // Track selected role per pending user before approving
  const [pendingRoles, setPendingRoles] = useState<Record<number, Role>>({});
  // User pending deletion confirmation
  const [deleteTarget, setDeleteTarget] = useState<{ id: number; name: string } | null>(null);

  const approveMutation = trpc.auth.approveUser.useMutation({
    onSuccess: () => { toast.success("User approved — confirmation email sent"); refetch(); },
    onError: (e) => toast.error(e.message),
  });
  const rejectMutation = trpc.auth.rejectUser.useMutation({
    onSuccess: () => { toast.success("User rejected"); refetch(); },
    onError: (e) => toast.error(e.message),
  });
  const setRoleMutation = trpc.auth.setRole.useMutation({
    onSuccess: () => { toast.success("Role updated"); refetch(); },
    onError: (e) => toast.error(e.message),
  });
  const deleteMutation = trpc.auth.deleteUser.useMutation({
    onSuccess: () => { toast.success("User deleted"); refetch(); setDeleteTarget(null); },
    onError: (e) => { toast.error(e.message); setDeleteTarget(null); },
  });

  const pending  = users?.filter(u => u.status === "pending")  ?? [];
  const approved = users?.filter(u => u.status === "approved") ?? [];
  const rejected = users?.filter(u => u.status === "rejected") ?? [];

  const getRoleForUser = (userId: number): Role => pendingRoles[userId] ?? "worker";

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="page-header">
        <h1 className="page-title">User Management</h1>
        <p className="page-subtitle">Approve registrations and manage user roles</p>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: "Pending Approval", count: pending.length,  color: "text-amber-600 dark:text-amber-400",   bg: "bg-amber-500/10",   icon: Clock },
          { label: "Approved Users",   count: approved.length, color: "text-emerald-600 dark:text-emerald-400", bg: "bg-emerald-500/10", icon: UserCheck },
          { label: "Rejected",         count: rejected.length, color: "text-red-600 dark:text-red-400",         bg: "bg-red-500/10",     icon: XCircle },
        ].map(({ label, count, color, bg, icon: Icon }) => (
          <div key={label} className="stat-card flex items-center gap-4">
            <div className={`w-12 h-12 rounded-xl ${bg} flex items-center justify-center shrink-0`}>
              <Icon className={`w-6 h-6 ${color}`} />
            </div>
            <div>
              <p className={`text-3xl font-bold ${color}`}>{count}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Pending approvals */}
      {pending.length > 0 && (
        <Card className="border-amber-500/25">
          <CardHeader className="pb-3 border-b border-amber-500/15">
            <CardTitle className="text-base font-semibold flex items-center gap-2 text-amber-600 dark:text-amber-400">
              <Clock className="w-4 h-4" />
              Pending Approval
              <span className="ml-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-bold">
                {pending.length}
              </span>
            </CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">
              Select a role for each user before approving — they will be notified by email
            </p>
          </CardHeader>
          <CardContent className="pt-4 space-y-3">
            {pending.map(user => (
              <div key={user.id}
                className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-xl border border-amber-500/20 bg-amber-500/5">
                <div className="w-10 h-10 rounded-full bg-accent/20 border border-accent/30 flex items-center justify-center shrink-0">
                  <span className="text-sm font-bold text-accent">
                    {(user.name || user.email || "?")[0].toUpperCase()}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-foreground">{user.name || "—"}</p>
                  <p className="text-xs text-muted-foreground">{user.email}</p>
                  {(user as any).phone && (
                    <p className="text-xs text-muted-foreground">{(user as any).phone}</p>
                  )}
                  <p className="text-[10px] text-muted-foreground mt-0.5">
                    Registered {new Date(user.createdAt).toLocaleDateString("en-UG", { day: "numeric", month: "short", year: "numeric" })}
                  </p>
                </div>
                {/* Role selector + actions */}
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 shrink-0">
                  <div>
                    <label className="text-[10px] text-muted-foreground block mb-1 uppercase tracking-wide">Assign Role</label>
                    <select
                      value={getRoleForUser(user.id)}
                      onChange={e => setPendingRoles(prev => ({ ...prev, [user.id]: e.target.value as Role }))}
                      className="px-2 py-1.5 rounded-lg bg-background border border-border text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-accent"
                    >
                      <option value="worker">Worker</option>
                      <option value="manager">Manager</option>
                      <option value="admin">Admin</option>
                    </select>
                  </div>
                  <div className="flex gap-2 mt-4 sm:mt-0">
                    <Button size="sm"
                      onClick={() => approveMutation.mutate({ userId: user.id, role: getRoleForUser(user.id) })}
                      disabled={approveMutation.isPending}
                      className="gap-1.5 text-xs bg-accent hover:bg-accent/90 text-accent-foreground">
                      <CheckCircle2 className="w-3.5 h-3.5" />Approve
                    </Button>
                    <Button size="sm" variant="outline"
                      onClick={() => rejectMutation.mutate({ userId: user.id })}
                      disabled={rejectMutation.isPending}
                      className="gap-1.5 text-xs text-destructive border-destructive/30 hover:bg-destructive/10">
                      <XCircle className="w-3.5 h-3.5" />Reject
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* All users */}
      <Card className="border-border">
        <CardHeader className="pb-3 border-b border-border/60">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <Users className="w-4 h-4 text-accent" />
            All Users
            <span className="ml-1 px-2 py-0.5 rounded-full bg-muted text-muted-foreground text-xs font-semibold">
              {users?.length ?? 0}
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          {isLoading ? (
            <div className="flex items-center justify-center py-10">
              <div className="w-6 h-6 rounded-full border-2 border-accent/30 border-t-accent animate-spin" />
            </div>
          ) : (
            <div className="space-y-2">
              {users?.map(user => (
                <div key={user.id}
                  className="flex items-center gap-4 p-3 rounded-xl border border-border hover:bg-muted/30 transition-colors">
                  <div className="w-9 h-9 rounded-full bg-accent/10 border border-accent/20 flex items-center justify-center shrink-0">
                    <span className="text-xs font-bold text-accent">
                      {(user.name || user.email || "?")[0].toUpperCase()}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-semibold text-foreground">{user.name || "—"}</p>
                      <span className={STATUS_STYLES[user.status] ?? "badge-info"}>{user.status}</span>
                      <span className={ROLE_STYLES[user.role] ?? "badge-info"}>
                        {user.role === "admin" && <Shield className="w-3 h-3" />}
                        {user.role === "manager" && <Briefcase className="w-3 h-3" />}
                        {user.role === "worker" && <HardHat className="w-3 h-3" />}
                        {user.role}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">{user.email}</p>
                    {(user as any).phone && (
                      <p className="text-xs text-muted-foreground">{(user as any).phone}</p>
                    )}
                  </div>
                  <div className="flex gap-2 shrink-0 flex-wrap justify-end">
                    {(user as any).isSuperAdmin ? (
                      <span className="px-2 py-1 rounded-lg bg-accent/10 border border-accent/30 text-accent text-xs font-semibold flex items-center gap-1">
                        <Shield className="w-3 h-3" />Super Admin
                      </span>
                    ) : (
                      <>
                        {user.status === "approved" && user.role !== "manager" && user.role !== "admin" && (
                          <Button size="sm" variant="outline"
                            onClick={() => setRoleMutation.mutate({ userId: user.id, role: "manager" })}
                            disabled={setRoleMutation.isPending}
                            className="text-xs gap-1 border-amber-500/30 text-amber-600 dark:text-amber-400 hover:bg-amber-500/10">
                            <Briefcase className="w-3 h-3" />Make Manager
                          </Button>
                        )}
                        {user.status === "approved" && user.role !== "admin" && (
                          <Button size="sm" variant="outline"
                            onClick={() => setRoleMutation.mutate({ userId: user.id, role: "admin" })}
                            disabled={setRoleMutation.isPending}
                            className="text-xs gap-1 border-accent/30 text-accent hover:bg-accent/10">
                            <Shield className="w-3 h-3" />Make Admin
                          </Button>
                        )}
                        {user.status === "approved" && user.role !== "worker" && (
                          <Button size="sm" variant="outline"
                            onClick={() => setRoleMutation.mutate({ userId: user.id, role: "worker" })}
                            disabled={setRoleMutation.isPending}
                            className="text-xs text-muted-foreground hover:text-foreground">
                            Set Worker
                          </Button>
                        )}
                        <Button size="sm" variant="outline"
                          onClick={() => setDeleteTarget({ id: user.id, name: user.name || user.email || "this user" })}
                          className="text-xs gap-1 border-destructive/30 text-destructive hover:bg-destructive/10">
                          <Trash2 className="w-3 h-3" />Delete
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Delete confirmation dialog */}
      <AlertDialog open={!!deleteTarget} onOpenChange={open => { if (!open) setDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete user account?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete <strong>{deleteTarget?.name}</strong> and all their account data.
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteTarget && deleteMutation.mutate({ userId: deleteTarget.id })}
              disabled={deleteMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {deleteMutation.isPending ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
