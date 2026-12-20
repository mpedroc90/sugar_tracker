<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuth } from '@/lib/auth';
import { trimTime, validateWindows, type FactorRow } from '@/lib/factors';
import { getSettings, listFactors, replaceFactors, saveSettings } from '@/lib/patients';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const { session, ready } = useAuth();
const patientId = String(route.params.id);

const maxCorrection = ref<number | ''>('');
const correctionTarget = ref<number | ''>('');
const ke = reactive<FactorRow[]>([]);
const correction = reactive<FactorRow[]>([]);

const loading = ref(true);
const saving = ref(false);
const error = ref('');
const saved = ref(false);

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const [s, keRows, corrRows] = await Promise.all([
      getSettings(patientId),
      listFactors(patientId, 'ke'),
      listFactors(patientId, 'correction'),
    ]);
    maxCorrection.value = s?.max_correction ?? '';
    correctionTarget.value = s?.correction_target ?? '';
    const norm = (r: { time_start: string; time_end: string; factor: number }): FactorRow => ({
      time_start: trimTime(r.time_start),
      time_end: trimTime(r.time_end),
      factor: Number(r.factor),
    });
    ke.splice(0, ke.length, ...keRows.map(norm));
    correction.splice(0, correction.length, ...corrRows.map(norm));
  } catch (e) {
    error.value = e instanceof Error ? e.message : t('settings.loadFailed');
  } finally {
    loading.value = false;
  }
}

const addRow = (rows: FactorRow[]) => rows.push({ time_start: '', time_end: '', factor: '' });
const removeRow = (rows: FactorRow[], i: number) => rows.splice(i, 1);

async function save() {
  error.value = '';
  saved.value = false;
  if (maxCorrection.value === '' || Number(maxCorrection.value) < 0)
    return void (error.value = t('settings.maxInvalid'));
  if (correctionTarget.value === '' || !(Number(correctionTarget.value) > 0))
    return void (error.value = t('settings.targetInvalid'));
  const keErr = validateWindows(ke);
  if (keErr) return void (error.value = t('settings.keErr', { msg: keErr }));
  const corrErr = validateWindows(correction);
  if (corrErr) return void (error.value = t('settings.corrErr', { msg: corrErr }));

  saving.value = true;
  try {
    await saveSettings({
      patient_id: patientId,
      max_correction: Number(maxCorrection.value),
      correction_target: Number(correctionTarget.value),
    });
    const clean = (rows: FactorRow[]) =>
      rows.map((r) => ({
        time_start: r.time_start,
        time_end: r.time_end,
        factor: Number(r.factor),
      }));
    await replaceFactors(patientId, 'ke', clean(ke));
    await replaceFactors(patientId, 'correction', clean(correction));
    saved.value = true;
  } catch (e) {
    error.value = e instanceof Error ? e.message : t('settings.saveFailed');
  } finally {
    saving.value = false;
  }
}

onMounted(() => {
  watch(
    [ready, session],
    ([isReady, s]) => {
      if (!isReady) return;
      if (!s) void router.replace({ path: '/login', query: { redirect: route.fullPath } });
      else void load();
    },
    { immediate: true },
  );
});
</script>

<template>
  <q-page class="q-pa-md">
    <div class="settings column q-gutter-md">
      <div class="row items-center">
        <q-btn flat dense round icon="arrow_back" to="/patients" :aria-label="t('settings.back')" />
        <div class="text-h6">{{ t('settings.title') }}</div>
      </div>

      <q-spinner v-if="loading" />
      <q-form v-else class="column q-gutter-md" @submit.prevent="save">
        <q-card flat bordered>
          <q-card-section class="q-gutter-sm">
            <div class="text-subtitle1">{{ t('settings.correction') }}</div>
            <q-input
              v-model.number="correctionTarget"
              type="number"
              :label="t('settings.target')"
              outlined
              dense
              step="0.1"
              data-test="target"
            />
            <q-input
              v-model.number="maxCorrection"
              type="number"
              :label="t('settings.maxCorrection')"
              outlined
              dense
              step="0.1"
              data-test="max-correction"
            />
          </q-card-section>
        </q-card>

        <q-card
          v-for="group in [
            { key: 'ke', title: t('settings.keFactors'), rows: ke },
            {
              key: 'correction',
              title: t('settings.correctionFactors'),
              rows: correction,
            },
          ]"
          :key="group.key"
          flat
          bordered
        >
          <q-card-section class="q-gutter-sm">
            <div class="text-subtitle1">{{ group.title }}</div>
            <div
              v-for="(r, i) in group.rows"
              :key="i"
              class="row q-gutter-xs no-wrap items-center"
              :data-test="`${group.key}-row`"
            >
              <q-input
                v-model="r.time_start"
                type="time"
                :label="t('settings.from')"
                outlined
                dense
                class="col"
              />
              <q-input
                v-model="r.time_end"
                type="time"
                :label="t('settings.to')"
                outlined
                dense
                class="col"
              />
              <q-input
                v-model.number="r.factor"
                type="number"
                :label="t('settings.factor')"
                outlined
                dense
                step="0.1"
                class="col"
              />
              <q-btn
                flat
                dense
                round
                icon="delete"
                :aria-label="t('settings.removeRow')"
                @click="removeRow(group.rows, i)"
              />
            </div>
            <q-btn
              flat
              no-caps
              color="primary"
              :label="t('settings.addWindow')"
              :data-test="`add-${group.key}`"
              @click="addRow(group.rows)"
            />
          </q-card-section>
        </q-card>

        <q-banner v-if="error" class="bg-negative text-white" rounded data-test="error">
          {{ error }}
        </q-banner>
        <q-banner v-if="saved" class="bg-positive text-white" rounded data-test="saved">
          {{ t('common.saved') }}
        </q-banner>
        <q-btn
          type="submit"
          color="primary"
          :label="t('common.save')"
          :loading="saving"
          data-test="save"
        />
      </q-form>
    </div>
  </q-page>
</template>

<style scoped>
.settings {
  max-width: 560px;
  margin: 0 auto;
}
</style>
