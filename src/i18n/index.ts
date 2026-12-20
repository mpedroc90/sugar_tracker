import { watch } from 'vue';
import { createI18n } from 'vue-i18n';
import { useLanguage } from '@/lib/language';
import de from './de';
import en from './en';
import es from './es';

const { lang } = useLanguage();

/** One language for the whole app: the choice the Foods page already remembers. */
export const i18n = createI18n({
  legacy: false,
  locale: lang.value,
  fallbackLocale: 'en',
  messages: { en, es, de },
});

const apply = (l: string) => {
  i18n.global.locale.value = l as 'en' | 'es' | 'de';
  if (typeof document !== 'undefined') document.documentElement.lang = l;
};
apply(lang.value);
watch(lang, apply);

/** Translate outside components (lib code); follows the current language. */
export const t = i18n.global.t;
