import { beforeEach, describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import CalculatorPage from '../CalculatorPage.vue';

const passthrough = { template: '<div><slot /></div>' };
const mountPage = () =>
  mount(CalculatorPage, {
    global: {
      stubs: {
        QPage: passthrough,
        QBanner: passthrough,
        QCard: passthrough,
        QCardSection: passthrough,
        QExpansionItem: passthrough,
        QCheckbox: true,
        QInput: true,
        QSelect: true,
      },
    },
  });

describe('CalculatorPage', () => {
  beforeEach(() => localStorage.clear());

  it('shows disclaimer and a zero dose for no input', () => {
    const wrapper = mountPage();
    expect(wrapper.find('[data-test="disclaimer"]').exists()).toBe(true);
    expect(wrapper.get('[data-test="total"]').text()).toContain('0');
  });
});
