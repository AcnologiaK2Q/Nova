"use client";

/**
 * Keyless speech-to-text: runs Whisper entirely in the browser via
 * transformers.js (WASM). The model downloads once on first use and is
 * cached, then works offline. Audio never leaves the device.
 * Lazily imported so the main bundle stays small.
 */

type Transcriber = { transcribe(audio: Float32Array): Promise<string> };

let transcriberPromise: Promise<Transcriber> | null = null;

function getTranscriber(): Promise<Transcriber> {
  if (!transcriberPromise) {
    transcriberPromise = (async () => {
      const { pipeline } = await import("@huggingface/transformers");
      const asr = await pipeline("automatic-speech-recognition", "onnx-community/whisper-tiny.en");
      return {
        async transcribe(audio: Float32Array) {
          // Note: no `task`/`language` options, the .en model is English only
          // and transformers.js throws if they are passed.
          const out = (await asr(audio)) as { text?: string };
          return (out.text ?? "").trim();
        },
      };
    })();
  }
  return transcriberPromise;
}

/** Decode a webm/opus blob into mono 16 kHz PCM (what Whisper expects). */
async function decodeToMono16k(blob: Blob): Promise<Float32Array> {
  const buf = await blob.arrayBuffer();
  const ctx = new AudioContext({ sampleRate: 16000 });
  try {
    const decoded = await ctx.decodeAudioData(buf);
    return decoded.getChannelData(0);
  } finally {
    await ctx.close();
  }
}

export async function localTranscribe(blob: Blob, onStatus?: (s: string) => void): Promise<string> {
  onStatus?.("Decoding audio…");
  const audio = await decodeToMono16k(blob);

  onStatus?.("Loading speech model (one-time)…");
  const t = await getTranscriber();

  onStatus?.("Transcribing…");
  const text = await t.transcribe(audio);
  if (!text) throw new Error("No speech was heard. Try again and speak a little louder.");
  return text;
}
