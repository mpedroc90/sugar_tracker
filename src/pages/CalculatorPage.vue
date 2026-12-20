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
          :label="whenLabel"
          data-test="time-chip"
          @click="timeDialog = true"
        />
      </div>

      <q-card v-if="chartPoints.length" flat bordered>
        <q-card-section class="q-pb-none text-subtitle2">{{
          t('calculator.bloodSugar')
        }}</q-card-section>
        <q-card-section class="q-pt-sm">
          <GlucoseChart :points="chartPoints" />
        </q-card-section>
      </q-card>

      <div v-if="loadingRecords" class="text-caption text-grey-7" data-test="records-loading">
        {{ t('calculator.loadingRecords') }}
      </div>
      <div v-if="recordsError" class="text-negative" data-test="records-error">
        {{ recordsError }}
      </div>

      <q-card v-if="meals.length" flat bordered>
        <q-markup-table flat dense separator="horizontal" data-test="meals-table">
          <thead>
            <tr>
              <th class="text-left" />
              <th class="text-left">{{ t('calculator.date') }}</th>
              <th class="text-right">{{ t('calculator.blood') }}</th>
              <th class="text-right">{{ t('calculator.ke') }}</th>
              <th class="text-right">{{ t('calculator.dose') }}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            <tr v-for="m in meals" :key="m.id" data-test="meal-row">
              <td class="text-left">
                <q-icon
                  :name="m.ke > 0 ? 'restaurant' : 'bloodtype'"
                  :color="m.ke > 0 ? 'primary' : 'red-7'"
                  size="sm"
                  :aria-label="m.ke > 0 ? t('calculator.meal') : t('calculator.bloodMeasure')"
                  :data-test="m.ke > 0 ? 'icon-meal' : 'icon-blood'"
                />
              </td>
              <td class="text-left" data-test="meal-date">
                {{ formatDate(m.at) }}<br /><span class="text-caption text-grey-7">{{
                  m.time
                }}</span>
              </td>
              <td
                class="text-right"
                :class="glucoseClass(m.glucose)"
                :title="m.dose.warnings.join(' ')"
                data-test="meal-glucose-cell"
              >
                <q-icon
                  v-if="m.dose.warnings.length"
                  name="warning"
                  size="xs"
                  class="q-mr-xs"
                  :aria-label="m.dose.warnings.join(' ')"
                  data-test="meal-warning"
                />{{ m.glucose === '' ? '—' : m.glucose }}
                <div
                  v-for="w in m.dose.warnings"
                  :key="w"
                  class="text-caption text-weight-regular"
                  data-test="meal-warning-text"
                >
                  {{ w }}
                </div>
              </td>
              <td class="text-right" data-test="meal-ke">{{ m.ke > 0 ? m.ke : '' }}</td>
              <td class="text-right text-weight-bold" data-test="meal-dose">
                {{ m.ke > 0 ? m.dose.total : '' }}
              </td>
              <td class="text-right text-no-wrap">
                <q-btn
                  flat
                  dense
                  round
                  size="sm"
                  icon="edit"
                  :aria-label="t('calculator.editEntry')"
                  data-test="meal-edit"
                  @click="openEdit(m)"
                />
                <q-btn
                  flat
                  dense
                  round
                  size="sm"
                  icon="close"
                  :aria-label="t('calculator.removeMeal')"
                  data-test="meal-remove"
                  @click="toRemove = m"
                />
              </td>
            </tr>
          </tbody>
        </q-markup-table>
        <q-infinite-scroll
          :key="patientId ?? 'local'"
          :offset="150"
          :disable="!hasMore"
          data-test="meals-scroll"
          @load="loadMore"
        >
          <template #loading>
            <div class="row justify-center q-my-sm"><q-spinner size="24px" /></div>
          </template>
        </q-infinite-scroll>
        <div class="text-caption text-grey-7 q-pa-sm" data-test="records-note">
          {{ persisted ? t('calculator.noteSaved') : t('calculator.noteLocal') }}
        </div>
      </q-card>

      <div class="text-caption text-grey-7" data-test="disclaimer">
        {{ t('calculator.disclaimer') }}
        {{ persisted ? t('calculator.disclaimerSaved') : t('calculator.disclaimerLocal') }}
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
            :aria-label="t('calculator.trackBlood')"
            data-test="track-blood"
            @click="openGlucose"
          />
          <q-btn
            fab
            color="primary"
            icon="restaurant"
            :aria-label="t('calculator.addMeal')"
            data-test="add-meal"
            @click="openMeal"
          />
        </div>
        <q-card v-if="!result.ok" flat square class="full-width result bg-red-1" data-test="result">
          <q-card-section class="text-negative" data-test="error">
            {{ result.error }}
            <router-link v-if="source === 'patient'" :to="`/patients/${patientId}/settings`">
              {{ t('calculator.openFactors') }}
            </router-link>
          </q-card-section>
        </q-card>
      </div>
    </q-page-sticky>

    <!-- Add meal wizard -->
    <q-dialog v-model="mealDialog" position="bottom">
      <q-card class="sheet">
        <q-stepper v-model="mealStep" flat animated alternative-labels data-test="meal-stepper">
          <q-step
            :name="1"
            :title="t('calculator.stepBlood')"
            icon="bloodtype"
            :done="mealStep > 1"
          >
            <q-input
              v-model="mealGlucose"
              type="text"
              inputmode="decimal"
              :label="t('calculator.glucoseLabel')"
              outlined
              data-test="meal-glucose"
              @keyup.enter="mealNext"
            />
            <div class="row q-col-gutter-sm q-mt-sm">
              <div class="col-7">
                <q-input
                  v-model="date"
                  type="date"
                  :label="t('common.date')"
                  stack-label
                  outlined
                  data-test="meal-date"
                />
              </div>
              <div class="col-5">
                <q-input
                  v-model="time"
                  type="time"
                  :label="t('common.time')"
                  stack-label
                  outlined
                  data-test="meal-time"
                />
              </div>
            </div>
          </q-step>
          <q-step
            :name="2"
            :title="t('calculator.stepCarbs')"
            icon="restaurant"
            :done="mealStep > 2"
          >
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
              :label="t('calculator.otherAmount')"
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
                  :aria-label="t('calculator.addAmount')"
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
              :label="t('calculator.applyCorrection')"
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
                  {{ t('calculator.factors') }}
                  <q-item-label v-if="result.ok" caption>
                    KE × {{ result.keFactor
                    }}<template v-if="applyCorrection">
                      ·
                      {{
                        t('calculator.correctionShort', { factor: result.correctionFactor })
                      }}</template
                    >
                  </q-item-label>
                </q-item-section>
              </template>
              <div class="text-caption text-grey-7 q-mb-xs">
                {{ t('calculator.keFactorsHelp') }}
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
                  {{ t('calculator.corrFactorsHelp') }}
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
                {{ t('calculator.changedOnce') }}
                <a class="cursor-pointer" data-test="meal-factor-reset" @click="resetFactors">{{
                  t('calculator.useDefaults')
                }}</a>
              </div>
            </q-expansion-item>
          </q-step>
          <q-step :name="3" :title="t('calculator.stepDose')" icon="vaccines">
            <div v-if="result.ok" class="text-center" data-test="meal-summary">
              <div class="text-caption">{{ t('calculator.suggested') }}</div>
              <div class="text-h3 text-weight-bold" data-test="meal-total">
                {{ result.dose.total }} <span class="text-h6">IE</span>
              </div>
              <div class="text-caption q-mt-xs">
                {{
                  t('calculator.summary', {
                    glucose: glucose === '' ? '—' : glucose,
                    ke: keTotal,
                    when: whenLabel,
                  })
                }}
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
            <div v-if="saveError" class="text-negative q-mt-sm" data-test="save-error">
              {{ saveError }}
            </div>
          </q-step>
          <template #navigation>
            <q-stepper-navigation class="row">
              <q-btn
                v-if="mealStep > 1"
                flat
                no-caps
                :label="t('common.back')"
                data-test="meal-back"
                @click="mealStep--"
              />
              <q-btn v-else flat no-caps :label="t('common.cancel')" v-close-popup />
              <q-space />
              <q-btn
                v-if="mealStep < 3"
                unelevated
                no-caps
                color="primary"
                :label="
                  mealStep === 1 && mealGlucose.trim() === '' ? t('common.skip') : t('common.next')
                "
                :disable="mealStep === 1 && !mealGlucoseOk"
                data-test="meal-next"
                @click="mealNext"
              />
              <q-btn
                v-else
                unelevated
                no-caps
                color="primary"
                :label="editing ? t('calculator.saveChanges') : t('calculator.addToTable')"
                :disable="!result.ok || saving"
                :loading="saving"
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
          <div class="text-h6">{{ t('calculator.glucoseTitle') }}</div>
          <q-input
            v-model="glucoseDraft"
            type="text"
            inputmode="decimal"
            :label="t('calculator.glucoseUnit')"
            outlined
            autofocus
            class="q-mt-sm"
            data-test="glucose-input"
            @keyup.enter="saveGlucose"
          />
          <div v-if="glucoseError" class="text-negative q-mt-sm" data-test="glucose-error">
            {{ glucoseError }}
          </div>
        </q-card-section>
        <q-card-actions class="q-px-md q-pb-md">
          <q-btn flat no-caps :label="t('common.cancel')" v-close-popup />
          <q-space />
          <q-btn
            unelevated
            no-caps
            size="lg"
            color="red-7"
            :label="t('common.done')"
            :disable="!glucoseDraftValid || saving"
            :loading="saving"
            data-test="glucose-done"
            @click="saveGlucose"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <!-- Time -->
    <q-dialog v-model="timeDialog" position="bottom">
      <q-card class="sheet">
        <q-card-section>
          <div class="text-h6">{{ t('calculator.dateTime') }}</div>
          <q-input v-model="date" type="date" outlined class="q-mt-sm" data-test="date" />
          <q-input v-model="time" type="time" outlined class="q-mt-sm" data-test="time" />
        </q-card-section>
        <q-card-actions class="q-px-md q-pb-md">
          <q-btn flat no-caps :label="t('common.now')" data-test="time-now" @click="setNow" />
          <q-space />
          <q-btn
            unelevated
            no-caps
            size="lg"
            color="primary"
            :label="t('common.done')"
            v-close-popup
          />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <!-- Confirm remove -->
    <q-dialog :model-value="!!toRemove" @update:model-value="toRemove = null">
      <q-card data-test="remove-confirm">
        <q-card-section>
          <div class="text-subtitle1">{{ t('calculator.removeTitle') }}</div>
          <div class="text-grey-7">{{ t('calculator.removeBody', { time: toRemove?.time }) }}</div>
        </q-card-section>
        <q-card-actions align="right">
          <q-btn
            flat
            no-caps
            :label="t('common.cancel')"
            data-test="remove-cancel"
            @click="toRemove = null"
          />
          <q-btn
            flat
            no-caps
            color="negative"
            :label="t('common.remove')"
            data-test="remove-confirm-btn"
            @click="confirmRemove"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { factorForTime } from '@/lib/factors';
import { HIGH_GLUCOSE_MMOL, LOW_GLUCOSE_MMOL, calculateDose, type DoseResult } from '@/lib/insulin';
import {
  HISTORY_HOURS,
  PAGE_SIZE,
  type RecordRow,
  addRecord,
  deleteRecord,
  updateRecord,
  listRecords,
  timeToDate,
} from '@/lib/records';
import GlucoseChart from '@/components/GlucoseChart.vue';
import { useSelectedPatient } from '@/lib/selectedPatient';
import { buildSchedule, loadLocalSettings } from '@/lib/localSettings';
import { hourFromTime, nowAsTime, todayAsDate } from '@/lib/schedule';

const { t, locale } = useI18n();

const KE_QUICK = [0.5, 1, 2, 3];

// Local factors: the fallback when no patient is chosen.
const local = loadLocalSettings();

// --- Patient factors (chosen from the menu) ---
const { factors: pf, loadError, source, patientId, label, pickerOpen } = useSelectedPatient();

watch(patientId, () => resetFactors());

// Records are saved only for a patient; "This device" keeps them in memory.
const persisted = computed(() => source.value === 'patient' && !!patientId.value);

// --- Inputs. Never persisted. ---
const glucose = ref<number | ''>('');
const applyCorrection = ref(true);
const keEntries = ref<number[]>([]);
const time = ref(nowAsTime());
const date = ref(todayAsDate());
const whenLabel = computed(() =>
  date.value === todayAsDate() || !date.value ? time.value : `${date.value} ${time.value}`,
);
function setNow() {
  time.value = nowAsTime();
  date.value = todayAsDate();
}

const keTotal = computed(() => Number(keEntries.value.reduce((a, b) => a + b, 0).toFixed(2)));

// Per-meal factor overrides. Empty = use the patient's / local factor for the time.
const keOver = ref<string[]>([]);
const corrOver = ref<string[]>([]);
const factorsChanged = computed(() =>
  [...keOver.value, ...corrOver.value].some((v) => (v ?? '').trim() !== ''),
);

function reset() {
  glucose.value = '';
  keEntries.value = [];
  applyCorrection.value = true;
  resetFactors();
}

function resetFactors() {
  keOver.value = [];
  corrOver.value = [];
}

// --- Dialogs ---
const glucoseDialog = ref(false);
const glucoseDraft = ref('');
const keDraft = ref('');
const timeDialog = ref(false);

const parseNum = (s: string) => Number(s.trim().replace(',', '.'));
const glucoseDraftValid = computed(
  () => glucoseDraft.value.trim() !== '' && parseNum(glucoseDraft.value) > 0,
);
const keDraftValid = computed(() => keDraft.value.trim() !== '' && parseNum(keDraft.value) > 0);

const glucoseError = ref('');

function openGlucose() {
  glucoseDraft.value = '';
  glucoseError.value = '';
  glucoseDialog.value = true;
}
// Track blood on its own saves a record with no carbs (correction only).
async function saveGlucose() {
  if (!glucoseDraftValid.value || saving.value) return;
  reset();
  glucose.value = parseNum(glucoseDraft.value);
  const err = await recordMeal();
  reset();
  if (!err) setNow();
  if (err) {
    glucoseError.value = err;
    return;
  }
  glucoseDialog.value = false;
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
const schedule = computed(() => buildSchedule(source.value, pf.value, local));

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
    if (ke.some((w) => !(w.factor > 0))) throw new Error(t('calculator.kePositive'));
    if (applyCorrection.value && corr.some((w) => !(w.factor > 0))) {
      throw new Error(t('calculator.corrPositive'));
    }
    const keFactor = factorForTime(ke, time.value);
    const correctionFactor = factorForTime(corr, time.value);
    if (keFactor === null) throw new Error(t('calculator.noKeFactor', { time: time.value }));
    if (correctionFactor === null)
      throw new Error(t('calculator.noCorrFactor', { time: time.value }));
    if (sch.target === null) throw new Error(t('calculator.noTarget'));

    return {
      ok: true,
      keFactor,
      correctionFactor,
      dose: calculateDose({
        ke: keTotal.value,
        glucose: glucose.value === '' ? null : Number(glucose.value),
        insulinOnBoard: 0,
        keFactor,
        correctionFactor,
        applyCorrection: applyCorrection.value,
        target: sch.target,
        maxCorrection: sch.maxCorrection,
        step: sch.step,
      }),
    };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : t('errors.invalidInput') };
  }
});

// --- Records: saved per patient, in memory for "This device". ---
interface Meal {
  id: string;
  /** ISO timestamp, used for the date column and ordering. */
  at: string;
  date?: string;
  time: string;
  glucose: number | '';
  ke: number;
  dose: Pick<DoseResult, 'total' | 'carbDose' | 'correctionDose' | 'warnings'>;
  keFactor: number;
  correctionFactor: number;
  correctionApplied?: boolean | undefined;
}
/** Newest first. */
const meals = ref<Meal[]>([]);
const hasMore = ref(false);
let loadingMore = false;

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(locale.value, { day: 'numeric', month: 'short' });

function rowToMeal(r: RecordRow): Meal {
  return {
    id: r.id,
    at: r.at,
    time: r.time,
    glucose: r.glucose,
    ke: r.ke,
    dose: {
      total: r.total,
      carbDose: r.carbDose,
      correctionDose: r.correctionDose,
      warnings: glucoseWarnings(r.glucose),
    },
    keFactor: r.keFactor,
    correctionFactor: r.correctionFactor,
    correctionApplied: r.correctionApplied,
  };
}
const loadingRecords = ref(false);
const recordsError = ref('');
const saving = ref(false);
const saveError = ref('');
let localId = 0;

/** Low: red. High: orange. In range or empty: no class. */
function glucoseClass(g: number | ''): string {
  if (g === '') return '';
  if (g < LOW_GLUCOSE_MMOL) return 'text-negative text-weight-bold';
  if (g > HIGH_GLUCOSE_MMOL) return 'text-orange-9 text-weight-bold';
  return '';
}

function glucoseWarnings(g: number | ''): string[] {
  if (g === '') return [];
  if (g < LOW_GLUCOSE_MMOL) return [t('calculator.glucoseLow')];
  if (g > HIGH_GLUCOSE_MMOL) return [t('calculator.glucoseHigh')];
  return [];
}

async function loadRecords() {
  recordsError.value = '';
  const id = patientId.value;
  if (!persisted.value || !id) {
    meals.value = [];
    return;
  }
  loadingRecords.value = true;
  try {
    const rows = await listRecords(id);
    if (id !== patientId.value) return; // patient changed while loading
    meals.value = rows.map(rowToMeal);
    hasMore.value = rows.length >= PAGE_SIZE;
  } catch (e) {
    recordsError.value = e instanceof Error ? e.message : t('calculator.loadRecordsFailed');
  } finally {
    loadingRecords.value = false;
  }
}

/** Infinite scroll: fetch the next older page. */
async function loadMore(_index: number, done: (stop?: boolean) => void) {
  const id = patientId.value;
  const last = meals.value[meals.value.length - 1];
  if (!persisted.value || !id || !last || loadingMore || !hasMore.value) return done(true);
  loadingMore = true;
  try {
    const rows = await listRecords(id, { before: last.at });
    if (id !== patientId.value) return done(true);
    const seen = new Set(meals.value.map((m) => m.id));
    meals.value.push(...rows.filter((r) => !seen.has(r.id)).map(rowToMeal));
    hasMore.value = rows.length >= PAGE_SIZE;
    done(!hasMore.value);
  } catch (e) {
    recordsError.value = e instanceof Error ? e.message : t('calculator.loadRecordsFailed');
    done(true);
  } finally {
    loadingMore = false;
  }
}
watch([persisted, patientId], () => void loadRecords(), { immediate: true });

/** Saves the current inputs as a record. Returns an error message, or null on success. */
async function recordMeal(): Promise<string | null> {
  const r = result.value;
  if (!r.ok) return r.error;
  const entry = {
    date: date.value,
    time: time.value,
    glucose: glucose.value,
    ke: keTotal.value,
    keFactor: r.keFactor,
    correctionFactor: r.correctionFactor,
  };
  const edited = editing.value;
  if (persisted.value && patientId.value) {
    saving.value = true;
    try {
      const values = {
        ...entry,
        total: r.dose.total,
        carbDose: r.dose.carbDose,
        correctionDose: r.dose.correctionDose,
        correctionApplied: applyCorrection.value,
      };
      if (edited) await updateRecord(edited.id, values);
      else await addRecord({ patientId: patientId.value, ...values });
    } catch (e) {
      return e instanceof Error ? e.message : t('calculator.saveRecordFailed');
    } finally {
      saving.value = false;
    }
    await loadRecords();
    return null;
  }
  const meal: Meal = {
    id: edited ? edited.id : `local-${localId++}`,
    at: timeToDate(entry.time, new Date(), entry.date).toISOString(),
    ...entry,
    dose: r.dose,
    correctionApplied: applyCorrection.value,
  };
  if (edited) {
    meals.value = [...meals.value.filter((x) => x.id !== edited.id), meal].sort((a, b) =>
      b.at.localeCompare(a.at),
    );
  } else {
    meals.value.unshift(meal);
  }
  return null;
}

const toRemove = ref<Meal | null>(null);

async function confirmRemove() {
  const m = toRemove.value;
  toRemove.value = null;
  if (m) await removeMeal(m);
}

async function removeMeal(m: Meal) {
  recordsError.value = '';
  if (!persisted.value) {
    meals.value = meals.value.filter((x) => x.id !== m.id);
    return;
  }
  try {
    await deleteRecord(m.id);
    meals.value = meals.value.filter((x) => x.id !== m.id);
  } catch (e) {
    recordsError.value = e instanceof Error ? e.message : t('calculator.removeRecordFailed');
  }
}
// Chart: readings of the last 24 h, oldest first (its x axis is time of day only).
const chartPoints = computed(() => {
  const since = Date.now() - HISTORY_HOURS * 3600 * 1000;
  return meals.value
    .filter((m) => m.glucose !== '' && new Date(m.at).getTime() >= since)
    .map((m) => ({ time: m.time, value: m.glucose as number }))
    .reverse();
});

const mealDialog = ref(false);
const mealStep = ref(1);
const mealGlucose = ref('');
const mealGlucoseOk = computed(
  () => mealGlucose.value.trim() === '' || parseNum(mealGlucose.value) > 0,
);

/** The row being edited; null when adding a new one. */
const editing = ref<Meal | null>(null);

function openMeal() {
  editing.value = null;
  reset();
  setNow();
  saveError.value = '';
  mealGlucose.value = '';
  keDraft.value = '';
  mealStep.value = 1;
  mealDialog.value = true;
}
/** Loads a row into the same wizard; the last step saves it over the original. */
function openEdit(m: Meal) {
  editing.value = m;
  reset();
  const d = new Date(m.at);
  date.value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  time.value = m.time;
  glucose.value = m.glucose;
  mealGlucose.value = m.glucose === '' ? '' : String(m.glucose);
  keEntries.value = m.ke > 0 ? [m.ke] : [];
  applyCorrection.value = m.correctionApplied !== false;
  keDraft.value = '';
  saveError.value = '';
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
async function saveMeal() {
  if (saving.value) return;
  saveError.value = '';
  const err = await recordMeal();
  if (err) {
    saveError.value = err;
    return;
  }
  mealDialog.value = false;
  editing.value = null;
  reset();
  setNow();
}
</script>

<style scoped>
.calc {
  max-width: 480px;
  margin: 0 auto;
  /* room so the pinned result never covers the last control */
  padding-bottom: 340px;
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
