import { useTranslation } from 'react-i18next';
import { appLanguage, LANGUAGES, LANGUAGE_STORAGE_KEY } from '../../i18n/language';
import { Select } from '../../studymatch-ui';

export function LanguagePicker() {
  const { t, i18n } = useTranslation();
  return (
    <Select label={t('common.language')} value={appLanguage(i18n.language)?.value ?? LANGUAGES[0].value}
      options={LANGUAGES.map(({ value, label }) => ({ value, label }))}
      onChange={event => {
        const language = appLanguage(event.target.value);
        if (!language) return;
        try {
          window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language.value);
        } catch {
          // The selection still applies to the current session.
        }
        void i18n.changeLanguage(language.locale);
      }} />
  );
}
