"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, PanelLeftClose, PanelLeftOpen, Search, Settings } from "lucide-react";
import { useNova } from "@/lib/store";
import { cn, modKey } from "@/lib/utils";
import { Kbd } from "@/components/ui";

function useClock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

export function TopBar({ onToggleSidebar }: { onToggleSidebar(): void }) {
  const now = useClock();
  const collapsed = useNova((s) => s.settings.sidebarCollapsed);

  const date = now
    ? now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" })
    : "";
  const time = now
    ? now.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit" }).replace(/\s?[AP]M$/i, "")
    : "";
  const ampm = now ? now.toLocaleTimeString(undefined, { hour12: true }).slice(-2) : "";

  return (
    <header className="relative z-40 flex h-14 shrink-0 items-center gap-3 border-b border-white/[0.06] bg-[#060a13]/70 px-3 backdrop-blur-md sm:px-4">
      <button
        onClick={onToggleSidebar}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-faint transition-colors hover:bg-white/5 hover:text-ink"
        title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
      >
        {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
      </button>

      {/* logo */}
      <Link href="/" className="flex shrink-0 items-center gap-2.5">
        <span className="relative flex h-8 w-8 items-center justify-center">
          <span className="absolute inset-0 rounded-full border border-primary/50" />
          <span className="absolute inset-[5px] rounded-full border border-primary/30" />
          <span className="h-2 w-2 rounded-full bg-primary shadow-[0_0_10px_rgba(34,211,238,0.9)]" />
        </span>
        <span className="leading-none">
          <span className="block font-display text-sm font-bold tracking-[0.22em] text-ink">NOVA</span>
          <span className="block font-mono text-[8px] uppercase tracking-[0.3em] text-ink-faint">
            Command Center
          </span>
        </span>
        <span className="ml-1 hidden items-center gap-1.5 rounded-full border border-emerald/20 bg-emerald/[0.06] px-2 py-1 lg:flex">
          <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-emerald" />
          <span className="font-mono text-[9px] uppercase tracking-wider text-emerald">System Optimal</span>
        </span>
      </Link>

      {/* center clock */}
      <div className="pointer-events-none absolute left-1/2 hidden -translate-x-1/2 items-center gap-3 md:flex">
        <div className="text-right leading-none">
          <div className="text-[10px] font-medium text-ink-faint">{date}</div>
          <div className="text-glow-soft font-display text-lg font-semibold tabular-nums tracking-wider text-ink/90">
            {time}
            <span className="ml-1 text-[10px] font-normal text-ink-faint">{ampm}</span>
          </div>
        </div>
      </div>

      {/* right */}
      <div className="ml-auto flex items-center gap-1.5">
        <button
          onClick={() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "k", metaKey: true }))}
          className="hidden h-8 items-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.02] px-2.5 text-xs text-ink-faint transition-colors hover:border-primary/30 hover:text-ink sm:flex"
        >
          <Search className="h-3.5 w-3.5" />
          Search
          <Kbd>{modKey()}K</Kbd>
        </button>
        <button className="relative flex h-8 w-8 items-center justify-center rounded-lg text-ink-faint transition-colors hover:bg-white/5 hover:text-ink">
          <Bell className="h-4 w-4" />
          <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-rose shadow-[0_0_6px_rgba(251,113,133,0.9)]" />
        </button>
        <Link
          href="/settings"
          className={cn(
            "flex h-8 w-8 items-center justify-center rounded-lg text-ink-faint transition-colors hover:bg-white/5 hover:text-ink",
            "active:bg-white/5",
          )}
        >
          <Settings className="h-4 w-4" />
        </Link>
        <button className="ml-1 flex items-center gap-2 rounded-full border border-white/[0.08] py-1 pl-1 pr-3 transition-colors hover:border-primary/30">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-primary/40 to-violet/40 text-[10px] font-bold text-white">
            OP
          </span>
          <span className="hidden text-left leading-none sm:block">
            <span className="block text-[11px] font-medium text-ink">Operator</span>
            <span className="block font-mono text-[8px] uppercase tracking-wider text-ink-faint">
              Commander
            </span>
          </span>
        </button>
      </div>
    </header>
  );
}
