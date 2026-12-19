import planData from '../data/plan.json';

/** [book, chapter number, chapter id] */
export type Chapter = [string, number, string];
/** [ISO date, chapters] */
export type Day = [string, Chapter[]];

const plan = planData as unknown as { days: Day[]; segs: Record<string, number> };

export const days: Day[] = plan.days;
export const DAY_COUNT = days.length;

export const label = (c: Chapter) => `${c[0]} ${c[1]}`;

/** Number of spoken segments in a chapter, precomputed so the full text is not loaded on start. */
export const segmentCount = (c: Chapter) => plan.segs[c[2]] ?? 0;

let text: Record<string, string> | null = null;
/** World English Bible text for one chapter. The 4 MB text is loaded on first use. */
export function chapterText(id: string): string {
  if (!text) text = require('../data/bible.json') as Record<string, string>;
  return text[id] ?? '';
}

const segCache: Record<string, string[]> = {};
/** Splits a chapter into segments of about 180 characters, the same way as the web prototype. */
export function segments(c: Chapter): string[] {
  return (segCache[c[2]] ??= chapterText(c[2])
    .split(/\s+/u)
    .reduce<string[]>((a, w) => {
      if (!a.length || a[a.length - 1].length + w.length > 180) a.push(w);
      else a[a.length - 1] += ' ' + w;
      return a;
    }, []));
}

/** Today's date as YYYY-MM-DD in the device's time zone. */
export function localDate(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

/** Plan index for today: first day before the plan starts, last day after it ends. */
export function todayIndex(): number {
  const d = localDate();
  if (d < days[0][0]) return 0;
  if (d > days[DAY_COUNT - 1][0]) return DAY_COUNT - 1;
  return Math.max(0, days.findIndex((x) => x[0] === d));
}

/** ISO date string for a plan day index given the user's plan start date (YYYY-MM-DD). */
export function planDayDate(startIso: string, index: number): string {
  const [y, m, d] = startIso.split('-').map(Number);
  return localDate(new Date(y, m - 1, d + index));
}

/** Plan day index (0-based) for today relative to the user's plan start date (YYYY-MM-DD). */
export function dayIndexFromStart(startIso: string, now = new Date()): number {
  const [y, m, d] = startIso.split('-').map(Number);
  const startUtc = Date.UTC(y, m - 1, d);
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.floor((todayUtc - startUtc) / 86_400_000);
  return Math.max(0, Math.min(DAY_COUNT - 1, diff));
}

/** Bible Gateway search covering the day's chapters, e.g. "Genesis 1-3" or "Jeremiah 50-Lamentations 1". */
export function gatewayUrl(chs: Chapter[]): string {
  const first = chs[0];
  const last = chs[chs.length - 1];
  const query = first[0] === last[0] ? `${label(first)}-${last[1]}` : `${label(first)}-${label(last)}`;
  return 'https://www.biblegateway.com/passage/?version=NKJV&search=' + encodeURIComponent(query);
}

export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${d} ${months[m - 1]} ${y}`;
}

// ---------------------------------------------------------------------------
// Read-along and listening helpers

export type Verse = { n: number; text: string; firstSeg: number; lastSeg: number };

const verseCache: Record<string, Verse[]> = {};
/**
 * The chapter's verses, each with the range of spoken segments it falls in, so the
 * verse being read aloud can be highlighted. Mirrors how `segments` splits words.
 */
export function verses(c: Chapter): Verse[] {
  const cached = verseCache[c[2]];
  if (cached) return cached;
  const text = chapterText(c[2]);
  // Word index at which each segment starts, built exactly as `segments` builds them.
  const words = text.split(/\s+/u);
  const segStart: number[] = [];
  let len = -1;
  words.forEach((w, i) => {
    if (len < 0 || len + w.length > 180) {
      segStart.push(i);
      len = w.length;
    } else len += 1 + w.length;
  });
  const segOf = (wordIndex: number) => {
    let lo = 0;
    let hi = segStart.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (segStart[mid] <= wordIndex) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  };
  const out: Verse[] = [];
  let w = 0;
  text.split('\n').forEach((line, i) => {
    const count = line.trim() ? line.trim().split(/\s+/u).length : 0;
    // Line 0 is the book name and line 1 "Chapter N."; verse n is on line n + 1.
    if (i >= 2 && count) out.push({ n: i - 1, text: line.trim(), firstSeg: segOf(w), lastSeg: segOf(w + count - 1) });
    w += count;
  });
  return (verseCache[c[2]] = out);
}

/** Rough listening time in seconds at normal speed, from the precomputed segment count. */
export const listenSeconds = (c: Chapter, speed = 1) => (segmentCount(c) * 172) / (14 * speed);

export function minutes(seconds: number): string {
  const m = Math.max(1, Math.round(seconds / 60));
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m} min`;
}

export function clock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
