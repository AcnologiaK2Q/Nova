"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import {
  BookOpen,
  CalendarDays,
  Database,
  FileText,
  FolderKanban,
  Globe,
  LayoutDashboard,
  Lightbulb,
  ListTodo,
  Mic,
  Search,
  StickyNote,
  Workflow,
  Zap,
} from "lucide-react";
import { publishCommand } from "@/lib/nova";
import { useNova } from "@/lib/store";
import { cn } from "@/lib/utils";

const NAV = [
  {
    group: "Command Center",
    items: [{ href: "/", label: "Overview", icon: LayoutDashboard }],
  },
  {
    group: "Organize",
    items: [
      { href: "/tasks", label: "Tasks", icon: ListTodo },
      { href: "/calendar", label: "Calendar", icon: CalendarDays },
      { href: "/projects", label: "Projects", icon: FolderKanban },
      { href: "/notes", label: "Notes", icon: StickyNote },
    ],
  },
  {
    group: "Intelligence",
    items: [
      { href: "/memory", label: "Memory", icon: Database },
      { href: "/insights", label: "Insights", icon: Lightbulb },
      { href: "/knowledge", label: "Knowledge", icon: BookOpen },
    ],
  },
  {
    group: "Capabilities",
    items: [
      { href: "/capabilities/web", label: "Web", icon: Globe },
      { href: "/capabilities/files", label: "Files", icon: FileText },
      { href: "/capabilities/research", label: "Research", icon: Search },
      { href: "/capabilities/automations", label: "Automations", icon: Workflow },
    ],
  },
];

export function Sidebar() {
  const pathname = usePathname();
  const collapsed = useNova((s) => s.settings.sidebarCollapsed);
  const tasks = useNova((s) => s.tasks);
  const events = useNova((s) => s.events);
  const notes = useNova((s) => s.notes);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  /* live count badges: makes the shell feel alive like a command center */
  const badgeFor = (href: string): number | null => {
    if (href === "/tasks") return tasks.filter((t) => t.status !== "done").length;
    if (href === "/calendar") return events.filter((e) => new Date(e.start).getTime() >= Date.now()).length;
    if (href === "/notes") return notes.length;
    if (href === "/memory") return tasks.length + events.length + notes.length;
    return null;
  };

  return (
    <aside
      className={cn(
        "relative z-30 flex shrink-0 flex-col border-r border-white/[0.06] bg-[#060a13]/70 backdrop-blur-md transition-[width] duration-300",
        collapsed ? "w-[64px]" : "w-[216px]",
      )}
    >
      <nav className="flex-1 overflow-y-auto px-2.5 py-3">
        {NAV.map((group) => (
          <div key={group.group} className="mb-4">
            {!collapsed && (
              <div className="status-kicker mb-1.5 px-2.5 text-[9px] font-semibold text-ink-faint">
                {group.group}
              </div>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const active = isActive(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      "group relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-all duration-200",
                      collapsed && "justify-center px-0",
                      active
                        ? "bg-primary/[0.08] text-primary"
                        : "text-ink-dim hover:bg-white/[0.04] hover:text-ink",
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="nav-active"
                        className="absolute left-0 top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-full bg-primary shadow-[0_0_10px_rgba(34,211,238,0.8)]"
                      />
                    )}
                    <Icon className={cn("h-4 w-4 shrink-0", active && "text-glow-soft")} />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                    {!collapsed && badgeFor(item.href) != null && badgeFor(item.href)! > 0 && (
                      <span
                        className={cn(
                          "ml-auto rounded-full border px-1.5 py-px font-mono text-[9px] tabular-nums transition-colors",
                          active
                            ? "border-primary/25 bg-primary/10 text-primary"
                            : "border-white/[0.08] bg-white/[0.04] text-ink-faint",
                        )}
                      >
                        {Math.min(99, badgeFor(item.href)!)}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* voice status widget */}
      <div className="border-t border-white/[0.06] p-2.5">
        <button
          onClick={() => publishCommand("nova:voice")}
          className={cn(
            "group flex w-full items-center gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2.5 transition-all hover:border-primary/30 hover:bg-primary/[0.05]",
            collapsed && "justify-center px-0",
          )}
        >
          <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
            <Mic className="h-3.5 w-3.5" />
            <span className="pulse-dot absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-emerald" />
          </span>
          {!collapsed && (
            <span className="flex-1 text-left">
              <span className="block text-[11px] font-medium text-ink">Voice Online</span>
              <span className="block font-mono text-[9px] uppercase tracking-wider text-ink-faint">
                Tap to speak
              </span>
            </span>
          )}
        </button>
        <button
          onClick={() => publishCommand("Start a focus session")}
          className={cn(
            "mt-2 flex w-full items-center gap-2.5 rounded-xl border border-amber/15 bg-amber/[0.04] px-3 py-2.5 text-left transition-all hover:border-amber/35 hover:bg-amber/[0.08]",
            collapsed && "justify-center px-0",
          )}
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber/15 text-amber">
            <Zap className="h-3.5 w-3.5" />
          </span>
          {!collapsed && (
            <span className="flex-1">
              <span className="block text-[11px] font-medium text-ink">Focus Mode</span>
              <span className="block font-mono text-[9px] uppercase tracking-wider text-ink-faint">
                Deep work block
              </span>
            </span>
          )}
        </button>
      </div>
    </aside>
  );
}
