import { describe, expect, it } from 'vitest';
import {
  generateRound,
  isCorrect,
  isRebound,
  lowestLow,
  recentLow,
  evaluate,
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

const hAt = (...r: [string, number][]) => r.map(([time, value]) => ({ time, value }));

describe('isRebound', () => {
  it('is true for a low within 2 hours of the meal', () => {
    expect(isRebound(hAt(['09:00', 7], ['10:30', 3.2], ['11:00', 5]), 9, '12:00')).toBe(true);
  });
  it('counts exactly 2 hours as inside the window', () => {
    expect(isRebound(hAt(['10:00', 3.2], ['11:00', 5], ['11:30', 6]), 9, '12:00')).toBe(true);
  });
  it('ignores a low older than 2 hours', () => {
    expect(isRebound(hAt(['09:00', 3.2], ['10:00', 5], ['11:00', 6]), 9, '12:00')).toBe(false);
  });
  it('handles a window across midnight', () => {
    expect(isRebound(hAt(['22:30', 7], ['23:30', 3.2], ['23:50', 5]), 9, '00:30')).toBe(true);
    expect(isRebound(hAt(['21:00', 3.2], ['23:00', 6], ['23:50', 6]), 9, '00:30')).toBe(false);
  });
  it('is false without a low in the history', () => {
    expect(isRebound(hAt(['10:00', 7], ['11:00', 4], ['11:30', 5]), 9, '12:00')).toBe(false);
  });
  it('is false while still low: that is a low, not a rebound', () => {
    expect(isRebound(hAt(['11:00', 3.2], ['11:30', 3.4], ['11:45', 3.5]), 3.5, '12:00')).toBe(
      false,
    );
  });
});

describe('solve', () => {
  const round = (history: [string, number][], glucose: number): Round => ({
    time: '12:00',
    ke: 3,
    history: hAt(...history),
    glucose,
    factors,
  });

  it('adds carb and correction doses', () => {
    const s = solve(
      round(
        [
          ['09:00', 8],
          ['10:00', 9],
          ['11:00', 10],
        ],
        10,
      ),
    );
    expect(s.rebound).toBe(false);
    expect(s.dose.total).toBe(5); // 3 + min((10-6)/2, 2)
  });
  it('skips the correction within 2 hours of a low', () => {
    const s = solve(
      round(
        [
          ['09:00', 8],
          ['11:00', 3.1],
          ['11:40', 6],
        ],
        10,
      ),
    );
    expect(s.rebound).toBe(true);
    expect(s.dose.total).toBe(3);
    expect(s.withCorrection.total).toBe(5);
  });
  it('gives no insulin when blood sugar is under 3.9, whatever the carbs', () => {
    const s = solve(
      round(
        [
          ['10:00', 6],
          ['11:00', 4.5],
          ['11:40', 4],
        ],
        3.2,
      ),
    );
    expect(s.tooLow).toBe(true);
    expect(s.rebound).toBe(false);
    expect(s.dose.total).toBe(0);
    expect(s.dose.correctionDose).toBe(0);
  });
  it('treats 3.9 as not too low', () => {
    expect(
      solve(
        round(
          [
            ['10:00', 6],
            ['11:00', 5],
            ['11:40', 4.5],
          ],
          3.9,
        ),
      ).tooLow,
    ).toBe(false);
  });
  it('corrects as usual when the low is older than 2 hours', () => {
    const s = solve(
      round(
        [
          ['08:00', 3.1],
          ['09:30', 6],
          ['11:00', 8],
        ],
        10,
      ),
    );
    expect(s.rebound).toBe(false);
    expect(s.dose.total).toBe(5);
  });
});

describe('generateRound', () => {
  const at = () => factors;

  it('returns null when no time has factors', () => {
    expect(generateRound(() => null, seeded(1))).toBeNull();
  });

  it('always gives at least three readings, and the rule matches what was generated', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const r = generateRound(at, seeded(seed))!;
      expect(r.history.length).toBeGreaterThanOrEqual(3);
      expect(r.ke).toBeGreaterThan(0);
      const s = solve(r);
      expect(s.rebound).toBe(recentLow(r.history, r.time) !== null && r.glucose >= 3.9);
      if (s.rebound) expect(s.dose.total).not.toBe(s.withCorrection.total);
      if (lowestLow(r.history) === null) expect(s.rebound).toBe(false);
      if (s.tooLow) expect(s.dose.total).toBe(0);
      expect(r.glucose).toBeGreaterThanOrEqual(2.5);
      expect(Math.min(...r.history.map((x) => x.value))).toBeGreaterThanOrEqual(2.5);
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
  it('evaluates sums', () => {
    expect(evaluate('3 * 0.8 + (9,5 - 6) / 12')).toBeCloseTo(2.4 + 3.5 / 12);
    expect(evaluate('2×3−1÷2')).toBe(5.5);
    expect(evaluate('2x3')).toBe(6);
    expect(evaluate('-(1+1)')).toBe(-2);
    expect(evaluate('1/0')).toBeNull();
    expect(evaluate('1+')).toBeNull();
    expect(evaluate('(1+2')).toBeNull();
    expect(evaluate('1 2')).toBeNull();
    expect(evaluate('alert(1)')).toBeNull();
  });
  it('parses a sum as a dose', () => {
    expect(parseDose('2*1.5+0.5')).toBe(3.5);
    expect(parseDose('1-2')).toBeNull();
  });
  it('compares with tolerance', () => {
    expect(isCorrect(2.5, 2.5)).toBe(true);
    expect(isCorrect(2, 2.5)).toBe(false);
  });
});
