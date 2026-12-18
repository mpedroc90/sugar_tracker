<template>
  <q-page class="calc-page q-pa-md">
    <div class="calc column no-wrap q-gutter-y-md">
      <!-- Who + when -->
      <div class="row items-center q-gutter-x-sm">
        <q-chip
          clickable
          icon="person"
          color="primary"
          text-color="white"
          :label="label"
          data-test="patient-chip"
          @click="pickerOpen = true"
        />
        <q-chip
          clickable
          outline
          icon="schedule"
          color="primary"
          :label="time"
          data-test="time-chip"
          @click="timeDialog = true"
        />
      </div>

      <!-- Blood sugar -->
      <q-card flat bordered class="cursor-pointer" data-test="glucose-card" @click="openGlucose">
        <q-card-section class="row items-center no-wrap">
          <div class="col">
            <div class="text-caption text-grey-7">Blood sugar</div>
            <div class="text-h4 text-weight-bold" :class="glucoseClass" data-test="glucose-value">
              {{ glucose === '' ? '—' : glucose }}
              <span class="text-subtitle1 text-grey-7">mmol/L</span>
            </div>
          </div>
          <div v-if="glucose === ''" class="text-caption text-grey-6">Tap to track</div>
        </q-card-section>
        <q-card-actions v-if="glucose !== ''" class="q-px-md q-pt-none" @click.stop>
          <q-toggle
            v-model="applyCorrection"
            label="Apply correction"
            data-test="apply-correction"
          />
          <q-space />
          <q-btn
            flat
            dense
            no-caps
            color="grey-7"
            label="Clear"
            data-test="clear-glucose"
            @click="glucose = ''"
          />
        </q-card-actions>
      </q-card>

      <!-- KE -->
      <q-card flat bordered>
        <q-card-section class="row items-center no-wrap">
          <div class="col">
            <div class="text-caption text-grey-7">Carbs</div>
            <div class="text-h4 text-weight-bold" data-test="ke-value">
              {{ keTotal }} <span class="text-subtitle1 text-grey-7">KE</span>
            </div>
          </div>
          <q-btn
            unelevated
            no-caps
            size="lg"
            color="teal-7"
            icon="add"
            label="Add KE"
            class="action-btn"
            no-wrap
            data-test="add-ke"
            @click="openKe"
          />
        </q-card-section>
        <q-card-section v-if="keEntries.length" class="q-pt-none row items-center q-gutter-xs">
          <q-chip
            v-for="(e, i) in keEntries"
            :key="i"
            removable
            dense
            color="teal-1"
            text-color="teal-10"
            :label="`+${e}`"
            data-test="ke-entry"
            @remove="keEntries.splice(i, 1)"
          />
        </q-card-section>
      </q-card>

      <q-card v-if="chartPoints.length" flat bordered>
        <q-card-section class="q-pb-none text-subtitle2">Blood sugar (mmol/L)</q-card-section>
        <q-card-section class="q-pt-sm">
          <GlucoseChart :points="chartPoints" />
        </q-card-section>
      </q-card>

      <q-card v-if="meals.length" flat bordered>
        <q-markup-table flat dense separator="horizontal" data-test="meals-table">
          <thead>
            <tr>
              <th class="text-left">Time</th>
              <th class="text-right">Blood</th>
              <th class="text-right">KE</th>
              <th class="text-right">Dose</th>
              <th />
            </tr>
          </thead>
          <tbody>
            <tr v-for="(m, i) in meals" :key="i" data-test="meal-row">
              <td class="text-left">{{ m.time }}</td>
              <td class="text-right">{{ m.glucose === '' ? '—' : m.glucose }}</td>
              <td class="text-right">{{ m.ke }}</td>
              <td class="text-right text-weight-bold">{{ m.dose === null ? '—' : m.dose }}</td>
              <td class="text-right">
                <q-btn
                  flat
                  dense
                  round
                  size="sm"
                  icon="close"
                  aria-label="Remove meal"
                  data-test="meal-remove"
                  @click="meals.splice(i, 1)"
                />
              </td>
            </tr>
          </tbody>
        </q-markup-table>
        <div class="text-caption text-grey-7 q-pa-sm">Cleared when you close the app.</div>
      </q-card>

      <q-expansion-item label="More" icon="tune" header-class="text-subtitle1">
        <q-card flat bordered>
          <q-card-section class="q-gutter-y-sm">
            <q-input
              v-model.number="insulinOnBoard"
              type="number"
              inputmode="decimal"
              label="Insulin on board (IE)"
              outlined
              min="0"
              step="0.1"
              data-test="iob"
            />
            <template v-if="source === 'local'">
              <div class="text-subtitle2 q-pt-sm">KE factors (IE per 1 KE)</div>
              <q-input
                v-for="(label, i) in KE_BAND_LABELS"
                :key="label"
                v-model.number="local.keFactors[i]"
                type="number"
                inputmode="decimal"
                :label="`${label} h`"
                outlined
                dense
                step="0.1"
                :data-test="`ke-factor-${i}`"
              />
              <div class="text-subtitle2 q-pt-sm">Correction factor (1 IE lowers by … mmol/L)</div>
              <q-input
                v-for="(label, i) in CORRECTION_BAND_LABELS"
                :key="label"
                v-model.number="local.correctionFactors[i]"
                type="number"
                inputmode="decimal"
                :label="label"
                outlined
                dense
                step="0.1"
                :data-test="`correction-factor-${i}`"
              />
              <q-input
                v-model.number="local.target"
                type="number"
                inputmode="decimal"
                label="Correction target (mmol/L)"
                outlined
                dense
                step="0.1"
                data-test="target"
              />
              <q-input
                v-model.number="local.maxCorrection"
                type="number"
                inputmode="decimal"
                label="Max correction (IE)"
                outlined
                dense
                step="0.1"
                data-test="max-correction"
              />
              <q-select
                v-model="local.step"
                :options="[0.1, 0.5, 1]"
                label="Round to (IE)"
                outlined
                dense
                data-test="step"
              />
            </template>
            <q-select
              v-else
              v-model="step"
              :options="[0.1, 0.5, 1]"
              label="Round to (IE)"
              outlined
              dense
              data-test="step"
            />
          </q-card-section>
        </q-card>
      </q-expansion-item>

      <div class="text-caption text-grey-7" data-test="disclaimer">
        Estimate only. Not medical advice. Factors must come from your care team. Always check the
        dose before injecting. Nothing here is saved.
      </div>
    </div>

    <!-- Result: pinned to the thumb zone -->
    <q-page-sticky position="bottom" expand class="result-bar">
      <div class="result-wrap">
        <div class="fabs row no-wrap q-gutter-x-md">
          <q-btn
            fab
            color="red-7"
            icon="bloodtype"
            aria-label="Track blood"
            data-test="track-blood"
            @click="openGlucose"
          />
          <q-btn
            fab
            color="primary"
            icon="restaurant"
            aria-label="Add meal"
            data-test="add-meal"
            @click="openMeal"
          />
        </div>
        <q-card
          flat
          square
          class="full-width result"
          :class="result.ok ? 'bg-teal-1' : 'bg-red-1'"
          data-test="result"
        >
          <q-card-section v-if="result.ok" class="q-pb-sm">
            <div class="row items-center no-wrap">
              <div class="col">
                <div class="text-caption">Suggested dose</div>
                <div class="text-h3 text-weight-bold" data-test="total">
                  {{ result.dose.total }} <span class="text-h6">IE</span>
                </div>
              </div>
              <q-btn
                flat
                round
                icon="restart_alt"
                aria-label="Reset"
                data-test="reset"
                @click="reset"
              />
            </div>
            <div class="text-caption q-mt-xs" data-test="breakdown">
              KE {{ fmt(result.dose.carbDose) }} (× {{ result.keFactor }}) · correction
              {{ fmt(result.dose.correctionDose) }} · on board −{{
                fmt(result.dose.insulinOnBoard)
              }}
            </div>
            <q-banner
              v-for="w in result.dose.warnings"
              :key="w"
              dense
              rounded
              class="bg-orange-2 q-mt-sm"
              data-test="warning"
              >{{ w }}</q-banner
            >
          </q-card-section>
          <q-card-section v-else class="text-negative" data-test="error">
            {{ result.error }}
            <router-link v-if="source === 'patient'" :to="`/patients/${patientId}/settings`">
              Open factors
            </router-link>
          </q-card-section>
        </q-card>
      </div>
    </q-page-sticky>

    <!-- Add meal wizard -->
    <q-dialog v-model="mealDialog" position="bottom">
      <q-card class="sheet">
        <q-stepper v-model="mealStep" flat animated alternative-labels data-test="meal-stepper">
          <q-step :name="1" title="Blood sugar" icon="bloodtype" :done="mealStep > 1">
            <q-input
              v-model="mealGlucose"
              type="text"
              inputmode="decimal"
              label="mmol/L (leave empty to skip)"
              outlined
              data-test="meal-glucose"
              @keyup.enter="mealNext"
            />
          </q-step>
          <q-step :name="2" title="Carbs" icon="restaurant" :done="mealStep > 2">
            <div class="text-h5 text-weight-bold q-mb-sm" data-test="meal-ke-total">
              {{ keTotal }} KE
            </div>
            <div class="row q-gutter-sm">
              <q-btn
                v-for="n in KE_QUICK"
                :key="n"
                unelevated
                no-caps
                color="teal-1"
                text-color="teal-10"
                :label="`+${n}`"
                data-test="meal-ke-quick"
                @click="addKe(n)"
              />
            </div>
            <q-input
              v-model="keDraft"
              type="text"
              inputmode="decimal"
              label="Other amount (KE)"
              outlined
              class="q-mt-md"
              data-test="meal-ke-input"
              @keyup.enter="addKe(parseNum(keDraft))"
            >
              <template #append>
                <q-btn
                  flat
                  round
                  icon="add_circle"
                  color="teal-7"
                  aria-label="Add amount"
                  :disable="!keDraftValid"
                  @click="addKe(parseNum(keDraft))"
                />
              </template>
            </q-input>
            <div v-if="keEntries.length" class="q-mt-sm">
              <q-chip
                v-for="(e, i) in keEntries"
                :key="i"
                removable
                dense
                color="teal-1"
                text-color="teal-10"
                :label="`+${e}`"
                @remove="keEntries.splice(i, 1)"
              />
            </div>

            <q-separator class="q-my-md" />
            <q-checkbox
              v-model="applyCorrection"
              label="Apply correction"
              data-test="meal-apply-correction"
            />
            <q-expansion-item
              dense
              icon="tune"
              class="q-mt-sm"
              header-class="text-subtitle2"
              data-test="meal-factors"
            >
              <template #header>
                <q-item-section>
                  Factors
                  <q-item-label v-if="result.ok" caption>
                    KE × {{ result.keFactor
                    }}<template v-if="applyCorrection">
                      · correction {{ result.correctionFactor }}</template
                    >
                  </q-item-label>
                </q-item-section>
              </template>
              <div class="text-caption text-grey-7 q-mb-xs">
                KE factors (IE per 1 KE). Change any for this meal.
              </div>
              <div v-for="(w, i) in effectiveKe" :key="`ke-${i}`" class="row items-center q-mb-xs">
                <div class="col text-body2" :class="{ 'text-weight-bold': w.active }">
                  {{ w.label }}
                  <q-icon v-if="w.active" name="schedule" size="xs" color="primary" />
                </div>
                <q-input
                  v-model="keOver[i]"
                  type="text"
                  inputmode="decimal"
                  :placeholder="String(w.base)"
                  stack-label
                  outlined
                  dense
                  class="factor-input"
                  :data-test="`meal-ke-factor-${i}`"
                />
              </div>
              <template v-if="applyCorrection">
                <div class="text-caption text-grey-7 q-mt-sm q-mb-xs">
                  Correction factors (1 IE lowers by … mmol/L)
                </div>
                <div
                  v-for="(w, i) in effectiveCorrection"
                  :key="`corr-${i}`"
                  class="row items-center q-mb-xs"
                >
                  <div class="col text-body2" :class="{ 'text-weight-bold': w.active }">
                    {{ w.label }}
                    <q-icon v-if="w.active" name="schedule" size="xs" color="primary" />
                  </div>
                  <q-input
                    v-model="corrOver[i]"
                    type="text"
                    inputmode="decimal"
                    :placeholder="String(w.base)"
                    stack-label
                    outlined
                    dense
                    class="factor-input"
                    :data-test="`meal-correction-factor-${i}`"
                  />
                </div>
              </template>
              <div v-if="factorsChanged" class="text-caption text-orange-9 q-mt-sm">
                Changed for this meal only.
                <a class="cursor-pointer" data-test="meal-factor-reset" @click="resetFactors"
                  >Use defaults</a
                >
              </div>
            </q-expansion-item>
          </q-step>
          <q-step :name="3" title="Dose" icon="vaccines">
            <div v-if="result.ok" class="text-center" data-test="meal-summary">
              <div class="text-caption">Suggested dose</div>
              <div class="text-h3 text-weight-bold">
                {{ result.dose.total }} <span class="text-h6">IE</span>
              </div>
              <div class="text-caption q-mt-xs">
                Blood {{ glucose === '' ? '—' : glucose }} · {{ keTotal }} KE · {{ time }}
              </div>
              <q-banner
                v-for="w in result.dose.warnings"
                :key="w"
                dense
                rounded
                class="bg-orange-2 q-mt-sm text-left"
                >{{ w }}</q-banner
              >
            </div>
            <div v-else class="text-negative">{{ result.error }}</div>
          </q-step>
          <template #navigation>
            <q-stepper-navigation class="row">
              <q-btn
                v-if="mealStep > 1"
                flat
                no-caps
                label="Back"
                data-test="meal-back"
                @click="mealStep--"
              />
              <q-btn v-else flat no-caps label="Cancel" v-close-popup />
              <q-space />
              <q-btn
                v-if="mealStep < 3"
                unelevated
                no-caps
                color="primary"
                :label="mealStep === 1 && mealGlucose.trim() === '' ? 'Skip' : 'Next'"
                :disable="mealStep === 1 && !mealGlucoseOk"
                data-test="meal-next"
                @click="mealNext"
              />
              <q-btn
                v-else
                unelevated
                no-caps
                color="primary"
                label="Add to table"
                :disable="!result.ok"
                data-test="meal-save"
                @click="saveMeal"
              />
            </q-stepper-navigation>
          </template>
        </q-stepper>
      </q-card>
    </q-dialog>

    <!-- Track blood -->
    <q-dialog v-model="glucoseDialog" position="bottom">
      <q-card class="sheet">
        <q-card-section>
          <div class="text-h6">Blood sugar</div>
          <q-input
            v-model="glucoseDraft"
            type="text"
            inputmode="decimal"
            label="mmol/L"
            outlined
            autofocus
            class="q-mt-sm"
            data-test="glucose-input"
            @keyup.enter="saveGlucose"
          />
        </q-card-section>
        <q-card-actions class="q-px-md q-pb-md">
          <q-btn flat no-caps label="Cancel" v-close-popup />
          <q-space />
          <q-btn
            unelevated
            no-caps
            size="lg"
            color="red-7"
            label="Done"
            :disable="!glucoseDraftValid"
            data-test="glucose-done"
            @click="saveGlucose"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <!-- Add KE -->
    <q-dialog v-model="keDialog" position="bottom">
      <q-card class="sheet">
        <q-card-section>
          <div class="text-h6">Add KE</div>
          <div class="row q-gutter-sm q-mt-xs">
            <q-btn
              v-for="n in KE_QUICK"
              :key="n"
              unelevated
              no-caps
              size="lg"
              color="teal-1"
              text-color="teal-10"
              :label="`+${n}`"
              data-test="ke-quick"
              @click="addKe(n)"
            />
          </div>
          <q-input
            v-model="keDraft"
            type="text"
            inputmode="decimal"
            label="Other amount (KE)"
            outlined
            class="q-mt-md"
            data-test="ke-input"
            @keyup.enter="addKe(Number(keDraft.replace(',', '.')))"
          >
            <template #append>
              <q-btn
                flat
                round
                icon="add_circle"
                color="teal-7"
                aria-label="Add amount"
                :disable="!keDraftValid"
                data-test="ke-draft-add"
                @click="addKe(Number(keDraft.replace(',', '.')))"
              />
            </template>
          </q-input>
        </q-card-section>
        <q-card-actions class="q-px-md q-pb-md">
          <q-btn unelevated no-caps size="lg" color="teal-7" label="Done" v-close-popup />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <!-- Time -->
    <q-dialog v-model="timeDialog" position="bottom">
      <q-card class="sheet">
        <q-card-section>
          <div class="text-h6">Time of meal</div>
          <q-input v-model="time" type="time" outlined class="q-mt-sm" data-test="time" />
        </q-card-section>
        <q-card-actions class="q-px-md q-pb-md">
          <q-btn flat no-caps label="Now" data-test="time-now" @click="time = nowAsTime()" />
          <q-space />
          <q-btn unelevated no-caps size="lg" color="primary" label="Done" v-close-popup />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { factorForTime } from '@/lib/factors';
import { calculateDose, type DoseResult } from '@/lib/insulin';
import GlucoseChart from '@/components/GlucoseChart.vue';
import { useSelectedPatient } from '@/lib/selectedPatient';
import {
  CORRECTION_BAND_LABELS,
  CORRECTION_BAND_STARTS,
  KE_BAND_LABELS,
  KE_BAND_STARTS,
  bandsToWindows,
  hourFromTime,
  nowAsTime,
} from '@/lib/schedule';

const STORAGE_KEY = 'sugar-tracker:settings:v2';
const KE_QUICK = [0.5, 1, 2, 3];

// --- Local factors (fallback when no patient is chosen). Taken from the care-plan sheet. ---
const defaults = {
  keFactors: [0.8, 0.4, 0.6, 0.5, 0.6, 0.4],
  correctionFactors: [12, 12],
  target: 6,
  maxCorrection: 2.5,
  step: 0.5,
};

function loadLocal() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    return { ...structuredClone(defaults), ...saved };
  } catch {
    return structuredClone(defaults);
  }
}

const local = reactive(loadLocal());
watch(local, (s) => localStorage.setItem(STORAGE_KEY, JSON.stringify(s)), { deep: true });

// --- Patient factors (chosen from the menu) ---
const { factors: pf, loadError, source, patientId, label, pickerOpen } = useSelectedPatient();

watch(patientId, () => resetFactors());

// --- Inputs. Never persisted. ---
const glucose = ref<number | ''>('');
const applyCorrection = ref(true);
const keEntries = ref<number[]>([]);
const time = ref(nowAsTime());
const insulinOnBoard = ref<number | ''>(0);
const step = ref(0.5);

const keTotal = computed(() => Number(keEntries.value.reduce((a, b) => a + b, 0).toFixed(2)));

const glucoseClass = computed(() => {
  if (glucose.value === '') return 'text-grey-6';
  if (glucose.value < 3.9) return 'text-negative';
  if (glucose.value > 13.9) return 'text-orange-9';
  return '';
});

// Per-meal factor overrides. Empty = use the patient's / local factor for the time.
const keOver = ref<string[]>([]);
const corrOver = ref<string[]>([]);
const factorsChanged = computed(() =>
  [...keOver.value, ...corrOver.value].some((v) => (v ?? '').trim() !== ''),
);

function reset() {
  glucose.value = '';
  keEntries.value = [];
  insulinOnBoard.value = 0;
  applyCorrection.value = true;
  resetFactors();
  time.value = nowAsTime();
}

function resetFactors() {
  keOver.value = [];
  corrOver.value = [];
}

// --- Dialogs ---
const glucoseDialog = ref(false);
const glucoseDraft = ref('');
const keDialog = ref(false);
const keDraft = ref('');
const timeDialog = ref(false);

const parseNum = (s: string) => Number(s.trim().replace(',', '.'));
const glucoseDraftValid = computed(
  () => glucoseDraft.value.trim() !== '' && parseNum(glucoseDraft.value) > 0,
);
const keDraftValid = computed(() => keDraft.value.trim() !== '' && parseNum(keDraft.value) > 0);

function openGlucose() {
  glucoseDraft.value = glucose.value === '' ? '' : String(glucose.value);
  glucoseDialog.value = true;
}
function saveGlucose() {
  if (!glucoseDraftValid.value) return;
  glucose.value = parseNum(glucoseDraft.value);
  glucoseDialog.value = false;
}
function openKe() {
  keDraft.value = '';
  keDialog.value = true;
}
function addKe(n: number) {
  if (!(n > 0)) return;
  keEntries.value.push(n);
  keDraft.value = '';
}

// --- Result ---
type Result =
  | { ok: true; dose: DoseResult; keFactor: number; correctionFactor: number }
  | { ok: false; error: string };

// Every factor window of the active source (patient or this device), before overrides.
type Win = { time_start: string; time_end: string; factor: number };
const schedule = computed(() => {
  if (source.value === 'patient' && pf.value) {
    return {
      ke: pf.value.keRows,
      correction: pf.value.correctionRows,
      target: pf.value.target,
      maxCorrection: pf.value.maxCorrection,
      step: Number(step.value),
    };
  }
  return {
    ke: bandsToWindows(KE_BAND_STARTS, local.keFactors.map(Number)),
    correction: bandsToWindows(CORRECTION_BAND_STARTS, local.correctionFactors.map(Number)),
    target: Number(local.target),
    maxCorrection: local.maxCorrection === '' ? null : Number(local.maxCorrection),
    step: Number(local.step),
  };
});

// Windows with this meal's overrides applied, for display and for the dose.
function withOverrides(rows: Win[], over: string[]) {
  return rows.map((w, i) => {
    const raw = (over[i] ?? '').trim();
    const factor = raw === '' ? w.factor : parseNum(raw);
    const [a, b] = [w.time_start, w.time_end].map(hourFromTime) as [number, number];
    const t = hourFromTime(time.value);
    return {
      ...w,
      base: w.factor,
      factor,
      label: `${w.time_start}–${w.time_end}`,
      active: a < b ? t >= a && t < b : t >= a || t < b,
    };
  });
}
const effectiveKe = computed(() => withOverrides(schedule.value.ke, keOver.value));
const effectiveCorrection = computed(() =>
  withOverrides(schedule.value.correction, corrOver.value),
);

const result = computed<Result>(() => {
  try {
    if (loadError.value) throw new Error(loadError.value);
    const sch = schedule.value;
    const ke = effectiveKe.value;
    const corr = effectiveCorrection.value;
    if (ke.some((w) => !(w.factor > 0))) throw new Error('KE factors must be above 0');
    if (applyCorrection.value && corr.some((w) => !(w.factor > 0))) {
      throw new Error('Correction factors must be above 0');
    }
    const keFactor = factorForTime(ke, time.value);
    const correctionFactor = factorForTime(corr, time.value);
    if (keFactor === null) throw new Error(`No KE factor set for ${time.value}.`);
    if (correctionFactor === null) throw new Error(`No correction factor set for ${time.value}.`);
    if (sch.target === null) throw new Error('No correction target set.');

    return {
      ok: true,
      keFactor,
      correctionFactor,
      dose: calculateDose({
        ke: keTotal.value,
        glucose: glucose.value === '' ? null : Number(glucose.value),
        insulinOnBoard: Number(insulinOnBoard.value || 0),
        keFactor,
        correctionFactor,
        applyCorrection: applyCorrection.value,
        target: sch.target,
        maxCorrection: sch.maxCorrection,
        step: sch.step,
      }),
    };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Invalid input' };
  }
});

const fmt = (n: number) => Number(n.toFixed(2));

// --- Add meal wizard. Rows live in memory only. ---
interface Meal {
  time: string;
  glucose: number | '';
  ke: number;
  dose: number | null;
}
const meals = ref<Meal[]>([]);
const chartPoints = computed(() =>
  meals.value.flatMap((m) => (m.glucose === '' ? [] : [{ time: m.time, value: m.glucose }])),
);

const mealDialog = ref(false);
const mealStep = ref(1);
const mealGlucose = ref('');
const mealGlucoseOk = computed(
  () => mealGlucose.value.trim() === '' || parseNum(mealGlucose.value) > 0,
);

function openMeal() {
  reset();
  mealGlucose.value = '';
  keDraft.value = '';
  mealStep.value = 1;
  mealDialog.value = true;
}
function mealNext() {
  if (mealStep.value === 1) {
    if (!mealGlucoseOk.value) return;
    glucose.value = mealGlucose.value.trim() === '' ? '' : parseNum(mealGlucose.value);
  }
  mealStep.value++;
}
function saveMeal() {
  meals.value.push({
    time: time.value,
    glucose: glucose.value,
    ke: keTotal.value,
    dose: result.value.ok ? result.value.dose.total : null,
  });
  mealDialog.value = false;
  reset();
}
</script>

<style scoped>
.calc {
  max-width: 480px;
  margin: 0 auto;
  /* room so the pinned result never covers the last control */
  padding-bottom: 240px;
}
.action-btn {
  width: 170px;
  min-height: 56px;
}
.result-bar {
  z-index: 10;
}
.result-wrap {
  position: relative;
  width: 100%;
  max-width: 480px;
  margin: 0 auto;
}
.fabs {
  position: absolute;
  right: 16px;
  top: -72px;
  z-index: 11;
}
.result {
  max-width: 480px;
  margin: 0 auto;
  border-top: 1px solid rgba(0, 0, 0, 0.12);
  padding-bottom: env(safe-area-inset-bottom);
}
.sheet {
  width: 100%;
  max-width: 480px;
  padding-bottom: env(safe-area-inset-bottom);
}
.factor-input {
  width: 96px;
}
.safe-bottom {
  height: env(safe-area-inset-bottom);
}
</style>
