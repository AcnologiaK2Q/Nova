"use client";

import { useNova } from "@/lib/store";
import { getTool } from "@/lib/tools";
import type { ActivityKind, AiProviderId } from "@/lib/types";
import type { AgentCallbacks, AgentContext, AgentRun } from "./types";
import { runLocal } from "./local";

const STEP_DELAY_MS = 420;
const THINK_DELAY_MS = 480;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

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

async function executeTool(
  name: string,
  args: Record<string, unknown>,
  cbs?: AgentCallbacks,
): Promise<{ ok: boolean; text: string; data?: unknown }> {
  const def = getTool(name);
  if (!def) return { ok: false, text: `Unknown tool “${name}”.` };
  const ctx: AgentContext = {
    now: new Date(),
    getState: () => useNova.getState(),
    log: (kind: ActivityKind, message: string, detail?: string) =>
      useNova.getState().pushActivity(kind, message, detail),
    runTool: async () => ({ ok: false, text: "nested tool call" }),
  };
  const start = Date.now();
  cbs?.onActing?.(ACTION_LABELS[name]);
  const res = def.run(ctx, args);
  const elapsed = Date.now() - start;
  if (elapsed < STEP_DELAY_MS) await sleep(STEP_DELAY_MS - elapsed);
  return res;
}

export async function runNova(
  input: string,
  opts: { callbacks?: AgentCallbacks } = {},
): Promise<AgentRun> {
  const cbs = opts.callbacks;
  const startedAt = Date.now();
  cbs?.onThinking?.();
  await sleep(THINK_DELAY_MS);

  const providerId = useNova.getState().settings.ai.provider;

  const ctx: AgentContext = {
    now: new Date(),
    getState: () => useNova.getState(),
    log: (kind: ActivityKind, message: string, detail?: string) =>
      useNova.getState().pushActivity(kind, message, detail),
    runTool: (name, args) => executeTool(name, args, cbs),
  };

  let run: AgentRun;
  if (providerId === "local") {
    run = await runLocal(input, ctx, cbs);
  } else {
    run = await runRemote(input, ctx, cbs, providerId);
  }

  useNova.getState().addSession({
    input,
    output: run.response,
    toolCalls: run.toolCalls,
    durationMs: Date.now() - startedAt,
  });

  return run;
}

async function runRemote(
  input: string,
  ctx: AgentContext,
  cbs: AgentCallbacks | undefined,
  providerId: AiProviderId,
): Promise<AgentRun> {
  const settings = useNova.getState().settings.ai;
  try {
    const res = await fetch("/api/agent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        input,
        settings: {
          provider: providerId,
          model: settings.model,
          apiKey: settings.apiKey,
          baseURL: settings.baseURL,
        },
      }),
    });
    if (!res.ok) throw new Error(`Agent API ${res.status}`);
    const data = (await res.json()) as {
      text?: string;
      toolCalls?: { name: string; args: Record<string, unknown> }[];
      error?: string;
    };
    if (data.error) throw new Error(data.error);

    const executed: { name: string; summary: string }[] = [];
    for (const call of data.toolCalls ?? []) {
      const r = await ctx.runTool(call.name, call.args ?? {});
      executed.push({ name: call.name, summary: r.text });
    }
    const response =
      data.text?.trim() || executed.map((e) => e.summary).filter(Boolean).join("\n") || "Done.";
    return { provider: providerId, toolCalls: executed, response };
  } catch (err) {
    // graceful fallback so the app always answers
    const fallback = await runLocal(input, ctx, cbs);
    return {
      ...fallback,
      response: `(Remote model unavailable. ${err instanceof Error ? err.message : "error"}. Using local reasoning.)\n\n${fallback.response}`,
    };
  }
}
