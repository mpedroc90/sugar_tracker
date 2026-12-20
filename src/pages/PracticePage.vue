<template>
  <q-page class="q-pa-md">
    <div class="practice column no-wrap q-gutter-y-md">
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
        <q-chip outline icon="emoji_events" data-test="score">
          {{ score.correct }} / {{ score.total }}
        </q-chip>
      </div>

      <q-banner v-if="problem" class="bg-orange-1 text-orange-10" rounded data-test="problem">
        {{ problem }}
      </q-banner>

      <template v-if="round && !problem">
        <q-card flat bordered data-test="factors">
          <q-card-section class="q-pb-none text-subtitle2">
            {{ t('practice.factorsAt', { time: round.time }) }}
          </q-card-section>
          <q-card-section>
            <div class="row q-col-gutter-sm">
              <div class="col-6">
                <div class="text-caption text-grey-7">{{ t('practice.keFactor') }}</div>
                <div class="text-h6" data-test="ke-factor">{{ round.factors.keFactor }} IE/KE</div>
              </div>
              <div class="col-6">
                <div class="text-caption text-grey-7">{{ t('practice.correctionFactor') }}</div>
                <div class="text-h6" data-test="correction-factor">
                  {{ round.factors.correctionFactor }} {{ t('practice.perIe') }}
                </div>
              </div>
              <div class="col-6">
                <div class="text-caption text-grey-7">{{ t('practice.goal') }}</div>
                <div class="text-h6" data-test="goal">{{ round.factors.target }} mmol/L</div>
              </div>
              <div class="col-6">
                <div class="text-caption text-grey-7">{{ t('practice.max') }}</div>
                <div class="text-h6" data-test="max">
                  {{ round.factors.maxCorrection ?? t('practice.none') }}
                  <span v-if="round.factors.maxCorrection !== null">IE</span>
                </div>
              </div>
            </div>
          </q-card-section>
        </q-card>

        <q-card flat bordered>
          <q-card-section class="q-pb-none text-subtitle2">{{
            t('practice.chartTitle')
          }}</q-card-section>
          <q-card-section class="q-pt-sm">
            <GlucoseChart :points="chartPoints" />
          </q-card-section>
        </q-card>

        <q-card flat bordered>
          <q-card-section>
            <i18n-t keypath="practice.question" tag="div" class="text-body1" data-test="question">
              <template #time>
                <b>{{ round.time }}</b>
              </template>
              <template #glucose>
                <b>{{ round.glucose }} mmol/L</b>
              </template>
              <template #ke>
                <b>{{ round.ke }} KE</b>
              </template>
            </i18n-t>
            <q-input
              v-model="answer"
              type="text"
              inputmode="decimal"
              :label="t('practice.insulin')"
              outlined
              class="q-mt-md"
              :readonly="checked"
              :error="!!inputError"
              :error-message="inputError"
              data-test="answer"
              @keyup.enter="check"
            >
              <template v-if="!checked" #append>
                <q-btn
                  flat
                  round
                  dense
                  icon="calculate"
                  :aria-label="t('practice.openCalculator')"
                  data-test="open-calc"
                  @click="calcOpen = true"
                />
              </template>
            </q-input>
          </q-card-section>
          <q-card-actions v-if="!checked" class="q-px-md q-pb-md">
            <q-btn
              unelevated
              color="primary"
              :label="t('practice.check')"
              class="full-width"
              size="lg"
              data-test="check"
              @click="check"
            />
          </q-card-actions>
        </q-card>

        <q-card v-if="checked && solution" flat bordered data-test="feedback">
          <q-card-section :class="right ? 'bg-green-1 text-green-10' : 'bg-red-1 text-red-10'">
            <div class="text-h6" data-test="verdict">
              {{
                right
                  ? t('practice.correct')
                  : t('practice.notQuite', { total: solution.dose.total })
              }}
            </div>
          </q-card-section>
          <q-card-section class="column q-gutter-y-xs">
            <div v-if="solution.tooLow" data-test="too-low-line">
              {{ t('practice.tooLowLine', { glucose: round.glucose, low: LOW_GLUCOSE_MMOL }) }}
            </div>
            <template v-else>
              <div data-test="carb-line">
                {{
                  t('practice.carbLine', {
                    ke: round.ke,
                    factor: round.factors.keFactor,
                    dose: fmt(solution.dose.carbDose),
                  })
                }}
              </div>
              <div v-if="solution.rebound" data-test="rebound-line">
                {{ t('practice.reboundLine', { value: recent!.value, time: recent!.time }) }}
              </div>
              <div v-else data-test="correction-line">
                {{
                  t('practice.correctionLine', {
                    glucose: round.glucose,
                    target: round.factors.target,
                    factor: round.factors.correctionFactor,
                    dose: fmt(solution.dose.correctionDose),
                  })
                }}
              </div>
            </template>
            <div v-if="oldLow" class="text-caption text-grey-8" data-test="old-low-line">
              {{ t('practice.oldLow', { value: oldLow.value, time: oldLow.time }) }}
            </div>
            <div v-for="w in solution.dose.warnings" :key="w" class="text-caption text-grey-8">
              {{ w }}
            </div>
            <div class="text-weight-medium" data-test="total-line">
              {{ t('practice.total', { total: solution.dose.total, step: round.factors.step }) }}
            </div>
            <div v-if="tip" class="text-caption text-negative" data-test="tip">{{ tip }}</div>
          </q-card-section>
          <q-card-actions class="q-px-md q-pb-md">
            <q-btn
              unelevated
              color="primary"
              :label="t('common.next')"
              class="full-width"
              size="lg"
              data-test="next"
              @click="next"
            />
          </q-card-actions>
        </q-card>
      </template>
    </div>
    <CalculatorSheet v-model="calcOpen" @use="(n) => (answer = String(n))" />
  </q-page>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import CalculatorSheet from '@/components/CalculatorSheet.vue';
import GlucoseChart from '@/components/GlucoseChart.vue';
import { factorForTime } from '@/lib/factors';
import { LOW_GLUCOSE_MMOL } from '@/lib/insulin';
import { buildSchedule, loadLocalSettings } from '@/lib/localSettings';
import {
  generateRound,
  isCorrect,
  lowestLow,
  parseDose,
  recentLow,
  solve,
  type Round,
  type RoundFactors,
} from '@/lib/practice';
import { useSelectedPatient } from '@/lib/selectedPatient';

const { t } = useI18n();
const local = loadLocalSettings();
const { factors: pf, loadError, source, patientId, label, pickerOpen } = useSelectedPatient();

const schedule = computed(() => buildSchedule(source.value, pf.value, local));

// A chosen patient whose factors have not arrived yet must not fall back to this device's.
const problem = computed(() => {
  if (loadError.value) return loadError.value;
  if (patientId.value && !pf.value) return t('practice.loading');
  const s = schedule.value;
  if (s.target === null) return t('practice.noTarget');
  if (s.ke.length === 0 || s.correction.length === 0) return t('practice.noFactors');
  return '';
});

function factorsAt(hhmm: string): RoundFactors | null {
  const s = schedule.value;
  const keFactor = factorForTime(s.ke, hhmm);
  const correctionFactor = factorForTime(s.correction, hhmm);
  if (!(keFactor && correctionFactor) || s.target === null) return null;
  return {
    keFactor,
    correctionFactor,
    target: s.target,
    maxCorrection: s.maxCorrection,
    step: s.step,
  };
}

const round = ref<Round | null>(null);
const answer = ref('');
const checked = ref(false);
const inputError = ref('');
const score = ref({ correct: 0, total: 0 });
const right = ref(false);
const answerGiven = ref<number | null>(null);

function next() {
  answer.value = '';
  checked.value = false;
  inputError.value = '';
  round.value = problem.value ? null : generateRound(factorsAt);
}

// New factors (patient chosen or loaded) mean a new exercise and a fresh score.
watch(
  [schedule, problem],
  () => {
    score.value = { correct: 0, total: 0 };
    next();
  },
  { immediate: true },
);

const solution = computed(() => (round.value ? solve(round.value) : null));
const recent = computed(() => recentLow(round.value!.history, round.value!.time));
const oldLow = computed(() =>
  solution.value && !solution.value.rebound && round.value!.glucose >= LOW_GLUCOSE_MMOL
    ? lowestLow(round.value!.history)
    : null,
);
const chartPoints = computed(() =>
  round.value
    ? [...round.value.history, { time: round.value.time, value: round.value.glucose }]
    : [],
);

const calcOpen = ref(false);

const fmt = (n: number) => Number(n.toFixed(2));

function check() {
  if (checked.value || !solution.value) return;
  const value = parseDose(answer.value);
  if (value === null) {
    inputError.value = t('practice.enterNumber');
    return;
  }
  inputError.value = '';
  right.value = isCorrect(value, solution.value.dose.total);
  checked.value = true;
  score.value = {
    correct: score.value.correct + (right.value ? 1 : 0),
    total: score.value.total + 1,
  };
  answerGiven.value = value;
}

const tip = computed(() => {
  const s = solution.value;
  if (right.value || !s || answerGiven.value === null) return '';
  if (s.tooLow) return t('practice.tipLow');
  if (s.rebound && isCorrect(answerGiven.value, s.withCorrection.total)) {
    return t('practice.tipRebound');
  }
  const step = round.value!.factors.step;
  const carbsOnly = Math.round(s.dose.carbDose / step) * step;
  if (!s.rebound && isCorrect(answerGiven.value, carbsOnly)) {
    return t('practice.tipSkipped');
  }
  return '';
});
</script>

<style scoped>
.practice {
  max-width: 480px;
  margin: 0 auto;
}
</style>
