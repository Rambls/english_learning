import { useTranslation } from 'react-i18next'
import { SegmentedControl } from '@mantine/core'
import { LOCALES, type LocaleCode } from '../locales'
import { LOGIN_LOCALE_KEY } from '../storage'

/** Interface language before sign-in; the choice is remembered for the first run. */
export default function LanguageSwitch() {
  const { t, i18n } = useTranslation()

  const chooseLanguage = (code: LocaleCode) => {
    try {
      localStorage.setItem(LOGIN_LOCALE_KEY, code)
    } catch {
      /* the choice just will not be remembered */
    }
    void i18n.changeLanguage(code)
  }

  return (
    <SegmentedControl
      fullWidth={false}
      aria-label={t('settings.interfaceLang')}
      value={i18n.language}
      onChange={(code) => chooseLanguage(code as LocaleCode)}
      data={(Object.keys(LOCALES) as LocaleCode[]).map((code) => ({
        value: code,
        label: <span lang={code}>{LOCALES[code]}</span>,
      }))}
    />
  )
}
