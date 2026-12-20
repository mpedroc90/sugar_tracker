import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { ref } from 'vue';

const push = vi.fn();
const route = { fullPath: '/' };
const session = ref<{ user: { email: string } } | null>({ user: { email: 'a@t.test' } });
const signOut = vi.fn();

vi.mock('vue-router', () => ({ useRouter: () => ({ push }), useRoute: () => route }));
vi.mock('@/lib/auth', () => ({ useAuth: () => ({ session, signOut }) }));

vi.mock('@/lib/patients', () => ({
  listPatients: vi.fn().mockResolvedValue([]),
  getSettings: vi.fn(),
  listFactors: vi.fn(),
}));

import MainLayout from '../MainLayout.vue';

const passthrough = { template: '<div><slot /></div>' };
const btn = { template: '<button @click="$emit(\'click\')"><slot /></button>' };
const item = { template: '<div @click="$emit(\'click\')"><slot /></div>' };

const mountLayout = () =>
  mount(MainLayout, {
    global: {
      stubs: {
        QLayout: passthrough,
        QHeader: passthrough,
        QToolbar: passthrough,
        QToolbarTitle: passthrough,
        QDrawer: passthrough,
        QDialog: passthrough,
        QCard: passthrough,
        QCardSection: passthrough,
        QList: passthrough,
        QItem: item,
        QItemSection: passthrough,
        QItemLabel: passthrough,
        QPageContainer: passthrough,
        QSeparator: true,
        QIcon: true,
        QBtn: btn,
        RouterView: true,
      },
    },
  });

enableAutoUnmount(afterEach);

beforeEach(() => {
  vi.clearAllMocks();
  session.value = { user: { email: 'a@t.test' } };
});

describe('MainLayout menu', () => {
  it('has a menu entry that opens the patient picker', async () => {
    const wrapper = mountLayout();
    expect(wrapper.get('[data-test="patient-label"]').text()).toBe('This device');
    await wrapper.get('[data-test="select-patient"]').trigger('click');
    expect(wrapper.find('[data-test="patient-local"]').exists()).toBe(true);
  });

  it('has links to calculator, practice, foods and patients', () => {
    const w = mountLayout();
    const text = w.findAll('[data-test="nav-link"]').map((l) => l.text());
    expect(text).toEqual(['Calculator', 'Practice', 'Foods', 'Patients']);
  });

  it('shows email and signs out', async () => {
    const w = mountLayout();
    expect(w.get('[data-test="email"]').text()).toBe('a@t.test');
    await w.get('[data-test="sign-out"]').trigger('click');
    await flushPromises();
    expect(signOut).toHaveBeenCalled();
    expect(push).toHaveBeenCalledWith('/');
  });

  it('shows sign in when signed out', () => {
    session.value = null;
    const w = mountLayout();
    expect(w.find('[data-test="sign-in"]').exists()).toBe(true);
    expect(w.find('[data-test="sign-out"]').exists()).toBe(false);
  });
});
