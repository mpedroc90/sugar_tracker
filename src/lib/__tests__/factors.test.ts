import { describe, expect, it } from 'vitest';
import { trimTime, validateWindows } from '../factors';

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
