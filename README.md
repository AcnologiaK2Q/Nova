# Nova

An AI personal command center. You say or type what you want in plain English, and
your tasks, calendar, projects and notes rearrange themselves to match.

![Nova scheduling a study session from a spoken instruction: the agent finds a free window on Friday and places the event on the calendar](docs/demo.gif)

Above: one sentence goes in, and Nova reads the calendar, finds a two hour gap on
Friday, names the session, and writes the event. No forms, no date picker, no
"Solve" button. Every visible surface in the app is driven by the same store the
agent writes to, so the calendar updates the moment the tool call lands.

```bash
npm install
npm run dev        # http://localhost:3000
npm run typecheck
npm run build
```

Nothing is required to run it. No API key, no database, no account. The default
reasoning engine runs in the browser and the data lives in local storage.

---

## The idea

Most productivity apps are a pile of forms. Adding a study session means opening a
dialog, picking a date, picking a time, picking a duration, choosing a category, and
saving. The thinking is easy and the data entry is the tax.

Nova inverts that. The interface is a command bar and a microphone. The forms still
exist, because sometimes you want to edit one field, but they are the fallback rather
than the main path.

The interesting constraint was that it had to work with **zero configuration**. A
portfolio project that shows a blank screen until you paste an API key is not a demo,
it is a setup guide. So the reasoning engine, the speech recognition and the storage
all have working local defaults, and every one of them can be swapped for a hosted
service in Settings without touching a component.

## Architecture

Four layers, each one only aware of the layer below it:

| Layer | Location | Responsibility |
|---|---|---|
| Presentation | `src/app`, `src/components` | Pages, the command bar, the animated core |
| Agent | `src/lib/agent` | Turns an utterance into an ordered list of tool calls |
| Tools | `src/lib/tools` | Twenty typed operations, the only things that mutate state |
| Store | `src/lib/store.ts` | Zustand state, persisted to local storage |

The rule that keeps this honest: **components never mutate domain state directly and
the agent never touches the store directly**. Both go through the tool layer. A tool
is a name, a Zod schema, and a `run(ctx, args)` function, so the same twenty
definitions serve the local engine, the remote model, and the quick action buttons in
the UI. Adding a capability means writing one tool, not wiring three call sites.

Stack: Next.js 16 (App Router), React 19, TypeScript, Tailwind v4, Zustand, Vercel AI
SDK, Motion, transformers.js.

## Two reasoning engines behind one interface

`runNova()` looks at the configured provider and dispatches. That is the entire
difference between local and remote from the caller's point of view.

### The local engine

`src/lib/agent/local.ts` is a rule based intent router: seventeen ordered branches,
each a regular expression over the normalized utterance, each returning a response and
a list of executed tool calls. It handles greetings, focus sessions, day planning,
study plans, rescheduling, free time search, project creation with an inline task
list, notes, completion, deletion, scheduling, reminders, and several read queries.

The ordering is the design. Specific patterns are matched before general ones, so
"find me two free hours on Friday and schedule a calculus revision session" is caught
by the free time branch rather than by the generic scheduling branch underneath it,
and "add a task" never gets swallowed by the catch all "add X" fallback at the bottom.

Entity extraction lives separately in `src/lib/nlp/entities.ts`: dates (relative,
weekday, ISO, month names), times, durations, and counts. Each parser returns both the
value **and the span it matched**, which is what makes title extraction work. The
title of an event is whatever text remains once every recognised entity span has been
cut out of the sentence, so "schedule two hours of calculus revision on Friday" leaves
"calculus revision" and not "schedule two hours of calculus revision on Friday".

One bug worth recording, because it shows why the span approach matters. The duration
patterns originally required the number and the unit to be adjacent, so "two hours"
parsed and "two **free** hours" did not. The command still worked, but it fell through
to the generic scheduling branch, which booked sixty minutes instead of a hundred and
twenty and produced a title with the scheduling scaffolding still attached: "Find two
free hours calculus revision session". A failure to parse showed up as a plausible but
wrong result rather than as an error, which is the failure mode this kind of engine is
prone to. The hour patterns now accept an optional adjective between the number and
the unit.

### The remote engine

Set a provider in Settings and the same command goes to `/api/agent`, which hands the
Vercel AI SDK the same twenty tool definitions and lets the model choose. Anthropic,
OpenAI, DeepSeek, OpenRouter and Ollama are wired up. Tool calls come back to the
client and run through the identical execution path, so the store cannot tell which
engine produced them.

If the remote call fails for any reason, a bad key, a rate limit, no network, the run
falls back to the local engine and says so in the reply. The app always answers.

## Voice

Speech to text has three tiers behind one `SpeechService` interface:

1. **Web Speech API** where the browser has it (Chrome, Edge, Safari). Streaming
   interim results, no key, no upload.
2. **In browser Whisper** where it does not (Firefox, Zen). `whisper-tiny.en` runs on
   WASM through transformers.js. The model downloads once, is cached, and then works
   offline. Audio never leaves the machine.
3. **Cloud Whisper** through `/api/transcribe`, for anyone who wants better accuracy.
   Any OpenAI compatible `/audio/transcriptions` endpoint works.

Tier 2 is the reason voice input works in every browser without asking for a key. The
tradeoff is a one time model download and slower transcription, so tier 3 exists for
when that matters, and the `auto` setting picks cloud when a key is present.

Replies are spoken back through the Web Speech synthesis API. The animated core in the
middle of the dashboard is a canvas particle field wired to the agent's phase, so it
visibly shifts between listening, thinking, acting and speaking rather than showing a
spinner.

## Insights

`src/lib/insights.ts` recomputes suggestions from the current state on every render
pass rather than storing them. Six rules run today: free time tomorrow measured
against open tasks, deadline clusters inside five days, overdue items, exams with no
prep booked, evening study patterns, and stale notes. Each one carries actions, and
"Plan It" publishes a real command back into the command bar, so an insight and a
typed instruction end up on exactly the same path.

Dismissals are stored by insight id, so a suggestion you rejected stays gone while the
rule that produced it keeps running.

## Data

Everything is in local storage through Zustand's `persist` middleware: instant, private,
offline, and no account. The store is seeded with a plausible week of a student's data
so the app has something to show on first load.

The store interface is deliberately a plain set of methods rather than raw setters,
which is what would let a Postgres or Supabase adapter slot in underneath without the
tool layer noticing. That swap is not implemented.

## What is intentionally not here

- **No tests.** The local engine's branch ordering is exactly the kind of thing that
  wants a regression suite, and it does not have one yet. This is the largest gap.
- **No sync, no accounts, no multi device.** Local storage is the whole persistence story.
- **The Capabilities section is a roadmap**, not a working feature. Web browsing, file
  analysis, research and automations are described in the UI as planned, and the pages
  say so rather than pretending to work.
- **Verified in Chromium.** Firefox gets the in browser Whisper path by design but has
  not been through the same manual pass.

## Screens

| | |
|---|---|
| ![Dashboard](docs/dashboard.png) | ![Calendar](docs/calendar.png) |
| Dashboard: today's context, the AI core, live activity and insights | Calendar: week view, agent written events appear live |
| ![Tasks](docs/tasks.png) | ![Insights](docs/insights.png) |
| Tasks: filtering, sorting, projects and priorities | Insights: rules computed from the current state |

![Settings](docs/settings.png)

Settings, where the provider, the speech engine and spoken replies are swapped. The
local engine is selected by default and needs nothing.
