import { generateText, tool } from "ai";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { anthropic } from "@ai-sdk/anthropic";
import { TOOLS } from "@/lib/tools";
import type { AiProviderId } from "@/lib/types";

export const runtime = "nodejs";

const SYSTEM = `You are Nova, the core intelligence of a personal command center. You turn the user's natural-language requests into precise tool calls against their workspace (tasks, calendar, projects, notes). Follow these rules:

- Decide which tools are required, in order. Combine read tools (getTodaySchedule, findFreeTime) with write tools (createEvent, createTask) to actually get things done. For example, "find me two free hours this weekend and schedule a study session" means call findFreeTime, then createEvent at the returned slot.
- Dates: pass absolute ISO datetimes computed from "today" (${new Date().toISOString()}). Today is ${new Date().toDateString()}.
- For tasks with a due date but no time, use 17:00 local. For events with no time, default 16:00, 60 to 90 minutes long.
- Reschedule = moveEvent on the matched event id.
- Study plans = generateStudyPlan (it creates the exam event and the sessions).
- Reply with a short, warm confirmation in the second person. Use the tool results. Keep it under 3 sentences. Do not invent actions that were not requested, and never make up tool results.`;

interface Body {
  input: string;
  settings?: {
    provider?: AiProviderId;
    model?: string;
    apiKey?: string;
    baseURL?: string;
  };
}

function resolveModel(provider: AiProviderId, model: string, apiKey: string, baseURL: string) {
  switch (provider) {
    case "anthropic":
      return { model: anthropic(model || "claude-sonnet-4-5"), supportsTools: true };
    case "openai":
      return {
        model: createOpenAICompatible({ name: "openai", baseURL: baseURL || "https://api.openai.com/v1", apiKey: apiKey || process.env.OPENAI_API_KEY || "missing" })(
          model || "gpt-4o-mini",
        ),
        supportsTools: true,
      };
    case "deepseek":
      return {
        model: createOpenAICompatible({ name: "deepseek", baseURL: baseURL || "https://api.deepseek.com/v1", apiKey: apiKey || process.env.DEEPSEEK_API_KEY || "missing" })(
          model || "deepseek-chat",
        ),
        supportsTools: true,
      };
    case "openrouter":
      return {
        model: createOpenAICompatible({ name: "openrouter", baseURL: baseURL || "https://openrouter.ai/api/v1", apiKey: apiKey || process.env.OPENROUTER_API_KEY || "missing" })(
          model || "anthropic/claude-3.5-sonnet",
        ),
        supportsTools: true,
      };
    case "ollama":
      return {
        model: createOpenAICompatible({ name: "ollama", baseURL: baseURL || "http://localhost:11434/v1", apiKey: apiKey || "ollama" })(
          model || "llama3.1",
        ),
        supportsTools: true,
      };
    default:
      return null;
  }
}

export async function POST(req: Request) {
  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const provider = body.settings?.provider ?? "local";
  if (provider === "local") {
    return Response.json({ error: "Local provider has no API route" }, { status: 400 });
  }

  const resolved = resolveModel(
    provider,
    body.settings?.model ?? "",
    body.settings?.apiKey ?? "",
    body.settings?.baseURL ?? "",
  );
  if (!resolved) {
    return Response.json({ error: `Unsupported provider: ${provider}` }, { status: 400 });
  }

  const toolSet = Object.fromEntries(
    TOOLS.map((t) => [
      t.name,
      tool({ description: t.description, inputSchema: t.parameters }),
    ]),
  );

  try {
    const result = await generateText({
      model: resolved.model,
      system: SYSTEM,
      prompt: body.input,
      tools: toolSet,
      temperature: 0.2,
      maxRetries: 1,
    });

    const toolCalls = ((result.toolCalls ?? []) as Array<{ toolName: string; input?: unknown }>).map(
      (c) => ({
        name: c.toolName,
        args: (c.input && typeof c.input === "object" ? c.input : {}) as Record<string, unknown>,
      }),
    );

    return Response.json({ text: result.text, toolCalls });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : "Provider request failed" },
      { status: 502 },
    );
  }
}
