import { useRef, type ChangeEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { SegmentedControl, Switch } from '@mantine/core'
import { useApp } from '../store'
import { LOCALES } from '../locales/index'
import { TRANSLATION_LANGS } from '../domain/words'
import { directionLabel, languageName } from '../lib/intl'
import { inTelegram } from '../lib/telegram'
import Icon from './Icon'
import Account from './Account'
import { useToast } from '../hooks/useToast'
import { useProfile } from '../cloud/role'
import { Link } from 'react-router-dom'
import type { Dir, LocaleCode } from '../types'

interface SegProps<T extends string | number> {
  label: string
  value: T
  /** [value, text, optional language of the text] */
  options: ReadonlyArray<readonly [T, string, string?]>
  onChange: (value: T) => void
}

function Seg<T extends string | number>({ label, value, options, onChange }: SegProps<T>) {
  return (
    <fieldset className="cell cell-field">
      <legend className="sr-only">{label}</legend>
      <span className="cell-label" aria-hidden="true">
        {label}
      </span>
      <SegmentedControl
        aria-label={label}
        value={String(value)}
        onChange={(next) => {
          const found = options.find(([v]) => String(v) === next)
          if (found) onChange(found[0])
        }}
        data={options.map(([v, text, lang]) => ({
          value: String(v),
          label: <span lang={lang}>{text}</span>,
        }))}
      />
    </fieldset>
  )
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label className="cell">
      <span className="cell-label">{label}</span>
      <Switch checked={checked} onChange={(e) => onChange(e.currentTarget.checked)} />
    </label>
  )
}

export default function Settings() {
  const { t, i18n } = useTranslation()
  const { state, setSet, importData, reset } = useApp()
  const s = state.set
  // a teacher does not practise: only language and reading options apply
  const { role, admin } = useProfile()
  const student = role === 'student'
  const file = useRef<HTMLInputElement>(null)
  const toast = useToast()

  const exportData = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `vocabulary-progress-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }
  const onImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (!f) return
    try {
      const data: unknown = JSON.parse(await f.text())
      if (typeof data !== 'object' || data === null || !('cards' in data)) throw new Error('no cards')
      importData(data)
      toast(t('settings.imported'))
    } catch {
      alert(t('settings.readFail'))
    }
    e.target.value = ''
  }

  const dirOptions = (first: Dir, second: Dir): Array<[Dir, string]> => [
    [first, directionLabel(first, s.learnLang)],
    [second, directionLabel(second, s.learnLang)],
  ]

  return (
    <div className="stack settings-grid">
      <section aria-labelledby="h-account" className="span2">
        <h2 id="h-account" className="group-h">
          {t('nav.account')}
        </h2>
        <Account />
      </section>

      {admin && (
        <Link className="link span2" to="/design">
          {t('nav.design')}
        </Link>
      )}
      <section aria-labelledby="h-lang" className="span2">
        <h2 id="h-lang" className="group-h">
          {t('settings.language')}
        </h2>
        <div className="group">
          <Seg
            label={t('settings.interfaceLang')}
            value={s.locale}
            onChange={(locale) => setSet({ locale })}
            options={(Object.keys(LOCALES) as LocaleCode[]).map(
              (code) => [code, LOCALES[code], code] as const,
            )}
          />
          {TRANSLATION_LANGS.length > 1 && (
            <Seg
              label={t('settings.translationLang')}
              value={s.learnLang}
              onChange={(learnLang) => setSet({ learnLang })}
              options={TRANSLATION_LANGS.map((code) => [code, languageName(code, i18n.language), code])}
            />
          )}
        </div>
      </section>

      {student && (
        <section aria-labelledby="h-study" className="fx-tall">
          <h2 id="h-study" className="group-h">
            {t('settings.learning')}
          </h2>
          <div className="group">
            <Seg
              label={t('settings.direction')}
              value={s.dir}
              onChange={(dir) => setSet({ dir })}
              options={dirOptions('en', 'native')}
            />
            <Seg
              label={t('settings.write')}
              value={s.writeDir}
              onChange={(writeDir) => setSet({ writeDir })}
              options={dirOptions('native', 'en')}
            />
            <Seg
              label={t('settings.size')}
              value={s.size}
              onChange={(size) => setSet({ size })}
              options={[
                [10, '10'],
                [20, '20'],
                [30, '30'],
              ]}
            />
            <Seg
              label={t('settings.goal')}
              value={s.goal}
              onChange={(goal) => setSet({ goal })}
              options={[
                [10, '10'],
                [20, '20'],
                [50, '50'],
              ]}
            />
            <Toggle label={t('settings.auto')} checked={s.auto} onChange={(auto) => setSet({ auto })} />
          </div>
        </section>
      )}

      <section aria-labelledby="h-a11y">
        <h2 id="h-a11y" className="group-h">
          {t('settings.reading')}
        </h2>
        <div className="group">
          <Seg
            label={t('settings.textSize')}
            value={s.fontScale}
            onChange={(fontScale) => setSet({ fontScale })}
            options={[
              [100, t('settings.sizeNormal')],
              [115, t('settings.sizeLarger')],
              [130, t('settings.sizeLarge')],
            ]}
          />
          <Seg
            label={t('settings.animation')}
            value={s.motion}
            onChange={(motion) => setSet({ motion })}
            options={[
              ['auto', t('settings.animAuto')],
              ['reduce', t('settings.animReduce')],
            ]}
          />
          <Toggle
            label={t('settings.contrast')}
            checked={s.contrast}
            onChange={(contrast) => setSet({ contrast })}
          />
        </div>
      </section>

      {student && (
        <section aria-labelledby="h-data">
          <h2 id="h-data" className="group-h">
            {t('settings.progress')}
          </h2>
          <div className="group">
            {/* Telegram's browser cannot save a file */}
            {!inTelegram() && (
              <button className="cell cell-btn" onClick={exportData}>
                <span className="cell-label link-t">
                  <Icon name="download" size={18} /> {t('settings.export')}
                </span>
              </button>
            )}
            <button className="cell cell-btn" onClick={() => file.current?.click()}>
              <span className="cell-label link-t">
                <Icon name="upload" size={18} /> {t('settings.import')}
              </span>
            </button>
            <button
              className="cell cell-btn"
              onClick={() => {
                if (!confirm(t('settings.confirmReset'))) return
                reset()
                toast(t('toast.reset'))
              }}
            >
              <span className="cell-label danger-t">{t('settings.reset')}</span>
            </button>
          </div>
          <input
            ref={file}
            type="file"
            accept="application/json"
            hidden
            onChange={onImport}
            aria-label={t('settings.fileAria')}
          />
          <p className="group-f">{t('settings.storedNote')}</p>
        </section>
      )}
    </div>
  )
}
