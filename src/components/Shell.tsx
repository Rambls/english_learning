import { useEffect, useRef, useState, type Dispatch, type MouseEvent, type SetStateAction } from 'react'
import { NavLink, Outlet, matchPath, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApp, computeStats } from '../store'
import { PRACTICE, PRACTICE_BY_MODE, isPracticeMode } from '../practice'
import Icon, { type IconName } from './Icon'
import { useProfile, type Role } from '../cloud/role'
import { useCloud } from '../cloud/CloudProvider'
import { supabase } from '../cloud/client'

interface Page {
  to: string
  end?: boolean
  icon: IconName
  key: 'nav.home' | 'nav.words' | 'nav.student' | 'nav.assign' | 'nav.users'
}

// Main features only. Settings and the account live in the top-right corner.
const PAGES: Record<Role, Page[]> = {
  student: [
    { to: '/', end: true, icon: 'home', key: 'nav.home' },
    { to: '/words', icon: 'book', key: 'nav.words' },
  ],
  teacher: [
    { to: '/', end: true, icon: 'home', key: 'nav.student' },
    { to: '/assign', icon: 'teacher', key: 'nav.assign' },
  ],
}

const SIDEBAR_KEY = 'vocab-sidebar'

function usePersistentFlag(key: string, initial: boolean): [boolean, Dispatch<SetStateAction<boolean>>] {
  const [value, setValue] = useState<boolean>(() => {
    try {
      return localStorage.getItem(key) === 'on' ? true : localStorage.getItem(key) === 'off' ? false : initial
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(key, value ? 'on' : 'off')
    } catch {
      /* ignore */
    }
  }, [key, value])
  return [value, setValue]
}

/** App frame: sidebar (wide screens), tab bar (narrow screens) and the routed page. */
export default function Shell() {
  const { t, i18n } = useTranslation()
  const { state } = useApp()
  const stats = computeStats(state)
  const { pathname } = useLocation()
  const [collapsed, setCollapsed] = usePersistentFlag(SIDEBAR_KEY, false)

  const practice = matchPath('/practice/:mode', pathname)
  const mode = practice?.params.mode
  const cfg = isPracticeMode(mode) ? PRACTICE_BY_MODE[mode] : null
  const inSession = Boolean(cfg)
  const { role, name, admin } = useProfile()
  const { user } = useCloud()
  const userName = name || user?.email || ''
  const pages: Page[] = admin
    ? [...PAGES[role], { to: '/users', icon: 'users', key: 'nav.users' }]
    : PAGES[role]
  const page = pages.find((p) => (p.end ? pathname === p.to : pathname.startsWith(p.to)))
  const title = cfg
    ? t(`practice.${cfg.mode}.title`)
    : t(
        pathname === '/settings'
          ? 'nav.settings'
          : pathname === '/account'
            ? 'nav.account'
            : (page?.key ?? pages[0].key),
      )
  // Selecting a word (#/words/12) must not scroll or move focus, only a change of section does.
  const section = cfg ? `practice/${cfg.mode}` : pathname.split('/')[1] || 'home'

  const mainRef = useRef<HTMLElement>(null)
  const firstRender = useRef(true)
  useEffect(() => {
    document.title = t('app.pageTitle', { page: title })
  }, [title, t, i18n.language])
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    window.scrollTo(0, 0)
    mainRef.current?.focus({ preventScroll: true })
  }, [section])

  const pct = Math.round((stats.learned / stats.total) * 100)
  const skip = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault()
    mainRef.current?.focus()
  }

  return (
    <div className={'app' + (collapsed ? ' collapsed' : '')}>
      <a className="skip" href="#main" onClick={skip}>
        {t('app.skip')}
      </a>

      {/* Desktop sidebar (hidden on narrow screens) */}
      <aside className="sidebar">
        <div className="side-top">
          <div className="brand">
            <span className="cell-icon blue">
              <Icon name="book" size={18} />
            </span>
            <span className="side-label brand-name">{t('app.brand')}</span>
          </div>
          <button
            className="icon-btn side-toggle"
            onClick={() => setCollapsed((c) => !c)}
            aria-expanded={!collapsed}
            aria-controls="sidebar-nav"
            aria-label={collapsed ? t('nav.expand') : t('nav.collapse')}
            title={collapsed ? t('nav.expand') : t('nav.collapse')}
          >
            <Icon name="sidebar" size={20} />
          </button>
        </div>
        <nav id="sidebar-nav" aria-label={t('nav.main')}>
          <ul className="side-list" aria-label={t('nav.pages')}>
            {pages.map(({ to, end, icon, key }) => (
              <li key={to}>
                <NavLink to={to} end={end} className="side-item" title={collapsed ? t(key) : undefined}>
                  <Icon name={icon} size={20} />
                  <span className="side-label">{t(key)}</span>
                </NavLink>
              </li>
            ))}
          </ul>
          {role === 'student' && (
            <>
              <h2 className="side-h">{t('nav.practice')}</h2>
              <ul className="side-list" aria-label={t('nav.practice')}>
                {PRACTICE.map(({ mode, icon, color }) => (
                  <li key={mode}>
                    <NavLink
                      to={`/practice/${mode}`}
                      className="side-item"
                      title={collapsed ? t(`practice.${mode}.title`) : undefined}
                    >
                      <span className={'cell-icon sm ' + color}>
                        <Icon name={icon} size={15} />
                      </span>
                      <span className="side-label">{t(`practice.${mode}.title`)}</span>
                    </NavLink>
                  </li>
                ))}
              </ul>
            </>
          )}
        </nav>
        {role === 'student' && (
          <div className="side-progress">
            <div className="between">
              <span>{t('nav.learned')}</span>
              <b>{t('nav.learnedOf', { learned: stats.learned, total: stats.total })}</b>
            </div>
            <div
              className="mini-bar"
              role="progressbar"
              aria-label={t('nav.wordsLearned')}
              aria-valuemin={0}
              aria-valuemax={stats.total}
              aria-valuenow={stats.learned}
            >
              <i style={{ width: `${pct}%` }} />
            </div>
            <p className="small-note muted">{t('nav.summary', { count: stats.streak, due: stats.due })}</p>
          </div>
        )}
      </aside>

      <main id="main" ref={mainRef} className={'main' + (inSession ? ' in-session' : '')} tabIndex={-1}>
        {inSession ? (
          <h1 className="sr-only">{title}</h1>
        ) : (
          <div className="page-head">
            <h1 className="page-title">{title}</h1>
            <div className="user-bar">
              <NavLink to="/account" className="user-name" title={t('nav.account')}>
                <Icon name="user" size={18} />
                <span>{userName}</span>
              </NavLink>
              <NavLink
                to="/settings"
                className="btn small icon-only"
                aria-label={t('nav.settings')}
                title={t('nav.settings')}
              >
                <Icon name="gear" size={20} />
              </NavLink>
              <button
                className="btn small signout"
                onClick={() => void supabase?.auth.signOut()}
                title={t('cloud.signOut')}
              >
                <Icon name="logout" size={18} />
                <span className="signout-text">{t('cloud.signOut')}</span>
              </button>
            </div>
          </div>
        )}
        <Outlet />
      </main>

      {!inSession && (
        <nav className="tabbar" aria-label={t('nav.sections')}>
          {pages.map(({ to, end, icon, key }) => (
            <NavLink key={to} to={to} end={end}>
              <Icon name={icon} size={26} />
              <span>{t(key)}</span>
            </NavLink>
          ))}
        </nav>
      )}
    </div>
  )
}
