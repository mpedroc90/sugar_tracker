import { supabase } from '@/lib/supabase';
import { nowAsTime } from '@/lib/schedule';

/** One row of the table: a meal (KE may be 0) with its optional blood reading and stored result. */
export interface RecordRow {
  id: string;
  /** ISO timestamp of the record. */
  at: string;
  time: string;
  glucose: number | '';
  ke: number;
  total: number;
  carbDose: number;
  correctionDose: number;
  keFactor: number;
  correctionFactor: number;
  /** Whether the correction was applied when saved. */
  correctionApplied?: boolean;
}

export interface NewRecord {
  patientId: string;
  /** 'YYYY-MM-DD'. Omit to guess the day from the time. */
  date?: string;
  /** 'HH:MM'. */
  time: string;
  glucose: number | '';
  ke: number;
  total: number;
  carbDose: number;
  correctionDose: number;
  keFactor: number;
  correctionFactor: number;
  correctionApplied: boolean;
}

const unwrap = <T>({ data, error }: { data: T | null; error: { message: string } | null }): T => {
  if (error) throw new Error(error.message);
  return data as T;
};

/**
 * 'HH:MM' -> full timestamp. The time chip has no date, so a time more than an hour ahead of
 * now is taken as yesterday (e.g. 23:30 entered at 00:10).
 */
export function timeToDate(hhmm: string, now = new Date(), date?: string): Date {
  if (date) {
    const [y, mo, da] = date.split('-').map(Number);
    const [h, m] = hhmm.split(':').map(Number);
    return new Date(y ?? 0, (mo ?? 1) - 1, da ?? 1, h ?? 0, m ?? 0, 0, 0);
  }
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date(now);
  d.setHours(h ?? 0, m ?? 0, 0, 0);
  if (d.getTime() - now.getTime() > 60 * 60 * 1000) d.setDate(d.getDate() - 1);
  return d;
}

export const HISTORY_HOURS = 24;

interface MealRow {
  id: string;
  eaten_at: string;
  ke: number | string;
  dose_total: number | string | null;
  carb_dose: number | string | null;
  correction_dose: number | string | null;
  ke_factor: number | string | null;
  correction_factor: number | string | null;
  correction_applied: boolean | null;
  blood: { value: number | string } | null;
}

export const PAGE_SIZE = 20;

/** One page of records, newest first. Pass the `at` of the last row as `before` for the next page. */
export async function listRecords(
  patientId: string,
  { before, limit = PAGE_SIZE }: { before?: string; limit?: number } = {},
): Promise<RecordRow[]> {
  let q = supabase
    .from('meals')
    .select(
      'id, eaten_at, ke, dose_total, carb_dose, correction_dose, ke_factor, correction_factor, correction_applied, blood:blood_measure_records(value)',
    )
    .eq('patient_id', patientId);
  if (before) q = q.lt('eaten_at', before);
  const rows = unwrap(
    (await q.order('eaten_at', { ascending: false }).limit(limit)) as unknown as {
      data: MealRow[] | null;
      error: { message: string } | null;
    },
  );
  return rows.map((r) => ({
    id: r.id,
    at: r.eaten_at,
    time: nowAsTime(new Date(r.eaten_at)),
    glucose: r.blood ? Number(r.blood.value) : '',
    ke: Number(r.ke),
    total: Number(r.dose_total ?? 0),
    carbDose: Number(r.carb_dose ?? 0),
    correctionDose: Number(r.correction_dose ?? 0),
    keFactor: Number(r.ke_factor ?? 0),
    correctionFactor: Number(r.correction_factor ?? 0),
    correctionApplied: r.correction_applied ?? true,
  }));
}

/** Blood reading (if any) and meal in one call. Returns the meal id. */
export async function addRecord(r: NewRecord, now = new Date()): Promise<string> {
  return unwrap(
    await supabase.rpc('add_meal', {
      p_patient_id: r.patientId,
      p_eaten_at: timeToDate(r.time, now, r.date).toISOString(),
      p_ke: r.ke,
      p_glucose: r.glucose === '' ? null : r.glucose,
      p_dose_total: r.total,
      p_carb_dose: r.carbDose,
      p_correction_dose: r.correctionDose,
      p_ke_factor: r.keFactor,
      p_correction_factor: r.correctionFactor,
      p_correction_applied: r.correctionApplied,
    }),
  );
}

/** Replaces a meal's values and its blood reading (added, changed or dropped) in one call. */
export async function updateRecord(
  id: string,
  r: Omit<NewRecord, 'patientId'>,
  now = new Date(),
): Promise<void> {
  unwrap(
    await supabase.rpc('update_meal', {
      p_meal_id: id,
      p_eaten_at: timeToDate(r.time, now, r.date).toISOString(),
      p_ke: r.ke,
      p_glucose: r.glucose === '' ? null : r.glucose,
      p_dose_total: r.total,
      p_carb_dose: r.carbDose,
      p_correction_dose: r.correctionDose,
      p_ke_factor: r.keFactor,
      p_correction_factor: r.correctionFactor,
      p_correction_applied: r.correctionApplied,
    }),
  );
}

/** Deletes the meal and the blood reading that came with it. */
export async function deleteRecord(id: string): Promise<void> {
  unwrap(await supabase.rpc('delete_meal', { p_meal_id: id }));
}
