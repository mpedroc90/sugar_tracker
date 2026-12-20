import { beforeEach, describe, expect, it, vi } from 'vitest';

const calls: { op: string; args: unknown[] }[] = [];
let result: { data: unknown; error: { message: string } | null } = { data: null, error: null };

const builder = () => {
  const b: Record<string, unknown> = {};
  for (const op of ['select', 'eq', 'lt', 'order', 'limit']) {
    b[op] = (...args: unknown[]) => {
      calls.push({ op, args });
      return b;
    };
  }
  b.then = (resolve: (v: unknown) => unknown) => resolve(result);
  return b;
};

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: (table: string) => {
      calls.push({ op: `from:${table}`, args: [] });
      return builder();
    },
    rpc: (fn: string, args: unknown) => {
      calls.push({ op: `rpc:${fn}`, args: [args] });
      return Promise.resolve(result);
    },
  },
}));

import { addRecord, deleteRecord, listRecords, timeToDate } from '../records';

beforeEach(() => {
  calls.length = 0;
  result = { data: null, error: null };
});

describe('timeToDate', () => {
  it('uses today for a past or near time', () => {
    const d = timeToDate('08:30', new Date(2026, 11, 18, 12, 0));
    expect([d.getDate(), d.getHours(), d.getMinutes()]).toEqual([18, 8, 30]);
  });
  it('uses yesterday for a time more than an hour ahead', () => {
    const d = timeToDate('23:30', new Date(2026, 11, 18, 0, 10));
    expect([d.getDate(), d.getHours()]).toEqual([17, 23]);
  });
});

describe('timeToDate with an explicit date', () => {
  it('uses the chosen day, even in the past or future', () => {
    const now = new Date(2026, 11, 18, 12, 0);
    const past = timeToDate('07:15', now, '2026-12-10');
    expect([past.getMonth(), past.getDate(), past.getHours(), past.getMinutes()]).toEqual([
      11, 10, 7, 15,
    ]);
    expect(timeToDate('23:30', now, '2026-12-19').getDate()).toBe(19);
  });
});

describe('records data layer', () => {
  it('addRecord sends blood, meal and the stored result in one rpc', async () => {
    result = { data: 'm1', error: null };
    const id = await addRecord(
      {
        patientId: 'p1',
        time: '08:00',
        glucose: 8,
        ke: 3,
        total: 4,
        carbDose: 2.4,
        correctionDose: 1,
        keFactor: 0.8,
        correctionFactor: 12,
        correctionApplied: true,
      },
      new Date(2026, 11, 18, 9, 0),
    );
    expect(id).toBe('m1');
    expect(calls[0]).toEqual({
      op: 'rpc:add_meal',
      args: [
        {
          p_patient_id: 'p1',
          p_eaten_at: new Date(2026, 11, 18, 8, 0).toISOString(),
          p_ke: 3,
          p_glucose: 8,
          p_dose_total: 4,
          p_carb_dose: 2.4,
          p_correction_dose: 1,
          p_ke_factor: 0.8,
          p_correction_factor: 12,
          p_correction_applied: true,
        },
      ],
    });
  });

  it('addRecord sends null glucose when blood was skipped', async () => {
    result = { data: 'm1', error: null };
    await addRecord({
      patientId: 'p1',
      time: '08:00',
      glucose: '',
      ke: 1,
      total: 1,
      carbDose: 1,
      correctionDose: 0,
      keFactor: 1,
      correctionFactor: 10,
      correctionApplied: false,
    });
    expect((calls[0]!.args[0] as { p_glucose: unknown }).p_glucose).toBeNull();
  });

  it('deleteRecord calls delete_meal', async () => {
    await deleteRecord('m1');
    expect(calls[0]).toEqual({ op: 'rpc:delete_meal', args: [{ p_meal_id: 'm1' }] });
  });

  it('listRecords maps rows and the blood join', async () => {
    result = {
      data: [
        {
          id: 'm1',
          eaten_at: new Date(2026, 11, 18, 8, 5).toISOString(),
          ke: '3',
          dose_total: '4',
          carb_dose: '2.4',
          correction_dose: '1',
          ke_factor: '0.8',
          correction_factor: '12',
          blood: { value: '8.0' },
        },
        {
          id: 'm2',
          eaten_at: new Date(2026, 11, 18, 12, 0).toISOString(),
          ke: 1,
          dose_total: null,
          carb_dose: null,
          correction_dose: null,
          ke_factor: null,
          correction_factor: null,
          blood: null,
        },
      ],
      error: null,
    };
    const rows = await listRecords('p1');
    expect(rows[0]).toMatchObject({ id: 'm1', time: '08:05', glucose: 8, ke: 3, total: 4 });
    expect(rows[1]).toMatchObject({ id: 'm2', glucose: '', total: 0 });
  });

  it('listRecords pages newest first from a cursor', async () => {
    result = { data: [], error: null };
    await listRecords('p1', { before: '2026-12-18T08:00:00.000Z', limit: 5 });
    expect(calls.map((c) => c.op)).toEqual(['from:meals', 'select', 'eq', 'lt', 'order', 'limit']);
    expect(calls.find((c) => c.op === 'lt')!.args).toEqual([
      'eaten_at',
      '2026-12-18T08:00:00.000Z',
    ]);
    expect(calls.find((c) => c.op === 'order')!.args).toEqual(['eaten_at', { ascending: false }]);
    expect(calls.find((c) => c.op === 'limit')!.args).toEqual([5]);
  });

  it('throws the database error message', async () => {
    result = { data: null, error: { message: 'boom' } };
    await expect(deleteRecord('m1')).rejects.toThrow('boom');
  });
});
