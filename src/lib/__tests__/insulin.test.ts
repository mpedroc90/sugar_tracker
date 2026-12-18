import { describe, expect, it } from 'vitest';
import { calculateDose, factorAt, InvalidDoseInputError } from '../insulin';
import { CORRECTION_BAND_STARTS, KE_BAND_STARTS, hourFromTime, toBands } from '../schedule';

const base = { ke: 5, keFactor: 0.6, correctionFactor: 12, target: 6 };

describe('calculateDose', () => {
  it('doses KE only when no glucose given', () => {
    const r = calculateDose(base);
    expect(r.carbDose).toBeCloseTo(3);
    expect(r.correctionDose).toBe(0);
    expect(r.total).toBe(3);
  });

  it('adds correction above target', () => {
    const r = calculateDose({ ...base, glucose: 12 });
    expect(r.correctionDose).toBe(0.5);
    expect(r.total).toBe(3.5);
  });

  it('subtracts when glucose below target', () => {
    const r = calculateDose({ ...base, glucose: 4.8 });
    expect(r.correctionDose).toBeCloseTo(-0.1);
    expect(r.total).toBe(3);
  });

  it('skips correction when applyCorrection is false but still warns', () => {
    const r = calculateDose({ ...base, glucose: 15, applyCorrection: false });
    expect(r.correctionDose).toBe(0);
    expect(r.total).toBe(3);
    expect(r.warnings.join()).toMatch(/high/i);
  });

  it('caps correction at max and warns', () => {
    const r = calculateDose({ ...base, ke: 0, glucose: 40, maxCorrection: 2.5 });
    expect(r.correctionDose).toBe(2.5);
    expect(r.total).toBe(2.5);
    expect(r.warnings.join()).toMatch(/capped/i);
  });

  it('subtracts insulin on board', () => {
    expect(calculateDose({ ...base, insulinOnBoard: 1 }).total).toBe(2);
  });

  it('never goes negative and warns', () => {
    const r = calculateDose({ ...base, ke: 0, glucose: 6, insulinOnBoard: 2 });
    expect(r.total).toBe(0);
    expect(r.warnings.join()).toMatch(/on board/i);
  });

  it('rounds to step', () => {
    expect(calculateDose({ ...base, ke: 3 }).total).toBe(2); // 1.8 -> 2.0
    expect(calculateDose({ ...base, ke: 3, step: 0.1 }).total).toBe(1.8);
    expect(calculateDose({ ...base, ke: 3, step: 1 }).total).toBe(2);
  });

  it('warns on low and high glucose', () => {
    expect(calculateDose({ ...base, glucose: 3.5 }).warnings.join()).toMatch(/low/i);
    expect(calculateDose({ ...base, glucose: 15 }).warnings.join()).toMatch(/high/i);
  });

  it('rejects invalid input', () => {
    expect(() => calculateDose({ ...base, keFactor: 0 })).toThrow(InvalidDoseInputError);
    expect(() => calculateDose({ ...base, correctionFactor: -5 })).toThrow(InvalidDoseInputError);
    expect(() => calculateDose({ ...base, ke: -1 })).toThrow(InvalidDoseInputError);
    expect(() => calculateDose({ ...base, glucose: NaN })).toThrow(InvalidDoseInputError);
  });
});

describe('factorAt', () => {
  const ke = toBands(KE_BAND_STARTS, [0.8, 0.4, 0.6, 0.5, 0.6, 0.4]);

  it.each([
    ['06:00', 0.8],
    ['08:59', 0.8],
    ['09:00', 0.4],
    ['12:30', 0.6],
    ['15:00', 0.5],
    ['18:00', 0.6],
    ['20:00', 0.4],
    ['23:30', 0.4],
    ['03:00', 0.4], // wraps: after-20:00 band runs until 06:00
  ])('KE factor at %s is %s', (time, expected) => {
    expect(factorAt(ke, hourFromTime(time))).toBe(expected);
  });

  it('picks correction factor by day/night', () => {
    const c = toBands(CORRECTION_BAND_STARTS, [12, 10]);
    expect(factorAt(c, 12)).toBe(12);
    expect(factorAt(c, 22)).toBe(10);
    expect(factorAt(c, 5)).toBe(10);
  });
});
