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
            Your factors at {{ round.time }}
          </q-card-section>
          <q-card-section>
            <div class="row q-col-gutter-sm">
              <div class="col-6">
                <div class="text-caption text-grey-7">KE factor</div>
                <div class="text-h6" data-test="ke-factor">{{ round.factors.keFactor }} IE/KE</div>
              </div>
              <div class="col-6">
                <div class="text-caption text-grey-7">Correction factor</div>
                <div class="text-h6" data-test="correction-factor">
                  {{ round.factors.correctionFactor }} mmol/L per IE
                </div>
              </div>
              <div class="col-6">
                <div class="text-caption text-grey-7">Correction goal</div>
                <div class="text-h6" data-test="goal">{{ round.factors.target }} mmol/L</div>
              </div>
              <div class="col-6">
                <div class="text-caption text-grey-7">Correction max</div>
                <div class="text-h6" data-test="max">
                  {{ round.factors.maxCorrection ?? 'none' }}
                  <span v-if="round.factors.maxCorrection !== null">IE</span>
                </div>
              </div>
            </div>
          </q-card-section>
        </q-card>

        <q-card flat bordered>
          <q-card-section class="q-pb-none text-subtitle2"
            >Blood sugar so far (mmol/L)</q-card-section
          >
          <q-card-section class="q-pt-sm">
            <GlucoseChart :points="chartPoints" />
          </q-card-section>
        </q-card>

        <q-card flat bordered>
          <q-card-section>
            <div class="text-body1" data-test="question">
              At <b>{{ round.time }}</b> blood sugar is <b>{{ round.glucose }} mmol/L</b> and you
              eat <b>{{ round.ke }} KE</b>. How much insulin?
            </div>
            <q-input
              v-model="answer"
              type="text"
              inputmode="decimal"
              label="Insulin (IE) — type a sum if you like"
              outlined
              class="q-mt-md"
              :readonly="checked"
              :error="!!inputError"
              :error-message="inputError"
              :hint="preview"
              data-test="answer"
              @keyup.enter="check"
            />
            <div v-if="!checked" class="row q-col-gutter-xs q-mt-xs" data-test="keys">
              <div v-for="k in KEYS" :key="k" class="col">
                <q-btn
                  outline
                  dense
                  no-caps
                  color="primary"
                  class="full-width"
                  :label="k"
                  :data-test="`key-${k}`"
                  @click="press(k)"
                />
              </div>
              <div class="col">
                <q-btn
                  outline
                  dense
                  color="grey-8"
                  class="full-width"
                  icon="backspace"
                  aria-label="Delete last"
                  data-test="key-back"
                  @click="answer = answer.slice(0, -1)"
                />
              </div>
            </div>
          </q-card-section>
          <q-card-actions v-if="!checked" class="q-px-md q-pb-md">
            <q-btn
              unelevated
              color="primary"
              label="Check"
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
              {{ right ? 'Correct' : `Not quite. Answer: ${solution.dose.total} IE` }}
            </div>
          </q-card-section>
          <q-card-section class="column q-gutter-y-xs">
            <div v-if="solution.tooLow" data-test="too-low-line">
              Blood sugar is {{ round.glucose }}, under {{ LOW_GLUCOSE_MMOL }} mmol/L. Treat the low
              first: no insulin now, whatever the carbs.
            </div>
            <template v-else>
              <div data-test="carb-line">
                Carbs: {{ round.ke }} KE × {{ round.factors.keFactor }} =
                {{ fmt(solution.dose.carbDose) }} IE
              </div>
              <div v-if="solution.rebound" data-test="rebound-line">
                Correction skipped: low of {{ recent!.value }} at {{ recent!.time }}, under 2 hours
                before the meal. The liver is releasing sugar, so the rise is not a real high.
              </div>
              <div v-else data-test="correction-line">
                Correction: ({{ round.glucose }} − {{ round.factors.target }}) ÷
                {{ round.factors.correctionFactor }} = {{ fmt(solution.dose.correctionDose) }} IE
              </div>
            </template>
            <div v-if="oldLow" class="text-caption text-grey-8" data-test="old-low-line">
              The low of {{ oldLow.value }} at {{ oldLow.time }} was more than 2 hours before the
              meal, so it no longer blocks the correction.
            </div>
            <div v-for="w in solution.dose.warnings" :key="w" class="text-caption text-grey-8">
              {{ w }}
            </div>
            <div class="text-weight-medium" data-test="total-line">
              Total {{ solution.dose.total }} IE (rounded to {{ round.factors.step }})
            </div>
            <div v-if="tip" class="text-caption text-negative" data-test="tip">{{ tip }}</div>
          </q-card-section>
          <q-card-actions class="q-px-md q-pb-md">
            <q-btn
              unelevated
              color="primary"
              label="Next"
              class="full-width"
              size="lg"
              data-test="next"
              @click="next"
            />
          </q-card-actions>
        </q-card>
      </template>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import GlucoseChart from '@/components/GlucoseChart.vue';
import { factorForTime } from '@/lib/factors';
import { LOW_GLUCOSE_MMOL } from '@/lib/insulin';
import { buildSchedule, loadLocalSettings } from '@/lib/localSettings';
import {
  generateRound,
  evaluate,
  isCorrect,
  lowestLow,
  parseDose,
  recentLow,
  solve,
  type Round,
  type RoundFactors,
} from '@/lib/practice';
import { useSelectedPatient } from '@/lib/selectedPatient';

const local = loadLocalSettings();
const { factors: pf, loadError, source, patientId, label, pickerOpen } = useSelectedPatient();

const schedule = computed(() => buildSchedule(source.value, pf.value, local));

// A chosen patient whose factors have not arrived yet must not fall back to this device's.
const problem = computed(() => {
  if (loadError.value) return loadError.value;
  if (patientId.value && !pf.value) return 'Loading factors…';
  const s = schedule.value;
  if (s.target === null) return 'No correction target set for this patient.';
  if (s.ke.length === 0 || s.correction.length === 0) return 'No factors set for this patient.';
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

const KEYS = ['+', '−', '×', '÷', '(', ')'];
const press = (k: string) => (answer.value += k);
// Shows what a typed sum comes to, but only when it is more than a plain number.
const preview = computed(() => {
  const t = answer.value.trim();
  if (!/[-+*/×÷−x()]/i.test(t.replace(/^-/, ''))) return '';
  const v = evaluate(t);
  return v === null ? '' : `= ${Number(v.toFixed(3))} IE`;
});

const fmt = (n: number) => Number(n.toFixed(2));

function check() {
  if (checked.value || !solution.value) return;
  const value = parseDose(answer.value);
  if (value === null) {
    inputError.value = 'Enter the dose as a number';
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
  if (s.tooLow) return 'Under 3.9 mmol/L the answer is 0 IE. Treat the low before any insulin.';
  if (s.rebound && isCorrect(answerGiven.value, s.withCorrection.total)) {
    return 'You corrected the rebound. Within 2 hours of a low, give the carb dose only.';
  }
  const step = round.value!.factors.step;
  const carbsOnly = Math.round(s.dose.carbDose / step) * step;
  if (!s.rebound && isCorrect(answerGiven.value, carbsOnly)) {
    return 'You skipped the correction, but no low in the 2 hours before the meal blocks it.';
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
