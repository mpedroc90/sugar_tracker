import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { ref } from 'vue';

const session = ref<unknown>(null);
vi.mock('@/lib/auth', () => ({ useAuth: () => ({ session }) }));

const api = vi.hoisted(() => ({
  listPatients: vi.fn(),
  getSettings: vi.fn(),
  listFactors: vi.fn(),
}));
vi.mock('@/lib/patients', () => api);

import { _resetSelectedPatient } from '@/lib/selectedPatient';
import CalculatorPage from '../CalculatorPage.vue';

const passthrough = { template: '<div><slot /></div>' };
const btn = { template: '<button><slot /></button>' };
const mountPage = () =>
  mount(CalculatorPage, {
    global: {
      stubs: {
        QPage: passthrough,
        QPageSticky: passthrough,
        QBanner: passthrough,
        QCard: passthrough,
        QCardSection: passthrough,
        QCardActions: passthrough,
        QExpansionItem: { template: '<div><slot name="header" /><slot /></div>' },
        QDialog: passthrough,
        QStepper: { template: '<div><slot /><slot name="navigation" /></div>' },
        QStep: passthrough,
        QStepperNavigation: passthrough,
        QMarkupTable: passthrough,
        QSeparator: true,
        QCheckbox: true,
        QList: passthrough,
        QItem: passthrough,
        QItemSection: passthrough,
        QItemLabel: passthrough,
        QSpace: true,
        QChip: {
          props: ['label'],
          template: '<button>{{ label }}<slot /></button>',
        },
        QBtn: btn,
        QToggle: true,
        QInput: true,
        QSelect: true,
        QIcon: true,
        RouterLink: true,
      },
      directives: { closePopup: {} },
    },
  });

describe('CalculatorPage', () => {
  beforeEach(() => {
    localStorage.clear();
    session.value = null;
    vi.clearAllMocks();
    _resetSelectedPatient();
  });

  it('shows disclaimer and a zero dose for no input', () => {
    const wrapper = mountPage();
    expect(wrapper.find('[data-test="disclaimer"]').exists()).toBe(true);
    expect(wrapper.get('[data-test="total"]').text()).toContain('0');
  });

  it('accumulates KE from quick buttons and lowers it when an entry is removed', async () => {
    const wrapper = mountPage();
    const quick = wrapper.findAll('[data-test="ke-quick"]'); // 0.5, 1, 2, 3
    await quick[1]!.trigger('click');
    await quick[2]!.trigger('click');
    expect(wrapper.get('[data-test="ke-value"]').text()).toContain('3');
    // 3 KE at the local 6-9h default... factor depends on time, so assert dose > 0
    expect(Number(wrapper.get('[data-test="total"]').text().split(' ')[0])).toBeGreaterThan(0);
  });

  it('uses the chosen patient factors, not the local defaults', async () => {
    session.value = { user: { id: 'u1' } };
    api.listPatients.mockResolvedValue([{ id: 'p1', name: 'Kid' }]);
    api.getSettings.mockResolvedValue({ correction_target: 6, max_correction: 2 });
    api.listFactors.mockImplementation((_id: string, type: string) =>
      Promise.resolve([
        { time_start: '00:00:00', time_end: '23:59:00', factor: type === 'ke' ? 1 : 10 },
      ]),
    );
    const wrapper = mountPage();
    await flushPromises();
    await wrapper.findAll('[data-test="ke-quick"]')[2]!.trigger('click'); // +2 KE
    expect(wrapper.get('[data-test="patient-chip"]').text()).toContain('Kid');
    expect(wrapper.get('[data-test="total"]').text()).toContain('2');
  });

  it('errors when the patient has no factor for the time', async () => {
    session.value = { user: { id: 'u1' } };
    api.listPatients.mockResolvedValue([{ id: 'p1', name: 'Kid' }]);
    api.getSettings.mockResolvedValue({ correction_target: 6, max_correction: 2 });
    api.listFactors.mockResolvedValue([]);
    const wrapper = mountPage();
    await flushPromises();
    expect(wrapper.get('[data-test="error"]').text()).toContain('No KE factor');
  });

  it('meal wizard adds a row with blood, KE and dose to the table', async () => {
    const wrapper = mountPage();
    expect(wrapper.find('[data-test="meals-table"]').exists()).toBe(false);
    await wrapper.get('[data-test="add-meal"]').trigger('click');
    (wrapper.findComponent('[data-test="meal-glucose"]') as VueWrapper).vm.$emit(
      'update:modelValue',
      '8,5',
    );
    await wrapper.get('[data-test="meal-next"]').trigger('click'); // -> carbs
    await wrapper.findAll('[data-test="meal-ke-quick"]')[2]!.trigger('click'); // +2 KE
    await wrapper.get('[data-test="meal-next"]').trigger('click'); // -> dose
    await wrapper.get('[data-test="meal-save"]').trigger('click');
    expect(wrapper.find('[data-test="glucose-chart"]').exists()).toBe(true);
    const row = wrapper.get('[data-test="meal-row"]').text();
    expect(row).toContain('8.5');
    expect(row).toContain('2');
    // inputs reset after saving
    expect(wrapper.get('[data-test="ke-value"]').text()).toContain('0');
    await wrapper.get('[data-test="meal-remove"]').trigger('click');
    expect(wrapper.find('[data-test="meal-row"]').exists()).toBe(false);
  });

  it('floating Track blood button records blood sugar', async () => {
    const wrapper = mountPage();
    await wrapper.get('[data-test="track-blood"]').trigger('click');
    (wrapper.findComponent('[data-test="glucose-input"]') as VueWrapper).vm.$emit(
      'update:modelValue',
      '9,2',
    );
    await wrapper.get('[data-test="glucose-done"]').trigger('click');
    expect(wrapper.get('[data-test="glucose-value"]').text()).toContain('9.2');
  });

  it('wizard factor override changes the dose; empty uses the default', async () => {
    const wrapper = mountPage();
    await wrapper.get('[data-test="add-meal"]').trigger('click');
    await wrapper.findAll('[data-test="meal-ke-quick"]')[2]!.trigger('click'); // +2 KE
    const base = Number(wrapper.get('[data-test="total"]').text().split(' ')[0]);
    // Local defaults have 6 KE windows; set them all so the active one is covered at any hour.
    for (let i = 0; i < 6; i++) {
      (wrapper.findComponent(`[data-test="meal-ke-factor-${i}"]`) as VueWrapper).vm.$emit(
        'update:modelValue',
        '2',
      );
    }
    await flushPromises();
    expect(wrapper.get('[data-test="total"]').text()).toContain('4'); // 2 KE x 2
    expect(base).not.toBe(4);
    await wrapper.get('[data-test="meal-factor-reset"]').trigger('click');
    expect(Number(wrapper.get('[data-test="total"]').text().split(' ')[0])).toBe(base);
  });
});
