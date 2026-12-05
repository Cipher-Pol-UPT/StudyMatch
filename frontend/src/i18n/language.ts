export const LANGUAGE_STORAGE_KEY = 'sm-language';

export const LANGUAGES = [
  { value: 'en', label: 'English', locale: 'en-GB' },
  { value: 'pt', label: 'Português', locale: 'pt-PT' },
  { value: 'es', label: 'Español', locale: 'es-ES' },
  { value: 'fr', label: 'Français', locale: 'fr-FR' },
  { value: 'de', label: 'Deutsch', locale: 'de-DE' },
  { value: 'it', label: 'Italiano', locale: 'it-IT' },
  { value: 'nl', label: 'Nederlands', locale: 'nl-NL' },
] as const;

export type AppLanguage = (typeof LANGUAGES)[number]['value'];
export function appLanguage(tag: string | null | undefined) {
  const code = tag?.split('-')[0].toLowerCase();
  return LANGUAGES.find(language => language.value === code);
}

export function initialLanguage(storage: Pick<Storage, 'getItem'>, browserLanguages: readonly string[]) {
  try {
    const saved = appLanguage(storage.getItem(LANGUAGE_STORAGE_KEY));
    if (saved) return saved.locale;
  } catch {
    // The browser may block storage.
  }
  return browserLanguages.map(appLanguage).find(Boolean)?.locale ?? LANGUAGES[0].locale;
}
