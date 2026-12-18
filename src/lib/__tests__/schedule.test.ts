import { describe, expect, it } from 'vitest';
import { factorForTime } from '../factors';
import { bandsToWindows, CORRECTION_BAND_STARTS, KE_BAND_STARTS } from '../schedule';

describe('bandsToWindows', () => {
  it('turns KE bands into windows, wrapping the last past midnight', () => {
    const w = bandsToWindows(KE_BAND_STARTS, [0.8, 0.4, 0.6, 0.5, 0.6, 0.3]);
    expect(w[0]).toEqual({ time_start: '06:00', time_end: '09:00', factor: 0.8 });
    expect(w[5]).toEqual({ time_start: '20:00', time_end: '06:00', factor: 0.3 });
    expect(factorForTime(w, '03:00')).toBe(0.3);
    expect(factorForTime(w, '09:00')).toBe(0.4);
  });

  it('handles two correction bands', () => {
    const w = bandsToWindows(CORRECTION_BAND_STARTS, [12, 10]);
    expect(factorForTime(w, '12:00')).toBe(12);
    expect(factorForTime(w, '22:00')).toBe(10);
  });
});
