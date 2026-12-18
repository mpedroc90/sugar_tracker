import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import GlucoseChart from '../GlucoseChart.vue';

const mountChart = (points: { time: string; value: number }[]) =>
  mount(GlucoseChart, { props: { points } });

describe('GlucoseChart', () => {
  it('draws one dot per reading and a line from two readings', () => {
    const one = mountChart([{ time: '08:00', value: 7.2 }]);
    expect(one.findAll('[data-test="chart-point"]')).toHaveLength(1);
    expect(one.find('polyline').exists()).toBe(false);

    const two = mountChart([
      { time: '08:00', value: 7.2 },
      { time: '12:30', value: 11 },
    ]);
    expect(two.findAll('[data-test="chart-point"]')).toHaveLength(2);
    expect(two.find('polyline').exists()).toBe(true);
    expect(two.text()).toContain('12:30');
  });

  it('colors low and high readings', () => {
    const w = mountChart([
      { time: '1', value: 3 },
      { time: '2', value: 15 },
      { time: '3', value: 7 },
    ]);
    const fills = w.findAll('circle').map((c) => c.attributes('fill'));
    expect(fills).toEqual(['#c10015', '#f57c00', '#1976d2']);
  });
});
