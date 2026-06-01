import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { RoosterLogo } from "@/components/RoosterLogo";
import {
  Thermometer, Wifi, Layers, AlertCircle, BarChart3,
  Camera, ArrowRight, CheckCircle2, Zap, Shield,
  ChevronDown, Star,
} from "lucide-react";

/* ─── Animated counter ─────────────────────────────────────────── */
function Counter({ to, suffix = "" }: { to: number; suffix?: string }) {
  const [val, setVal] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        let start = 0;
        const step = Math.ceil(to / 60);
        const id = setInterval(() => {
          start = Math.min(start + step, to);
          setVal(start);
          if (start >= to) clearInterval(id);
        }, 20);
      },
      { threshold: 0.5 }
    );
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [to]);

  return (
    <span ref={ref}>
      {val.toLocaleString()}
      {suffix}
    </span>
  );
}

/* ─── Floating particle ─────────────────────────────────────────── */
function Particle({ style }: { style: React.CSSProperties }) {
  return (
    <div
      className="absolute rounded-full bg-accent/20 pointer-events-none"
      style={style}
    />
  );
}

/* ─── Feature card — image-based, reference style ───────────────── */
interface FeatureCardProps {
  icon: React.ReactNode;
  title: string;
  desc: string;
  delay: number;
  image: string;
  bg: string;
  accentColor: string;
}
function FeatureCard({ icon, title, desc, delay, image, bg, accentColor }: FeatureCardProps) {
  const [visible, setVisible] = useState(false);
  const [bounced, setBounced] = useState(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [hovered, setHovered] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // ── Scroll-triggered bounce-in ──────────────────────────────────
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setVisible(true);
          // Trigger bounce: scale up past 1 then settle
          setTimeout(() => setBounced(true), delay);
          observer.disconnect();
        }
      },
      { threshold: 0.1 }
    );
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [delay]);

  // ── Cursor tilt ─────────────────────────────────────────────────
  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = (e.clientX - cx) / (rect.width / 2);   // -1 to 1
    const dy = (e.clientY - cy) / (rect.height / 2);  // -1 to 1
    setTilt({ x: dy * -10, y: dx * 10 });             // max 10deg
  };

  const handleMouseLeave = () => {
    setTilt({ x: 0, y: 0 });
    setHovered(false);
  };

  // Build transform string
  const scrollTransform = !visible
    ? "translateY(40px) scale(0.92)"
    : bounced
    ? `perspective(800px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg) translateY(${hovered ? -8 : 0}px) scale(${hovered ? 1.03 : 1})`
    : "translateY(0) scale(1.06)"; // overshoot on entry

  return (
    <div
      ref={ref}
      className="group relative rounded-2xl overflow-hidden shadow-lg cursor-pointer"
      style={{
        background: bg,
        opacity: visible ? 1 : 0,
        transform: scrollTransform,
        transition: !visible
          ? `opacity 0.5s ease ${delay}ms, transform 0.5s ease ${delay}ms`
          : !bounced
          ? `transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1) ${delay}ms` // spring overshoot
          : "transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.25s ease, box-shadow 0.25s ease",
        boxShadow: hovered
          ? `0 24px 48px -8px ${accentColor}50, 0 8px 16px -4px rgba(0,0,0,0.4)`
          : "0 4px 24px rgba(0,0,0,0.3)",
        minHeight: "340px",
        willChange: "transform",
      }}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={handleMouseLeave}
    >
      {/* Image — right side */}
      <div className="absolute right-0 top-0 bottom-0 w-1/2 overflow-hidden">
        <img
          src={image}
          alt={title}
          className="w-full h-full object-cover object-center transition-all duration-700"
          style={{
            opacity: hovered ? 1 : 0.8,
            transform: hovered ? "scale(1.08)" : "scale(1)",
            maskImage: "linear-gradient(to left, rgba(0,0,0,0.9) 40%, transparent 100%)",
          }}
        />
      </div>

      {/* Accent glow on hover */}
      <div
        className="absolute inset-0 pointer-events-none rounded-2xl transition-opacity duration-300"
        style={{
          background: `radial-gradient(ellipse at 30% 50%, ${accentColor}20, transparent 70%)`,
          opacity: hovered ? 1 : 0,
        }}
      />

      {/* Left content */}
      <div className="relative z-10 flex flex-col p-6 pr-[52%]" style={{ minHeight: "340px" }}>
        {/* Icon + label */}
        <div className="flex items-center gap-2 mb-4">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center transition-transform duration-300"
            style={{
              background: `${accentColor}30`,
              border: `1px solid ${accentColor}50`,
              transform: hovered ? "scale(1.15) rotate(-6deg)" : "scale(1) rotate(0deg)",
            }}
          >
            {icon}
          </div>
          <span className="text-xs font-semibold text-white/70 uppercase tracking-wider">{title}</span>
        </div>

        {/* Title */}
        <h3 className="text-xl font-black text-white leading-tight uppercase tracking-tight mb-4">{title}</h3>

        {/* Description */}
        <p className="text-sm text-white/75 leading-relaxed">{desc}</p>
      </div>
    </div>
  );
}

/* ─── Stat card ─────────────────────────────────────────────────── */
interface StatCardProps {
  value: number;
  suffix?: string;
  label: string;
  sublabel: string;
  color: string;
}
function StatCard({ value, suffix, label, sublabel, color }: StatCardProps) {
  const [hovered, setHovered] = useState(false);
  const [visible, setVisible] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) { setVisible(true); observer.disconnect(); } },
      { threshold: 0.2 }
    );
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className="relative rounded-xl px-5 py-4 overflow-hidden cursor-default"
      style={{
        background: "rgba(255,255,255,0.04)",
        backdropFilter: "blur(12px)",
        opacity: visible ? 1 : 0,
        transform: visible
          ? hovered ? "translateY(-4px) scale(1.03)" : "translateY(0) scale(1)"
          : "translateY(20px) scale(0.95)",
        transition: "opacity 0.5s ease, transform 0.3s cubic-bezier(0.34,1.56,0.64,1), box-shadow 0.3s ease",
        boxShadow: hovered ? `0 12px 32px -6px ${color}35` : "none",
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Subtle glow blob */}
      <div
        className="absolute -top-4 -right-4 w-16 h-16 rounded-full blur-xl pointer-events-none transition-opacity duration-300"
        style={{ background: color, opacity: hovered ? 0.15 : 0.06 }}
      />

      {/* Number */}
      <div className="text-3xl font-black mb-0.5" style={{ color }}>
        <Counter to={value} suffix={suffix} />
      </div>

      {/* Label */}
      <div className="text-sm font-semibold text-foreground leading-tight">{label}</div>
      <div className="text-[11px] text-muted-foreground mt-0.5">{sublabel}</div>
    </div>
  );
}

/* ─── Animated sensor ticker in the video header bar ───────────── */
const SENSOR_READINGS = [
  { label: "Temp",    value: "28.4°C",  color: "#f59e0b", icon: "🌡️" },
  { label: "Humidity", value: "64%",    color: "#38bdf8", icon: "💧" },
  { label: "Motion",  value: "72%",     color: "#4ade80", icon: "🐔" },
  { label: "Feed",    value: "45%",     color: "#fb923c", icon: "🌾" },
  { label: "Devices", value: "12 online", color: "#a78bfa", icon: "📡" },
  { label: "Alerts",  value: "3 active", color: "#f87171", icon: "🔔" },
];

function SensorTicker() {
  const [index, setIndex] = useState(0);
  const [animating, setAnimating] = useState(false);

  useEffect(() => {
    const id = setInterval(() => {
      setAnimating(true);
      setTimeout(() => {
        setIndex(i => (i + 1) % SENSOR_READINGS.length);
        setAnimating(false);
      }, 300);
    }, 2000);
    return () => clearInterval(id);
  }, []);

  const current = SENSOR_READINGS[index];
  const next = SENSOR_READINGS[(index + 1) % SENSOR_READINGS.length];
  const display = animating ? next : current;

  return (
    <div className="flex items-center gap-2 overflow-hidden" style={{ minWidth: 0 }}>
      {/* All readings as scrolling pills */}
      <div
        className="flex items-center gap-2"
        style={{
          transform: animating ? "translateY(-4px)" : "translateY(0)",
          opacity: animating ? 0 : 1,
          transition: "transform 0.3s ease, opacity 0.3s ease",
        }}
      >
        <span className="text-sm">{display.icon}</span>
        <span className="text-[11px] font-semibold" style={{ color: display.color }}>
          {display.label}:
        </span>
        <span className="text-[11px] font-bold text-foreground">{display.value}</span>
      </div>

      {/* Separator */}
      <div className="w-px h-3 bg-border/60 mx-1 shrink-0" />

      {/* All pills always visible */}
      <div className="flex items-center gap-1.5 overflow-hidden">
        {SENSOR_READINGS.map((r, i) => (
          <div
            key={r.label}
            className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-semibold shrink-0"
            style={{
              background: `${r.color}18`,
              border: `1px solid ${r.color}40`,
              color: r.color,
              transform: i === index ? "scale(1.1)" : "scale(1)",
              transition: "transform 0.3s ease",
            }}
          >
            <span>{r.icon}</span>
            <span>{r.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─── Video panel — always visible, no fading ───────────────────── */
function VideoPanel() {
  return (
    <div className="relative w-full">
      {/* Ambient glow — static, no pulsing */}
      <div
        className="absolute -inset-4 rounded-3xl blur-2xl pointer-events-none opacity-25"
        style={{
          background: "radial-gradient(ellipse at center, oklch(0.55 0.15 145), transparent 70%)",
        }}
      />

      {/* Frame */}
      <div className="relative rounded-2xl border border-border/70 bg-card shadow-2xl shadow-black/50 overflow-hidden">

        {/* ── Sensor header bar ── */}
        <div className="flex items-center gap-3 px-4 py-2.5 bg-sidebar/80 border-b border-border/60 backdrop-blur-sm">
          {/* Live dot */}
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider">Live</span>
          </div>

          <div className="w-px h-4 bg-border/50 shrink-0" />

          {/* Animated ticker */}
          <div className="flex-1 min-w-0">
            <SensorTicker />
          </div>
        </div>

        {/* ── Video ── */}
        <video
          src="/vid.mp4"
          autoPlay
          loop
          muted
          playsInline
          className="w-full h-auto block"
          style={{ maxHeight: "420px", objectFit: "cover" }}
        />

        {/* Bottom vignette */}
        <div
          className="absolute bottom-0 left-0 right-0 h-12 pointer-events-none"
          style={{
            background: "linear-gradient(to bottom, transparent, oklch(0.13 0.02 145 / 0.6))",
          }}
        />
      </div>
    </div>
  );
}

/* ─── Main landing page ─────────────────────────────────────────── */
export default function Landing() {
  const [scrolled, setScrolled] = useState(false);
  const [heroVisible, setHeroVisible] = useState(false);

  useEffect(() => {
    // Trigger hero animation on mount
    const t = setTimeout(() => setHeroVisible(true), 100);

    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { clearTimeout(t); window.removeEventListener("scroll", onScroll); };
  }, []);

  const features = [
    {
      icon: <BarChart3 className="w-4 h-4" style={{ color: "#f97316" }} />,
      title: "Real-time Dashboard",
      desc: "Live sensor readings, device status, and alert summaries at a glance — updated every 30 seconds.",
      image: "/real-time dashboard.jpg",
      bg: "linear-gradient(135deg, #1a0a00 0%, #3d1a00 50%, #7c2d00 100%)",
      accentColor: "#f97316",
    },
    {
      icon: <Wifi className="w-4 h-4" style={{ color: "#3b82f6" }} />,
      title: "ESP32 Device Management",
      desc: "Register and configure ESP32 sensor nodes. Each device gets a unique API key for secure data ingestion.",
      image: "/ESP32 device management.jpg",
      bg: "linear-gradient(135deg, #000d1a 0%, #001a3d 50%, #002d7c 100%)",
      accentColor: "#3b82f6",
    },
    {
      icon: <Layers className="w-4 h-4" style={{ color: "#22c55e" }} />,
      title: "Flock Tracking",
      desc: "Register poultry batches, track age and growth stages automatically with lifecycle management.",
      image: "/flock tracking.jpg",
      bg: "linear-gradient(135deg, #001a00 0%, #003d00 50%, #006600 100%)",
      accentColor: "#22c55e",
    },
    {
      icon: <Thermometer className="w-4 h-4" style={{ color: "#ef4444" }} />,
      title: "Temperature Monitoring",
      desc: "USB serial connection to Arduino/ESP32 for real-time brooder temperature and humidity monitoring.",
      image: "/temperature monitoring.jpg",
      bg: "linear-gradient(135deg, #1a0000 0%, #4a0000 50%, #8b0000 100%)",
      accentColor: "#ef4444",
    },
    {
      icon: <AlertCircle className="w-4 h-4" style={{ color: "#f59e0b" }} />,
      title: "Smart Alert System",
      desc: "Threshold-based alerts for low feed, no motion, high temperature, and device offline with email notifications.",
      image: "/smart alert system.jpg",
      bg: "linear-gradient(135deg, #1a1000 0%, #3d2800 50%, #7c5200 100%)",
      accentColor: "#f59e0b",
    },
    {
      icon: <Camera className="w-4 h-4" style={{ color: "#a855f7" }} />,
      title: "Camera Feed Integration",
      desc: "View live MJPEG streams from ESP32-CAM modules directly in the dashboard per device.",
      image: "/camera feed integration.jpg",
      bg: "linear-gradient(135deg, #0d001a 0%, #1a003d 50%, #2d006b 100%)",
      accentColor: "#a855f7",
    },
  ];

  const particles = [
    { width: 80, height: 80, top: "8%", left: "5%", animationDuration: "8s", animationDelay: "0s" },
    { width: 50, height: 50, top: "20%", right: "8%", animationDuration: "10s", animationDelay: "1s" },
    { width: 120, height: 120, bottom: "15%", left: "3%", animationDuration: "12s", animationDelay: "2s" },
    { width: 60, height: 60, top: "55%", right: "5%", animationDuration: "9s", animationDelay: "0.5s" },
    { width: 40, height: 40, top: "35%", left: "15%", animationDuration: "7s", animationDelay: "3s" },
    { width: 90, height: 90, bottom: "30%", right: "12%", animationDuration: "11s", animationDelay: "1.5s" },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground overflow-x-hidden">

      {/* ── Navbar ──────────────────────────────────────────────────── */}
      <nav
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          scrolled
            ? "bg-background/90 backdrop-blur-md border-b border-border shadow-sm"
            : "bg-transparent"
        }`}
      >
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl overflow-hidden shadow-md border border-accent/30">
              <RoosterLogo size={36} className="w-full h-full object-cover" />
            </div>
            <div className="leading-tight">
              <span className="font-bold text-foreground text-sm">PoultryIoT</span>
              <span className="text-muted-foreground text-xs block">Monitor</span>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-8 text-sm font-medium text-muted-foreground">
            <a href="#features" className="hover:text-foreground transition-colors">Features</a>
            <a href="#stats" className="hover:text-foreground transition-colors">Stats</a>
            <a href="#how-it-works" className="hover:text-foreground transition-colors">How it works</a>
          </div>

          <Link href="/login">
            <button className="flex items-center gap-2 px-5 py-2 rounded-xl bg-accent text-accent-foreground text-sm font-semibold hover:bg-accent/90 transition-all duration-200 shadow-md hover:shadow-accent/30 hover:shadow-lg">
              Sign In
              <ArrowRight className="w-4 h-4" />
            </button>
          </Link>
        </div>
      </nav>

      {/* ── Hero ────────────────────────────────────────────────────── */}
      <section className="relative min-h-screen flex items-center justify-center overflow-hidden pt-16">

        {/* Animated background gradient */}
        <div className="absolute inset-0 bg-gradient-to-br from-sidebar via-background to-background" />
        <div
          className="absolute inset-0 opacity-30"
          style={{
            background: "radial-gradient(ellipse 80% 60% at 50% 0%, oklch(0.45 0.13 145 / 0.4), transparent)",
          }}
        />

        {/* Floating particles */}
        {particles.map((p, i) => (
          <Particle
            key={i}
            style={{
              width: p.width,
              height: p.height,
              top: p.top,
              left: (p as any).left,
              right: (p as any).right,
              bottom: (p as any).bottom,
              animation: `float ${p.animationDuration} ease-in-out ${p.animationDelay} infinite alternate`,
            }}
          />
        ))}

        {/* Grid overlay */}
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage: "linear-gradient(oklch(0.45 0.13 145) 1px, transparent 1px), linear-gradient(90deg, oklch(0.45 0.13 145) 1px, transparent 1px)",
            backgroundSize: "60px 60px",
          }}
        />

        <div className="relative z-10 w-full max-w-7xl mx-auto px-6">
          <div className="flex flex-col lg:flex-row items-center gap-12 lg:gap-16 min-h-[calc(100vh-4rem)] py-20">

            {/* ── Left column — text ─────────────────────────────── */}
            <div className="flex-1 flex flex-col items-start text-left max-w-xl">

              {/* Badge */}
              <div
                className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-accent/30 bg-accent/10 text-accent text-xs font-semibold mb-8"
                style={{
                  opacity: heroVisible ? 1 : 0,
                  transform: heroVisible ? "translateY(0)" : "translateY(-16px)",
                  transition: "opacity 0.6s ease 0.1s, transform 0.6s ease 0.1s",
                }}
              >
                IoT-Based Poultry Behavior Monitoring System
              </div>

              {/* Headline */}
              <h1
                className="text-5xl md:text-6xl xl:text-7xl font-black tracking-tight leading-[1.05] mb-6"
                style={{
                  opacity: heroVisible ? 1 : 0,
                  transform: heroVisible ? "translateY(0)" : "translateY(24px)",
                  transition: "opacity 0.7s ease 0.2s, transform 0.7s ease 0.2s",
                }}
              >
                <span className="text-foreground">Smart Monitoring</span>
                <br />
                <span
                  className="text-transparent bg-clip-text"
                  style={{
                    backgroundImage: "linear-gradient(135deg, oklch(0.55 0.15 145), oklch(0.68 0.16 75))",
                  }}
                >
                  for Your Flock
                </span>
              </h1>

              {/* Subheadline */}
              <p
                className="text-lg text-muted-foreground leading-relaxed mb-10"
                style={{
                  opacity: heroVisible ? 1 : 0,
                  transform: heroVisible ? "translateY(0)" : "translateY(24px)",
                  transition: "opacity 0.7s ease 0.35s, transform 0.7s ease 0.35s",
                }}
              >
                Real-time sensor data, intelligent alerts, and complete farm oversight —
                powered by ESP32 nodes and delivered to your browser.
              </p>

              {/* CTAs */}
              <div
                className="flex flex-col sm:flex-row items-start gap-4"
                style={{
                  opacity: heroVisible ? 1 : 0,
                  transform: heroVisible ? "translateY(0)" : "translateY(24px)",
                  transition: "opacity 0.7s ease 0.5s, transform 0.7s ease 0.5s",
                }}
              >
                <Link href="/login">
                  <button className="group flex items-center gap-2 px-8 py-3.5 rounded-xl bg-accent text-accent-foreground font-bold text-base hover:bg-accent/90 transition-all duration-200 shadow-lg hover:shadow-accent/40 hover:shadow-xl hover:-translate-y-0.5">
                    Get Started
                    <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                  </button>
                </Link>
                <a href="#features">
                  <button className="flex items-center gap-2 px-8 py-3.5 rounded-xl border border-border bg-card/50 backdrop-blur-sm text-foreground font-semibold text-base hover:border-accent/50 hover:bg-card transition-all duration-200">
                    Explore Features
                    <ChevronDown className="w-4 h-4" />
                  </button>
                </a>
              </div>

              {/* Mini trust badges */}
              <div
                className="mt-10 flex flex-wrap gap-5"
                style={{
                  opacity: heroVisible ? 1 : 0,
                  transition: "opacity 0.7s ease 0.65s",
                }}
              >
                {["ESP32 ready", "Real-time alerts", "Open source"].map(t => (
                  <div key={t} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <CheckCircle2 className="w-3.5 h-3.5 text-accent" />
                    {t}
                  </div>
                ))}
              </div>
            </div>

            {/* ── Right column — pulsing video ───────────────────── */}
            <div
              className="flex-1 w-full lg:max-w-[52%]"
              style={{
                opacity: heroVisible ? 1 : 0,
                transform: heroVisible ? "translateX(0)" : "translateX(48px)",
                transition: "opacity 0.8s ease 0.6s, transform 0.8s ease 0.6s",
              }}
            >
              <VideoPanel />
            </div>

          </div>
        </div>

        {/* Scroll indicator */}
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 animate-bounce">
          <span className="text-xs text-muted-foreground">Scroll to explore</span>
          <ChevronDown className="w-4 h-4 text-muted-foreground" />
        </div>
      </section>

      {/* ── Stats ───────────────────────────────────────────────────── */}
      <section id="stats" className="py-6 relative overflow-hidden">
        {/* Background */}
        <div className="absolute inset-0 bg-gradient-to-b from-sidebar/50 via-sidebar/20 to-transparent pointer-events-none" />

        <div className="relative z-10 max-w-5xl mx-auto px-6">
          {/* Heading */}
          <div className="text-center mb-4">
            <p className="text-[10px] font-semibold text-accent uppercase tracking-widest mb-1">By the numbers</p>
            <h2 className="text-base font-bold text-foreground">Built to perform, around the clock</h2>
          </div>

          {/* Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <StatCard value={24} suffix="/7" label="Always On" sublabel="Continuous monitoring" color="#f97316" />
            <StatCard value={30} suffix="s" label="Refresh Rate" sublabel="Live sensor updates" color="#38bdf8" />
            <StatCard value={5} label="Alert Types" sublabel="Feed, motion, temp & more" color="#f59e0b" />
            <StatCard value={100} suffix="%" label="Open Source" sublabel="Free to use & extend" color="#22c55e" />
          </div>
        </div>
      </section>

      {/* ── Features ────────────────────────────────────────────────── */}
      <section id="features" className="py-14">
        <div className="max-w-6xl mx-auto px-6">
          <div className="text-center mb-16">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/10 border border-accent/25 text-accent text-xs font-semibold mb-4">
              <Zap className="w-3.5 h-3.5" />
              Everything you need
            </div>
            <h2 className="text-4xl font-black text-foreground mb-4">
              Built for poultry farmers
            </h2>
            <p className="text-muted-foreground max-w-xl mx-auto text-base leading-relaxed">
              From sensor ingestion to email alerts, every feature is designed around
              the real needs of modern poultry farm management.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
            {features.map((f, i) => (
              <FeatureCard key={f.title} {...f} delay={i * 100} />
            ))}
          </div>
        </div>
      </section>

      {/* ── How it works ────────────────────────────────────────────── */}
      <section id="how-it-works" className="py-24 relative overflow-hidden">
        {/* Background — deep dark with subtle green radial glow */}
        <div className="absolute inset-0 bg-sidebar/40 pointer-events-none" />
        <div className="absolute inset-0 pointer-events-none"
          style={{ background: "radial-gradient(ellipse 70% 50% at 50% 0%, oklch(0.45 0.13 145 / 0.18), transparent)" }} />
        {/* Decorative wave lines */}
        <div className="absolute inset-0 opacity-[0.04] pointer-events-none"
          style={{
            backgroundImage: "radial-gradient(ellipse 120% 60% at 80% 50%, oklch(0.55 0.15 145), transparent)",
          }} />

        <div className="relative z-10 max-w-5xl mx-auto px-6">
          {/* Header */}
          <div className="text-center mb-16">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-accent/30 bg-accent/10 text-accent text-xs font-semibold mb-6">
              <Shield className="w-3.5 h-3.5" />
              Simple setup
            </div>
            <h2 className="text-5xl md:text-6xl font-black text-foreground mb-4 tracking-tight">
              How it works
            </h2>
            <p className="text-muted-foreground text-lg">
              Get your farm online in three steps.
            </p>
          </div>

          {/* Steps */}
          <div className="grid md:grid-cols-3 gap-6 mb-12">
            {[
              {
                step: "01",
                title: "Register your devices",
                desc: "Add your ESP32 nodes in the Devices page. Each device gets a unique API key for secure data ingestion.",
                icon: <Wifi className="w-7 h-7 text-accent" />,
              },
              {
                step: "02",
                title: "Flash & connect",
                desc: "Flash the provided Arduino sketch to your ESP32. It will start sending sensor data every 30 seconds automatically.",
                icon: <Zap className="w-7 h-7 text-accent" />,
              },
              {
                step: "03",
                title: "Monitor & respond",
                desc: "Watch live data on the dashboard. Configure alert thresholds and receive email notifications when something needs attention.",
                icon: <AlertCircle className="w-7 h-7 text-accent" />,
              },
            ].map((item, i) => (
              <div key={item.step} className="relative flex flex-col items-center text-center">
                {/* Dashed connector line between steps */}
                {i < 2 && (
                  <div className="hidden md:flex absolute top-10 items-center pointer-events-none"
                    style={{ left: "calc(50% + 2.5rem)", width: "calc(100% - 2rem)", zIndex: 0 }}>
                    <div className="flex-1 border-t-2 border-dashed border-accent/25" />
                    <div className="w-2 h-2 rounded-full bg-accent/50 shrink-0 mx-1" />
                  </div>
                )}

                {/* Icon box */}
                <div className="relative z-10 w-20 h-20 rounded-2xl flex items-center justify-center mb-5 transition-all duration-300 hover:scale-110 hover:shadow-lg hover:shadow-accent/20"
                  style={{
                    background: "oklch(0.18 0.04 145 / 0.8)",
                    border: "1.5px solid oklch(0.45 0.13 145 / 0.5)",
                    backdropFilter: "blur(8px)",
                  }}>
                  {item.icon}
                </div>

                {/* Step number */}
                <div className="text-sm font-black text-accent mb-2 tracking-widest">{item.step}</div>

                {/* Title */}
                <h3 className="text-lg font-bold text-foreground mb-2">{item.title}</h3>

                {/* Description */}
                <p className="text-sm text-muted-foreground leading-relaxed max-w-xs">{item.desc}</p>
              </div>
            ))}
          </div>

          {/* Bottom feature strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              {
                icon: <Shield className="w-5 h-5 text-accent" />,
                title: "Secure by design",
                desc: "API key authentication for every device.",
              },
              {
                icon: <Zap className="w-5 h-5 text-accent" />,
                title: "Real-time data",
                desc: "Live updates every 30 seconds from your farm.",
              },
              {
                icon: <AlertCircle className="w-5 h-5 text-accent" />,
                title: "Smart alerts",
                desc: "Get notified when thresholds are exceeded.",
              },
            ].map(f => (
              <div key={f.title}
                className="flex items-start gap-4 px-5 py-4 rounded-xl transition-all duration-200 hover:bg-accent/5"
                style={{ border: "1px solid oklch(0.45 0.13 145 / 0.2)", background: "oklch(0.15 0.02 145 / 0.4)" }}>
                <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                  style={{ background: "oklch(0.18 0.04 145 / 0.8)", border: "1px solid oklch(0.45 0.13 145 / 0.4)" }}>
                  {f.icon}
                </div>
                <div>
                  <div className="text-sm font-bold text-foreground mb-0.5">{f.title}</div>
                  <div className="text-xs text-muted-foreground leading-relaxed">{f.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Testimonial / highlight ──────────────────────────────────── */}
      <section className="py-10">
        <div className="max-w-3xl mx-auto px-6 text-center">
          <div className="flex justify-center gap-1 mb-4">
            {[...Array(5)].map((_, i) => (
              <Star key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />
            ))}
          </div>
          <blockquote className="text-lg font-bold text-foreground leading-relaxed mb-4">
            "A complete IoT monitoring solution that brings real-time visibility
            to every corner of your poultry farm."
          </blockquote>
          <div className="flex items-center justify-center gap-3">
            <div className="w-8 h-8 rounded-full bg-accent/20 border border-accent/30 flex items-center justify-center">
              <span className="text-xs font-bold text-accent">M</span>
            </div>
            <div className="text-left">
              <div className="text-sm font-semibold text-foreground">Mukiibi John Victor</div>
              <div className="text-xs text-muted-foreground">Bachelor of Software Engineering</div>
            </div>
          </div>
        </div>
      </section>

      {/* ── CTA banner ──────────────────────────────────────────────── */}
      <section className="py-20 relative overflow-hidden">
        <div
          className="absolute inset-0"
          style={{
            background: "linear-gradient(135deg, oklch(0.25 0.06 145), oklch(0.18 0.04 145))",
          }}
        />
        <div className="absolute inset-0 opacity-10"
          style={{
            backgroundImage: "radial-gradient(circle at 20% 50%, oklch(0.55 0.15 145), transparent 50%), radial-gradient(circle at 80% 50%, oklch(0.68 0.16 75), transparent 50%)",
          }}
        />

        <div className="relative z-10 max-w-3xl mx-auto px-6 text-center">
          <div className="w-16 h-16 rounded-2xl overflow-hidden mx-auto mb-6 shadow-2xl border-2 border-white/20">
            <RoosterLogo size={64} className="w-full h-full object-cover" />
          </div>
          <h2 className="text-4xl font-black text-white mb-4">
            Ready to monitor your farm?
          </h2>
          <p className="text-white/60 mb-8 text-lg">
            Sign in to your dashboard or register for access.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link href="/login">
              <button className="group flex items-center gap-2 px-8 py-3.5 rounded-xl bg-accent text-accent-foreground font-bold text-base hover:bg-accent/90 transition-all duration-200 shadow-lg hover:shadow-accent/40 hover:shadow-xl hover:-translate-y-0.5">
                Sign In to Dashboard
                <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </button>
            </Link>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-6 text-sm text-white/50">
            {["No credit card required", "Admin-approved access", "Open source"].map(t => (
              <div key={t} className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-accent" />
                {t}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Footer ──────────────────────────────────────────────────── */}
      <footer className="border-t border-border py-10">
        <div className="max-w-6xl mx-auto px-6 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg overflow-hidden border border-accent/30">
              <RoosterLogo size={32} className="w-full h-full object-cover" />
            </div>
            <span className="text-sm font-semibold text-foreground">PoultryIoT Monitor</span>
          </div>
          <p className="text-xs text-muted-foreground text-center">
            IoT-Based Poultry Behavior Monitoring System · Bachelor of Software Engineering
          </p>
          <Link href="/login">
            <span className="text-xs text-accent hover:underline cursor-pointer">Sign In →</span>
          </Link>
        </div>
      </footer>

      {/* ── Float animation keyframes ────────────────────────────────── */}
      <style>{`
        @keyframes float {
          0%   { transform: translateY(0px) scale(1); }
          100% { transform: translateY(-20px) scale(1.05); }
        }
      `}</style>
    </div>
  );
}
