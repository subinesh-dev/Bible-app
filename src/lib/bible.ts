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
