import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApp } from '../store'
import { PRACTICE } from '../practice'
import { useAssignment } from '../hooks/useAssignment'
import AssignmentCard from './AssignmentCard'
import Icon from './Icon'

/** Student: choose how to practise. */
export default function Practice() {
  const { t } = useTranslation()
  const { state } = useApp()
  const homework = useAssignment()
  return (
    <div className="stack">
      {homework.pending && (
        <>
          <AssignmentCard {...homework} />
          <h2 className="group-h">{t('home.usual')}</h2>
        </>
      )}
      <ul className="group home-modes">
        {PRACTICE.map(({ mode, icon, color }) => (
          <li key={mode}>
            <Link className="cell cell-btn" to={`/practice/${mode}`}>
              <span className={'cell-icon ' + color}>
                <Icon name={icon} />
              </span>
              <span className="cell-text">
                <b>{t(`practice.${mode}.title`)}</b>
                <small>{t(`practice.${mode}.text`)}</small>
              </span>
              <Icon name="chev" size={18} className="chev" />
            </Link>
          </li>
        ))}
      </ul>
      <p className="group-f">
        {t('home.exercises', { count: state.set.size })}. {t('home.order')}
      </p>
    </div>
  )
}
