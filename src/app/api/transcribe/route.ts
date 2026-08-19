import { NextRequest } from "next/server";

export const runtime = "nodejs";

/**
 * Speech-to-text for browsers without Web Speech (Firefox / Zen, Safari).
 * The client records audio with MediaRecorder and POSTs it here; this route
 * forwards it to an OpenAI-compatible `/audio/transcriptions` endpoint
 * (OpenAI, Groq, Together, DeepInfra, ...).
 */
export async function POST(req: NextRequest) {
  try {
    let form: FormData;
    try {
      form = await req.formData();
    } catch {
      return Response.json({ error: "No audio received. Try recording again." }, { status: 400 });
    }
    const audio = form.get("audio");
    const rawSettings = form.get("settings");

    let settings: { apiKey?: string; baseURL?: string; model?: string } = {};
    if (typeof rawSettings === "string" && rawSettings) {
      try {
        settings = JSON.parse(rawSettings);
      } catch {
        /* ignore malformed settings */
      }
    }

    const apiKey = (settings.apiKey || process.env.OPENAI_API_KEY || process.env.STT_API_KEY || "").trim();
    if (!apiKey) {
      return Response.json(
        { error: "No speech-to-text key configured. Add one in Settings > Speech-to-text, or set OPENAI_API_KEY." },
        { status: 400 },
      );
    }

    const baseURL = (settings.baseURL || "https://api.openai.com/v1").replace(/\/+$/, "");
    const model = (settings.model || "whisper-1").trim();

    if (!(audio instanceof Blob) || audio.size === 0) {
      return Response.json({ error: "No audio received. Try recording again." }, { status: 400 });
    }

    const body = new FormData();
    body.append("file", audio, "audio.webm");
    body.append("model", model);
    body.append("language", "en");

    const res = await fetch(`${baseURL}/audio/transcriptions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body,
    });

    const data = (await res.json().catch(() => ({}))) as { text?: string; error?: { message?: string } };
    if (!res.ok) {
      return Response.json(
        { error: data.error?.message ?? `Transcription failed (${res.status}).` },
        { status: res.status },
      );
    }

    const text = (data.text ?? "").trim();
    if (!text) {
      return Response.json({ error: "No speech was heard. Try again and speak a little louder." }, { status: 422 });
    }
    return Response.json({ text });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : "Transcription failed." },
      { status: 500 },
    );
  }
}
