import { afterEach, describe, expect, it } from 'vitest';
import { nextTick } from 'vue';
import { useLanguage } from '@/lib/language';
import { calculateDose } from '@/lib/insulin';
import { i18n, t } from '..';
import de from '../de';
import en from '../en';
import es from '../es';

const keys = (o: object, prefix = ''): string[] =>
  Object.entries(o).flatMap(([k, v]) =>
    typeof v === 'object' ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`],
  );

afterEach(() => useLanguage().setLang('en'));

describe('i18n', () => {
  it('has the same keys in every language', () => {
    expect(keys(es)).toEqual(keys(en));
    expect(keys(de)).toEqual(keys(en));
  });

  it('follows the app language', async () => {
    useLanguage().setLang('de');
    await nextTick();
    expect(i18n.global.locale.value).toBe('de');
    expect(t('nav.signOut')).toBe('Abmelden');
    useLanguage().setLang('es');
    await nextTick();
    expect(t('nav.signOut')).toBe('Cerrar sesión');
  });

  it('translates warnings raised in lib code', async () => {
    useLanguage().setLang('es');
    await nextTick();
    const { warnings } = calculateDose({
      ke: 2,
      keFactor: 1,
      correctionFactor: 2,
      target: 6,
      glucose: 3,
    });
    expect(warnings[0]).toContain('glucemia es baja');
  });
});
