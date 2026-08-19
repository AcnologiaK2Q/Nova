import { addDays, startOfWeek } from "date-fns";
import { atTime } from "@/lib/date";

export interface Span {
  match: string;
  index: number;
  length: number;
}

export interface DateRef {
  date: Date;
  span: Span;
}

export interface TimeRef {
  hour: number;
  minute: number;
  span: Span;
}

export interface DurationRef {
  minutes: number;
  span: Span;
}

export interface CountRef {
  count: number;
  span: Span;
}

const MONTHS: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
  jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};

const WEEKDAYS: Record<string, number> = {
  sunday: 0, monday: 1, tuesday: 2, wednesday: 3,
  thursday: 4, friday: 5, saturday: 6,
};

const NUMBER_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6,
  seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  a: 1, an: 1,
};

function addSpan(list: Span[], match: string, index: number) {
  list.push({ match, index, length: match.length });
}

/** next occurrence of weekday, inclusive of `from` */
function nextWeekday(weekday: number, from: Date): Date {
  const d = startOfWeek(from, { weekStartsOn: 1 }); // Monday
  const target = new Date(d);
  target.setDate(d.getDate() + ((weekday + 7 - 1) % 7)); // Monday based offset
  if (target.getTime() < from.getTime()) target.setDate(target.getDate() + 7);
  return atTime(target, 0);
}

function parseFullDate(m: string, now: Date): Date | null {
  // "2026-08-20" or "June 15" or "june 15th" or "the 15th"
  const iso = m.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (iso) {
    return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]), 12);
  }
  const monthDay = m.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})(?:st|nd|rd|th)?\b/i);
  if (monthDay) {
    const month = MONTHS[monthDay[1].toLowerCase().slice(0, 3)];
    const day = Number(monthDay[2]);
    let d = new Date(now.getFullYear(), month, day, 12);
    if (d.getTime() < atTime(now, 0).getTime()) d = new Date(now.getFullYear() + 1, month, day, 12);
    return d;
  }
  const nth = m.match(/\bthe\s+(\d{1,2})(?:st|nd|rd|th)\b/i);
  if (nth) {
    let d = new Date(now.getFullYear(), now.getMonth(), Number(nth[1]), 12);
    if (d.getTime() < atTime(now, 0).getTime()) d = new Date(now.getFullYear(), now.getMonth() + 1, Number(nth[1]), 12);
    return d;
  }
  return null;
}

/**
 * Find the first date expression in `input`. Returns the parsed date + span.
 */
export function parseDateRef(input: string, now: Date): DateRef | null {
  const tryFind = (re: RegExp, fn: (m: string) => Date | null) => {
    const m = input.match(re);
    if (m && m.index !== undefined) {
      const d = fn(m[0]);
      if (d) return { match: m[0], index: m.index, length: m[0].length };
    }
    return null;
  };

  const rules: Array<{ re: RegExp; fn: (m: string) => Date | null }> = [
    {
      re: /\b(\d{4})-(\d{1,2})-(\d{1,2})\b/,
      fn: (m) => parseFullDate(m, now),
    },
    {
      re: /\b(the day after tomorrow|day after tomorrow)\b/i,
      fn: () => atTime(addDays(now, 2), 0),
    },
    {
      re: /\b(in\s+\d+\s+days?)\b/i,
      fn: (m) => atTime(addDays(now, Number(m.match(/\d+/)?.[0])), 0),
    },
    {
      re: /\b(next (?:mon|tue|wed|thu|fri|sat|sun)[a-z]*|next (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday))\b/i,
      fn: (m) => {
        const name = m.toLowerCase().replace(/^next\s+/, "");
        const wd = WEEKDAYS[name];
        const nextMonday = addDays(startOfWeek(now, { weekStartsOn: 1 }), 7);
        return atTime(nextWeekday(wd, nextMonday), 0);
      },
    },
    {
      re: /\b((?:this|coming|on)?\s*(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*|(?:this|coming)\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday))\b/i,
      fn: (m) => {
        const name = m.toLowerCase().replace(/^(this|coming|on)\s+/, "").trim();
        const wd = WEEKDAYS[name];
        if (wd === undefined) return null;
        return atTime(nextWeekday(wd, now), 0);
      },
    },
    {
      re: /\b(this weekend)\b/i,
      fn: () => {
        // upcoming Saturday (or today if it's the weekend)
        const sat = nextWeekday(6, now);
        const isWeekend = now.getDay() === 0 || now.getDay() === 6;
        return isWeekend ? atTime(now, 0) : atTime(sat, 0);
      },
    },
    {
      re: /\b(next week)\b/i,
      fn: () => {
        // anchor: Friday of next week, 9am
        const nextMonday = addDays(startOfWeek(now, { weekStartsOn: 1 }), 7);
        return atTime(nextWeekday(5, nextMonday), 9);
      },
    },
    {
      re: /\b(tomorrow)\b/i,
      fn: () => atTime(addDays(now, 1), 0),
    },
    {
      re: /\b(tonight|this evening)\b/i,
      fn: () => atTime(now, 19),
    },
    {
      re: /\b(today|this afternoon|this morning)\b/i,
      fn: () => atTime(now, 0),
    },
    {
      re: /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?\b/i,
      fn: (m) => parseFullDate(m, now),
    },
    {
      re: /\bthe\s+\d{1,2}(?:st|nd|rd|th)\b/i,
      fn: (m) => parseFullDate(m, now),
    },
  ];

  for (const r of rules) {
    const hit = tryFind(r.re, r.fn);
    if (hit) {
      const d = r.fn(hit.match);
      if (d) return { date: d, span: hit };
    }
  }
  return null;
}

/**
 * Find a time-of-day expression. Returns hour/minute + span (0..23:59).
 */
export function parseTimeRef(input: string): TimeRef | null {
  const m =
    input.match(/\b(?:at\s+)?(\d{1,2}):(\d{2})\s*(a\.?m\.?|p\.?m\.?|am|pm)?\b/i) ||
    input.match(/\b(?:at\s+)?(\d{1,2})\s*(a\.?m\.?|p\.?m\.?|am|pm)\b/i);
  if (m && m.index !== undefined) {
    let hour = Number(m[1]);
    const minute = m[2] && /^\d{2}$/.test(m[2]) ? Number(m[2]) : 0;
    const meridiem = (m[3] ?? "").toLowerCase();
    if (meridiem.includes("pm") && hour < 12) hour += 12;
    if (meridiem.includes("am") && hour === 12) hour = 0;
    if (hour > 23) return null;
    return { hour, minute, span: { match: m[0], index: m.index, length: m[0].length } };
  }

  // bare "at 4" / "at 4:30" (requires "at"/"by" prefix so counts like "4 tasks" don't match)
  const bare = input.match(/\b(?:at|by|around|~)\s+(\d{1,2})(?::(\d{2}))?\b/i);
  if (bare && bare.index !== undefined) {
    let hour = Number(bare[1]);
    const minute = bare[2] ? Number(bare[2]) : 0;
    if (hour < 12) {
      // ambiguous "at 4" → assume PM unless morning/AM is mentioned
      if (!/\b(morning|\bam\b)/i.test(input)) hour += 12;
    }
    if (hour > 23) return null;
    return { hour, minute, span: { match: bare[0], index: bare.index, length: bare[0].length } };
  }

  const noon = input.match(/\b(at\s+)?noon\b/i);
  if (noon && noon.index !== undefined) {
    return { hour: 12, minute: 0, span: { match: noon[0], index: noon.index, length: noon[0].length } };
  }
  const midnight = input.match(/\b(at\s+)?midnight\b/i);
  if (midnight && midnight.index !== undefined) {
    return { hour: 0, minute: 0, span: { match: midnight[0], index: midnight.index, length: midnight[0].length } };
  }

  // period hints with no clock time: morning/afternoon/evening
  const period =
    input.match(/\b(in\s+)?(the\s+)?(morning|afternoon|evening)\b/i);
  if (period && period.index !== undefined && /\b(schedule|scheduled|slot|block|start|session|move|reschedule|study|event)\b/i.test(input)) {
    const map: Record<string, number> = { morning: 9, afternoon: 14, evening: 19 };
    const h = map[period[3].toLowerCase()];
    return { hour: h, minute: 0, span: { match: period[0], index: period.index, length: period[0].length } };
  }
  return null;
}

/**
 * Find a duration ("two hours", "90 minutes", "an hour and a half").
 */
export function parseDurationRef(input: string): DurationRef | null {
  const patterns: Array<{ re: RegExp; fn: (m: RegExpMatchArray) => number }> = [
    {
      re: /\b(an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+(?:free\s+|spare\s+|solid\s+|full\s+|good\s+)?hours?\b|\b(an?|one|two|three|four|five|six|seven|eight|nine|ten)\s+hrs?\b|\b(\d+(?:\.\d+)?)\s+(?:free\s+|spare\s+|solid\s+|full\s+|good\s+)?hours?\b|\b(\d+)\s+hrs?\b/i,
      fn: (m) => {
        const raw = m[0].toLowerCase();
        const num = raw.match(/(\d+(?:\.\d+)?)/)?.[0];
        const word = raw.match(/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|an?)\b/)?.[1];
        const n = num ? Number(num) : word ? NUMBER_WORDS[word] : 1;
        return Math.round(n * 60);
      },
    },
    {
      re: /\b(an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+minutes?\b|\b(\d+)\s+minutes?\b|\b(\d+)\s+mins?\b|\b(\d+)\s*min\b/i,
      fn: (m) => {
        const num = m[0].match(/(\d+)/)?.[0];
        const word = m[0].match(/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|an?)\b/)?.[1];
        return num ? Number(num) : word ? NUMBER_WORDS[word] * 1 : 30;
      },
    },
    {
      re: /\b(half an hour|half an hr|half hour)\b/i,
      fn: () => 30,
    },
    {
      re: /\b(hour and a half|an hour and a half)\b/i,
      fn: () => 90,
    },
  ];

  for (const p of patterns) {
    const m = input.match(p.re);
    if (m && m.index !== undefined) {
      const minutes = p.fn(m);
      return { minutes, span: { match: m[0], index: m.index, length: m[0].length } };
    }
  }
  return null;
}

/**
 * Find a count ("three study sessions", "2 tasks").
 */
export function parseCountRef(input: string): CountRef | null {
  const m = input.match(/\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(study\s+sessions?|sessions?|times?|hours?|tasks?|days?)\b/i);
  if (m && m.index !== undefined) {
    const raw = m[1].toLowerCase();
    const count = /^\d+$/.test(raw) ? Number(raw) : NUMBER_WORDS[raw] ?? 1;
    return { count, span: { match: m[0], index: m.index, length: m[0].length } };
  }
  return null;
}

const FILLER_WORDS = new Set([
  "please", "kindly", "can", "could", "would", "you", "i", "we", "us", "me", "my", "the", "a", "an",
  "add", "create", "schedule", "make", "set", "up", "book", "write", "put", "get", "do", "plan",
  "remind", "remember", "note", "down", "about", "for", "to", "of", "with", "in", "on", "at", "by",
  "until", "before", "after", "from", "and", "or", "then", "this", "that", "these", "those", "new",
  "called", "named", "titled", "just", "some", "my", "due", "need", "want", "have", "has", "is", "are",
  "should", "would", "could", "will", "today", "tomorrow", "later", "soon", "asap",
]);

function maskSpans(input: string, spans: Span[]): string {
  let out = input;
  for (const s of [...spans].sort((a, b) => b.index - a.index)) {
    out = out.slice(0, s.index) + " ".repeat(s.length) + out.slice(s.index + s.length);
  }
  return out;
}

/**
 * Extract a title by removing consumed entity spans + scaffolding filler.
 */
export function extractTitle(
  input: string,
  consumed: Span[] = [],
  keepWords: string[] = ["session", "task", "event", "note", "project", "study"],
): string {
  let masked = maskSpans(input, consumed);

  // explicit "task: X" / "event: X" / "called X" take precedence
  const labeled = masked.match(/\b(?:called|named|titled|task|event|note|project)\s*[:.]?\s*([A-Za-z0-9][A-Za-z0-9 .'’\-]+)$/i);
  if (labeled && /\b(called|named|titled)\b/i.test(masked)) {
    return cleanTitle(labeled[1]);
  }

  // remove leading command scaffolding
  masked = masked.replace(
    /^(please\s+)?(can you|could you|would you|i need to|i want to|let'?s|remind me to|remember to|make sure|add me|add a task|add an event|add an?|create a new|create an?|create a|create|schedule a new|schedule an?|schedule|set up|set|book|write down|jot down|note down|make me|make a|make an?|make|add|put|do)\s+/i,
    "",
  );

  // remove trailing scaffolding
  masked = masked.replace(/\s+(to my tasks?|to my calendar|for me|for tomorrow|please)$/i, "");

  const words = masked.split(/\s+/).filter(Boolean);
  const kept = words.filter((w) => {
    const clean = w.replace(/[.,:;!?]$/, "");
    if (FILLER_WORDS.has(clean.toLowerCase()) && !keepWords.includes(clean.toLowerCase())) return false;
    return true;
  });
  return cleanTitle(kept.join(" "));
}

function cleanTitle(s: string): string {
  return s
    .replace(/\s+/g, " ")
    .replace(/\s+([.,:;!?])/g, "$1")
    .replace(/^[\s.,:;!?]+|[\s.,:;!?]+$/g, "")
    .replace(/\b(please|thank you|thanks)\b/gi, "")
    .trim();
}

/** remove surrounding quotes */
export function unquote(s: string): string {
  return s.replace(/^["'“”]+|["'“”]+$/g, "").trim();
}
