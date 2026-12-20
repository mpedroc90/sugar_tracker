import { CORRECTION_BAND_STARTS, KE_BAND_STARTS, bandsToWindows } from '@/lib/schedule';
import type { PatientFactors } from '@/lib/selectedPatient';

const STORAGE_KEY = 'sugar-tracker:settings:v2';

/** Factors used when no patient is chosen. Taken from the care-plan sheet. */
const defaults = {
  keFactors: [0.8, 0.4, 0.6, 0.5, 0.6, 0.4],
  correctionFactors: [12, 12],
  target: 6,
  maxCorrection: 2.5,
  step: 0.5,
};

export type LocalSettings = Omit<typeof defaults, 'maxCorrection'> & { maxCorrection: number | '' };

export function loadLocalSettings(): LocalSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    return { ...structuredClone(defaults), ...saved };
  } catch {
    return structuredClone(defaults);
  }
}

export interface FactorWindow {
  time_start: string;
  time_end: string;
  factor: number;
}

export interface Schedule {
  ke: FactorWindow[];
  correction: FactorWindow[];
  target: number | null;
  maxCorrection: number | null;
  step: number;
}

/** Every factor window of the active source: the patient's when chosen, else this device's. */
export function buildSchedule(
  source: 'patient' | 'local',
  patient: PatientFactors | null,
  local: LocalSettings,
): Schedule {
  if (source === 'patient' && patient) {
    return {
      ke: patient.keRows,
      correction: patient.correctionRows,
      target: patient.target,
      maxCorrection: patient.maxCorrection,
      step: 0.5,
    };
  }
  return {
    ke: bandsToWindows(KE_BAND_STARTS, local.keFactors.map(Number)),
    correction: bandsToWindows(CORRECTION_BAND_STARTS, local.correctionFactors.map(Number)),
    target: Number(local.target),
    maxCorrection: local.maxCorrection === '' ? null : Number(local.maxCorrection),
    step: Number(local.step),
  };
}
