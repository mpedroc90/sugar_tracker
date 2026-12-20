import { ref } from 'vue';

export type Lang = 'de' | 'es' | 'en';

export const LANGS: Lang[] = ['de', 'es', 'en'];

const STORAGE_KEY = 'sugar-tracker:lang';

const isLang = (v: unknown): v is Lang => LANGS.includes(v as Lang);

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (isLang(saved)) return saved;
  } catch {
    // Storage unavailable (private mode): fall through to the browser language.
  }
  const nav = typeof navigator === 'undefined' ? '' : navigator.language.slice(0, 2);
  return isLang(nav) ? nav : 'en';
}

const lang = ref<Lang>(initialLang());

/** Content language for the food catalog. Shared across pages, remembered on this device. */
export function useLanguage() {
  function setLang(next: Lang) {
    lang.value = next;
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Not persisted; still applies for this session.
    }
  }
  return { lang, setLang };
}

export interface FoodMessages {
  title: string;
  search: string;
  all: string;
  empty: string;
  loadError: string;
  ke: string;
  notCounted: string;
  upTo: string;
  withWaste: string;
  portion: string;
  count: (n: number) => string;
}

export const foodMessages: Record<Lang, FoodMessages> = {
  de: {
    title: 'Lebensmittel',
    search: 'Lebensmittel suchen',
    all: 'Alle',
    empty: 'Nichts gefunden',
    loadError: 'Lebensmittel konnten nicht geladen werden',
    ke: 'KE',
    notCounted: 'Nicht angerechnet',
    upTo: 'bis',
    withWaste: 'mit Schale/Stein',
    portion: 'Portion',
    count: (n) => `${n} Einträge`,
  },
  es: {
    title: 'Alimentos',
    search: 'Buscar alimento',
    all: 'Todos',
    empty: 'Sin resultados',
    loadError: 'No se pudieron cargar los alimentos',
    ke: 'KE',
    notCounted: 'No se cuenta',
    upTo: 'hasta',
    withWaste: 'con piel/hueso',
    portion: 'porción',
    count: (n) => `${n} resultados`,
  },
  en: {
    title: 'Foods',
    search: 'Search foods',
    all: 'All',
    empty: 'Nothing found',
    loadError: 'Could not load foods',
    ke: 'KE',
    notCounted: 'Not counted',
    upTo: 'up to',
    withWaste: 'with peel/stone',
    portion: 'portion',
    count: (n) => `${n} results`,
  },
};
