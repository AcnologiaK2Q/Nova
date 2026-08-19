"use client";

import { useMemo, useState } from "react";
import { addDays, addMonths, format, startOfMonth, startOfWeek, endOfMonth, endOfWeek, isSameDay } from "date-fns";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { atTime, dayKey, fmtTime, minutesOfDay } from "@/lib/date";
import { useDialog } from "@/lib/nova";
import { useNova } from "@/lib/store";
import type { CalendarEvent, EventKind } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button, Card } from "@/components/ui";

type View = "month" | "week" | "day";

const KIND_COLOR: Record<EventKind, string> = {
  event: "#38bdf8",
  study: "#a78bfa",
  exam: "#fb7185",
  meeting: "#fbbf24",
  focus: "#22d3ee",
  gym: "#2dd4bf",
};

const KIND_LABEL: Record<EventKind, string> = {
  event: "Event",
  study: "Study",
  exam: "Exam",
  meeting: "Meeting",
  focus: "Focus",
  gym: "Gym",
};

const START_HOUR = 7;
const END_HOUR = 22;
const HOURS = END_HOUR - START_HOUR;
const PX_PER_HOUR = 56;

export default function CalendarPage() {
  const [view, setView] = useState<View>("week");
  const [anchor, setAnchor] = useState(new Date());

  const today = new Date();
  const label =
    view === "month"
      ? format(anchor, "MMMM yyyy")
      : view === "week"
        ? `${format(startOfWeek(anchor, { weekStartsOn: 1 }), "MMM d")} to ${format(endOfWeek(anchor, { weekStartsOn: 1 }), "MMM d, yyyy")}`
        : format(anchor, "EEEE, MMMM d");

  const nav = (dir: 1 | -1) => {
    setAnchor((a) =>
      view === "month" ? addMonths(a, dir) : view === "week" ? addDays(a, dir * 7) : addDays(a, dir),
    );
  };

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-5 sm:px-6">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div>
          <h1 className="font-display text-xl font-bold tracking-wide text-ink">Calendar</h1>
          <p className="mt-0.5 text-xs text-ink-faint">
            Synced with Nova. Say “Move my chemistry session to Friday” and watch it happen.
          </p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <div className="flex rounded-lg border border-white/[0.08] bg-white/[0.02] p-0.5">
            {(["month", "week", "day"] as View[]).map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                className={cn(
                  "rounded-md px-3 py-1 text-xs font-medium capitalize transition-colors",
                  view === v ? "bg-primary/15 text-primary" : "text-ink-faint hover:text-ink",
                )}
              >
                {v}
              </button>
            ))}
          </div>
          <button onClick={() => setAnchor(today)} className="rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-1.5 text-xs text-ink-dim transition-colors hover:text-ink">
            Today
          </button>
          <div className="flex items-center gap-0.5">
            <button onClick={() => nav(-1)} className="rounded-lg p-1.5 text-ink-faint hover:bg-white/5 hover:text-ink"><ChevronLeft className="h-4 w-4" /></button>
            <button onClick={() => nav(1)} className="rounded-lg p-1.5 text-ink-faint hover:bg-white/5 hover:text-ink"><ChevronRight className="h-4 w-4" /></button>
          </div>
          <span className="min-w-[150px] text-sm font-medium text-ink">{label}</span>
          <Button variant="primary" size="sm" onClick={() => useDialog.getState().open("event")}>
            <Plus className="h-3.5 w-3.5" /> New event
          </Button>
        </div>
      </div>

      {view === "month" && <MonthView anchor={anchor} />}
      {view === "week" && <WeekView anchor={anchor} />}
      {view === "day" && <DayView anchor={anchor} />}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Month                                                                */
/* ------------------------------------------------------------------ */

function MonthView({ anchor }: { anchor: Date }) {
  const events = useNova((s) => s.events);
  const start = startOfWeek(startOfMonth(anchor), { weekStartsOn: 1 });
  const end = endOfWeek(endOfMonth(anchor), { weekStartsOn: 1 });
  const days: Date[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) days.push(d);
  const today = new Date();

  return (
    <Card className="overflow-hidden">
      <div className="grid grid-cols-7 border-b border-white/[0.05]">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
          <div key={d} className="status-kicker py-2 text-center text-[9px] font-semibold text-ink-faint">{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((d) => {
          const dayEvents = events
            .filter((e) => dayKey(e.start) === dayKey(d))
            .sort((a, b) => a.start.localeCompare(b.start));
          const isToday = isSameDay(d, today);
          const inMonth = d.getMonth() === anchor.getMonth();
          return (
            <div
              key={d.toISOString()}
              onClick={() => useDialog.getState().open("event", { start: atTime(d, 16).toISOString(), end: atTime(d, 17).toISOString() })}
              className={cn(
                "min-h-[92px] cursor-pointer border-b border-r border-white/[0.04] p-1.5 transition-colors hover:bg-primary/[0.04]",
                !inMonth && "opacity-35",
              )}
            >
              <div className="mb-1 flex items-center justify-between">
                <span
                  className={cn(
                    "flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium",
                    isToday ? "bg-primary text-[#04141b]" : "text-ink-dim",
                  )}
                >
                  {d.getDate()}
                </span>
                {dayEvents.length > 0 && (
                  <span className="font-mono text-[9px] text-ink-faint">{dayEvents.length}</span>
                )}
              </div>
              <div className="space-y-1">
                {dayEvents.slice(0, 3).map((e) => (
                  <button
                    key={e.id}
                    onClick={(ev) => {
                      ev.stopPropagation();
                      useDialog.getState().open("event", { event: e });
                    }}
                    className="block w-full truncate rounded px-1.5 py-0.5 text-left text-[10px] font-medium transition-opacity hover:opacity-80"
                    style={{ background: `${KIND_COLOR[e.kind]}1f`, color: KIND_COLOR[e.kind] }}
                  >
                    {fmtTime(e.start)} {e.title}
                  </button>
                ))}
                {dayEvents.length > 3 && (
                  <div className="px-1.5 font-mono text-[9px] text-ink-faint">+{dayEvents.length - 3} more</div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Week / Day time grid                                                 */
/* ------------------------------------------------------------------ */

function TimeGrid({
  days,
  onNewEvent,
}: {
  days: Date[];
  onNewEvent(day: Date, hour: number, minute: number): void;
}) {
  const events = useNova((s) => s.events);
  const now = new Date();

  const byDay = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const d of days) {
      map.set(dayKey(d), events.filter((e) => dayKey(e.start) === dayKey(d)).sort((a, b) => a.start.localeCompare(b.start)));
    }
    return map;
  }, [events, days]);

  const nowTop = ((minutesOfDay(now) - START_HOUR * 60) / 60) * PX_PER_HOUR;

  return (
    <Card className="overflow-hidden">
      {/* day headers */}
      <div className="grid border-b border-white/[0.05]" style={{ gridTemplateColumns: `56px repeat(${days.length}, 1fr)` }}>
        <div />
        {days.map((d) => {
          const isToday = isSameDay(d, now);
          return (
            <div key={dayKey(d)} className="py-2 text-center">
              <div className="status-kicker text-[9px] text-ink-faint">{format(d, "EEE")}</div>
              <div className={cn(
                "mx-auto mt-0.5 flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold",
                isToday ? "bg-primary text-[#04141b]" : "text-ink",
              )}>
                {d.getDate()}
              </div>
            </div>
          );
        })}
      </div>

      <div className="relative overflow-x-auto">
        <div className="relative" style={{ minWidth: days.length * 130 + 56 }}>
          <div className="grid" style={{ gridTemplateColumns: `56px repeat(${days.length}, 1fr)` }}>
            {/* hour labels + cells */}
            {Array.from({ length: HOURS }, (_, hi) => {
              const hour = START_HOUR + hi;
              const top = hi * PX_PER_HOUR;
              return (
                <div key={hour} className="contents">
                  <div className="relative" style={{ height: PX_PER_HOUR }}>
                    <span className="absolute -top-2 right-2 font-mono text-[9px] text-ink-faint">
                      {hour === 12 ? "12p" : hour > 12 ? `${hour - 12}p` : `${hour}a`}
                    </span>
                    <span className="absolute left-0 right-2 top-0 h-px bg-white/[0.04]" />
                  </div>
                  {days.map((d) => (
                    <div
                      key={dayKey(d) + hour}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        const id = e.dataTransfer.getData("text/plain");
                        if (!id) return;
                        const ev = useNova.getState().events.find((x) => x.id === id);
                        if (!ev) return;
                        const start = atTime(d, hour, 0);
                        const dur = new Date(ev.end).getTime() - new Date(ev.start).getTime();
                        useNova.getState().moveEvent(ev.id, start.toISOString(), new Date(start.getTime() + dur).toISOString());
                        useNova.getState().pushActivity("calendar", `Moved “${ev.title}” to ${fmtTime(start)}`);
                      }}
                      onClick={() => onNewEvent(d, hour, 0)}
                      className={cn(
                        "relative cursor-pointer border-b border-r border-white/[0.03] transition-colors hover:bg-primary/[0.05]",
                        isSameDay(d, now) && "bg-primary/[0.015]",
                      )}
                      style={{ height: PX_PER_HOUR }}
                    >
                      {/* half-hour marker */}
                      <span className="pointer-events-none absolute left-0 right-0 top-1/2 h-px bg-white/[0.02]" />
                    </div>
                  ))}
                </div>
              );
            })}
          </div>

          {/* events overlay */}
          <div className="pointer-events-none absolute inset-x-0 top-0" style={{ height: HOURS * PX_PER_HOUR }}>
            {days.map((d, di) => (
              <div key={dayKey(d)} className="absolute top-0 bottom-0" style={{ left: `calc(56px + (100% - 56px) * ${di} / ${days.length})`, width: `calc((100% - 56px) / ${days.length} - 8px)` }}>
                {byDay.get(dayKey(d))?.map((e) => {
                  const start = new Date(e.start);
                  const end = new Date(e.end);
                  const top = ((minutesOfDay(start) - START_HOUR * 60) / 60) * PX_PER_HOUR;
                  const height = Math.max(20, ((end.getTime() - start.getTime()) / 3_600_000) * PX_PER_HOUR);
                  return (
                    <div
                      key={e.id}
                      draggable
                      onDragStart={(ev) => ev.dataTransfer.setData("text/plain", e.id)}
                      onClick={() => useDialog.getState().open("event", { event: e })}
                      className="pointer-events-auto absolute left-0.5 right-0.5 cursor-grab overflow-hidden rounded-md border-l-2 px-1.5 py-0.5 text-[10px] font-medium shadow-sm transition-transform hover:scale-[1.02] active:cursor-grabbing"
                      style={{
                        top: top + 1,
                        height: height - 2,
                        background: `${KIND_COLOR[e.kind]}22`,
                        borderColor: KIND_COLOR[e.kind],
                        color: KIND_COLOR[e.kind],
                      }}
                    >
                      <div className="truncate">{e.title}</div>
                      {height > 26 && (
                        <div className="font-mono text-[8px] opacity-70">
                          {fmtTime(e.start)} to {fmtTime(e.end)}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
            {/* now line */}
            {days.some((d) => isSameDay(d, now)) && (
              <div className="pointer-events-none absolute left-14 right-1 z-10" style={{ top: nowTop }}>
                <div className="h-[2px] rounded bg-rose shadow-[0_0_8px_rgba(251,113,133,0.8)]">
                  <span className="absolute -left-1 -top-[3px] h-2 w-2 rounded-full bg-rose" />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}

function WeekView({ anchor }: { anchor: Date }) {
  const start = startOfWeek(anchor, { weekStartsOn: 1 });
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  return (
    <TimeGrid
      days={days}
      onNewEvent={(d, h, m) => useDialog.getState().open("event", { start: atTime(d, h, m).toISOString(), end: atTime(d, h + 1, m).toISOString() })}
    />
  );
}

function DayView({ anchor }: { anchor: Date }) {
  return (
    <TimeGrid
      days={[anchor]}
      onNewEvent={(d, h, m) => useDialog.getState().open("event", { start: atTime(d, h, m).toISOString(), end: atTime(d, h + 1, m).toISOString() })}
    />
  );
}
