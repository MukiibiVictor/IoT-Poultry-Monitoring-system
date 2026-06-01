import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus, CheckCircle2, Bird, Calendar, Clock, Hash } from "lucide-react";
import { toast } from "sonner";

const GROWTH_STAGES = [
  { label: "Brooding", minDay: 0,  maxDay: 7,   color: "bg-blue-400",    tip: "Keep 32-35°C. High heat needed." },
  { label: "Starter",  minDay: 7,  maxDay: 21,  color: "bg-cyan-400",    tip: "Reduce temp weekly. Monitor feed." },
  { label: "Grower",   minDay: 21, maxDay: 35,  color: "bg-emerald-400", tip: "Active growth phase. Watch motion." },
  { label: "Finisher", minDay: 35, maxDay: 49,  color: "bg-amber-400",   tip: "Approaching market weight." },
  { label: "Market",   minDay: 49, maxDay: 999, color: "bg-orange-400",  tip: "Ready for processing." },
];

function getStage(age: number) {
  return GROWTH_STAGES.find(s => age >= s.minDay && age < s.maxDay) ?? GROWTH_STAGES[0];
}

function getDaysOnFarm(startDate: any): number {
  if (!startDate) return 0;
  return Math.floor((Date.now() - new Date(startDate).getTime()) / 86400000);
}

function AgeProgress({ currentAge }: { currentAge: number }) {
  const stage = getStage(currentAge);
  const next = GROWTH_STAGES.find(s => s.minDay > stage.minDay);
  const pct = next
    ? Math.min(100, ((currentAge - stage.minDay) / (next.minDay - stage.minDay)) * 100)
    : 100;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-foreground">{stage.label} stage</span>
        <span className="text-muted-foreground">Day {currentAge}</span>
      </div>
      <div className="h-2 rounded-full bg-border overflow-hidden">
        <div className={`h-full rounded-full transition-all ${stage.color}`} style={{ width: `${pct}%` }} />
      </div>
      <p className="text-xs text-muted-foreground">{stage.tip}</p>
    </div>
  );
}

export default function Flocks() {
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    deviceId: "", name: "", birdCount: "", arrivalAge: "1", startDate: "",
  });

  const { data: devices } = trpc.devices.list.useQuery();
  const { data: flocks, isLoading, refetch } = trpc.flocks.list.useQuery({}, { refetchInterval: 60000 });

  const createMutation = trpc.flocks.create.useMutation({
    onSuccess: () => {
      toast.success("Flock registered");
      setForm({ deviceId: "", name: "", birdCount: "", arrivalAge: "1", startDate: "" });
      setShowForm(false);
      refetch();
    },
    onError: (e) => toast.error(e.message),
  });

  const closeMutation = trpc.flocks.close.useMutation({
    onSuccess: () => { toast.success("Flock closed"); refetch(); },
    onError: (e) => toast.error(e.message),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.deviceId) {
      toast.error("Name and device are required");
      return;
    }
    createMutation.mutate({
      name: form.name,
      deviceId: Number(form.deviceId),
      birdCount: form.birdCount ? Number(form.birdCount) : undefined,
      arrivalAge: Number(form.arrivalAge) || 1,
      startDate: form.startDate || undefined,
    });
  };

  const active = flocks?.filter(f => f.status === "active") ?? [];
  const closed = flocks?.filter(f => f.status !== "active") ?? [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between page-header">
        <div>
          <h1 className="page-title">Flocks</h1>
          <p className="page-subtitle">Track poultry batches, age, and growth stages</p>
        </div>
        <Button onClick={() => setShowForm(!showForm)}
          className="gap-2 bg-accent hover:bg-accent/90 text-accent-foreground">
          <Plus className="w-4 h-4" />New Flock
        </Button>
      </div>

      {showForm && (
        <Card className="border-accent/30">
          <CardHeader>
            <CardTitle className="text-base">Register New Flock</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-medium text-muted-foreground block mb-1.5">Flock Name *</label>
                <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g., Batch A — April 2026" className="field-input" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground block mb-1.5">Device *</label>
                <select value={form.deviceId} onChange={e => setForm({ ...form, deviceId: e.target.value })}
                  className="field-input">
                  <option value="">Select device...</option>
                  {devices?.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground block mb-1.5">Bird Count</label>
                <input type="number" value={form.birdCount}
                  onChange={e => setForm({ ...form, birdCount: e.target.value })}
                  placeholder="e.g., 500" className="field-input" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground block mb-1.5">Age on Arrival (days) *</label>
                <input type="number" min="0" value={form.arrivalAge}
                  onChange={e => setForm({ ...form, arrivalAge: e.target.value })}
                  className="field-input" />
                <p className="text-[10px] text-muted-foreground mt-1">1 = day-old chicks</p>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground block mb-1.5">Arrival Date</label>
                <input type="date" value={form.startDate}
                  onChange={e => setForm({ ...form, startDate: e.target.value })}
                  className="field-input" />
                <p className="text-[10px] text-muted-foreground mt-1">Leave blank for today</p>
              </div>
              <div className="sm:col-span-2 flex gap-2 pt-2">
                <Button type="submit" disabled={createMutation.isPending}
                  className="bg-accent hover:bg-accent/90 text-accent-foreground">
                  {createMutation.isPending ? "Registering..." : "Register Flock"}
                </Button>
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <div className="w-6 h-6 rounded-full border-2 border-border border-t-accent animate-spin" />
        </div>
      ) : (
        <>
          {active.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                Active — {active.length} flock{active.length !== 1 ? "s" : ""}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {active.map(flock => {
                  const arrivalAge = (flock as any).arrivalAge ?? 1;
                  const daysOnFarm = getDaysOnFarm(flock.startDate);
                  const currentAge = arrivalAge + daysOnFarm;
                  const stage = getStage(currentAge);
                  return (
                    <Card key={flock.id} className="border-border hover:border-accent/30 transition-colors">
                      <CardHeader className="pb-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${stage.color}`} />
                            <CardTitle className="text-base truncate">{flock.name}</CardTitle>
                          </div>
                          <span className="badge-success shrink-0">Active</span>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="grid grid-cols-3 gap-2 text-center">
                          <div className="p-2 rounded-lg bg-background/60 border border-border">
                            <Clock className="w-3 h-3 text-accent mx-auto mb-1" />
                            <p className="text-xl font-bold text-foreground">{currentAge}</p>
                            <p className="text-[10px] text-muted-foreground">days old</p>
                          </div>
                          <div className="p-2 rounded-lg bg-background/60 border border-border">
                            <Calendar className="w-3 h-3 text-blue-400 mx-auto mb-1" />
                            <p className="text-xl font-bold text-foreground">{daysOnFarm}</p>
                            <p className="text-[10px] text-muted-foreground">on farm</p>
                          </div>
                          <div className="p-2 rounded-lg bg-background/60 border border-border">
                            <Hash className="w-3 h-3 text-emerald-400 mx-auto mb-1" />
                            <p className="text-xl font-bold text-foreground">{flock.birdCount ?? "—"}</p>
                            <p className="text-[10px] text-muted-foreground">birds</p>
                          </div>
                        </div>
                        <AgeProgress currentAge={currentAge} />
                        <div className="flex justify-between text-xs text-muted-foreground">
                          <span>Arrived</span>
                          <span className="text-foreground">
                            {flock.startDate ? new Date(flock.startDate).toLocaleDateString() : "—"}
                            {" "}(day {arrivalAge})
                          </span>
                        </div>
                        <div className="pt-2 border-t border-border">
                          <Button size="sm" variant="outline"
                            onClick={() => { if (confirm("Close this flock?")) closeMutation.mutate({ flockId: flock.id }); }}
                            disabled={closeMutation.isPending}
                            className="w-full gap-1.5 text-xs">
                            <CheckCircle2 className="w-3.5 h-3.5" />Close Flock
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </div>
          )}

          {closed.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                Closed — {closed.length} flock{closed.length !== 1 ? "s" : ""}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {closed.map(flock => {
                  const arrivalAge = (flock as any).arrivalAge ?? 1;
                  const daysOnFarm = flock.endDate
                    ? Math.floor((new Date(flock.endDate).getTime() - new Date(flock.startDate!).getTime()) / 86400000)
                    : getDaysOnFarm(flock.startDate);
                  return (
                    <Card key={flock.id} className="border-border opacity-70">
                      <CardHeader className="pb-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <Bird className="w-4 h-4 text-muted-foreground shrink-0" />
                            <CardTitle className="text-base truncate text-muted-foreground">{flock.name}</CardTitle>
                          </div>
                          <span className="badge-info shrink-0 capitalize">{flock.status}</span>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="grid grid-cols-3 gap-2 text-center text-xs">
                          <div>
                            <p className="text-lg font-bold text-foreground">{arrivalAge + daysOnFarm}</p>
                            <p className="text-muted-foreground">final age</p>
                          </div>
                          <div>
                            <p className="text-lg font-bold text-foreground">{daysOnFarm}</p>
                            <p className="text-muted-foreground">on farm</p>
                          </div>
                          <div>
                            <p className="text-lg font-bold text-foreground">{flock.birdCount ?? "—"}</p>
                            <p className="text-muted-foreground">birds</p>
                          </div>
                        </div>
                        {flock.endDate && (
                          <p className="text-xs text-muted-foreground mt-3">
                            Closed {new Date(flock.endDate).toLocaleDateString()}
                          </p>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </div>
          )}

          {!flocks?.length && (
            <div className="text-center py-16 border border-dashed border-border rounded-xl">
              <Bird className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground mb-4">No flocks registered yet</p>
              <Button onClick={() => setShowForm(true)}
                className="gap-2 bg-accent hover:bg-accent/90 text-accent-foreground">
                <Plus className="w-4 h-4" />Register First Flock
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
