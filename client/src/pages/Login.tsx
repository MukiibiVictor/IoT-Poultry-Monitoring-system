import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Mail, Lock, User, Phone, AlertCircle, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { RoosterLogo } from "@/components/RoosterLogo";

type Mode = "login" | "register";

export default function Login() {
  const [mode, setMode] = useState<Mode>("login");
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "" });
  const [registered, setRegistered] = useState(false);

  const loginMutation = trpc.auth.login.useMutation({
    onSuccess: () => {
      setTimeout(() => { window.location.href = "/"; }, 100);
    },
    onError: (e) => {
      console.error("[Login] Error:", e);
      toast.error(e.message || "Login failed");
    },
  });

  const registerMutation = trpc.auth.register.useMutation({
    onSuccess: () => setRegistered(true),
    onError: (e) => toast.error(e.message),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === "login") {
      loginMutation.mutate({ email: form.email, password: form.password });
    } else {
      registerMutation.mutate({ name: form.name, email: form.email, phone: form.phone || undefined, password: form.password });
    }
  };

  if (registered) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md border-border shadow-lg">
          <CardContent className="pt-10 pb-10 text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-accent/15 border-2 border-accent/30 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8 text-accent" />
            </div>
            <h2 className="text-xl font-bold text-foreground">Registration Submitted</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Your account is pending admin approval. You will receive an email at{" "}
              <span className="text-foreground font-semibold">{form.email}</span> once approved.
            </p>
            <Button variant="outline" onClick={() => { setRegistered(false); setMode("login"); }}
              className="border-accent/40 text-accent hover:bg-accent/10">
              Back to Sign In
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex">
      {/* Left panel — decorative */}
      <div className="hidden lg:flex lg:w-1/2 bg-sidebar flex-col items-center justify-center p-12 relative overflow-hidden">
        {/* Background pattern */}
        <div className="absolute inset-0 opacity-10">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="absolute rounded-full bg-accent"
              style={{
                width: `${80 + i * 40}px`, height: `${80 + i * 40}px`,
                top: `${10 + i * 15}%`, left: `${5 + i * 12}%`,
                opacity: 0.3 - i * 0.04,
              }} />
          ))}
        </div>

        <div className="relative z-10 text-center space-y-6 max-w-sm">
          <div className="w-20 h-20 rounded-2xl overflow-hidden mx-auto shadow-2xl border-2 border-white/20">
            <RoosterLogo size={80} className="w-full h-full object-cover" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-sidebar-foreground tracking-tight">PoultryIoT Monitor</h1>
            <p className="text-sidebar-foreground/60 mt-2 text-sm leading-relaxed">
              Real-time monitoring and management for your poultry farm operations
            </p>
          </div>

          {/* Feature list */}
          <div className="space-y-3 text-left">
            {[
              "Live sensor readings & alerts",
              "ESP32 device management",
              "Flock age & growth tracking",
              "Temperature monitoring via USB",
              "Camera feed integration",
            ].map(f => (
              <div key={f} className="flex items-center gap-3">
                <div className="w-5 h-5 rounded-full bg-accent/30 flex items-center justify-center shrink-0">
                  <span className="w-2 h-2 rounded-full bg-accent-foreground/70" />
                </div>
                <span className="text-sm text-sidebar-foreground/70">{f}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right panel — form */}
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md space-y-6">
          {/* Mobile logo */}
          <div className="flex flex-col items-center gap-3 text-center lg:hidden">
            <div className="w-14 h-14 rounded-2xl overflow-hidden shadow-lg border border-accent/30">
              <RoosterLogo size={56} className="w-full h-full object-cover" />
            </div>
            <h1 className="text-2xl font-bold text-foreground">PoultryIoT Monitor</h1>
          </div>

          <Card className="border-border shadow-sm">
            <CardHeader className="pb-2 pt-6 px-6">
              <h2 className="text-xl font-bold text-foreground">
                {mode === "login" ? "Welcome back" : "Create account"}
              </h2>
              <p className="text-sm text-muted-foreground mt-1">
                {mode === "login"
                  ? "Sign in to your farm monitoring dashboard"
                  : "Register to request access to the system"}
              </p>
            </CardHeader>
            <CardContent className="px-6 pb-6">
              {/* Mode toggle */}
              <div className="flex gap-1 p-1 bg-muted rounded-lg mb-6">
                {(["login", "register"] as const).map(m => (
                  <button key={m} onClick={() => setMode(m)}
                    className={`flex-1 py-1.5 rounded-md text-sm font-medium transition-all ${
                      mode === m
                        ? "bg-card text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}>
                    {m === "login" ? "Sign In" : "Register"}
                  </button>
                ))}
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === "register" && (
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground block mb-1.5 uppercase tracking-wide">
                      Full Name
                    </label>
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <input type="text" value={form.name}
                        onChange={e => setForm({ ...form, name: e.target.value })}
                        placeholder="John Doe" required
                        className="field-input pl-9" />
                    </div>
                  </div>
                )}

                {mode === "register" && (
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground block mb-1.5 uppercase tracking-wide">
                      Phone Number <span className="normal-case font-normal">(optional)</span>
                    </label>
                    <div className="relative">
                      <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <input type="tel" value={form.phone}
                        onChange={e => setForm({ ...form, phone: e.target.value })}
                        placeholder="+256 700 000 000"
                        className="field-input pl-9" />
                    </div>
                  </div>
                )}

                <div>
                  <label className="text-xs font-semibold text-muted-foreground block mb-1.5 uppercase tracking-wide">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input type="email" value={form.email}
                      onChange={e => setForm({ ...form, email: e.target.value })}
                      placeholder="you@example.com" required
                      className="field-input pl-9" />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-muted-foreground block mb-1.5 uppercase tracking-wide">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input type="password" value={form.password}
                      onChange={e => setForm({ ...form, password: e.target.value })}
                      placeholder={mode === "register" ? "Min. 8 chars, 1 uppercase, 1 number" : "••••••••"}
                      required className="field-input pl-9" />
                  </div>
                  {mode === "register" && (
                    <p className="text-[10px] text-muted-foreground mt-1.5">
                      At least 8 characters, one uppercase letter, one number
                    </p>
                  )}
                </div>

                {mode === "register" && (
                  <div className="flex items-start gap-2.5 p-3 rounded-lg bg-accent/8 border border-accent/20 text-xs text-muted-foreground">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-accent" />
                    <span>After registering, an admin must approve your account. You'll receive a confirmation email.</span>
                  </div>
                )}

                <Button type="submit"
                  disabled={loginMutation.isPending || registerMutation.isPending}
                  className="w-full bg-accent hover:bg-accent/90 text-accent-foreground h-11 font-semibold shadow-sm">
                  {loginMutation.isPending || registerMutation.isPending
                    ? "Please wait..."
                    : mode === "login" ? "Sign In" : "Create Account"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <p className="text-center text-xs text-muted-foreground">
            IoT Poultry Behavior Monitoring System
          </p>
        </div>
      </div>
    </div>
  );
}
