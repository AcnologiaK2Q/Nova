"use client";

import { forwardRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

/* ---------------------------------- Button ---------------------------------- */

type ButtonVariant = "primary" | "ghost" | "outline" | "danger" | "soft";
type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "ghost", size = "md", icon, className, children, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      className={cn(
        "inline-flex select-none items-center justify-center gap-2 rounded-lg font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98]",
        size === "sm" && "h-8 px-3 text-xs",
        size === "md" && "h-9 px-4 text-sm",
        size === "lg" && "h-11 px-5 text-sm",
        variant === "primary" &&
          "bg-primary text-[#04141b] shadow-[0_0_20px_-6px_rgba(34,211,238,0.7)] hover:bg-primary-soft hover:shadow-[0_0_28px_-4px_rgba(34,211,238,0.8)]",
        variant === "ghost" && "text-ink-dim hover:bg-white/5 hover:text-ink",
        variant === "outline" && "border border-white/10 bg-white/[0.02] text-ink-dim hover:border-primary/40 hover:text-ink hover:bg-primary/[0.06]",
        variant === "soft" && "bg-primary/10 text-primary hover:bg-primary/20 border border-primary/20",
        variant === "danger" && "text-rose hover:bg-rose/10",
        className,
      )}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
});

/* ---------------------------------- Badge ---------------------------------- */

export type BadgeTone = "cyan" | "violet" | "teal" | "emerald" | "amber" | "rose" | "dim" | "sky";

export function Badge({ tone = "dim", className, children }: { tone?: BadgeTone; className?: string; children: ReactNode }) {
  const tones: Record<BadgeTone, string> = {
    cyan: "bg-primary/10 text-primary border-primary/25",
    violet: "bg-violet/10 text-violet border-violet/25",
    teal: "bg-teal/10 text-teal border-teal/25",
    emerald: "bg-emerald/10 text-emerald border-emerald/25",
    amber: "bg-amber/10 text-amber border-amber/25",
    rose: "bg-rose/10 text-rose border-rose/25",
    sky: "bg-sky/10 text-sky border-sky/25",
    dim: "bg-white/[0.04] text-ink-dim border-white/10",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/* ---------------------------------- Card ---------------------------------- */

export function Card({
  className,
  children,
  glow,
}: {
  className?: string;
  children: ReactNode;
  glow?: boolean;
}) {
  return (
    <div
      className={cn(
        "relative rounded-xl border border-white/[0.07] bg-gradient-to-b from-white/[0.04] to-white/[0.015] backdrop-blur-sm transition-[border-color,box-shadow,transform] duration-300",
        glow && "border-primary/20 shadow-[0_0_40px_-18px_rgba(34,211,238,0.5)]",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  kicker,
  action,
  className,
}: {
  title?: ReactNode;
  kicker?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center justify-between gap-3 px-4 pt-3.5 pb-2.5", className)}>
      <div className="min-w-0">
        {kicker && <div className="status-kicker mb-0.5 text-[9px] font-semibold text-ink-faint">{kicker}</div>}
        {title && <h3 className="truncate font-display text-sm font-semibold tracking-wide text-ink">{title}</h3>}
      </div>
      {action}
    </div>
  );
}

/* ---------------------------------- Input ---------------------------------- */

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className, ...rest },
  ref,
) {
  return (
    <input
      ref={ref}
      className={cn(
        "h-9 w-full rounded-lg border border-white/10 bg-white/[0.03] px-3 text-sm text-ink placeholder:text-ink-faint transition-colors focus:border-primary/50 focus:bg-primary/[0.04] focus:ring-2 focus:ring-primary/20",
        className,
      )}
      {...rest}
    />
  );
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea(
  { className, ...rest },
  ref,
) {
  return (
    <textarea
      ref={ref}
      className={cn(
        "w-full rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-ink placeholder:text-ink-faint transition-colors focus:border-primary/50 focus:ring-2 focus:ring-primary/20",
        className,
      )}
      {...rest}
    />
  );
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select(
  { className, children, ...rest },
  ref,
) {
  return (
    <select
      ref={ref}
      className={cn(
        "h-9 w-full cursor-pointer appearance-none rounded-lg border border-white/10 bg-[#0c1220] px-3 pr-8 text-sm text-ink transition-colors focus:border-primary/50 focus:ring-2 focus:ring-primary/20 [&>option]:bg-[#0c1220]",
        className,
      )}
      {...rest}
    >
      {children}
    </select>
  );
});

/* ---------------------------------- Switch ---------------------------------- */

export function Switch({ checked, onChange, label }: { checked: boolean; onChange(v: boolean): void; label?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative h-5 w-9 shrink-0 rounded-full transition-colors duration-200",
        checked ? "bg-primary/80 shadow-[0_0_12px_-2px_rgba(34,211,238,0.8)]" : "bg-white/10",
      )}
    >
      <motion.span
        layout
        transition={{ type: "spring", stiffness: 500, damping: 32 }}
        className={cn(
          "absolute top-0.5 h-4 w-4 rounded-full bg-white shadow",
          checked ? "left-[18px]" : "left-0.5",
        )}
      />
    </button>
  );
}

/* ---------------------------------- Dialog ---------------------------------- */

export function Dialog({
  open,
  onClose,
  title,
  kicker,
  children,
  width = "max-w-lg",
}: {
  open: boolean;
  onClose(): void;
  title?: string;
  kicker?: string;
  children: ReactNode;
  width?: string;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[80] flex items-center justify-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className={cn(
              "relative w-full rounded-2xl border border-white/10 bg-[#0a0f1c]/95 p-5 shadow-2xl shadow-black/60",
              width,
            )}
          >
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                {kicker && <div className="status-kicker mb-1 text-[9px] font-semibold text-primary">{kicker}</div>}
                {title && <h2 className="font-display text-lg font-semibold text-ink">{title}</h2>}
              </div>
              <button
                onClick={onClose}
                className="rounded-md p-1 text-ink-faint transition-colors hover:bg-white/5 hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ---------------------------------- misc ---------------------------------- */

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-white/10 bg-white/5 px-1 font-mono text-[10px] text-ink-dim">
      {children}
    </kbd>
  );
}

export function ProgressRing({
  value,
  size = 44,
  stroke = 3.5,
  tone = "#22d3ee",
  label,
  sub,
}: {
  value: number;
  size?: number;
  stroke?: number;
  tone?: string;
  label?: string;
  sub?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const off = c * (1 - Math.min(100, Math.max(0, value)) / 100);
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(148,163,184,0.15)" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={tone}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: off }}
          transition={{ duration: 0.9, ease: "easeOut" }}
          style={{ filter: `drop-shadow(0 0 4px ${tone}88)` }}
        />
      </svg>
      <div className="absolute text-center leading-none">
        {label !== undefined ? (
          <>
            <div className="font-display text-sm font-semibold text-ink">{label}</div>
            {sub && <div className="mt-0.5 font-mono text-[9px] text-ink-faint">{sub}</div>}
          </>
        ) : (
          <div className="font-display text-sm font-semibold text-ink">{Math.round(value)}%</div>
        )}
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  hint,
  action,
}: {
  icon?: ReactNode;
  title: string;
  hint?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2.5 py-10 text-center">
      {icon && (
        <div className="mb-1 flex h-12 w-12 items-center justify-center rounded-full border border-primary/15 bg-primary/[0.05] text-primary/70 shadow-[0_0_28px_-10px_rgba(34,211,238,0.5)]">
          {icon}
        </div>
      )}
      <div className="text-sm font-medium text-ink">{title}</div>
      {hint && <div className="max-w-xs text-xs leading-relaxed text-ink-faint">{hint}</div>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function Label({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <label className={cn("mb-1.5 block text-xs font-medium text-ink-dim", className)}>{children}</label>
  );
}
