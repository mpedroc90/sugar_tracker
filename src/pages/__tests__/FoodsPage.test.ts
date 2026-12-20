import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import type { Catalog } from '@/lib/foods';

const api = vi.hoisted(() => ({ loadCatalog: vi.fn() }));
vi.mock('@/lib/supabase', () => ({ supabase: {} }));
vi.mock('@/lib/foods', async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  ...api,
}));

import FoodsPage from '../FoodsPage.vue';
import { useLanguage } from '@/lib/language';

const none = { de: null, es: null, en: null };
const base = {
  kind: 'per_ke' as const,
  unit: 'g' as const,
  amountMax: null,
  amountInclWaste: null,
  keMin: null,
  keMax: null,
  freeUpTo: null,
  portionAmount: null,
  portionUnit: null,
  kitchenMeasure: none,
  portionNote: none,
};
const catalog: Catalog = {
  categories: [
    {
      id: 1,
      slug: 'obst',
      parentId: null,
      sortOrder: 1,
      names: { de: 'Obst', es: 'Fruta', en: 'Fruit' },
    },
    {
      id: 2,
      slug: 'obst/frisch',
      parentId: 1,
      sortOrder: 1,
      names: { de: 'Frisch', es: 'Fresca', en: 'Fresh' },
    },
    {
      id: 3,
      slug: 'milch',
      parentId: null,
      sortOrder: 2,
      names: { de: 'Milch', es: 'Leche', en: 'Milk' },
    },
    {
      id: 4,
      slug: 'milch/milch',
      parentId: 3,
      sortOrder: 1,
      names: { de: 'Milch', es: 'Leche', en: 'Milk' },
    },
  ],
  foods: [
    {
      ...base,
      id: 1,
      categoryId: 2,
      amount: 70,
      sortOrder: 1,
      names: { de: 'Apfel', es: 'Manzana', en: 'Apple' },
    },
    {
      ...base,
      id: 2,
      categoryId: 4,
      amount: 200,
      unit: 'ml',
      sortOrder: 2,
      names: { de: 'Milch', es: 'Leche', en: 'Milk' },
    },
  ],
};

const passthrough = { template: '<div><slot /></div>' };
const mountPage = () =>
  mount(FoodsPage, {
    global: {
      stubs: {
        QPage: passthrough,
        QList: passthrough,
        QItem: passthrough,
        QItemSection: passthrough,
        QItemLabel: passthrough,
        QBadge: passthrough,
        QBanner: passthrough,
        QSpinner: true,
        QIcon: true,
        QInput: {
          props: ['modelValue'],
          template:
            '<input data-test="search" :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />',
        },
        QBtnToggle: {
          props: ['options'],
          template:
            '<div><button v-for="o in options" :key="o.value" :data-lang="o.value" @click="$emit(\'update:modelValue\', o.value)" /></div>',
        },
        QChip: {
          emits: ['click'],
          template: '<button data-test="chip" @click="$emit(\'click\')"><slot /></button>',
        },
      },
    },
  });

enableAutoUnmount(afterEach);

beforeEach(() => {
  vi.clearAllMocks();
  api.loadCatalog.mockResolvedValue(catalog);
  useLanguage().setLang('de');
});

const names = (w: ReturnType<typeof mountPage>) =>
  w.findAll('[data-test="food-name"]').map((n) => n.text());

describe('FoodsPage', () => {
  it('lists foods with their KE value', async () => {
    const w = mountPage();
    await flushPromises();
    expect(names(w)).toEqual(['Apfel', 'Milch']);
    expect(w.findAll('[data-test="food-value"]').map((n) => n.text())).toEqual([
      '1 KE = 70 g',
      '1 KE = 200 ml',
    ]);
  });

  it('filters by search text', async () => {
    const w = mountPage();
    await flushPromises();
    await w.find('[data-test="search"]').setValue('apf');
    expect(names(w)).toEqual(['Apfel']);
    await w.find('[data-test="search"]').setValue('zzz');
    expect(w.find('[data-test="empty"]').exists()).toBe(true);
  });

  it('filters by category chip and toggles it off', async () => {
    const w = mountPage();
    await flushPromises();
    const chips = w.findAll('[data-test="chip"]'); // All, Obst, Milch
    await chips[2]!.trigger('click');
    expect(names(w)).toEqual(['Milch']);
    await chips[2]!.trigger('click');
    expect(names(w)).toEqual(['Apfel', 'Milch']);
  });

  it('switches language', async () => {
    const w = mountPage();
    await flushPromises();
    await w.find('[data-lang="es"]').trigger('click');
    expect(names(w)).toEqual(['Manzana', 'Leche']);
    await w.find('[data-lang="en"]').trigger('click');
    expect(names(w)).toEqual(['Apple', 'Milk']);
  });

  it('shows an error when loading fails', async () => {
    api.loadCatalog.mockRejectedValue(new Error('boom'));
    const w = mountPage();
    await flushPromises();
    expect(w.find('[data-test="error"]').text()).toBe('boom');
  });
});
