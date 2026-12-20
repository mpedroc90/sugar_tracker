import { LOW_GLUCOSE_MMOL, calculateDose, type DoseResult } from './insulin';

/** Random source in [0, 1). Injectable so tests can be deterministic. */
export type Rng = () => number;

export interface Reading {
  time: string;
  value: number;
}

/** Factors in effect at the time of the exercise. */
export interface RoundFactors {
  keFactor: number;
  correctionFactor: number;
  target: number;
  maxCorrection: number | null;
  step: number;
}

export interface Round {
  /** Time of the meal, HH:MM. */
  time: string;
  ke: number;
  /** Earlier readings, oldest first. Always at least three. */
  history: Reading[];
  /** Current blood sugar, mmol/L. */
  glucose: number;
  factors: RoundFactors;
}

export interface Solution {
  /** Liver is releasing sugar after a low: the correction must be skipped. */
  rebound: boolean;
  /** Expected dose. */
  dose: DoseResult;
  /** What the dose would be if the correction were wrongly applied. */
  withCorrection: DoseResult;
}

const MIN_HISTORY = 3;
const MAX_HISTORY = 4;

const r1 = (n: number) => Math.round(n * 10) / 10;
const int = (rng: Rng, min: number, max: number) => min + Math.floor(rng() * (max - min + 1));
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export const formatTime = (minutes: number): string => {
  const m = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

/**
 * After a low the liver releases stored sugar, so glucose climbs on its own.
 * Correcting that rise would overshoot into another low: carbs only.
 */
export function isRebound(history: Reading[], glucose: number): boolean {
  return glucose >= LOW_GLUCOSE_MMOL && history.some((h) => h.value < LOW_GLUCOSE_MMOL);
}

export function solve(round: Round): Solution {
  const { ke, glucose, factors } = round;
  const rebound = isRebound(round.history, glucose);
  const input = { ke, glucose, ...factors };
  return {
    rebound,
    dose: calculateDose({ ...input, applyCorrection: !rebound }),
    withCorrection: calculateDose({ ...input, applyCorrection: true }),
  };
}

/** Readings that fall to a low, then climb back up. Returns oldest first, plus the current value. */
function reboundValues(rng: Rng, n: number): { values: number[]; current: number } {
  const lowAt = int(rng, 0, n - 1);
  const values = new Array<number>(n);
  values[lowAt] = r1(2.4 + rng() * 1.4);
  for (let i = lowAt - 1; i >= 0; i--) values[i] = r1(values[i + 1]! + 0.8 + rng() * 2.5);
  for (let i = lowAt + 1; i < n; i++) values[i] = r1(values[i - 1]! + 1 + rng() * 2.5);
  const current = r1(values[n - 1]! + 1 + rng() * 3);
  return { values: values.map((v) => Math.min(v, 20)), current: Math.min(current, 22) };
}

/** A wandering series that never dips under the low threshold. */
function steadyValues(rng: Rng, n: number): { values: number[]; current: number } {
  const step = (from: number) => r1(clamp(from + (rng() - 0.5) * 6, 4.2, 20));
  const values: number[] = [r1(4.5 + rng() * 9)];
  for (let i = 1; i < n; i++) values.push(step(values[i - 1]!));
  return { values, current: step(values[n - 1]!) };
}

/**
 * Builds one exercise. `factorsAt` returns the factors for a time of day, or null when the
 * schedule has a gap there. Returns null when no time of day has factors.
 */
export function generateRound(
  factorsAt: (hhmm: string) => RoundFactors | null,
  rng: Rng = Math.random,
  reboundShare = 0.4,
): Round | null {
  for (let attempt = 0; attempt < 60; attempt++) {
    const minutes = int(rng, 0, 287) * 5;
    const time = formatTime(minutes);
    const factors = factorsAt(time);
    if (!factors) continue;

    const wantRebound = rng() < reboundShare;
    const n = int(rng, MIN_HISTORY, MAX_HISTORY);
    const { values, current } = wantRebound ? reboundValues(rng, n) : steadyValues(rng, n);

    // Readings 45-90 minutes apart, ending before the meal.
    const times: string[] = [];
    let t = minutes;
    for (let i = 0; i < n; i++) {
      t -= int(rng, 9, 18) * 5;
      times.unshift(formatTime(t));
    }

    const round: Round = {
      time,
      ke: int(rng, 1, 12) / 2,
      history: values.map((value, i) => ({ time: times[i]!, value })),
      glucose: current,
      factors,
    };
    // A rebound exercise is pointless if skipping the correction changes nothing.
    if (wantRebound) {
      const s = solve(round);
      if (s.dose.total === s.withCorrection.total) continue;
    }
    return round;
  }
  return null;
}

/** Parses a typed dose ("2,5" or "2.5"). Returns null when it is not a number. */
export function parseDose(text: string): number | null {
  const t = text.trim().replace(',', '.');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export const isCorrect = (answer: number, expected: number): boolean =>
  Math.abs(answer - expected) < 0.001;
