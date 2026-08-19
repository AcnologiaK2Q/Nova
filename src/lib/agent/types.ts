"use client";

import type { NovaState } from "@/lib/store";
import type { ActivityKind, AiProviderId } from "@/lib/types";

export interface AgentContext {
  now: Date;
  getState(): NovaState;
  log(kind: ActivityKind, message: string, detail?: string): void;
  runTool(name: string, args: Record<string, unknown>): Promise<{ ok: boolean; text: string; data?: unknown }>;
}

export interface AgentCallbacks {
  onThinking?(): void;
  onActing?(label?: string): void;
}

export interface AgentRun {
  response: string;
  toolCalls: { name: string; summary: string }[];
  provider: AiProviderId;
}

export interface AgentProvider {
  id: AiProviderId;
  name: string;
  run(input: string, ctx: AgentContext, cbs?: AgentCallbacks): Promise<AgentRun>;
}
