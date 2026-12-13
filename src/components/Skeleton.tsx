import { useTranslation } from 'react-i18next'

/** Grey placeholder cards while data is on its way. */
export default function Skeleton({ cards = 3 }: { cards?: number }) {
  const { t } = useTranslation()
  return (
    <div className="stack" role="status">
      <span className="sr-only">{t('gate.loading')}</span>
      {Array.from({ length: cards }, (_, n) => (
        <div key={n} className="card skeleton" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
      ))}
    </div>
  )
}
