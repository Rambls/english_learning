import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from './locales/en.json'
import uk from './locales/uk.json'
import { DEFAULT_LOCALE } from './locales'
import { loadState } from './storage'

/** All translations are bundled, so initialisation is synchronous (no flash of the wrong language). */
i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, uk: { translation: uk } },
  lng: loadState().set.locale,
  fallbackLng: DEFAULT_LOCALE,
  initAsync: false,
  interpolation: { escapeValue: false }, // React already escapes
  returnNull: false,
  react: { useSuspense: false },
})

export default i18n
