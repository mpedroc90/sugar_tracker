import { t } from '@/i18n';

export interface FactorRow {
  time_start: string;
  time_end: string;
  factor: number | '';
}

const toMinutes = (hhmm: string): number => {
  const [h, m] = hhmm.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

/** Half-open minute intervals within one day. A window past midnight splits in two. */
const intervals = (start: string, end: string): [number, number][] => {
  const s = toMinutes(start);
  const e = toMinutes(end);
  return s < e
    ? [[s, e]]
    : (
        [
          [s, 1440],
          [0, e],
        ] as [number, number][]
      ).filter(([a, b]) => b > a);
};

/** 'HH:MM:SS' (Postgres) -> 'HH:MM' (time input). */
export const trimTime = (t: string): string => t.slice(0, 5);

/** Returns an error message, or null when the rows are a valid schedule. */
export function validateWindows(rows: FactorRow[]): string | null {
  for (const [i, r] of rows.entries()) {
    const n = i + 1;
    if (!r.time_start || !r.time_end) return t('errors.rowTimes', { n });
    if (r.time_start === r.time_end) return t('errors.rowDiffer', { n });
    if (r.factor === '' || !(Number(r.factor) > 0)) return t('errors.rowFactor', { n });
  }
  const all = rows.map((r) => intervals(r.time_start, r.time_end));
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const clash = all[i]!.some(([a, b]) => all[j]!.some(([c, d]) => a < d && c < b));
      if (clash) return t('errors.rowsOverlap', { a: i + 1, b: j + 1 });
    }
  }
  return null;
}

/**
 * Factor of the window containing `hhmm`, or null when no window covers it.
 * Windows are half-open [start, end) and may cross midnight.
 */
export function factorForTime(
  rows: { time_start: string; time_end: string; factor: number }[],
  hhmm: string,
): number | null {
  const t = toMinutes(hhmm);
  for (const r of rows) {
    if (intervals(r.time_start, r.time_end).some(([a, b]) => t >= a && t < b)) {
      return Number(r.factor);
    }
  }
  return null;
}
