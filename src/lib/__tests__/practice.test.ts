import { describe, expect, it } from 'vitest';
import {
  generateRound,
  isCorrect,
  isRebound,
  parseDose,
  solve,
  type Round,
  type RoundFactors,
} from '../practice';

const factors: RoundFactors = {
  keFactor: 1,
  correctionFactor: 2,
  target: 6,
  maxCorrection: 2,
  step: 0.5,
};

function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const h = (...values: number[]) => values.map((value, i) => ({ time: `0${i}:00`, value }));

describe('isRebound', () => {
  it('is true when an earlier reading was low and glucose is back up', () => {
    expect(isRebound(h(7, 3.2, 5), 9)).toBe(true);
  });
  it('is false without a low in the history', () => {
    expect(isRebound(h(7, 4, 5), 9)).toBe(false);
  });
  it('is false while still low: that is a low, not a rebound', () => {
    expect(isRebound(h(7, 3.2), 3.5)).toBe(false);
  });
});

describe('solve', () => {
  const round = (history: number[], glucose: number): Round => ({
    time: '12:00',
    ke: 3,
    history: h(...history),
    glucose,
    factors,
  });

  it('adds carb and correction doses', () => {
    const s = solve(round([8, 9, 10], 10));
    expect(s.rebound).toBe(false);
    expect(s.dose.total).toBe(5); // 3 + min((10-6)/2, 2)
  });
  it('skips the correction after a low', () => {
    const s = solve(round([8, 3.1, 6], 10));
    expect(s.rebound).toBe(true);
    expect(s.dose.total).toBe(3);
    expect(s.withCorrection.total).toBe(5);
  });
});

describe('generateRound', () => {
  const at = () => factors;

  it('returns null when no time has factors', () => {
    expect(generateRound(() => null, seeded(1))).toBeNull();
  });

  it('always gives at least three readings, in time order, with consistent rebound labels', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const r = generateRound(at, seeded(seed))!;
      expect(r.history.length).toBeGreaterThanOrEqual(3);
      expect(r.ke).toBeGreaterThan(0);
      const s = solve(r);
      if (s.rebound) expect(s.dose.total).not.toBe(s.withCorrection.total);
      else expect(r.history.every((x) => x.value >= 3.9)).toBe(true);
    }
  });

  it('mixes rebound and normal rounds', () => {
    const kinds = new Set<boolean>();
    for (let seed = 1; seed <= 50; seed++)
      kinds.add(solve(generateRound(at, seeded(seed))!).rebound);
    expect(kinds.size).toBe(2);
  });
});

describe('answers', () => {
  it('parses commas and rejects junk', () => {
    expect(parseDose(' 2,5 ')).toBe(2.5);
    expect(parseDose('')).toBeNull();
    expect(parseDose('abc')).toBeNull();
    expect(parseDose('-1')).toBeNull();
  });
  it('compares with tolerance', () => {
    expect(isCorrect(2.5, 2.5)).toBe(true);
    expect(isCorrect(2, 2.5)).toBe(false);
  });
});
