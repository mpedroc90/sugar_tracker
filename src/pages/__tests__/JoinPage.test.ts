import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { ref } from 'vue';

const replace = vi.fn();
const session = ref<unknown>({ user: {} });
const ready = ref(true);

vi.mock('vue-router', () => ({
  useRouter: () => ({ replace }),
  useRoute: () => ({ params: { token: 'tok' }, fullPath: '/join/tok' }),
}));
vi.mock('@/lib/auth', () => ({ useAuth: () => ({ session, ready }) }));
const acceptInvite = vi.hoisted(() => vi.fn());
vi.mock('@/lib/patients', () => ({ acceptInvite }));

import JoinPage from '../JoinPage.vue';

const passthrough = { template: '<div><slot /></div>' };
const mountPage = () =>
  mount(JoinPage, {
    global: {
      stubs: {
        QPage: passthrough,
        QCard: passthrough,
        QCardSection: passthrough,
        QBanner: passthrough,
        QSpinner: true,
        QBtn: true,
      },
    },
  });

enableAutoUnmount(afterEach);

beforeEach(() => {
  vi.clearAllMocks();
  session.value = { user: {} };
  ready.value = true;
});

describe('JoinPage', () => {
  it('accepts the invite and goes to patients', async () => {
    acceptInvite.mockResolvedValue('p1');
    mountPage();
    await flushPromises();
    expect(acceptInvite).toHaveBeenCalledWith('tok');
    expect(replace).toHaveBeenCalledWith('/patients');
  });

  it('sends signed-out users to login and returns to the link', async () => {
    session.value = null;
    mountPage();
    await flushPromises();
    expect(acceptInvite).not.toHaveBeenCalled();
    expect(replace).toHaveBeenCalledWith({ path: '/login', query: { redirect: '/join/tok' } });
  });

  it('shows the error for a bad invite', async () => {
    acceptInvite.mockRejectedValue(new Error('invalid or expired invite'));
    const w = mountPage();
    await flushPromises();
    expect(w.get('[data-test="error"]').text()).toContain('invalid or expired invite');
    expect(replace).not.toHaveBeenCalled();
  });
});
