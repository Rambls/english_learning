import { useState, type MouseEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { WORDS, entryOf, noteOf } from '../domain/words'
import { speak, cambridgeUrl } from '../lib/speech'
import { useApp } from '../store'
import Icon from './Icon'

// Proper name of an external service: intentionally not translated
const DICTIONARY_NAME = 'Cambridge Dictionary'

function Mnemonic({ i }: { i: number }) {
  const { t } = useTranslation()
  const { state, setMem } = useApp()
  const m = state.mem[i] || ''
  const hard = (state.cards[i]?.w || 0) >= 2
  const [edit, setEdit] = useState(false)
  const [v, setV] = useState(m)
  const stop = (e: MouseEvent) => e.stopPropagation()
  const save = () => {
    setMem(i, v)
    setEdit(false)
  }

  if (edit) {
    return (
      <div className="mem" onClick={stop}>
        <input
          className="input small"
          aria-label={t('info.assocAria')}
          autoFocus
          value={v}
          placeholder={t('info.placeholder')}
          onChange={(e) => setV(e.target.value)}
          onKeyDown={(e) => {
            e.stopPropagation()
            if (e.key === 'Enter') save()
            if (e.key === 'Escape') setEdit(false)
          }}
        />
        <button className="btn small primary" onClick={save}>
          {t('info.save')}
        </button>
      </div>
    )
  }
  return (
    <div className="mem" onClick={stop}>
      {m ? (
        <p className="note mine">
          <b>{t('info.mine')}</b> {m}{' '}
          <button
            className="link-btn"
            onClick={() => {
              setV(m)
              setEdit(true)
            }}
          >
            {t('info.edit')}
          </button>
        </p>
      ) : (
        <button
          className={'link-btn' + (hard ? ' hot' : '')}
          onClick={() => {
            setV('')
            setEdit(true)
          }}
        >
          <Icon name={hard ? 'bulb' : 'plus'} size={16} />
          {hard ? t('info.hard') : t('info.add')}
        </button>
      )}
    </div>
  )
}

export default function WordInfo({ i }: { i: number }) {
  const { t, i18n } = useTranslation()
  const w = WORDS[i]
  const d = entryOf(i)
  const note = noteOf(i, i18n.language)
  return (
    <div className="entry">
      <div className="pron">
        {d.ipa && (
          <>
            <span className="region">UK</span>
            <span className="ipa" lang="en">
              {d.ipa}
            </span>
          </>
        )}
        <button
          className="icon-btn"
          onClick={(e) => {
            e.stopPropagation()
            speak(w.en)
          }}
          aria-label={t('info.pronounce', { word: w.en })}
        >
          <Icon name="speaker" size={18} />
        </button>
      </div>
      {d.def && (
        <p className="def" lang="en">
          {d.def}
        </p>
      )}
      {d.ex.length > 0 && (
        <ul className="ex" lang="en">
          {d.ex.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
      {note && (
        <p className="note">
          <b>{t('info.note')}</b> {note}
        </p>
      )}
      <Mnemonic key={i} i={i} />
      <a
        className="link"
        href={cambridgeUrl(w.en)}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
      >
        {DICTIONARY_NAME} <Icon name="external" size={15} />
        <span className="sr-only"> {t('info.newTab')}</span>
      </a>
    </div>
  )
}
