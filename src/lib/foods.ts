import { supabase } from '@/lib/supabase';
import { LANGS, foodMessages, type Lang } from '@/lib/language';

export type FoodKind = 'per_ke' | 'per_portion' | 'free';
export type FoodUnit = 'g' | 'ml';

export interface Category {
  id: number;
  slug: string;
  parentId: number | null;
  sortOrder: number;
  names: Record<Lang, string>;
}

export interface Food {
  id: number;
  categoryId: number;
  kind: FoodKind;
  unit: FoodUnit | null;
  /** per_ke: amount (to amountMax for a range) that equals 1 KE. */
  amount: number | null;
  amountMax: number | null;
  /** per_ke: weight with peel/stone, for fruit. */
  amountInclWaste: number | null;
  /** per_portion: KE of one portion; equal when exact. */
  keMin: number | null;
  keMax: number | null;
  /** free: not counted up to this amount; null = not counted at all. */
  freeUpTo: number | null;
  portionAmount: number | null;
  portionUnit: FoodUnit | null;
  sortOrder: number;
  names: Record<Lang, string>;
  kitchenMeasure: Record<Lang, string | null>;
  portionNote: Record<Lang, string | null>;
}

export interface Catalog {
  categories: Category[];
  foods: Food[];
}

interface TranslationRow {
  lang: Lang;
  name: string;
  kitchen_measure?: string | null;
  portion_note?: string | null;
}

const byLang = <T>(rows: TranslationRow[], pick: (r: TranslationRow) => T, empty: T) => {
  const out = { de: empty, es: empty, en: empty } as Record<Lang, T>;
  for (const r of rows) if (LANGS.includes(r.lang)) out[r.lang] = pick(r);
  return out;
};

/** Loads the whole catalog (about 320 foods): small enough to search on the device. */
export async function loadCatalog(): Promise<Catalog> {
  const [cats, foods] = await Promise.all([
    supabase
      .from('food_categories')
      .select('id, slug, parent_id, sort_order, food_category_translations(lang, name)')
      .order('sort_order'),
    supabase
      .from('foods')
      .select(
        'id, category_id, kind, unit, amount, amount_max, amount_incl_waste, ke_min, ke_max, free_up_to, portion_amount, portion_unit, sort_order, food_translations(lang, name, kitchen_measure, portion_note)',
      )
      .order('sort_order')
      .limit(2000),
  ]);
  if (cats.error) throw new Error(cats.error.message);
  if (foods.error) throw new Error(foods.error.message);

  return {
    categories: cats.data.map((c) => ({
      id: c.id,
      slug: c.slug,
      parentId: c.parent_id,
      sortOrder: c.sort_order,
      names: byLang(c.food_category_translations as TranslationRow[], (r) => r.name, ''),
    })),
    foods: foods.data.map((f) => {
      const t = f.food_translations as TranslationRow[];
      return {
        id: f.id,
        categoryId: f.category_id,
        kind: f.kind,
        unit: f.unit,
        amount: f.amount,
        amountMax: f.amount_max,
        amountInclWaste: f.amount_incl_waste,
        keMin: f.ke_min,
        keMax: f.ke_max,
        freeUpTo: f.free_up_to,
        portionAmount: f.portion_amount,
        portionUnit: f.portion_unit,
        sortOrder: f.sort_order,
        names: byLang(t, (r) => r.name, ''),
        kitchenMeasure: byLang(t, (r) => r.kitchen_measure ?? null, null),
        portionNote: byLang(t, (r) => r.portion_note ?? null, null),
      };
    }),
  };
}

/** Lowercase, no accents, ß -> ss: "Käse", "kase" and "KASE" all match. */
export const normalize = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ß/g, 'ss')
    .toLowerCase();

/** Top-level categories (what the filter chips show). */
export const topCategories = (categories: Category[]): Category[] =>
  categories.filter((c) => c.parentId === null).sort((a, b) => a.sortOrder - b.sortOrder);

export interface FoodFilter {
  query: string;
  lang: Lang;
  /** Top-level category id, or null for all. */
  categoryId: number | null;
}

/**
 * Foods whose name in `lang` contains every word of the query, within the chosen category
 * (a top-level category includes its sections). Keeps catalog order.
 */
export function filterFoods(catalog: Catalog, f: FoodFilter): Food[] {
  const words = normalize(f.query).split(/\s+/).filter(Boolean);
  const parent = new Map(catalog.categories.map((c) => [c.id, c.parentId]));
  return catalog.foods.filter((food) => {
    if (f.categoryId !== null) {
      const top = parent.get(food.categoryId) ?? food.categoryId;
      if (top !== f.categoryId) return false;
    }
    const name = normalize(food.names[f.lang]);
    return words.every((w) => name.includes(w));
  });
}

export interface FoodGroup {
  category: Category;
  foods: Food[];
}

/** Groups foods by section, in catalog order. */
export function groupBySection(catalog: Catalog, foods: Food[]): FoodGroup[] {
  const cats = new Map(catalog.categories.map((c) => [c.id, c]));
  const groups = new Map<number, FoodGroup>();
  for (const food of foods) {
    const category = cats.get(food.categoryId);
    if (!category) continue;
    const g = groups.get(category.id) ?? { category, foods: [] };
    g.foods.push(food);
    groups.set(category.id, g);
  }
  return [...groups.values()];
}

/** Numbers as people write them: 4, 4.5 (comma in German and Spanish). */
export function formatNumber(n: number, lang: Lang): string {
  const s = String(Math.round(n * 100) / 100);
  return lang === 'en' ? s : s.replace('.', ',');
}

const range = (a: number, b: number | null, lang: Lang) =>
  b !== null && b !== a
    ? `${formatNumber(a, lang)}–${formatNumber(b, lang)}`
    : formatNumber(a, lang);

/** The main figure of a row, e.g. "1 KE = 20 g", "4,5 KE", "Not counted up to 50 g". */
export function describeFood(food: Food, lang: Lang): string {
  const m = foodMessages[lang];
  if (food.kind === 'per_ke') {
    return `1 ${m.ke} = ${range(food.amount ?? 0, food.amountMax, lang)} ${food.unit}`;
  }
  if (food.kind === 'per_portion') {
    return `${range(food.keMin ?? 0, food.keMax, lang)} ${m.ke}`;
  }
  return food.freeUpTo === null
    ? m.notCounted
    : `${m.notCounted} ${m.upTo} ${formatNumber(food.freeUpTo, lang)} ${food.unit}`;
}

/** Secondary line: household measure, portion size/note, weight with peel. */
export function detailsOf(food: Food, lang: Lang): string[] {
  const m = foodMessages[lang];
  const out: string[] = [];
  const measure = food.kitchenMeasure[lang];
  if (measure) out.push(measure);
  if (food.portionAmount !== null) {
    out.push(`${formatNumber(food.portionAmount, lang)} ${food.portionUnit}`);
  }
  const note = food.portionNote[lang];
  if (note) out.push(note);
  if (food.amountInclWaste !== null) {
    out.push(`${formatNumber(food.amountInclWaste, lang)} ${food.unit} ${m.withWaste}`);
  }
  return out;
}
