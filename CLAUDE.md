# Sugar Tracker

## i18n (required)

The app supports English, Spanish and German (`vue-i18n`). Every new screen or UI component must be translated in all three languages.

- No hardcoded user-visible text in templates or scripts: labels, titles, placeholders, `aria-label`s, errors, warnings, empty states, dialog text.
- Add keys to `src/i18n/en.ts`, then `es.ts` and `de.ts` (typed against `en`, so a missing key fails typecheck). Group keys by screen or component.
- Components: `const { t } = useI18n()` from `vue-i18n`. Lib code: `import { t } from '@/i18n'`.
- Text with markup inside (e.g. bold values): use `<i18n-t keypath="..." tag="div">` with slots, not string concatenation.
- Dates and numbers: format with the current `locale`, not `undefined` or a hardcoded one.
- Keep "KE" and "IE" untranslated.
- Tests run with i18n installed and default to English; assert English text, and add a language-switch test when behavior depends on the locale.
- Foods catalog content is separate (`foodMessages` in `src/lib/language.ts`, plus per-language names in the database).
