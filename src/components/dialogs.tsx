"use client";

import { useEffect, useState } from "react";
import { atTime, dayKey } from "@/lib/date";
import { useDialog } from "@/lib/nova";
import { useNova } from "@/lib/store";
import type { CalendarEvent, EventKind, Priority, Task } from "@/lib/types";
import { Button, Dialog, Input, Label, Select, Textarea } from "@/components/ui";

/* ------------------------------------------------------------------ */
/* Task dialog                                                          */
/* ------------------------------------------------------------------ */

export function TaskDialog() {
  const { kind, preset, close } = useDialog();
  const open = kind === "task";
  const task = preset?.task as Task | undefined;

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<Priority>("medium");
  const [dueDate, setDueDate] = useState("");
  const [dueTime, setDueTime] = useState("17:00");
  const [projectId, setProjectId] = useState("");
  const [tags, setTags] = useState("");

  const projects = useNova((s) => s.projects);

  useEffect(() => {
    if (!open) return;
    setTitle(task?.title ?? "");
    setDescription(task?.description ?? "");
    setPriority(task?.priority ?? "medium");
    setDueDate(task?.dueAt ? dayKey(task.dueAt) : "");
    setDueTime(task?.dueAt ? new Date(task.dueAt).toTimeString().slice(0, 5) : "17:00");
    setProjectId(task?.projectId ?? "");
    setTags(task?.tags?.join(", ") ?? "");
  }, [open, task]);

  const save = () => {
    if (!title.trim()) return;
    const s = useNova.getState();
    const dueAt =
      dueDate && dueTime
        ? (() => {
            const [h, m] = dueTime.split(":").map(Number);
            return atTime(new Date(`${dueDate}T00:00:00`), h, m).toISOString();
          })()
        : null;
    const base = {
      title: title.trim(),
      description: description.trim() || undefined,
      priority,
      dueAt,
      projectId: projectId || null,
      tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
    };
    if (task) {
      s.updateTask(task.id, base);
      s.pushActivity("task", `Updated task “${base.title}”`);
    } else {
      s.addTask(base);
      s.pushActivity("task", `Added task “${base.title}”${dueAt ? ` · due ${new Date(dueAt).toLocaleDateString()}` : ""}`);
    }
    close();
  };

  return (
    <Dialog open={open} onClose={close} title={task ? "Edit task" : "New task"} kicker="ORGANIZE · TASKS">
      <div className="space-y-3.5">
        <div>
          <Label>Title</Label>
          <Input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="What needs to get done?" onKeyDown={(e) => e.key === "Enter" && save()} />
        </div>
        <div>
          <Label>Description</Label>
          <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional details…" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Priority</Label>
            <div className="flex h-9 items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] p-1">
              {(["low", "medium", "high"] as Priority[]).map((p) => (
                <button
                  key={p}
                  onClick={() => setPriority(p)}
                  className={`h-full flex-1 rounded-md text-xs font-medium capitalize transition-colors ${
                    priority === p ? "bg-primary/15 text-primary" : "text-ink-faint hover:text-ink"
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
          <div>
            <Label>Project</Label>
            <Select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
              <option value="">None</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </Select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Due date</Label>
            <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </div>
          <div>
            <Label>Due time</Label>
            <Input type="time" value={dueTime} onChange={(e) => setDueTime(e.target.value)} />
          </div>
        </div>
        <div>
          <Label>Tags</Label>
          <Input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="exam, reading, health…" />
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="ghost" onClick={close}>Cancel</Button>
          <Button variant="primary" onClick={save} disabled={!title.trim()}>
            {task ? "Save changes" : "Create task"}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* Event dialog                                                         */
/* ------------------------------------------------------------------ */

export function EventDialog() {
  const { kind, preset, close } = useDialog();
  const open = kind === "event";
  const event = preset?.event as CalendarEvent | undefined;

  const [title, setTitle] = useState("");
  const [date, setDate] = useState(dayKey(new Date()));
  const [startTime, setStartTime] = useState("16:00");
  const [endTime, setEndTime] = useState("17:00");
  const [kind_, setKind] = useState<EventKind>("event");
  const [description, setDescription] = useState("");

  useEffect(() => {
    if (!open) return;
    const base = event ?? (preset?.start ? { start: preset.start as string, end: (preset.end as string) ?? null } : null);
    setTitle(event?.title ?? "");
    setDate(base ? dayKey(base.start) : dayKey(new Date()));
    setStartTime(base ? new Date(base.start).toTimeString().slice(0, 5) : "16:00");
    setEndTime(base ? new Date(base.end).toTimeString().slice(0, 5) : "17:00");
    setKind(event?.kind ?? "event");
    setDescription(event?.description ?? "");
  }, [open, event, preset]);

  const save = () => {
    if (!title.trim()) return;
    const s = useNova.getState();
    const start = new Date(`${date}T${startTime}:00`);
    const end = new Date(`${date}T${endTime}:00`);
    if (end <= start) {
      end.setTime(start.getTime() + 60 * 60_000);
    }
    if (event) {
      s.updateEvent(event.id, { title: title.trim(), start: start.toISOString(), end: end.toISOString(), kind: kind_, description: description.trim() || undefined });
      s.pushActivity("calendar", `Updated event “${title.trim()}”`);
    } else {
      s.addEvent({ title: title.trim(), start: start.toISOString(), end: end.toISOString(), kind: kind_, description: description.trim() || undefined });
      s.pushActivity("calendar", `Added “${title.trim()}” ${start.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`);
    }
    close();
  };

  return (
    <Dialog open={open} onClose={close} title={event ? "Edit event" : "New calendar event"} kicker="ORGANIZE · CALENDAR">
      <div className="space-y-3.5">
        <div>
          <Label>Title</Label>
          <Input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Calculus study session…" onKeyDown={(e) => e.key === "Enter" && save()} />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-1">
            <Label>Date</Label>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <Label>Start</Label>
            <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
          </div>
          <div>
            <Label>End</Label>
            <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Type</Label>
            <Select value={kind_} onChange={(e) => setKind(e.target.value as EventKind)}>
              <option value="event">Event</option>
              <option value="study">Study session</option>
              <option value="exam">Exam</option>
              <option value="meeting">Meeting</option>
              <option value="focus">Focus block</option>
              <option value="gym">Gym / health</option>
            </Select>
          </div>
        </div>
        <div>
          <Label>Description</Label>
          <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional…" />
        </div>
        <div className="flex justify-end gap-2 pt-1">
          {event && (
            <Button
              variant="danger"
              className="mr-auto"
              onClick={() => {
                useNova.getState().deleteEvent(event.id);
                useNova.getState().pushActivity("calendar", `Deleted event “${event.title}”`);
                close();
              }}
            >
              Delete
            </Button>
          )}
          <Button variant="ghost" onClick={close}>Cancel</Button>
          <Button variant="primary" onClick={save} disabled={!title.trim()}>
            {event ? "Save changes" : "Add event"}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* Host                                                                */
/* ------------------------------------------------------------------ */

export function DialogHost() {
  return (
    <>
      <TaskDialog />
      <EventDialog />
    </>
  );
}
