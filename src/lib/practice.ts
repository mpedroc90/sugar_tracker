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
  /** Current blood sugar is under 3.9: treat the low first, no insulin at all. */
  tooLow: boolean;
  /** Liver is releasing sugar after a low: the correction must be skipped. */
  rebound: boolean;
  /** Expected dose. */
  dose: DoseResult;
  /** What the dose would be if the correction were wrongly applied. */
  withCorrection: DoseResult;
}

/** Lowest blood sugar the exercises use, mmol/L. */
export const MIN_GLUCOSE = 2.5;

/** No correction for this long after a low reading. */
export const REBOUND_WINDOW_MIN = 120;

const MIN_HISTORY = 3;
const MAX_HISTORY = 4;

const r1 = (n: number) => Math.round(n * 10) / 10;
const int = (rng: Rng, min: number, max: number) => min + Math.floor(rng() * (max - min + 1));
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export const formatTime = (minutes: number): string => {
  const m = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

const toMinutes = (hhmm: string): number => {
  const [h, m] = hhmm.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

/** Minutes from `from` to `to` (HH:MM), going forward across midnight when needed. */
export const minutesBetween = (from: string, to: string): number =>
  (((toMinutes(to) - toMinutes(from)) % 1440) + 1440) % 1440;

/** Lowest reading under 3.9 mmol/L taken within the window before the meal, if any. */
export function recentLow(history: Reading[], mealTime: string): Reading | null {
  let low: Reading | null = null;
  for (const h of history) {
    if (h.value >= LOW_GLUCOSE_MMOL) continue;
    if (minutesBetween(h.time, mealTime) > REBOUND_WINDOW_MIN) continue;
    if (!low || h.value < low.value) low = h;
  }
  return low;
}

/** Any reading under 3.9 mmol/L, however long ago. */
export const lowestLow = (history: Reading[]): Reading | null =>
  history.reduce<Reading | null>(
    (lo, h) => (h.value < LOW_GLUCOSE_MMOL && (!lo || h.value < lo.value) ? h : lo),
    null,
  );

/**
 * After a low the liver releases stored sugar, so glucose climbs on its own.
 * Within 2 hours of a low reading, do not correct: carbs only. Older lows no longer count.
 * A glucose still under 3.9 is a plain low, not a rebound.
 */
export function isRebound(history: Reading[], glucose: number, mealTime: string): boolean {
  return glucose >= LOW_GLUCOSE_MMOL && recentLow(history, mealTime) !== null;
}

export function solve(round: Round): Solution {
  const { ke, glucose, factors } = round;
  const rebound = isRebound(round.history, glucose, round.time);
  const tooLow = glucose < LOW_GLUCOSE_MMOL;
  const input = { ke, glucose, ...factors };
  const withCorrection = calculateDose({ ...input, applyCorrection: true });
  const dose = calculateDose({ ...input, applyCorrection: !rebound });
  return {
    tooLow,
    rebound,
    // Too low: never insulin, whatever the carbs say.
    dose: tooLow ? { ...dose, correctionDose: 0, total: 0, rawTotal: 0 } : dose,
    withCorrection,
  };
}

/** Readings that fall to a low at `lowAt`, then climb back up. Oldest first, plus the current value. */
function reboundValues(rng: Rng, n: number, lowAt: number): { values: number[]; current: number } {
  const values = new Array<number>(n);
  values[lowAt] = r1(MIN_GLUCOSE + rng() * (LOW_GLUCOSE_MMOL - 0.1 - MIN_GLUCOSE));
  for (let i = lowAt - 1; i >= 0; i--) values[i] = r1(values[i + 1]! + 0.8 + rng() * 2.5);
  for (let i = lowAt + 1; i < n; i++) values[i] = r1(values[i - 1]! + 1 + rng() * 2.5);
  const current = r1(values[n - 1]! + 1 + rng() * 3);
  return { values: values.map((v) => Math.min(v, 20)), current: Math.min(current, 22) };
}

/** Readings sliding down to a current value under 3.9. */
function tooLowValues(rng: Rng, n: number): { values: number[]; current: number } {
  const current = r1(MIN_GLUCOSE + rng() * (LOW_GLUCOSE_MMOL - 0.1 - MIN_GLUCOSE));
  const values = new Array<number>(n);
  let next = current;
  for (let i = n - 1; i >= 0; i--) {
    next = r1(Math.min(next + 0.4 + rng() * 2.5, 12));
    values[i] = next;
  }
  return { values, current };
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
 *
 * Kinds: a low inside the 2 hour window (skip the correction), a low older than the window
 * (correct as usual), a current value under 3.9 (no insulin), or no low at all.
 */
export function generateRound(
  factorsAt: (hhmm: string) => RoundFactors | null,
  rng: Rng = Math.random,
  reboundShare = 0.4,
  oldLowShare = 0.15,
  tooLowShare = 0.15,
): Round | null {
  for (let attempt = 0; attempt < 60; attempt++) {
    const minutes = int(rng, 0, 287) * 5;
    const time = formatTime(minutes);
    const factors = factorsAt(time);
    if (!factors) continue;

    const n = int(rng, MIN_HISTORY, MAX_HISTORY);

    // Readings 45-90 minutes apart, ending before the meal.
    const times: string[] = [];
    let t = minutes;
    for (let i = 0; i < n; i++) {
      t -= int(rng, 9, 18) * 5;
      times.unshift(formatTime(t));
    }
    const age = times.map((x) => minutesBetween(x, time));

    const roll = rng();
    const lowEnd = reboundShare + oldLowShare;
    const inWindow = age.flatMap((a, i) => (a <= REBOUND_WINDOW_MIN ? [i] : []));
    const outside = age.flatMap((a, i) => (a > REBOUND_WINDOW_MIN ? [i] : []));
    const kind =
      roll < reboundShare
        ? 'rebound'
        : roll < lowEnd && outside.length > 0
          ? 'oldLow'
          : roll >= lowEnd && roll < lowEnd + tooLowShare
            ? 'tooLow'
            : 'steady';

    const pool = kind === 'rebound' ? inWindow : outside;
    const { values, current } =
      kind === 'steady'
        ? steadyValues(rng, n)
        : kind === 'tooLow'
          ? tooLowValues(rng, n)
          : reboundValues(rng, n, pool[int(rng, 0, pool.length - 1)]!);

    const round: Round = {
      time,
      ke: int(rng, 1, 12) / 2,
      history: values.map((value, i) => ({ time: times[i]!, value })),
      glucose: current,
      factors,
    };
    // Skipping the correction must change the dose, or the exercise teaches nothing.
    if (kind === 'rebound') {
      const s = solve(round);
      if (s.dose.total === s.withCorrection.total) continue;
    }
    return round;
  }
  return null;
}

/**
 * Evaluates a typed sum such as "3 * 0.8 + (9,5 - 6) / 12". Supports + - * / (also × ÷ x),
 * parentheses and comma decimals. Returns null for anything else or a non-finite result.
 */
export function evaluate(text: string): number | null {
  const src = text.replace(/,/g, '.').replace(/[×x*]/gi, '*').replace(/÷/g, '/').replace(/−/g, '-');
  const tokens = src.match(/\d+\.?\d*|\.\d+|[-+*/()]|\s+|./g) ?? [];
  const toks = tokens.filter((t) => !/^\s+$/.test(t));
  if (toks.length === 0) return null;
  let i = 0;
  const fail = new Error('bad expression');

  const expr = (): number => {
    let v = term();
    while (toks[i] === '+' || toks[i] === '-') v = toks[i++] === '+' ? v + term() : v - term();
    return v;
  };
  const term = (): number => {
    let v = factor();
    while (toks[i] === '*' || toks[i] === '/') v = toks[i++] === '*' ? v * factor() : v / factor();
    return v;
  };
  const factor = (): number => {
    const t = toks[i++];
    if (t === '-') return -factor();
    if (t === '+') return factor();
    if (t === '(') {
      const v = expr();
      if (toks[i++] !== ')') throw fail;
      return v;
    }
    if (t !== undefined && /^[\d.]/.test(t) && Number.isFinite(Number(t))) return Number(t);
    throw fail;
  };

  try {
    const v = expr();
    return i === toks.length && Number.isFinite(v) ? v : null;
  } catch (e) {
    if (e === fail) return null;
    throw e;
  }
}

/** Parses a typed dose: a number ("2,5") or a sum ("3*0.8+1"). Null when invalid or negative. */
export function parseDose(text: string): number | null {
  const n = evaluate(text);
  return n !== null && n >= 0 ? n : null;
}

export const isCorrect = (answer: number, expected: number): boolean =>
  Math.abs(answer - expected) < 0.001;
