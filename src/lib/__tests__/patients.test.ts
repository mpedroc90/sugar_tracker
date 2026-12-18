import { beforeEach, describe, expect, it, vi } from 'vitest';

const calls: { table: string; op: string; args: unknown[] }[] = [];
let result: { data: unknown; error: { message: string } | null } = { data: null, error: null };

// Chainable query builder that records calls and resolves to `result`.
const builder = (table: string) => {
  const b: Record<string, unknown> = {};
  for (const op of [
    'select',
    'insert',
    'upsert',
    'delete',
    'eq',
    'order',
    'single',
    'maybeSingle',
  ]) {
    b[op] = (...args: unknown[]) => {
      calls.push({ table, op, args });
      return b;
    };
  }
  b.then = (resolve: (v: unknown) => unknown) => resolve(result);
  return b;
};

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: (table: string) => builder(table),
    rpc: (fn: string, args: unknown) => {
      calls.push({ table: 'rpc', op: fn, args: [args] });
      return Promise.resolve(result);
    },
    auth: { getUser: () => Promise.resolve({ data: { user: { id: 'u1' } } }) },
  },
}));

import {
  acceptInvite,
  createInvite,
  createPatient,
  inviteUrl,
  replaceFactors,
  saveSettings,
} from '../patients';

beforeEach(() => {
  calls.length = 0;
  result = { data: null, error: null };
});

describe('patients data layer', () => {
  it('createPatient calls create_patient rpc and returns id', async () => {
    result = { data: 'p1', error: null };
    expect(await createPatient('Anna')).toBe('p1');
    expect(calls[0]).toEqual({ table: 'rpc', op: 'create_patient', args: [{ p_name: 'Anna' }] });
  });

  it('createInvite inserts with caller as creator and returns token', async () => {
    result = { data: { token: 't1' }, error: null };
    expect(await createInvite('p1')).toBe('t1');
    expect(calls[0]).toEqual({
      table: 'invites',
      op: 'insert',
      args: [{ patient_id: 'p1', created_by: 'u1' }],
    });
  });

  it('acceptInvite calls accept_invite rpc', async () => {
    result = { data: 'p1', error: null };
    expect(await acceptInvite('t1')).toBe('p1');
    expect(calls[0]?.op).toBe('accept_invite');
  });

  it('inviteUrl builds a join link', () => {
    expect(inviteUrl('t1', 'https://x.app')).toBe('https://x.app/#/join/t1');
    expect(inviteUrl('t1', 'https://x.github.io/sugar_tracker/')).toBe(
      'https://x.github.io/sugar_tracker/#/join/t1',
    );
  });

  it('inviteUrl keeps the deploy base path by default', () => {
    expect(inviteUrl('t1')).toBe(`${window.location.origin}${import.meta.env.BASE_URL}#/join/t1`);
  });

  it('saveSettings upserts', async () => {
    const s = { patient_id: 'p1', max_correction: 4, correction_target: 6 };
    await saveSettings(s);
    expect(calls[0]).toEqual({ table: 'patient_settings', op: 'upsert', args: [s] });
  });

  it('replaceFactors deletes then inserts tagged rows', async () => {
    await replaceFactors('p1', 'ke', [{ time_start: '06:00', time_end: '09:00', factor: 0.6 }]);
    const ops = calls.map((c) => c.op);
    expect(ops).toEqual(['delete', 'eq', 'eq', 'insert']);
    expect(calls[3]?.args[0]).toEqual([
      { time_start: '06:00', time_end: '09:00', factor: 0.6, patient_id: 'p1', type: 'ke' },
    ]);
  });

  it('replaceFactors with empty list only deletes', async () => {
    await replaceFactors('p1', 'correction', []);
    expect(calls.map((c) => c.op)).toEqual(['delete', 'eq', 'eq']);
  });

  it('throws supabase errors', async () => {
    result = { data: null, error: { message: 'boom' } };
    await expect(createPatient('x')).rejects.toThrow('boom');
  });
});
