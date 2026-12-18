import type { Band } from './insulin';

/** Band start hours from the care plan. Last KE band runs 20:00 until 06:00. */
export const KE_BAND_STARTS = [6, 9, 11, 14, 17, 20] as const;
export const CORRECTION_BAND_STARTS = [6, 21] as const;

export const KE_BAND_LABELS = ['6–9', '9–11', '11–14', '14–17', '17–20', 'after 20'];
export const CORRECTION_BAND_LABELS = ['6:00–21:00', '21:00–6:00'];

export const toBands = (starts: readonly number[], factors: number[]): Band[] =>
  starts.map((from, i) => ({ from, factor: factors[i] ?? NaN }));

export const hourFromTime = (hhmm: string): number => {
  const [h, m] = hhmm.split(':').map(Number);
  return (h ?? 0) + (m ?? 0) / 60;
};

export const nowAsTime = (d = new Date()): string =>
  `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
