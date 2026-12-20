<template>
  <svg
    :viewBox="`0 0 ${W} ${H}`"
    class="glucose-chart"
    role="img"
    :aria-label="t('chart.label', { n: points.length })"
    data-test="glucose-chart"
  >
    <!-- in-range band -->
    <rect
      :x="PAD.l"
      :y="y(HIGH_GLUCOSE_MMOL)"
      :width="W - PAD.l - PAD.r"
      :height="y(LOW_GLUCOSE_MMOL) - y(HIGH_GLUCOSE_MMOL)"
      fill="#c8e6c9"
      opacity="0.6"
    />
    <!-- y ticks -->
    <g font-size="10" fill="#757575" text-anchor="end">
      <g v-for="t in ticks" :key="t">
        <line :x1="PAD.l" :x2="W - PAD.r" :y1="y(t)" :y2="y(t)" stroke="#e0e0e0" />
        <text :x="PAD.l - 4" :y="y(t) + 3">{{ t }}</text>
      </g>
    </g>
    <polyline
      v-if="points.length > 1"
      :points="line"
      fill="none"
      stroke="#1976d2"
      stroke-width="2"
      stroke-linejoin="round"
    />
    <g v-for="(p, i) in coords" :key="i" data-test="chart-point">
      <circle :cx="p.x" :cy="p.y" r="4" :fill="p.color" stroke="#fff" stroke-width="1.5" />
      <text :x="p.x" :y="p.y - 8" font-size="10" text-anchor="middle" fill="#212121">
        {{ p.value }}
      </text>
      <text :x="p.x" :y="H - 6" font-size="10" text-anchor="middle" fill="#757575">
        {{ p.time }}
      </text>
    </g>
  </svg>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { HIGH_GLUCOSE_MMOL, LOW_GLUCOSE_MMOL } from '@/lib/insulin';

const { t } = useI18n();
const props = defineProps<{ points: { time: string; value: number }[] }>();

const W = 320;
const H = 170;
const PAD = { l: 28, r: 12, t: 18, b: 22 };

const lo = computed(() => Math.min(2, ...props.points.map((p) => Math.floor(p.value) - 1)));
const hi = computed(() => Math.max(15, ...props.points.map((p) => Math.ceil(p.value) + 1)));

const y = (v: number) => PAD.t + ((hi.value - v) / (hi.value - lo.value)) * (H - PAD.t - PAD.b);
const x = (i: number) =>
  props.points.length === 1
    ? (W + PAD.l - PAD.r) / 2
    : PAD.l + 8 + (i / (props.points.length - 1)) * (W - PAD.l - PAD.r - 16);

const ticks = computed(() => {
  const out: number[] = [];
  for (let t = Math.ceil(lo.value / 5) * 5; t <= hi.value; t += 5) out.push(t);
  return out;
});

const coords = computed(() =>
  props.points.map((p, i) => ({
    x: x(i),
    y: y(p.value),
    value: p.value,
    time: p.time,
    color:
      p.value < LOW_GLUCOSE_MMOL ? '#c10015' : p.value > HIGH_GLUCOSE_MMOL ? '#f57c00' : '#1976d2',
  })),
);
const line = computed(() => coords.value.map((c) => `${c.x},${c.y}`).join(' '));
</script>

<style scoped>
.glucose-chart {
  width: 100%;
  height: auto;
  display: block;
}
</style>
