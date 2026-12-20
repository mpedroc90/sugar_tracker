<template>
  <q-dialog :model-value="modelValue" position="bottom" @update:model-value="close">
    <q-card class="calc">
      <q-card-section class="q-pb-none">
        <div class="text-caption text-grey-7 calc-expr" data-test="calc-expr">
          {{ expr || '&nbsp;' }}
        </div>
        <div class="text-h4 text-right calc-result" data-test="calc-display">{{ display }}</div>
      </q-card-section>
      <q-card-section class="q-pt-sm">
        <div class="calc-grid">
          <q-btn
            v-for="k in KEYS"
            :key="k.label"
            unelevated
            no-caps
            size="lg"
            :color="k.color"
            :text-color="k.text"
            :icon="k.icon"
            :label="k.icon ? undefined : k.label"
            :aria-label="k.aria ? t(k.aria) : k.label"
            :data-test="`calc-${k.label}`"
            @click="press(k.label)"
          />
        </div>
      </q-card-section>
      <q-card-actions class="q-px-md q-pb-md">
        <q-btn
          flat
          no-caps
          :label="t('common.cancel')"
          data-test="calc-cancel"
          @click="close(false)"
        />
        <q-space />
        <q-btn
          unelevated
          color="primary"
          no-caps
          :label="t('calc.useResult')"
          :disable="result === null"
          data-test="calc-use"
          @click="use"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { evaluate } from '@/lib/practice';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();
const props = defineProps<{ modelValue: boolean }>();
const emit = defineEmits<{
  'update:modelValue': [boolean];
  use: [number];
}>();

interface Key {
  label: string;
  color: string;
  text: string;
  icon?: string;
  aria?: string;
}
const fn = { color: 'grey-3', text: 'grey-9' };
const op = { color: 'blue-1', text: 'primary' };
const num = { color: 'white', text: 'grey-10' };
const KEYS: Key[] = [
  { label: 'C', ...fn, aria: 'calc.clear' },
  { label: '(', ...fn },
  { label: ')', ...fn },
  { label: '÷', ...op },
  { label: '7', ...num },
  { label: '8', ...num },
  { label: '9', ...num },
  { label: '×', ...op },
  { label: '4', ...num },
  { label: '5', ...num },
  { label: '6', ...num },
  { label: '−', ...op },
  { label: '1', ...num },
  { label: '2', ...num },
  { label: '3', ...num },
  { label: '+', ...op },
  { label: '0', ...num },
  { label: '.', ...num },
  { label: '⌫', ...fn, icon: 'backspace', aria: 'calc.delete' },
  { label: '=', color: 'primary', text: 'white' },
];

const expr = ref('');
// After "=" the result stays on screen: a digit starts over, an operator carries on from it.
const done = ref(false);

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      expr.value = '';
      done.value = false;
    }
  },
);

const round = (n: number) => Number(n.toFixed(3));
const result = computed(() => {
  const v = evaluate(expr.value);
  return v === null || v < 0 ? null : round(v);
});
const display = computed(() => {
  if (expr.value === '') return '0';
  const v = evaluate(expr.value);
  return v === null ? '…' : String(round(v));
});

const isOperator = (c: string) => '+−×÷'.includes(c);

function press(k: string) {
  if (k === 'C') {
    expr.value = '';
    done.value = false;
  } else if (k === '⌫') {
    expr.value = done.value ? '' : expr.value.slice(0, -1);
    done.value = false;
  } else if (k === '=') {
    const v = evaluate(expr.value);
    if (v !== null) {
      expr.value = String(round(v));
      done.value = true;
    }
  } else {
    if (done.value && !isOperator(k)) expr.value = '';
    done.value = false;
    const last = expr.value.slice(-1);
    // Pressing a second operator replaces the first, like a real calculator.
    if (isOperator(k) && isOperator(last)) expr.value = expr.value.slice(0, -1);
    expr.value += k;
  }
}

function use() {
  if (result.value === null) return;
  emit('use', result.value);
  emit('update:modelValue', false);
}

function close(open: boolean) {
  emit('update:modelValue', open);
}
</script>

<style scoped>
.calc {
  width: 100%;
  max-width: 420px;
}
.calc-expr {
  min-height: 1.4em;
  text-align: right;
  overflow-wrap: anywhere;
}
.calc-result {
  overflow-wrap: anywhere;
}
.calc-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
}
</style>
