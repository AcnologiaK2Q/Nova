"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export type CoreState = "idle" | "listening" | "thinking" | "acting" | "done" | "speaking";

export interface AICoreProps {
  state: CoreState;
  actionLabel?: string;
  className?: string;
  compact?: boolean;
}

interface Particle {
  angle: number;
  speed: number;
  radius: number;
  size: number;
  hue: number;
  tilt: number;
  phase: number;
  orbit: number;
}

const STATUS_LABEL: Record<CoreState, string> = {
  idle: "What can I do for you?",
  listening: "Listening…",
  thinking: "Thinking…",
  acting: "Working…",
  done: "Done.",
  speaking: "Speaking…",
};

export function AICore({ state, actionLabel, className, compact }: AICoreProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef<CoreState>(state);
  const labelRef = useRef<string | undefined>(actionLabel);
  const [size, setSize] = useState(0);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  useEffect(() => {
    labelRef.current = actionLabel;
  }, [actionLabel]);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let w = 0;
    let h = 0;
    let dpr = 1;
    let t = 0;
    let burstT = -10;
    let amp = 0;

    const particles: Particle[] = [];
    const N = 72;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      particles.push({
        angle: a,
        speed: (0.12 + Math.random() * 0.5) * (Math.random() > 0.5 ? 1 : -1),
        radius: 0.55 + Math.random() * 0.85,
        size: 0.6 + Math.random() * 1.7,
        hue: Math.random() > 0.72 ? 262 : 187,
        tilt: (Math.random() - 0.5) * 0.9,
        phase: Math.random() * Math.PI * 2,
        orbit: 0.9 + Math.random() * 0.6,
      });
    }

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = rect.width;
      h = rect.height;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const ease = (x: number) => 1 - Math.pow(1 - x, 3);

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      const dt = Math.min(0.05, (now - t) / 1000);
      t = now;
      const st = stateRef.current;
      ctx.clearRect(0, 0, w, h);

      const cx = w / 2;
      const cy = h / 2;
      const R = Math.min(w, h) * 0.24;

      // amplitude envelope
      const targetAmp =
        st === "listening"
          ? 0.65 + 0.35 * Math.abs(Math.sin(t / 190))
          : st === "speaking"
            ? 0.32 + 0.28 * Math.abs(Math.sin(t / 260))
            : st === "done"
              ? 0.3
              : 0;
      amp += (targetAmp - amp) * 0.08;

      const breathe = 1 + 0.045 * Math.sin(t / 1500) * (st === "idle" ? 1 : 0.6);
      const speedMul = st === "thinking" ? 2.2 : st === "acting" ? 1.7 : st === "listening" ? 1.35 : 1;
      const burst = burstT > 0 ? ease(Math.max(0, 1 - burstT / 0.9)) : 0;

      // ---- outer aura ----
      const auraA = (0.16 + 0.05 * Math.sin(t / 1600)) * (st === "listening" ? 1.6 : 1);
      const aura = ctx.createRadialGradient(cx, cy, R * 0.3, cx, cy, R * 2.3);
      aura.addColorStop(0, `rgba(34,211,238,${auraA})`);
      aura.addColorStop(0.5, `rgba(34,211,238,${auraA * 0.28})`);
      aura.addColorStop(1, "rgba(34,211,238,0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 2.3, 0, Math.PI * 2);
      ctx.fill();

      // violet secondary aura
      const aura2 = ctx.createRadialGradient(cx, cy, R * 0.6, cx, cy, R * 2);
      aura2.addColorStop(0, `rgba(167,139,250,${(st === "thinking" ? 0.14 : 0.06) + burst * 0.1})`);
      aura2.addColorStop(1, "rgba(167,139,250,0)");
      ctx.fillStyle = aura2;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      // ---- plasma core ----
      const coreR = R * (0.62 + 0.04 * Math.sin(t / 900)) * breathe;
      const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreR);
      core.addColorStop(0, "rgba(236,254,255,0.95)");
      core.addColorStop(0.35, `rgba(103,232,249,0.55)`);
      core.addColorStop(0.75, `rgba(34,211,238,${0.16 + 0.05 * Math.sin(t / 700)})`);
      core.addColorStop(1, "rgba(34,211,238,0)");
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(cx, cy, coreR * 1.6, 0, Math.PI * 2);
      ctx.fill();

      // inner rotating plasma arcs
      for (let k = 0; k < 2; k++) {
        const dir = k === 0 ? 1 : -1;
        const rr = coreR * (0.75 + 0.1 * Math.sin(t / 1100 + k * 2));
        ctx.beginPath();
        ctx.arc(cx, cy, rr, (t / 2400) * dir + k * 2.1, (t / 2400) * dir + k * 2.1 + 1.7);
        ctx.strokeStyle = `rgba(103,232,249,${0.28 + 0.08 * Math.sin(t / 800 + k)})`;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      // ---- orbiting rings ----
      for (let k = 0; k < 3; k++) {
        const rx = R * (1.35 + k * 0.42);
        const ry = rx * (0.26 + k * 0.06);
        const rot = (t / 6000) * (k % 2 === 0 ? 1 : -1) * speedMul + k * 1.1;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.strokeStyle =
          k === 0 ? `rgba(34,211,238,${0.34 + burst * 0.3})` : k === 1 ? `rgba(167,139,250,${0.22})` : `rgba(45,212,191,${0.14})`;
        ctx.lineWidth = 1 + burst;
        ctx.stroke();
        ctx.restore();
      }

      // dashed slow ring
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t / 9000);
      ctx.setLineDash([3, 9]);
      ctx.beginPath();
      ctx.ellipse(0, 0, R * 1.62, R * 1.62 * 0.5, 0, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(34,211,238,${0.2 + amp * 0.25})`;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();

      // ---- particles ----
      for (const p of particles) {
        const ang = p.angle + t / 1000 * p.speed * speedMul;
        const rr = R * p.radius * (1 + 0.02 * Math.sin(t / 700 + p.phase));
        // thinking: draw particles inward slightly
        const pull = st === "thinking" ? 1 - 0.12 * (0.5 + 0.5 * Math.sin(t / 500 + p.phase)) : 1;
        const x = cx + Math.cos(ang) * rr * pull;
        const y = cy + Math.sin(ang) * rr * pull * (1 - p.tilt * 0.6);
        const tw = 0.5 + 0.5 * Math.sin(t / 300 + p.phase * 2);
        const push = burst > 0 ? 1 + burst * 1.4 : 1;
        const px = cx + (x - cx) * push;
        const py = cy + (y - cy) * push;
        const size = p.size * (0.7 + 0.5 * tw) * (st === "listening" ? 1 + amp * 0.5 : 1);
        const alpha = 0.25 + 0.55 * tw;
        ctx.beginPath();
        ctx.arc(px, py, size * 2.6, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${p.hue}, 90%, ${st === "listening" ? 70 : 65}%, ${alpha * 0.22})`;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(px, py, size, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${p.hue}, 92%, 72%, ${alpha})`;
        ctx.fill();
      }

      // ---- listening / speaking: waveform ring ----
      if (st === "listening" || st === "speaking") {
        const bars = 36;
        const barR = R * 1.18;
        ctx.lineWidth = 2;
        for (let i = 0; i < bars; i++) {
          const a = (i / bars) * Math.PI * 2;
          const wob = Math.sin(t / 130 + i * 0.9) * 0.5 + 0.5;
          const len = (4 + 14 * amp * (0.35 + 0.65 * wob)) * (1 + 0.2 * Math.sin(t / 220 + i));
          const x0 = cx + Math.cos(a) * barR;
          const y0 = cy + Math.sin(a) * barR;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(cx + Math.cos(a) * (barR + len), cy + Math.sin(a) * (barR + len));
          ctx.strokeStyle = `hsla(${187 + 20 * wob}, 92%, 68%, ${0.35 + 0.5 * wob * amp})`;
          ctx.stroke();
        }
        // sonar pulses
        const pulse = ((t / 700) % 1);
        ctx.beginPath();
        ctx.arc(cx, cy, R * (0.8 + pulse * 1.6), 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(34,211,238,${(1 - pulse) * 0.3})`;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      // ---- thinking: rotating scan sweep ----
      if (st === "thinking") {
        const sweep = ctx.createConicGradient ? (() => {
          const g = ctx.createConicGradient(t / 1200, cx, cy);
          g.addColorStop(0, "rgba(103,232,249,0)");
          g.addColorStop(0.18, "rgba(103,232,249,0.16)");
          g.addColorStop(0.28, "rgba(103,232,249,0)");
          return g;
        })() : null;
        if (sweep) {
          ctx.beginPath();
          ctx.arc(cx, cy, R * 2, 0, Math.PI * 2);
          ctx.fillStyle = sweep;
          ctx.fill();
        }
      }

      // ---- acting: rotating gear ticks ----
      if (st === "acting") {
        const ticks = 26;
        const tickR = R * 1.42;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(t / 420);
        ctx.lineWidth = 1.6;
        for (let i = 0; i < ticks; i++) {
          const a = (i / ticks) * Math.PI * 2;
          const pulseA = 0.3 + 0.6 * Math.abs(Math.sin(t / 160 + i * 0.4));
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * tickR, Math.sin(a) * tickR);
          ctx.lineTo(Math.cos(a) * (tickR + 3 + 6 * Math.abs(Math.sin(t / 90 + i * 0.6))), Math.sin(a) * (tickR + 3 + 6 * Math.abs(Math.sin(t / 90 + i * 0.6))));
          ctx.strokeStyle = `rgba(34,211,238,${pulseA})`;
          ctx.stroke();
        }
        ctx.restore();
      }

      // ---- done: burst ----
      if (st === "done" && burstT < 0) {
        burstT = 0;
      }
      if (burstT >= 0) {
        burstT += dt;
        const p = ease(Math.min(1, burstT / 0.9));
        for (let k = 0; k < 3; k++) {
          ctx.beginPath();
          ctx.arc(cx, cy, R * (0.8 + p * (1.6 + k * 0.4)), 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(103,232,249,${(1 - p) * (0.5 - k * 0.1)})`;
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
        if (burstT > 0.95) burstT = -10;
      }

      ctx.restore();
    };

    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  const label =
    state === "acting" && actionLabel ? actionLabel : STATUS_LABEL[state];

  return (
    <div
      ref={wrapRef}
      className={cn("relative flex items-center justify-center", className)}
      style={{ aspectRatio: "1" }}
    >
      <canvas ref={canvasRef} className="absolute inset-0" />
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <div
          className={cn(
            "font-display font-bold tracking-[0.18em] text-transparent bg-clip-text bg-gradient-to-b from-white via-primary-soft to-primary",
            "text-glow",
            compact ? "text-2xl" : "text-4xl sm:text-5xl",
            state === "done" && "text-glow-soft",
          )}
        >
          NOVA
        </div>
        <div className={cn("mt-1 font-mono text-[9px] tracking-[0.34em] text-ink-faint", compact ? "hidden" : "")}>
          AI PERSONAL COMMAND CENTER
        </div>
      </div>
      <div className="pointer-events-none absolute -bottom-1 left-0 right-0 flex flex-col items-center">
        <motion.label key={label} className="flex items-center gap-2 font-mono text-[11px] tracking-[0.2em] text-ink-dim">
          <AnimatedDots state={state} />
          <span>{label}</span>
        </motion.label>
      </div>
    </div>
  );
}

import { motion } from "motion/react";

function AnimatedDots({ state }: { state: CoreState }) {
  const active = state === "listening" || state === "thinking" || state === "acting" || state === "speaking";
  if (!active) return null;
  return (
    <span className="inline-flex items-center gap-[3px]">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="h-[3px] w-[3px] rounded-full bg-primary"
          animate={{ opacity: [0.25, 1, 0.25], scale: [0.8, 1.15, 0.8] }}
          transition={{ duration: 1.1, repeat: Infinity, delay: i * 0.18 }}
        />
      ))}
    </span>
  );
}
