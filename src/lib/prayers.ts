import { chapterText } from './bible';

export type Prayer = { title: string; ref: string; id: string; from: number; to: number };

/** Prayers taken word for word from the offline World English Bible (public domain). */
export const PRAYERS: Prayer[] = [
  { title: 'The Lord’s Prayer', ref: 'Matthew 6:9–13', id: 'MAT6', from: 9, to: 13 },
  { title: 'The Lord Is My Shepherd', ref: 'Psalm 23', id: 'PSA23', from: 1, to: 6 },
  { title: 'A Clean Heart', ref: 'Psalm 51:10–12', id: 'PSA51', from: 10, to: 12 },
  { title: 'My Help Comes From the LORD', ref: 'Psalm 121', id: 'PSA121', from: 1, to: 8 },
  { title: 'The Priestly Blessing', ref: 'Numbers 6:24–26', id: 'NUM6', from: 24, to: 26 },
  { title: 'Prayer for Inner Strength', ref: 'Ephesians 3:14–21', id: 'EPH3', from: 14, to: 21 },
  { title: 'Peace Beyond Understanding', ref: 'Philippians 4:6–7', id: 'PHP4', from: 6, to: 7 },
  { title: 'Words of My Mouth', ref: 'Psalm 19:14', id: 'PSA19', from: 14, to: 14 },
];

/**
 * Verses `from`–`to` of a chapter. Each chapter's text starts with two heading lines
 * ("Book." and "Chapter N."), then one line per verse.
 */
export function prayerText(p: Prayer): string {
  const lines = chapterText(p.id)
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  return lines
    .slice(p.from + 1, p.to + 2)
    .join(' ')
    .replace(/^(A Psalm by David\.|A Song of Ascents\.|For the Chief Musician\.[^.]*\.)\s*/, '')
    .replace(/^Pray like this:\s*/, '')
    .replace(/^[“‘"']+/, '')
    .replace(/[”’"']+(?=[.!?]?\s*$)/, '');
}

/** Splits a prayer into sentence-sized pieces for speaking and highlighting. */
export function prayerSentences(text: string): string[] {
  return (text.match(/[^.!?;]+[.!?;]+["”’']*\s*|[^.!?;]+$/g) ?? [text]).map((s) => s.trim()).filter(Boolean);
}
