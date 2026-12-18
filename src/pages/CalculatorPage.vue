<template>
  <q-page class="q-pa-md">
    <div class="calc column q-gutter-md">
      <q-banner rounded class="bg-orange-1 text-orange-10" data-test="disclaimer">
        Estimate only. Not medical advice. Factors must come from your care team. Always check the
        dose before injecting.
      </q-banner>

      <q-card flat bordered>
        <q-card-section class="q-gutter-sm">
          <div class="text-subtitle1">This meal</div>
          <q-input
            v-model.number="ke"
            type="number"
            label="KE"
            outlined
            min="0"
            step="0.5"
            data-test="ke"
          />
          <q-input
            v-model.number="glucose"
            type="number"
            label="Current blood sugar (mmol/L)"
            hint="Leave empty to skip correction"
            outlined
            min="0"
            step="0.1"
            data-test="glucose"
          />
          <q-checkbox
            v-model="applyCorrection"
            label="Apply correction"
            data-test="apply-correction"
          />
          <q-input v-model="time" type="time" label="Time of meal" outlined data-test="time" />
          <q-input
            v-model.number="insulinOnBoard"
            type="number"
            label="Insulin on board (IE)"
            outlined
            min="0"
            step="0.1"
            data-test="iob"
          />
        </q-card-section>
      </q-card>

      <q-card flat bordered :class="result.ok ? 'bg-teal-1' : 'bg-red-1'" data-test="result">
        <q-card-section v-if="result.ok" class="text-center">
          <div class="text-caption">Suggested dose</div>
          <div class="text-h3 text-weight-bold" data-test="total">
            {{ result.dose.total }} <span class="text-h6">IE</span>
          </div>
          <div class="text-caption q-mt-sm" data-test="breakdown">
            KE {{ fmt(result.dose.carbDose) }} (factor {{ result.keFactor }}) + correction
            {{ fmt(result.dose.correctionDose) }} − on board {{ fmt(result.dose.insulinOnBoard) }}
          </div>
          <q-banner
            v-for="w in result.dose.warnings"
            :key="w"
            rounded
            class="bg-orange-2 q-mt-sm text-left"
            >{{ w }}</q-banner
          >
        </q-card-section>
        <q-card-section v-else class="text-negative" data-test="error">{{
          result.error
        }}</q-card-section>
      </q-card>

      <q-expansion-item label="My factors" icon="tune" header-class="text-subtitle1">
        <q-card flat bordered>
          <q-card-section class="q-gutter-sm">
            <div class="text-subtitle2">KE factors (IE per 1 KE)</div>
            <q-input
              v-for="(label, i) in KE_BAND_LABELS"
              :key="label"
              v-model.number="settings.keFactors[i]"
              type="number"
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
              v-model.number="settings.correctionFactors[i]"
              type="number"
              :label="label"
              outlined
              dense
              step="0.1"
              :data-test="`correction-factor-${i}`"
            />
            <q-input
              v-model.number="settings.target"
              type="number"
              label="Correction target (mmol/L)"
              outlined
              dense
              step="0.1"
              data-test="target"
            />
            <q-input
              v-model.number="settings.maxCorrection"
              type="number"
              label="Max correction (IE)"
              outlined
              dense
              step="0.1"
              data-test="max-correction"
            />
            <q-select
              v-model="settings.step"
              :options="[0.1, 0.5, 1]"
              label="Round to (IE)"
              outlined
              dense
              data-test="step"
            />
          </q-card-section>
        </q-card>
      </q-expansion-item>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { calculateDose, factorAt, type DoseResult } from '@/lib/insulin';
import {
  CORRECTION_BAND_LABELS,
  CORRECTION_BAND_STARTS,
  KE_BAND_LABELS,
  KE_BAND_STARTS,
  hourFromTime,
  nowAsTime,
  toBands,
} from '@/lib/schedule';

const STORAGE_KEY = 'sugar-tracker:settings:v2';

// Taken from the care-plan sheet (Fiasp). Verify with your care team.
const defaults = {
  keFactors: [0.8, 0.4, 0.6, 0.5, 0.6, 0.4],
  correctionFactors: [12, 12],
  target: 6,
  maxCorrection: 2.5,
  step: 0.5,
};

function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    return { ...structuredClone(defaults), ...saved };
  } catch {
    return structuredClone(defaults);
  }
}

const settings = reactive(loadSettings());
watch(settings, (s) => localStorage.setItem(STORAGE_KEY, JSON.stringify(s)), { deep: true });

const ke = ref<number | ''>(0);
const glucose = ref<number | ''>('');
const applyCorrection = ref(true);
const time = ref(nowAsTime());
const insulinOnBoard = ref<number | ''>(0);

type Result = { ok: true; dose: DoseResult; keFactor: number } | { ok: false; error: string };

const result = computed<Result>(() => {
  try {
    const hour = hourFromTime(time.value);
    const keFactor = factorAt(toBands(KE_BAND_STARTS, settings.keFactors.map(Number)), hour);
    const correctionFactor = factorAt(
      toBands(CORRECTION_BAND_STARTS, settings.correctionFactors.map(Number)),
      hour,
    );
    return {
      ok: true,
      keFactor,
      dose: calculateDose({
        ke: Number(ke.value || 0),
        glucose: glucose.value === '' ? null : Number(glucose.value),
        insulinOnBoard: Number(insulinOnBoard.value || 0),
        keFactor,
        correctionFactor,
        applyCorrection: applyCorrection.value,
        target: Number(settings.target),
        maxCorrection: settings.maxCorrection === '' ? null : Number(settings.maxCorrection),
        step: Number(settings.step),
      }),
    };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Invalid input' };
  }
});

const fmt = (n: number) => Number(n.toFixed(2));
</script>

<style scoped>
.calc {
  max-width: 480px;
  margin: 0 auto;
}
</style>
