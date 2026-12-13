import type { ReactNode } from 'react'
import Icon from './Icon'
import type { IconName } from './Icon'

/** An empty screen or block: what is missing and what to do about it. */
export default function Empty({
  icon,
  title,
  text,
  children,
}: {
  icon: IconName
  title: string
  text?: string
  children?: ReactNode
}) {
  return (
    <div className="empty-state">
      <span className="empty-icon">
        <Icon name={icon} size={28} />
      </span>
      <p className="empty-title">{title}</p>
      {text && <p className="muted small-note">{text}</p>}
      {children}
    </div>
  )
}
