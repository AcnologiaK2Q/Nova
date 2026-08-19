"use client";

import { addDays, atTime, dayKey, fmtTime, fmtDay } from "@/lib/date";
import {
  extractTitle,
  parseCountRef,
  parseDateRef,
  parseDurationRef,
  parseTimeRef,
  unquote,
} from "@/lib/nlp/entities";
import { findEventByQuery, findTaskByQuery } from "@/lib/tools";
import type { AgentCallbacks, AgentContext, AgentRun } from "./types";

const ACTION_LABELS: Record<string, string> = {
  createTask: "Creating your task…",
  updateTask: "Updating your task…",
  deleteTask: "Removing that task…",
  completeTask: "Marking it done…",
  clearCompletedTasks: "Clearing completed tasks…",
  createEvent: "Updating your calendar…",
  updateEvent: "Updating your calendar…",
  moveEvent: "Rescheduling on your calendar…",
  deleteEvent: "Updating your calendar…",
  createProject: "Creating the project…",
  addTaskToProject: "Organizing your projects…",
  createNote: "Saving your note…",
  generateStudyPlan: "Building your study plan…",
  generateDailyPlan: "Planning your day…",
  getTodaySchedule: "Reading your calendar…",
  getUpcomingEvents: "Reading your calendar…",
  getTasks: "Scanning your tasks…",
  getFocusRecommendation: "Analyzing your priorities…",
  findFreeTime: "Checking availability…",
  searchNotes: "Searching your notes…",
};

function cap(s: string): string {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

function splitList(s: string): string[] {
  return s
    .split(/\s*(?:,|;|(?:\s+and\s+)|\s*\+\s*)\s*/i)
    .map((x) => unquote(x.trim()))
    .filter((x) => x.length > 1);
}

/** seconds → pretty duration */
function fmtDuration(min: number): string {
  if (min >= 60) return `${Math.round(min / 60)}h${min % 60 ? ` ${min % 60}m` : ""}`;
  return `${min}m`;
}

export async function runLocal(
  input: string,
  ctx: AgentContext,
  cbs?: AgentCallbacks,
): Promise<AgentRun> {
  const s = input.trim();
  const toolCalls: AgentRun["toolCalls"] = [];
  const run = async (name: string, args: Record<string, unknown> = {}) => {
    cbs?.onActing?.(ACTION_LABELS[name]);
    const res = await ctx.runTool(name, args);
    toolCalls.push({ name, summary: res.text });
    return res;
  };

  const low = s.toLowerCase();
  const now = ctx.now;

  /* ---------------- 1. greeting / small talk ---------------- */
  if (/^(hi|hello|hey|yo|good (morning|afternoon|evening)|sup|howdy)\b/.test(low)) {
    await new Promise((r) => setTimeout(r, 400));
    const open = ctx.getState().tasks.filter((t) => t.status !== "done").length;
    const today = ctx.getState().events.filter((e) => dayKey(e.start) === dayKey(now)).length;
    return {
      provider: "local",
      toolCalls,
      response:
        `Hey! I'm Nova, your command center. You have ${open} open tasks and ${today} events today. ` +
        `Try “What do I have today?”, “Plan my day”, or “Schedule two hours of calculus tomorrow”.`,
    };
  }

  if (/^(thanks|thank you|thx|cheers|awesome|great|perfect|nice)\b/.test(low)) {
    return { provider: "local", toolCalls, response: "Anytime. Just tell me what you need done." };
  }

  /* ---------------- 2. help / capabilities ---------------- */
  if (/(what can you do|help|commands|capabilities|how do (you|i) use|list.*things)/.test(low)) {
    return {
      provider: "local",
      toolCalls,
      response:
        `I can run your whole workspace by voice or text. Try:\n` +
        `• “Add a calculus study session tomorrow at 4”\n` +
        `• “Move my chemistry session to Friday”\n` +
        `• “Remind me to submit my documents Friday”\n` +
        `• “Create a project called University and add these tasks”\n` +
        `• “I have an exam next week. Make me a study plan”\n` +
        `• “Find me two free hours this weekend and schedule a study session”\n` +
        `• “What should I focus on right now?”`,
    };
  }

  /* ---------------- 3. clear completed ---------------- */
  if (/\b(clear|delete|remove|get rid of|purge)\b.*\b(completed|done|finished|checked)\b.*\b(tasks?|items?|all)\b/.test(low)) {
    cbs?.onThinking?.();
    const res = await run("clearCompletedTasks");
    return { provider: "local", toolCalls, response: res.text };
  }

  /* ---------------- 4. focus session ---------------- */
  if (/\b(focus session|deep work|focus mode)\b/.test(low)) {
    cbs?.onThinking?.();
    // next free 60-min slot today
    const slotRes = await run("findFreeTime", { durationMin: 60, startHour: 9, endHour: 21 });
    if (slotRes.ok && slotRes.data) {
      const { start, end } = slotRes.data as { start: string; end: string };
      const evRes = await run("createEvent", { title: "Focus session", start, end, kind: "focus", tags: ["focus"] });
      const ev = evRes.data as { title: string };
      return {
        provider: "local",
        toolCalls,
        response: `Focus session locked in at ${fmtTime(start)} for ${fmtDuration(60)}. ${cap(ev?.title ?? "Stay sharp")}. I'll keep distractions out of that window.`,
      };
    }
    const evRes = await run("createEvent", { title: "Focus session", start: now.toISOString(), end: new Date(now.getTime() + 60 * 60_000).toISOString(), kind: "focus", tags: ["focus"] });
    return { provider: "local", toolCalls, response: `Started a focus session right now, ending at ${fmtTime(new Date(now.getTime() + 60 * 60_000))}. Deep work begins.` };
  }

  /* ---------------- 5. plan my day / optimize week ---------------- */
  if (/\b(plan|organize|optimize|arrange|structure|maximize)\s+(my|the|this|up)\s+(day|today|week|weekend|tomorrow|morning|afternoon)\b/.test(low)) {
    cbs?.onThinking?.();
    const dateRef = parseDateRef(low, now);
    const date = dateRef ? dateRef.date : now;
    const res = await run("generateDailyPlan", { date: dayKey(date) });
    const data = res.data as { events: { title: string; start: string }[]; suggestions: { start: Date; task?: { title: string } }[] } | undefined;
    if (!res.ok) return { provider: "local", toolCalls, response: res.text };
    const lines: string[] = [];
    if (data?.events?.length) {
      lines.push(`Today: ${data.events.map((e) => `${fmtTime(e.start)} ${e.title}`).join(" · ")}`);
    }
    if (data?.suggestions?.length) {
      for (const su of data.suggestions) {
        await run("createEvent", {
          title: su.task ? `Deep work: ${su.task.title}` : "Deep work",
          start: su.start.toISOString(),
          end: new Date(su.start.getTime() + 60 * 60_000).toISOString(),
          kind: "focus",
          tags: ["focus", "plan"],
        });
        lines.push(`Blocked ${fmtTime(su.start)} for ${su.task ? `“${su.task.title}”` : "deep work"}`);
      }
    } else {
      lines.push("No substantial free blocks to fill, so enjoy the breathing room.");
    }
    return { provider: "local", toolCalls, response: lines.join("\n") };
  }

  /* ---------------- 6. study plan for an exam ---------------- */
  if (/\b(exam|midterm|test|final|quiz)\b/.test(low) && /\b(make|create|plan|schedule|prepare|build|set up|need|study plan)\b/.test(low)) {
    cbs?.onThinking?.();
    const dateRef = parseDateRef(low, now);
    let subject = "";
    const examMatch = low.match(/\b([a-z]+)\s+(exam|midterm|test|final|quiz)\b/);
    if (examMatch && !/^(my|an|the|a|upcoming|this|next|for|that|our|your|i|have|has|with)$/.test(examMatch[1])) {
      subject = examMatch[1];
    } else if (/study plan/.test(low)) {
      const m = low.match(/study plan\s*(?:for|on)?\s*(?:the\s+)?([a-z][a-z ]{1,24}?)(?:\s+exam)?\s*$/);
      if (m && !/(make|create|plan|my|me|this|next)/.test(m[1])) subject = m[1].trim();
    }
    const countRef = parseCountRef(low);
    const res = await run("generateStudyPlan", {
      subject: subject || "exam",
      examDate: dateRef ? dayKey(dateRef.date) : undefined,
      sessions: countRef?.count,
    });
    return { provider: "local", toolCalls, response: res.text };
  }

  /* ---------------- 7. move / reschedule event ---------------- */
  {
    const m = low.match(/\b(move|reschedule|shift|push|bump|change)\s+(?:my|the|this|that|a|an)?\s*(.+?)\s+(?:to|until)\s+(.+)$/);
    if (m && /\b(move|reschedule|shift|push|bump)\b/.test(m[1])) {
      cbs?.onThinking?.();
      const query = unquote(m[2].trim()).replace(/\s+/g, " ");
      const target = m[3];
      const dateRef = parseDateRef(target, now);
      const timeRef = parseTimeRef(target);
      const ev = findEventByQuery(ctx, query);
      if (!ev) {
        const task = findTaskByQuery(ctx, query);
        if (task) {
          const due = dateRef ? dateRef.date : now;
          due.setHours(timeRef?.hour ?? new Date(task.dueAt ?? now).getHours(), timeRef?.minute ?? new Date(task.dueAt ?? now).getMinutes(), 0, 0);
          const res = await run("updateTask", { id: task.id, dueAt: due.toISOString() });
          return { provider: "local", toolCalls, response: `Moved task “${task.title}” to ${fmtTime(due)}.` };
        }
        return { provider: "local", toolCalls, response: `I couldn't find “${cap(query)}” in your tasks or calendar.` };
      }
      const base = dateRef ? dateRef.date : now;
      const hour = timeRef?.hour ?? new Date(ev.start).getHours();
      const minute = timeRef?.minute ?? new Date(ev.start).getMinutes();
      const start = atTime(base, hour, minute);
      const res = await run("moveEvent", { id: ev.id, start: start.toISOString() });
      return {
        provider: "local",
        toolCalls,
        response: `${res.text} Updated on your calendar, you'll see it right away.`,
      };
    }
  }

  /* ---------------- 8. find free time + schedule ---------------- */
  {
    const duration = parseDurationRef(low);
    const timeRef = parseTimeRef(low);
    const dateRef = parseDateRef(low, now);
    const intentFree =
      /\b(find|free|available|open|slot|window|fit|squeeze|need|want)\b/.test(low) ||
      (duration && /\b(schedule|book|study|session|fit|squeeze|block)\b/.test(low));
    if (duration && !timeRef && intentFree) {
      cbs?.onThinking?.();
      let title = extractTitle(s, [duration.span, ...(dateRef ? [dateRef.span] : [])], ["session", "study", "block"]);
      // drop scheduling scaffolding words that leak into the title
      const dropWords = new Set([
        "find", "look", "for", "me", "us", "free", "available", "open", "hours", "hour",
        "time", "slot", "window", "two", "three", "four", "fit", "squeeze", "need", "want",
        "and", "then", "to", "in", "some", "a", "an", "my", "this", "that", "weekend",
        "schedule", "book", "block", "spot", "gap", "block", "of", "the", "up", "just", "please",
      ]);
      let words = title.split(/\s+/).filter(Boolean);
      let prev: number;
      do {
        prev = words.length;
        words = words.filter((w) => !dropWords.has(w.toLowerCase().replace(/[.,:;!?]/g, "")));
      } while (words.length !== prev && words.length > 1);
      title = words.join(" ");
      const days = dateRef ? 1 : 2;
      const slotRes = await run("findFreeTime", {
        date: dateRef ? dayKey(dateRef.date) : dayKey(now),
        days,
        durationMin: duration.minutes,
        startHour: 9,
        endHour: 21,
      });
      if (!slotRes.ok) {
        return { provider: "local", toolCalls, response: `I looked for ${fmtDuration(duration.minutes)} of free time and couldn't find a contiguous block. Want me to shift something?` };
      }
      const { start, end } = slotRes.data as { start: string; end: string };
      const evRes = await run("createEvent", {
        title: cap(title || "Study session"),
        start,
        end,
        kind: /study/i.test(title) ? "study" : "event",
        tags: [],
      });
      const ev = evRes.data as { title: string };
      return {
        provider: "local",
        toolCalls,
        response:
          `Found a free window: ${fmtTime(start)} to ${fmtTime(end)}. ` +
          `Scheduled “${ev?.title ?? title}” there ✓`,
      };
    }
  }

  /* ---------------- 9. create project (+ tasks) ---------------- */
  {
    const m = low.match(/\b(?:create|start|make|open|new)\s+(?:a\s+|an?\s+|new\s+)?project\b/i);
    if (m) {
      cbs?.onThinking?.();
      const nameMatch = s.match(/\b(?:called|named|titled)\s+["'“”]?([A-Za-z0-9][A-Za-z0-9 _'’\-]*?)["'“”]?(?=\s+(?:and|with|add|include)\b|,|:|$)/i);
      let name = nameMatch ? unquote(nameMatch[1]) : "";
      if (!name) {
        const after = s.slice((m.index ?? 0) + m[0].length);
        const cleaned = after
          .replace(/\b(and|with|for|to|add|then)\b.*$/i, "")
          .replace(/\s+$/g, "")
          .trim();
        name = cleaned;
      }
      name = name.replace(/\s+(?:and\s+)?(?:add|with|include)(?: these| the)? tasks?.*$/i, "").replace(/\s+and\s*$/i, "").trim();
      if (!name || /^(add|these|tasks|my|some|the|a|an)$/.test(name.toLowerCase())) {
        return { provider: "local", toolCalls, response: "Sure, what should I call the project?" };
      }
      const projRes = await run("createProject", { name });
      // tasks?
      const listMatch = s.match(/\b(?:add|with|include)\s+(?:these|the following|these tasks?|the tasks?)\s*(?:tasks?)?\s*:?\s*([\s\S]+)$/i);
      const tasks: string[] = [];
      if (listMatch) tasks.push(...splitList(listMatch[1]));
      if (tasks.length) {
        const project = projRes.data as { id: string };
        for (const t of tasks) {
          await run("createTask", { title: cap(t), projectId: project.id });
        }
        return {
          provider: "local",
          toolCalls,
          response: `Created project “${name}” and added ${tasks.length} task${tasks.length === 1 ? "" : "s"} to it ✓`,
        };
      }
      return { provider: "local", toolCalls, response: `Created project “${name}” ✓ What tasks should I add to it?` };
    }
  }

  /* ---------------- 10. add tasks to an existing project ---------------- */
  {
    const m = low.match(/\b(add|put|move)\b.*\b(tasks?|these|them)\b.*\bto\b.*\b(the\s+)?([\w ]+?)\s+(project|board)\b/i);
    if (m) {
      cbs?.onThinking?.();
      const projName = m[4].trim().toLowerCase();
      const project = ctx.getState().projects.find((p) => p.name.toLowerCase() === projName);
      if (!project) return { provider: "local", toolCalls, response: `I don't see a project called “${m[4].trim()}”. Want me to create it?` };
      const before = s.slice(0, m.index ?? 0);
      const tasksText = before
        .replace(/^(add|put|move|please|can you|could you|i want to|to)\s*/i, "")
        .replace(/\b(tasks?|these|them)\b.*$/i, "")
        .trim();
      const tasks = tasksText ? splitList(tasksText) : [];
      if (!tasks.length) return { provider: "local", toolCalls, response: `Found project “${project.name}”. Which tasks should I add?` };
      for (const t of tasks) {
        const existing = findTaskByQuery(ctx, t);
        if (existing) await run("updateTask", { id: existing.id, projectId: project.id });
        else await run("createTask", { title: cap(t), projectId: project.id });
      }
      return { provider: "local", toolCalls, response: `Added ${tasks.length} task${tasks.length === 1 ? "" : "s"} to “${project.name}” ✓` };
    }
  }

  /* ---------------- 11. notes ---------------- */
  if (/\b(note down|make a note|jot down|write (a |this )?note|save a note|add a note|remember that|take a note)\b/.test(low)) {
    cbs?.onThinking?.();
    let title = extractTitle(s, [], []);
    const colon = s.match(/^(?:note|note down|jot down|write down|write a note|make a note|save a note|remember that)\s*:?\s*(.+)$/i);
    if (colon) title = unquote(colon[1]);
    title = title.replace(/^(that|this|down)\s+/i, "");
    if (!title) return { provider: "local", toolCalls, response: "What should I note down?" };
    const res = await run("createNote", { title: cap(title), content: "" });
    return { provider: "local", toolCalls, response: `${res.text} Saved to Memory ✓` };
  }

  if (/\b(find|search|look (up|for)|show)\b.*\bnotes?\b/.test(low) || /what did i (write|note)/.test(low)) {
    cbs?.onThinking?.();
    const query = extractTitle(s, [], []) || "note";
    const res = await run("searchNotes", { query });
    return { provider: "local", toolCalls, response: res.ok ? res.text : res.text };
  }

  /* ---------------- 12. task completion / deletion ---------------- */
  {
    const m = low.match(/\b(complete|mark|check off|check|finish|tick|done with|finish off)\s+(?:off\s+|the\s+|task\s+|it\s+)*([a-z0-9].{1,60}?)(?:\s*(please|now|for me|today|tomorrow))?$/);
    if (m && !/\b(clear|delete|remove)\b/.test(low)) {
      cbs?.onThinking?.();
      const query = m[1].trim();
      const task = findTaskByQuery(ctx, query);
      if (!task) return { provider: "local", toolCalls, response: `I couldn't find a task matching “${cap(query)}”.` };
      const res = await run("completeTask", { id: task.id });
      return { provider: "local", toolCalls, response: `${res.text} Nice, one less thing.` };
    }
  }
  {
    const m = low.match(/\b(delete|remove)\s+(?:the\s+|task\s+)?([a-z0-9].{1,60}?)(?:\s*(please|now|for me))?$/);
    if (m) {
      cbs?.onThinking?.();
      const query = m[1].trim();
      const task = findTaskByQuery(ctx, query);
      if (!task) return { provider: "local", toolCalls, response: `I couldn't find a task matching “${cap(query)}”.` };
      const res = await run("deleteTask", { id: task.id });
      return { provider: "local", toolCalls, response: res.text };
    }
  }

  /* ---------------- 13. schedule event (explicit time or date) ---------------- */
  {
    const dateRef = parseDateRef(low, now);
    const timeRef = parseTimeRef(low);
    const isScheduling =
      /\b(schedule|add|book|set up|create|reserve|put|plan)\b/.test(low) ||
      /\b(event|session|class|meeting|appointment|study|gym|exam|lecture|workout|call|coffee|lunch|dinner|block)\b/.test(low);
    if (isScheduling && (dateRef || timeRef)) {
      cbs?.onThinking?.();
      const consumed = [dateRef?.span, timeRef?.span].filter(Boolean) as NonNullable<typeof dateRef>["span"][];
      let title = extractTitle(s, consumed, ["session", "event", "study", "block", "call", "class", "meeting"]);
      title = title.replace(/\b(please|for me|my)\s*$/i, "").trim();
      if (!title) return { provider: "local", toolCalls, response: "What should I schedule, and when?" };

      const base = dateRef ? dateRef.date : now;
      const defaultHour = timeRef ? timeRef.hour : /(evening|tonight)/i.test(low) ? 19 : /\b(morning)\b/i.test(low) ? 9 : 16;
      const start = atTime(base, timeRef?.hour ?? defaultHour, timeRef?.minute ?? 0);
      const duration = parseDurationRef(low)?.minutes ?? (/study/i.test(title) ? 90 : 60);
      const kind = /study/i.test(title) ? "study" : /exam|test/i.test(title) ? "exam" : /gym|workout|run|swim|yoga/i.test(title) ? "gym" : /meeting|call|review|standup/i.test(title) ? "meeting" : /focus|deep work|block/i.test(title) ? "focus" : "event";
      const res = await run("createEvent", {
        title: cap(title),
        start: start.toISOString(),
        end: new Date(start.getTime() + duration * 60_000).toISOString(),
        kind,
        tags: [],
      });
      const ev = res.data as { title: string };
      return {
        provider: "local",
        toolCalls,
        response: `${res.text}${dateRef && dayKey(dateRef.date) !== dayKey(now) ? ` · ${fmtDay(dateRef.date)}` : ""}`,
      };
    }
  }

  /* ---------------- 14. create task (reminder) ---------------- */
  {
    const m = low.match(/\b(remind me to|remind me about|remember to|remember that i need to|add a task|create a task|new task|add task|task:|add a reminder)\b/);
    if (m) {
      cbs?.onThinking?.();
      const dateRef = parseDateRef(low, now);
      const timeRef = parseTimeRef(low);
      const consumed = [dateRef?.span, timeRef?.span].filter(Boolean) as NonNullable<typeof dateRef>["span"][];
      let title = extractTitle(s, consumed, []);
      title = title
        .replace(/^(to|that|this|about|a|an)\s+/i, "")
        .replace(/\b(to my tasks|on my list|for me|please)\s*$/i, "")
        .trim();
      if (!title) return { provider: "local", toolCalls, response: "What should I remind you about?" };

      let dueAt: string | null = null;
      if (dateRef) {
        const base = dateRef.date;
        const hour = timeRef?.hour ?? 17;
        const minute = timeRef?.minute ?? 0;
        dueAt = atTime(base, hour, minute).toISOString();
      } else if (/\b(today|tonight|this evening)\b/.test(low)) {
        dueAt = atTime(now, timeRef?.hour ?? 20, timeRef?.minute ?? 0).toISOString();
      }
      const res = await run("createTask", { title: cap(title), dueAt, tags: [] });
      return { provider: "local", toolCalls, response: `${res.text}${dueAt ? ` I'll keep it front of mind.` : " Added to your task list."}` };
    }
  }

  /* ---------------- 15. what's today / upcoming / tasks ---------------- */
  if (/what do i have (today|on|this)|today'?s (schedule|plan|day)|what'?s (on|in) (my )?(today|calendar)|my (day|schedule) (looks?|today)|what'?s (up )?today|what do we have/.test(low)) {
    cbs?.onThinking?.();
    const res = await run("getTodaySchedule");
    const data = res.data as { events: { title: string; start: string }[]; dueToday: { title: string }[] };
    const lines: string[] = [];
    if (data?.events?.length) {
      lines.push(...data.events.map((e) => `${fmtTime(e.start)} · ${e.title}`));
    } else {
      lines.push("Nothing on the calendar today.");
    }
    if (data?.dueToday?.length) {
      lines.push(`Tasks due today: ${data.dueToday.map((t) => `“${t.title}”`).join(", ")}`);
    }
    return { provider: "local", toolCalls, response: lines.join("\n") };
  }

  if (/\b(upcoming|what'?s next|coming up|this week|my week|schedule for|what do i have (coming|next)|next few days)\b/.test(low)) {
    cbs?.onThinking?.();
    const res = await run("getUpcomingEvents", { days: 7 });
    const events = res.data as { title: string; start: string }[];
    if (!events?.length) return { provider: "local", toolCalls, response: "Nothing scheduled in the next 7 days. Your calendar's wide open." };
    const lines = events.map((e) => `${fmtDay(e.start)} ${fmtTime(e.start)} · ${e.title}`);
    return { provider: "local", toolCalls, response: lines.join("\n") };
  }

  if (/\b(what should i (focus|work) on|what'?s (important|urgent|next)|focus on right now|my priorities|prioritize|top (task|priority))\b/.test(low)) {
    cbs?.onThinking?.();
    const res = await run("getFocusRecommendation");
    return { provider: "local", toolCalls, response: res.text };
  }

  if (/\b(what tasks|my tasks|list (my |all |open )?tasks|show (me )?tasks|tasks due|what'?s (due|left|pending|outstanding)|due (today|soon|this week)|open tasks|task list)\b/.test(low)) {
    cbs?.onThinking?.();
    const res = await run("getTasks", { limit: 12 });
    const tasks = res.data as { title: string; status: string; priority: string; dueAt: string | null }[];
    if (!tasks?.length) return { provider: "local", toolCalls, response: res.text };
    const lines = tasks
      .filter((t) => t.status !== "done")
      .slice(0, 8)
      .map((t) => `• ${t.title}${t.dueAt ? ` (${fmtDay(t.dueAt)})` : ""}`);
    return { provider: "local", toolCalls, response: `Here's what's open:\n${lines.join("\n")}` };
  }

  /* ---------------- 16. insights ---------------- */
  if (/\b(insights?|suggestions?|recommendations?|what should i (do|improve)|proactive)\b/.test(low)) {
    return {
      provider: "local",
      toolCalls,
      response:
        `Here's what I'm watching:\n` +
        `• “What should I focus on right now?” for your top priority\n` +
        `• “Plan my day” and I'll fill free blocks with your top tasks\n` +
        `• “I have an exam next week. Make me a study plan” for spaced prep\n` +
        `Open the Insights tab for live pattern detection.`,
    };
  }

  /* ---------------- 17. generic "add X" fallback (task) ---------------- */
  {
    const m = low.match(/^\s*(please\s+)?(add|create|make|set up|put|log|add in|write)\s+(.+)$/);
    if (m) {
      cbs?.onThinking?.();
      const dateRef = parseDateRef(low, now);
      const timeRef = parseTimeRef(low);
      const consumed = [dateRef?.span, timeRef?.span].filter(Boolean) as NonNullable<typeof dateRef>["span"][];
      let title = extractTitle(s, consumed, []);
      title = title.replace(/\b(to my tasks|to my list|for me|please)\s*$/i, "").trim();
      if (!title) return { provider: "local", toolCalls, response: "What should I add?" };
      let dueAt: string | null = null;
      if (dateRef) dueAt = atTime(dateRef.date, timeRef?.hour ?? 17, timeRef?.minute ?? 0).toISOString();
      const res = await run("createTask", { title: cap(title), dueAt, tags: [] });
      return { provider: "local", toolCalls, response: res.text };
    }
  }

  /* ---------------- fallback ---------------- */
  return {
    provider: "local",
    toolCalls,
    response:
      `I can act on that once I know exactly what you want. Try one of these:\n` +
      `• “Add a task: submit documents”\n` +
      `• “Schedule a study session tomorrow at 4”\n` +
      `• “What do I have today?”\n` +
      `• “Plan my day”\n` +
      `• “Make me a study plan for next week”`,
  };
}
