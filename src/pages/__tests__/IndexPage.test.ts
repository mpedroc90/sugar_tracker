import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import IndexPage from '../IndexPage.vue';

describe('IndexPage', () => {
  it('renders the placeholder home title', () => {
    const wrapper = mount(IndexPage, {
      global: {
        stubs: { QPage: { template: '<div><slot /></div>' }, QIcon: true },
      },
    });
    expect(wrapper.get('[data-test="home-title"]').text()).toBe('Welcome to Sugar Tracker');
  });
});
