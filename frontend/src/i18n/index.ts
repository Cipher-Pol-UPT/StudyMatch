import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en.json';
import pt from './pt.json';
import es from './es.json';
import fr from './fr.json';
import de from './de.json';
import it from './it.json';
import nl from './nl.json';
import { initialLanguage, LANGUAGES } from './language';

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en }, pt: { translation: pt }, es: { translation: es }, fr: { translation: fr }, de: { translation: de },
    it: { translation: it }, nl: { translation: nl },
  },
  lng: initialLanguage({ getItem: key => window.localStorage.getItem(key) },
    typeof navigator === 'undefined' ? [] : navigator.languages?.length ? navigator.languages : [navigator.language]),
  fallbackLng: 'en', supportedLngs: LANGUAGES.map(language => language.value), load: 'languageOnly',
  interpolation: { escapeValue: false },
});
export default i18n;
