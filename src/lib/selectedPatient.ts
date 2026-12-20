import { computed, ref, watch } from 'vue';
import { useAuth } from '@/lib/auth';
import { t } from '@/i18n';
import { trimTime } from '@/lib/factors';
import { getSettings, listFactors, listPatients, type Patient } from '@/lib/patients';

const PATIENT_KEY = 'sugar-tracker:patient';

type Window = { time_start: string; time_end: string; factor: number };
export interface PatientFactors {
  keRows: Window[];
  correctionRows: Window[];
  target: number | null;
  maxCorrection: number | null;
}

// Shared by the menu (picker) and the calculator (reads the factors).
const patients = ref<Patient[]>([]);
const patientId = ref<string | null>(localStorage.getItem(PATIENT_KEY));
const factors = ref<PatientFactors | null>(null);
const loadError = ref('');
const pickerOpen = ref(false);

const source = computed<'patient' | 'local'>(() =>
  patientId.value && factors.value ? 'patient' : 'local',
);
const label = computed(
  () =>
    (source.value === 'patient' && patients.value.find((p) => p.id === patientId.value)?.name) ||
    t('nav.thisDevice'),
);

function choose(id: string | null) {
  patientId.value = id;
  if (id) localStorage.setItem(PATIENT_KEY, id);
  else localStorage.removeItem(PATIENT_KEY);
}

/** Drop a deleted patient from the shared list and the stored choice. */
function forget(id: string) {
  patients.value = patients.value.filter((p) => p.id !== id);
  if (patientId.value === id) choose(null);
}

async function loadFactors(id: string) {
  loadError.value = '';
  factors.value = null;
  try {
    const [s, ke, corr] = await Promise.all([
      getSettings(id),
      listFactors(id, 'ke'),
      listFactors(id, 'correction'),
    ]);
    const norm = (r: Window): Window => ({
      time_start: trimTime(r.time_start),
      time_end: trimTime(r.time_end),
      factor: Number(r.factor),
    });
    factors.value = {
      keRows: ke.map(norm),
      correctionRows: corr.map(norm),
      target: s?.correction_target ?? null,
      maxCorrection: s?.max_correction ?? null,
    };
  } catch (e) {
    loadError.value = e instanceof Error ? e.message : t('errors.loadFactors');
  }
}

let started = false;
function start() {
  if (started) return;
  started = true;
  const { session } = useAuth();
  watch(
    () => session.value?.user?.id,
    async (uid) => {
      if (!uid) {
        patients.value = [];
        factors.value = null;
        return;
      }
      try {
        patients.value = await listPatients();
      } catch {
        patients.value = [];
      }
      // Forget a stored choice that no longer exists; a single patient is auto-picked.
      if (patientId.value && !patients.value.some((p) => p.id === patientId.value)) choose(null);
      if (!patientId.value && patients.value.length === 1) choose(patients.value[0]!.id);
    },
    { immediate: true },
  );
  watch(
    patientId,
    (id) => {
      if (id) void loadFactors(id);
      else factors.value = null;
    },
    { immediate: true },
  );
}

export function useSelectedPatient() {
  start();
  return { patients, patientId, factors, loadError, source, label, choose, forget, pickerOpen };
}

/** Test helper: forget module state. */
export function _resetSelectedPatient() {
  started = false;
  patients.value = [];
  patientId.value = localStorage.getItem(PATIENT_KEY);
  factors.value = null;
  loadError.value = '';
  pickerOpen.value = false;
}
