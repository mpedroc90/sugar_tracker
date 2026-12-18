import { describe, expect, it } from 'vitest';
import { factorForTime, trimTime, validateWindows } from '../factors';

const row = (time_start: string, time_end: string, factor: number | '' = 1) => ({
  time_start,
  time_end,
  factor,
});

describe('validateWindows', () => {
  it('accepts empty and adjacent windows', () => {
    expect(validateWindows([])).toBeNull();
    expect(validateWindows([row('06:00', '09:00'), row('09:00', '11:00')])).toBeNull();
  });

  it('accepts a window past midnight that does not clash', () => {
    expect(validateWindows([row('21:00', '06:00'), row('06:00', '21:00')])).toBeNull();
  });

  it('rejects overlap, including across midnight', () => {
    expect(validateWindows([row('06:00', '10:00'), row('09:00', '11:00')])).toMatch(/overlap/);
    expect(validateWindows([row('22:00', '02:00'), row('01:00', '03:00')])).toMatch(/overlap/);
  });

  it('rejects equal start/end, missing times and bad factors', () => {
    expect(validateWindows([row('06:00', '06:00')])).toMatch(/differ/);
    expect(validateWindows([row('', '06:00')])).toMatch(/set start/);
    expect(validateWindows([row('06:00', '09:00', '')])).toMatch(/factor/);
    expect(validateWindows([row('06:00', '09:00', 0)])).toMatch(/factor/);
  });

  it('treats an end of 00:00 as midnight', () => {
    expect(validateWindows([row('20:00', '00:00'), row('00:00', '06:00')])).toBeNull();
  });
});

describe('trimTime', () => {
  it('drops seconds', () => {
    expect(trimTime('06:00:00')).toBe('06:00');
    expect(trimTime('06:00')).toBe('06:00');
  });
});

describe('factorForTime', () => {
  const rows = [
    { time_start: '06:00:00', time_end: '21:00:00', factor: 12 },
    { time_start: '21:00:00', time_end: '06:00:00', factor: 10 },
  ];

  it('picks the window containing the time, including past midnight', () => {
    expect(factorForTime(rows, '06:00')).toBe(12);
    expect(factorForTime(rows, '20:59')).toBe(12);
    expect(factorForTime(rows, '21:00')).toBe(10);
    expect(factorForTime(rows, '02:30')).toBe(10);
  });

  it('returns null for a gap', () => {
    expect(factorForTime([rows[0]!], '23:00')).toBeNull();
    expect(factorForTime([], '12:00')).toBeNull();
  });
});
