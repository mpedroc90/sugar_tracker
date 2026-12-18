import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { ref } from 'vue';

const replace = vi.fn();
const session = ref<unknown>({ user: {} });
const ready = ref(true);

vi.mock('vue-router', () => ({
  useRouter: () => ({ replace }),
  useRoute: () => ({ params: { id: 'p1' }, fullPath: '/patients/p1/settings' }),
}));
vi.mock('@/lib/auth', () => ({ useAuth: () => ({ session, ready }) }));

const api = vi.hoisted(() => ({
  getSettings: vi.fn(),
  listFactors: vi.fn(),
  replaceFactors: vi.fn(),
  saveSettings: vi.fn(),
}));
vi.mock('@/lib/patients', () => api);

import SettingsPage from '../SettingsPage.vue';

const passthrough = { template: '<div><slot /></div>' };
const input = {
  props: ['modelValue'],
  emits: ['update:modelValue'],
  template:
    '<input :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />',
};
const form = { template: '<form @submit="$emit(\'submit\', $event)"><slot /></form>' };
const btn = { template: '<button type="button" @click="$emit(\'click\')"><slot /></button>' };

const mountPage = () =>
  mount(SettingsPage, {
    global: {
      stubs: {
        QPage: passthrough,
        QCard: passthrough,
        QCardSection: passthrough,
        QBanner: passthrough,
        QSpinner: true,
        QForm: form,
        QInput: input,
        QBtn: btn,
      },
    },
  });

enableAutoUnmount(afterEach);

beforeEach(() => {
  vi.clearAllMocks();
  session.value = { user: {} };
  ready.value = true;
  api.getSettings.mockResolvedValue({
    patient_id: 'p1',
    max_correction: 2.5,
    correction_target: 6,
  });
  api.listFactors.mockImplementation((_id: string, type: string) =>
    Promise.resolve(
      type === 'ke' ? [{ type, time_start: '06:00:00', time_end: '09:00:00', factor: 0.8 }] : [],
    ),
  );
  api.saveSettings.mockResolvedValue(undefined);
  api.replaceFactors.mockResolvedValue(undefined);
});

describe('SettingsPage', () => {
  it('loads settings and factor rows', async () => {
    const w = mountPage();
    await flushPromises();
    expect(w.findAll('[data-test="ke-row"]')).toHaveLength(1);
    expect(w.findAll('[data-test="correction-row"]')).toHaveLength(0);
    expect((w.get('[data-test="target"]').element as HTMLInputElement).value).toBe('6');
  });

  it('saves settings and both factor lists', async () => {
    const w = mountPage();
    await flushPromises();
    await w.get('form').trigger('submit');
    await flushPromises();
    expect(api.saveSettings).toHaveBeenCalledWith({
      patient_id: 'p1',
      max_correction: 2.5,
      correction_target: 6,
    });
    expect(api.replaceFactors).toHaveBeenCalledWith('p1', 'ke', [
      { time_start: '06:00', time_end: '09:00', factor: 0.8 },
    ]);
    expect(api.replaceFactors).toHaveBeenCalledWith('p1', 'correction', []);
    expect(w.find('[data-test="saved"]').exists()).toBe(true);
  });

  it('blocks save on an incomplete new row', async () => {
    const w = mountPage();
    await flushPromises();
    await w.get('[data-test="add-correction"]').trigger('click');
    await w.get('form').trigger('submit');
    await flushPromises();
    expect(w.get('[data-test="error"]').text()).toContain('Correction factors');
    expect(api.saveSettings).not.toHaveBeenCalled();
  });

  it('redirects to login when signed out', async () => {
    session.value = null;
    mountPage();
    await flushPromises();
    expect(replace).toHaveBeenCalledWith({
      path: '/login',
      query: { redirect: '/patients/p1/settings' },
    });
    expect(api.getSettings).not.toHaveBeenCalled();
  });
});
