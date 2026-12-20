import { supabase } from '@/lib/supabase';

export type FactorType = 'ke' | 'correction';

export interface Patient {
  id: string;
  name: string;
}

export interface PatientSettings {
  patient_id: string;
  /** Maximal Korrektur, insulin units. */
  max_correction: number;
  /** Korrekturziel, mmol/L. */
  correction_target: number;
}

export interface InsulinFactor {
  type: FactorType;
  /** 'HH:MM' or 'HH:MM:SS'. */
  time_start: string;
  time_end: string;
  factor: number;
}

const unwrap = <T>({ data, error }: { data: T | null; error: { message: string } | null }): T => {
  if (error) throw new Error(error.message);
  return data as T;
};

export async function createPatient(name: string): Promise<string> {
  return unwrap(await supabase.rpc('create_patient', { p_name: name }));
}

export async function listPatients(): Promise<Patient[]> {
  return unwrap(await supabase.from('patients').select('id, name').order('name'));
}

/** Owner only (RLS). Cascades to records, meals, factors, settings, invites. */
export async function deletePatient(id: string): Promise<void> {
  const rows = unwrap<{ id: string }[]>(
    await supabase.from('patients').delete().eq('id', id).select('id'),
  );
  // RLS hides rows the caller does not own: no error, just nothing deleted.
  if (rows.length === 0) throw new Error('Only the owner can delete a patient');
}

/** Owner only. Returns the invite token. */
export async function createInvite(patientId: string): Promise<string> {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error('not authenticated');
  const row = unwrap<{ token: string } | null>(
    await supabase
      .from('invites')
      .insert({ patient_id: patientId, created_by: auth.user.id })
      .select('token')
      .single(),
  );
  if (!row) throw new Error('invite not created');
  return row.token;
}

/**
 * Join link. `base` must include the deploy sub-path (e.g. https://x.github.io/sugar_tracker/),
 * so it uses Vite's BASE_URL, not just the origin.
 */
export const inviteUrl = (
  token: string,
  base = window.location.origin + import.meta.env.BASE_URL,
): string => `${base.replace(/\/?$/, '/')}#/join/${token}`;

/** Joins the caller to the patient behind the token. Returns the patient id. */
export async function acceptInvite(token: string): Promise<string> {
  return unwrap(await supabase.rpc('accept_invite', { p_token: token }));
}

export async function getSettings(patientId: string): Promise<PatientSettings | null> {
  return unwrap(
    await supabase.from('patient_settings').select('*').eq('patient_id', patientId).maybeSingle(),
  );
}

export async function saveSettings(settings: PatientSettings): Promise<void> {
  unwrap(await supabase.from('patient_settings').upsert(settings));
}

export async function listFactors(patientId: string, type: FactorType): Promise<InsulinFactor[]> {
  return unwrap(
    await supabase
      .from('insulin_factors')
      .select('type, time_start, time_end, factor')
      .eq('patient_id', patientId)
      .eq('type', type)
      .order('time_start'),
  );
}

/**
 * Replaces all factors of one type. Delete then insert: not atomic.
 * Fine for the small, rarely edited schedule.
 */
export async function replaceFactors(
  patientId: string,
  type: FactorType,
  factors: Omit<InsulinFactor, 'type'>[],
): Promise<void> {
  unwrap(
    await supabase.from('insulin_factors').delete().eq('patient_id', patientId).eq('type', type),
  );
  if (factors.length === 0) return;
  unwrap(
    await supabase
      .from('insulin_factors')
      .insert(factors.map((f) => ({ ...f, patient_id: patientId, type }))),
  );
}
