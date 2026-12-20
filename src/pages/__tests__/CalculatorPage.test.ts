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

const rec = vi.hoisted(() => ({
  HISTORY_HOURS: 24,
  PAGE_SIZE: 20,
  timeToDate: (hhmm: string, now = new Date(), date?: string) => {
    const d = date ? new Date(`${date}T00:00:00`) : new Date(now);
    const [h, m] = hhmm.split(':').map(Number);
    d.setHours(h ?? 0, m ?? 0, 0, 0);
    return d;
  },
  listRecords: vi.fn(),
  addRecord: vi.fn(),
  deleteRecord: vi.fn(),
  updateRecord: vi.fn(),
}));
vi.mock('@/lib/records', () => rec);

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
        QIcon: { props: ['name'], template: '<i :data-icon="name" />' },
        QInfiniteScroll: true,
        QSpinner: true,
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
    rec.listRecords.mockResolvedValue([]);
    _resetSelectedPatient();
  });

  it('shows the disclaimer and no last-record card', () => {
    const wrapper = mountPage();
    expect(wrapper.find('[data-test="disclaimer"]').exists()).toBe(true);
    expect(wrapper.find('[data-test="total"]').exists()).toBe(false);
    expect(wrapper.find('[data-test="empty"]').exists()).toBe(false);
  });

  it('main page has only the floating actions: no blood, KE or settings cards', () => {
    const wrapper = mountPage();
    expect(wrapper.find('[data-test="track-blood"]').exists()).toBe(true);
    expect(wrapper.find('[data-test="add-meal"]').exists()).toBe(true);
    for (const gone of ['glucose-card', 'add-ke', 'iob', 'ke-factor-0', 'target', 'step']) {
      expect(wrapper.find(`[data-test="${gone}"]`).exists()).toBe(false);
    }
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
    await wrapper.get('[data-test="add-meal"]').trigger('click');
    await wrapper.findAll('[data-test="meal-ke-quick"]')[2]!.trigger('click'); // +2 KE
    await wrapper.get('[data-test="meal-next"]').trigger('click'); // -> carbs
    await wrapper.get('[data-test="meal-next"]').trigger('click'); // -> dose
    rec.listRecords.mockResolvedValue([
      {
        id: 'm1',
        at: new Date(2026, 11, 18, 12, 0).toISOString(),
        time: '12:00',
        glucose: '',
        ke: 2,
        total: 2,
        carbDose: 2,
        correctionDose: 0,
        keFactor: 1,
        correctionFactor: 10,
      },
    ]);
    await wrapper.get('[data-test="meal-save"]').trigger('click');
    await flushPromises();
    expect(wrapper.get('[data-test="patient-chip"]').text()).toContain('Kid');
    // saved to the database with the factors from the patient settings
    expect(rec.addRecord).toHaveBeenCalledWith(
      expect.objectContaining({
        patientId: 'p1',
        ke: 2,
        total: 2,
        keFactor: 1,
        correctionFactor: 10,
        correctionApplied: true,
      }),
    );
  });

  it('loads saved records for the patient and removes one through the api', async () => {
    session.value = { user: { id: 'u1' } };
    api.listPatients.mockResolvedValue([{ id: 'p1', name: 'Kid' }]);
    api.getSettings.mockResolvedValue({ correction_target: 6, max_correction: 2 });
    api.listFactors.mockResolvedValue([{ time_start: '00:00', time_end: '23:59', factor: 1 }]);
    rec.listRecords.mockResolvedValue([
      {
        id: 'm1',
        at: new Date(2026, 11, 18, 8, 0).toISOString(),
        time: '08:00',
        glucose: 7,
        ke: 3,
        total: 3.5,
        carbDose: 3,
        correctionDose: 0.5,
        keFactor: 1,
        correctionFactor: 10,
      },
    ]);
    const wrapper = mountPage();
    await flushPromises();
    expect(rec.listRecords).toHaveBeenCalledWith('p1');
    expect(wrapper.find('[data-test="icon-blood"]').exists()).toBe(false);
    expect(wrapper.find('[data-test="icon-meal"]').exists()).toBe(true);
    expect(wrapper.get('[data-test="meal-date"]').text()).toContain('Dec');
    expect(wrapper.findAll('[data-test="meal-row"]')).toHaveLength(1);
    await wrapper.get('[data-test="meal-remove"]').trigger('click');
    expect(rec.deleteRecord).not.toHaveBeenCalled();
    await wrapper.get('[data-test="remove-confirm-btn"]').trigger('click');
    await flushPromises();
    expect(rec.deleteRecord).toHaveBeenCalledWith('m1');
    expect(wrapper.findAll('[data-test="meal-row"]')).toHaveLength(0);
  });

  it('edits a saved row through the same wizard and saves over it', async () => {
    session.value = { user: { id: 'u1' } };
    api.listPatients.mockResolvedValue([{ id: 'p1', name: 'Kid' }]);
    api.getSettings.mockResolvedValue({ correction_target: 6, max_correction: 2 });
    api.listFactors.mockResolvedValue([{ time_start: '00:00', time_end: '23:59', factor: 1 }]);
    rec.listRecords.mockResolvedValue([
      {
        id: 'm1',
        at: new Date(2026, 11, 18, 8, 0).toISOString(),
        time: '08:00',
        glucose: 7,
        ke: 3,
        total: 3.5,
        carbDose: 3,
        correctionDose: 0.5,
        keFactor: 1,
        correctionFactor: 10,
        correctionApplied: true,
      },
    ]);
    const wrapper = mountPage();
    await flushPromises();
    await wrapper.get('[data-test="meal-edit"]').trigger('click');
    const glucose = wrapper.findComponent('[data-test="meal-glucose"]') as VueWrapper;
    glucose.vm.$emit('update:modelValue', '9');
    await wrapper.get('[data-test="meal-next"]').trigger('click'); // -> carbs
    await wrapper.get('[data-test="meal-next"]').trigger('click'); // -> dose
    await wrapper.get('[data-test="meal-save"]').trigger('click');
    await flushPromises();
    expect(rec.addRecord).not.toHaveBeenCalled();
    expect(rec.updateRecord).toHaveBeenCalledWith(
      'm1',
      expect.objectContaining({ glucose: 9, ke: 3, time: '08:00', date: '2026-12-18' }),
    );
  });

  it('flags low and high glucose in the rows', async () => {
    session.value = { user: { id: 'u1' } };
    api.listPatients.mockResolvedValue([{ id: 'p1', name: 'Kid' }]);
    api.getSettings.mockResolvedValue({ correction_target: 6, max_correction: 2 });
    api.listFactors.mockResolvedValue([{ time_start: '00:00', time_end: '23:59', factor: 1 }]);
    const row = (id: string, glucose: number) => ({
      id,
      at: new Date(2026, 11, 18, 8, 0).toISOString(),
      time: '08:00',
      glucose,
      ke: 0,
      total: 0,
      carbDose: 0,
      correctionDose: 0,
      keFactor: 1,
      correctionFactor: 10,
    });
    rec.listRecords.mockResolvedValue([row('a', 3.2), row('b', 15), row('c', 7)]);
    const wrapper = mountPage();
    await flushPromises();
    const cells = wrapper.findAll('[data-test="meal-glucose-cell"]');
    expect(cells[0]!.classes()).toContain('text-negative');
    expect(cells[0]!.text()).toContain('low');
    expect(cells[1]!.classes()).toContain('text-orange-9');
    expect(cells[1]!.text()).toContain('high');
    expect(cells[2]!.find('[data-test="meal-warning"]').exists()).toBe(false);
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
    await wrapper.get('[data-test="meal-remove"]').trigger('click');
    await wrapper.get('[data-test="remove-confirm-btn"]').trigger('click');
    await flushPromises();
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
    expect(wrapper.get('[data-test="meal-row"]').text()).toContain('9.2');
    expect(wrapper.find('[data-test="icon-blood"]').exists()).toBe(true);
    expect(wrapper.get('[data-test="meal-ke"]').text()).toBe('');
    expect(wrapper.get('[data-test="meal-dose"]').text()).toBe('');
  });

  it('wizard factor override changes the dose; empty uses the default', async () => {
    const wrapper = mountPage();
    await wrapper.get('[data-test="add-meal"]').trigger('click');
    await wrapper.findAll('[data-test="meal-ke-quick"]')[2]!.trigger('click'); // +2 KE
    const base = Number(wrapper.get('[data-test="meal-total"]').text().split(' ')[0]);
    // Local defaults have 6 KE windows; set them all so the active one is covered at any hour.
    for (let i = 0; i < 6; i++) {
      (wrapper.findComponent(`[data-test="meal-ke-factor-${i}"]`) as VueWrapper).vm.$emit(
        'update:modelValue',
        '2',
      );
    }
    await flushPromises();
    expect(wrapper.get('[data-test="meal-total"]').text()).toContain('4'); // 2 KE x 2
    expect(base).not.toBe(4);
    await wrapper.get('[data-test="meal-factor-reset"]').trigger('click');
    expect(Number(wrapper.get('[data-test="meal-total"]').text().split(' ')[0])).toBe(base);
  });
});
