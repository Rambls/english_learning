import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useCloud } from '../cloud/CloudProvider'
import { fetchAssignments, type CloudAssignment } from '../cloud/api'

/** Offers the newest assignment sent by a teacher, if it is not the one already accepted. */
export default function IncomingAssignment({
  currentId,
  onAccept,
}: {
  currentId?: string
  onAccept: (a: CloudAssignment) => void
}) {
  const { t } = useTranslation()
  const { user } = useCloud()
  const [latest, setLatest] = useState<CloudAssignment | null>(null)
  const userId = user?.id

  useEffect(() => {
    let cancelled = false
    if (!userId) return
    fetchAssignments()
      .then((all) => {
        if (!cancelled) setLatest(all.find((a) => a.student_id === userId) ?? null)
      })
      .catch(() => {
        /* offline: the card simply does not appear */
      })
    return () => {
      cancelled = true
    }
  }, [userId])

  if (!userId || !latest || latest.id === currentId) return null
  return (
    <section className="card span2 homework" aria-labelledby="h-incoming">
      <h2 id="h-incoming" className="h-sm">
        {t('cloud.incoming')}
      </h2>
      {latest.note && <p className="note">{latest.note}</p>}
      <p lang="en">{latest.words.join(', ')}</p>
      <div className="row left">
        <button className="btn primary small" onClick={() => onAccept(latest)}>
          {t('assignment.accept')}
        </button>
      </div>
    </section>
  )
}
