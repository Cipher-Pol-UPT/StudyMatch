import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en.json';
import pt from './pt.json';
import { initialLanguage, LANGUAGES } from './language';

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, pt: { translation: pt } },
  lng: initialLanguage({ getItem: key => window.localStorage.getItem(key) },
    typeof navigator === 'undefined' ? [] : navigator.languages?.length ? navigator.languages : [navigator.language]),
  fallbackLng: 'en', supportedLngs: LANGUAGES.map(language => language.value), load: 'languageOnly',
  interpolation: { escapeValue: false },
});
export default i18n;
