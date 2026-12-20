import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/supabase', () => ({ supabase: {} }));

import {
  describeFood,
  detailsOf,
  filterFoods,
  formatNumber,
  groupBySection,
  normalize,
  topCategories,
  type Catalog,
  type Food,
} from '../foods';

const names = (de: string, es = de, en = de) => ({ de, es, en });
const none = { de: null, es: null, en: null };

const food = (over: Partial<Food> & Pick<Food, 'id' | 'categoryId' | 'names'>): Food => ({
  kind: 'per_ke',
  unit: 'g',
  amount: 20,
  amountMax: null,
  amountInclWaste: null,
  keMin: null,
  keMax: null,
  freeUpTo: null,
  portionAmount: null,
  portionUnit: null,
  sortOrder: over.id,
  kitchenMeasure: none,
  portionNote: none,
  ...over,
});

const catalog: Catalog = {
  categories: [
    { id: 1, slug: 'obst', parentId: null, sortOrder: 1, names: names('Obst', 'Fruta', 'Fruit') },
    { id: 2, slug: 'obst/frisch', parentId: 1, sortOrder: 1, names: names('Frisch') },
    { id: 3, slug: 'milch', parentId: null, sortOrder: 2, names: names('Milch') },
    { id: 4, slug: 'milch/milch', parentId: 3, sortOrder: 1, names: names('Milch') },
  ],
  foods: [
    food({ id: 1, categoryId: 2, names: names('Apfel', 'Manzana', 'Apple') }),
    food({ id: 2, categoryId: 2, names: names('Käse-Kuchen', 'Tarta de queso', 'Cheesecake') }),
    food({ id: 3, categoryId: 4, names: names('Milch (0,3 % Fett)', 'Leche', 'Milk') }),
  ],
};

describe('normalize', () => {
  it('ignores case, accents and ß', () => {
    expect(normalize('Käse')).toBe('kase');
    expect(normalize('STRASSE')).toBe(normalize('Straße'));
    expect(normalize('Ñoquis')).toBe('noquis');
  });
});

describe('filterFoods', () => {
  const run = (query: string, lang: 'de' | 'es' | 'en' = 'de', categoryId: number | null = null) =>
    filterFoods(catalog, { query, lang, categoryId }).map((f) => f.id);

  it('returns everything for an empty query', () => {
    expect(run('')).toEqual([1, 2, 3]);
    expect(run('   ')).toEqual([1, 2, 3]);
  });

  it('matches accent-insensitively in the chosen language only', () => {
    expect(run('kase')).toEqual([2]);
    expect(run('manzana', 'es')).toEqual([1]);
    expect(run('manzana', 'en')).toEqual([]);
  });

  it('requires every word, in any order', () => {
    expect(run('kuchen käse')).toEqual([2]);
    expect(run('kuchen apfel')).toEqual([]);
  });

  it('filters by top-level category, including its sections', () => {
    expect(run('', 'de', 1)).toEqual([1, 2]);
    expect(run('', 'de', 3)).toEqual([3]);
    expect(run('milch', 'de', 1)).toEqual([]);
  });
});

describe('groupBySection / topCategories', () => {
  it('groups in catalog order', () => {
    const groups = groupBySection(catalog, catalog.foods);
    expect(groups.map((g) => [g.category.id, g.foods.length])).toEqual([
      [2, 2],
      [4, 1],
    ]);
  });

  it('lists only top-level categories', () => {
    expect(topCategories(catalog.categories).map((c) => c.id)).toEqual([1, 3]);
  });
});

describe('formatNumber', () => {
  it('uses a comma outside English', () => {
    expect(formatNumber(4.5, 'de')).toBe('4,5');
    expect(formatNumber(4.5, 'es')).toBe('4,5');
    expect(formatNumber(4.5, 'en')).toBe('4.5');
    expect(formatNumber(4, 'en')).toBe('4');
  });
});

describe('describeFood', () => {
  it('per_ke shows amount, range and unit', () => {
    const f = food({ id: 1, categoryId: 2, names: names('x'), amount: 15, amountMax: 25 });
    expect(describeFood(f, 'en')).toBe('1 KE = 15–25 g');
    expect(describeFood({ ...f, amountMax: null, unit: 'ml' }, 'de')).toBe('1 KE = 15 ml');
  });

  it('per_portion shows KE, with range', () => {
    const f = food({
      id: 1,
      categoryId: 2,
      names: names('x'),
      kind: 'per_portion',
      keMin: 4.5,
      keMax: 4.5,
    });
    expect(describeFood(f, 'de')).toBe('4,5 KE');
    expect(describeFood({ ...f, keMin: 5, keMax: 6 }, 'en')).toBe('5–6 KE');
  });

  it('free shows the limit when there is one', () => {
    const f = food({ id: 1, categoryId: 2, names: names('x'), kind: 'free', freeUpTo: 50 });
    expect(describeFood(f, 'en')).toBe('Not counted up to 50 g');
    expect(describeFood({ ...f, freeUpTo: null, unit: null }, 'es')).toBe('No se cuenta');
  });
});

describe('detailsOf', () => {
  it('joins measure, portion and waste weight', () => {
    const f = food({
      id: 1,
      categoryId: 2,
      names: names('x'),
      amountInclWaste: 90,
      portionAmount: 20,
      portionUnit: 'g',
      kitchenMeasure: { de: '1 kleiner', es: null, en: '1 small' },
      portionNote: { de: null, es: null, en: '3 pieces' },
    });
    expect(detailsOf(f, 'en')).toEqual(['1 small', '20 g', '3 pieces', '90 g with peel/stone']);
    expect(detailsOf(f, 'es')).toEqual(['20 g', '90 g con piel/hueso']);
  });
});
