import { useTranslation } from 'react-i18next'
import { Badge, Button, Chip, SegmentedControl, Switch, TextInput } from '@mantine/core'

const COLORS = [
  '--ds-canvas',
  '--ds-surface',
  '--ds-fill',
  '--ds-fill-strong',
  '--ds-hairline',
  '--ds-border',
  '--ds-ink',
  '--ds-ink-soft',
  '--ds-brand',
  '--ds-brand-strong',
  '--ds-brand-soft',
  '--ds-hero',
] as const

/** Living reference of the tokens and components (docs/design-system.md). */
export default function DesignSystem() {
  const { t } = useTranslation()
  const sample = t('design.sample')
  return (
    <div className="stack">
      <section className="card stack">
        <h2>{t('design.colors')}</h2>
        <ul className="swatches">
          {COLORS.map((name) => (
            <li key={name}>
              <i style={{ background: `var(${name})` }} />
              <code>{name}</code>
            </li>
          ))}
        </ul>
      </section>

      <section className="card stack">
        <h2>{t('design.type')}</h2>
        <p className="page-title">{sample}</p>
        <h2>{sample}</h2>
        <p>{sample}</p>
        <p className="muted small-note">{sample}</p>
      </section>

      <section className="card stack">
        <h2>{t('design.actions')}</h2>
        <div className="ds-row">
          <Button>{sample}</Button>
          <Button variant="light">{sample}</Button>
          <Button variant="default">{sample}</Button>
          <Button disabled>{sample}</Button>
        </div>
        <div className="ds-row">
          <Badge>{sample}</Badge>
          <Chip defaultChecked>{sample}</Chip>
          <Switch defaultChecked aria-label={sample} />
        </div>
      </section>

      <section className="card stack">
        <h2>{t('design.forms')}</h2>
        <TextInput label={sample} placeholder={sample} />
        <SegmentedControl
          aria-label={sample}
          data={[
            { value: 'a', label: t('design.first') },
            { value: 'b', label: t('design.second') },
          ]}
        />
      </section>

      <section className="card hero-surface stack">
        <h2>{t('design.hero')}</h2>
        <p>{sample}</p>
        <button type="button" className="btn primary">
          {sample}
        </button>
      </section>
    </div>
  )
}
