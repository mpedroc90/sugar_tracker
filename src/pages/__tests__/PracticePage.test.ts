import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { ref } from 'vue';

const session = ref<unknown>(null);
vi.mock('@/lib/auth', () => ({ useAuth: () => ({ session }) }));
vi.mock('@/lib/patients', () => ({
  listPatients: vi.fn(),
  getSettings: vi.fn(),
  listFactors: vi.fn(),
}));

import { _resetSelectedPatient } from '@/lib/selectedPatient';
import PracticePage from '../PracticePage.vue';

const passthrough = { template: '<div><slot /></div>' };
const mountPage = () =>
  mount(PracticePage, {
    global: {
      stubs: {
        QPage: passthrough,
        QCard: passthrough,
        QCardSection: passthrough,
        QCardActions: passthrough,
        QBanner: passthrough,
        QChip: { props: ['label'], template: '<button>{{ label }}<slot /></button>' },
        QBtn: { template: '<button><slot /></button>' },
        QInput: {
          props: ['modelValue'],
          emits: ['update:modelValue'],
          template:
            '<input :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />',
        },
      },
    },
  });

const text = (w: ReturnType<typeof mountPage>, id: string) => w.get(`[data-test="${id}"]`).text();

describe('PracticePage', () => {
  beforeEach(() => {
    localStorage.clear();
    session.value = null;
    _resetSelectedPatient();
  });

  it('shows the factors and the question', () => {
    const w = mountPage();
    for (const id of ['ke-factor', 'correction-factor', 'goal', 'max', 'question']) {
      expect(w.find(`[data-test="${id}"]`).exists()).toBe(true);
    }
    expect(w.findAll('[data-test="chart-point"]').length).toBeGreaterThanOrEqual(4);
  });

  it('rejects a non-number without scoring', async () => {
    const w = mountPage();
    await w.get('[data-test="answer"]').setValue('abc');
    await w.get('[data-test="check"]').trigger('click');
    expect(w.find('[data-test="feedback"]').exists()).toBe(false);
    expect(text(w, 'score')).toContain('0 / 0');
  });

  it('scores a wrong answer, explains it, and moves to the next round', async () => {
    const w = mountPage();
    await w.get('[data-test="answer"]').setValue('99');
    await w.get('[data-test="check"]').trigger('click');
    expect(text(w, 'verdict')).toContain('Not quite');
    expect(text(w, 'score')).toContain('0 / 1');
    expect(w.find('[data-test="total-line"]').exists()).toBe(true);
    await w.get('[data-test="next"]').trigger('click');
    expect(w.find('[data-test="feedback"]').exists()).toBe(false);
  });

  it('builds a sum with the keys and accepts it as the answer', async () => {
    const w = mountPage();
    await w.get('[data-test="answer"]').setValue('2');
    await w.get('[data-test="key-×"]').trigger('click');
    await w.get('[data-test="answer"]').setValue('2×3');
    await w.get('[data-test="key-+"]').trigger('click');
    expect((w.get('[data-test="answer"]').element as HTMLInputElement).value).toBe('2×3+');
    await w.get('[data-test="key-back"]').trigger('click');
    expect((w.get('[data-test="answer"]').element as HTMLInputElement).value).toBe('2×3');
    await w.get('[data-test="check"]').trigger('click');
    expect(w.find('[data-test="feedback"]').exists()).toBe(true);
    expect(w.find('[data-test="keys"]').exists()).toBe(false);
  });
});
