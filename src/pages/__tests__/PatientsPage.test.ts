import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { ref } from 'vue';

const replace = vi.fn();
const session = ref<unknown>({ user: { email: 'a@t.test' } });
const ready = ref(true);

vi.mock('vue-router', () => ({ useRouter: () => ({ replace }) }));
vi.mock('@/lib/auth', () => ({ useAuth: () => ({ session, ready }) }));

const api = vi.hoisted(() => ({
  listPatients: vi.fn(),
  createPatient: vi.fn(),
  createInvite: vi.fn(),
  deletePatient: vi.fn(),
}));
vi.mock('@/lib/patients', () => ({
  ...api,
  inviteUrl: (t: string) => `https://x.app/#/join/${t}`,
}));

import PatientsPage from '../PatientsPage.vue';

const passthrough = { template: '<div><slot /></div>' };
const btn = { template: '<button @click="$emit(\'click\')"><slot /></button>' };
const mountPage = () =>
  mount(PatientsPage, {
    global: {
      stubs: {
        QPage: passthrough,
        QCard: passthrough,
        QCardSection: passthrough,
        QCardActions: passthrough,
        QDialog: { props: ['modelValue'], template: '<div v-if="modelValue"><slot /></div>' },
        QBanner: passthrough,
        QForm: passthrough,
        QSpinner: true,
        QInput: true,
        QBtn: btn,
      },
    },
  });

enableAutoUnmount(afterEach);

beforeEach(() => {
  vi.clearAllMocks();
  session.value = { user: { email: 'a@t.test' } };
  ready.value = true;
  api.listPatients.mockResolvedValue([]);
});

describe('PatientsPage', () => {
  it('shows empty state', async () => {
    const w = mountPage();
    await flushPromises();
    expect(w.find('[data-test="empty"]').exists()).toBe(true);
  });

  it('lists patients', async () => {
    api.listPatients.mockResolvedValue([{ id: 'p1', name: 'Anna' }]);
    const w = mountPage();
    await flushPromises();
    expect(w.findAll('[data-test="patient"]')).toHaveLength(1);
    expect(w.text()).toContain('Anna');
  });

  it('creates an invite and shows the link', async () => {
    api.listPatients.mockResolvedValue([{ id: 'p1', name: 'Anna' }]);
    api.createInvite.mockResolvedValue('tok');
    const w = mountPage();
    await flushPromises();
    await w.get('[data-test="invite"]').trigger('click');
    await flushPromises();
    expect(api.createInvite).toHaveBeenCalledWith('p1');
    expect(w.get('[data-test="link"]').attributes('model-value')).toBe('https://x.app/#/join/tok');
  });

  it('deletes a patient after confirmation', async () => {
    api.listPatients.mockResolvedValue([{ id: 'p1', name: 'Anna' }]);
    api.deletePatient.mockResolvedValue(undefined);
    const w = mountPage();
    await flushPromises();
    await w.get('[data-test="delete"]').trigger('click');
    expect(api.deletePatient).not.toHaveBeenCalled();
    await w.get('[data-test="confirm-delete"]').trigger('click');
    await flushPromises();
    expect(api.deletePatient).toHaveBeenCalledWith('p1');
    expect(w.findAll('[data-test="patient"]')).toHaveLength(0);
  });

  it('shows an error when delete fails', async () => {
    api.listPatients.mockResolvedValue([{ id: 'p1', name: 'Anna' }]);
    api.deletePatient.mockRejectedValue(new Error('nope'));
    const w = mountPage();
    await flushPromises();
    await w.get('[data-test="delete"]').trigger('click');
    await w.get('[data-test="confirm-delete"]').trigger('click');
    await flushPromises();
    expect(w.get('[data-test="error"]').text()).toContain('nope');
    expect(w.findAll('[data-test="patient"]')).toHaveLength(1);
  });

  it('shows an error when loading fails', async () => {
    api.listPatients.mockRejectedValue(new Error('boom'));
    const w = mountPage();
    await flushPromises();
    expect(w.get('[data-test="error"]').text()).toContain('boom');
  });

  it('redirects to login when signed out', async () => {
    session.value = null;
    mountPage();
    await flushPromises();
    expect(replace).toHaveBeenCalledWith({ path: '/login', query: { redirect: '/patients' } });
    expect(api.listPatients).not.toHaveBeenCalled();
  });
});
