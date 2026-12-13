import { useEffect, useRef, useState, type Dispatch, type MouseEvent, type SetStateAction } from 'react'
import { NavLink, Outlet, matchPath, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { PRACTICE, PRACTICE_BY_MODE, isPracticeMode } from '../practice'
import Icon, { type IconName } from './Icon'
import { useProfile, type Role } from '../cloud/role'
import { useCloud } from '../cloud/CloudProvider'
import { supabase } from '../cloud/client'
import { useTelegramBack } from '../hooks/useTelegramBack'

interface Page {
  to: string
  end?: boolean
  icon: IconName
  key:
    'nav.today' | 'nav.practice' | 'nav.words' | 'nav.student' | 'nav.assign' | 'nav.users' | 'nav.settings'
}

// Main features only. Settings and the account live in the top-right corner.
const PAGES: Record<Role, Page[]> = {
  student: [
    { to: '/', end: true, icon: 'home', key: 'nav.today' },
    { to: '/practice', icon: 'layers', key: 'nav.practice' },
    { to: '/words', icon: 'book', key: 'nav.words' },
  ],
  teacher: [
    { to: '/', end: true, icon: 'home', key: 'nav.student' },
    { to: '/assign', icon: 'teacher', key: 'nav.assign' },
  ],
}

const SETTINGS_TAB: Page = { to: '/settings', icon: 'gear', key: 'nav.settings' }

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

/**
 * App frame and the routed page, the same for every role: a sidebar (wide screens) or a tab bar
 * (narrow ones). While practising there is no navigation at all, only the task.
 */
export default function Shell() {
  const { t, i18n } = useTranslation()
  const { pathname } = useLocation()
  const [collapsed, setCollapsed] = usePersistentFlag(SIDEBAR_KEY, false)

  const practice = matchPath('/practice/:mode', pathname)
  const mode = practice?.params.mode
  const cfg = isPracticeMode(mode) ? PRACTICE_BY_MODE[mode] : null
  const inSession = Boolean(cfg)
  const { role, name, admin } = useProfile()
  const { user } = useCloud()
  const userName = name || user?.email || ''
  useTelegramBack()
  const pages: Page[] = admin
    ? [...PAGES[role], { to: '/users', icon: 'users', key: 'nav.users' }]
    : PAGES[role]
  const page = pages.find((p) => (p.end ? pathname === p.to : pathname.startsWith(p.to)))
  const title = cfg
    ? t(`practice.${cfg.mode}.title`)
    : t(
        pathname === '/design'
          ? 'nav.design'
          : pathname === '/settings'
            ? 'nav.settings'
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

  const skip = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault()
    mainRef.current?.focus()
  }

  const tabbar = !inSession && (
    <nav className="tabbar" aria-label={t('nav.sections')}>
      {/* there is no top bar on a phone: settings is the last tab */}
      {[...pages, SETTINGS_TAB].map(({ to, end, icon, key }) => (
        <NavLink key={to} to={to} end={end}>
          <Icon name={icon} size={24} />
          <span>{t(key)}</span>
        </NavLink>
      ))}
    </nav>
  )
  const skipLink = (
    <a className="skip" href="#main" onClick={skip}>
      {t('app.skip')}
    </a>
  )

  const focused = role === 'student' && inSession
  const appClass = ['app', focused && 'in-practice', !focused && collapsed && 'collapsed']
  // one column of choices reads better narrow; everything else uses the screen
  const wide = !inSession && pathname !== '/practice'

  return (
    <div className={appClass.filter(Boolean).join(' ')}>
      {skipLink}

      {/* Desktop sidebar (hidden on narrow screens) */}
      {!focused && (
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
                  {/* the four ways to practise are one click away */}
                  {to === '/practice' && (
                    <ul className="side-list side-sub">
                      {PRACTICE.map((p) => (
                        <li key={p.mode}>
                          <NavLink
                            to={`/practice/${p.mode}`}
                            className="side-item"
                            title={collapsed ? t(`practice.${p.mode}.title`) : undefined}
                          >
                            <span className={'cell-icon sm ' + p.color}>
                              <Icon name={p.icon} size={15} />
                            </span>
                            <span className="side-label">{t(`practice.${p.mode}.title`)}</span>
                          </NavLink>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </nav>
          <ul className="side-list side-foot">
            <li>
              <NavLink to="/settings" className="side-item" title={t('nav.settings')}>
                <Icon name="gear" size={20} />
                <span className="side-label">{t('nav.settings')}</span>
              </NavLink>
            </li>
            <li>
              <button
                className="side-item"
                onClick={() => void supabase?.auth.signOut()}
                title={t('cloud.signOut')}
              >
                <Icon name="logout" size={20} />
                <span className="side-label">{t('cloud.signOut')}</span>
              </button>
            </li>
            {userName && <li className="side-label side-user">{userName}</li>}
          </ul>
        </aside>
      )}

      <main
        id="main"
        ref={mainRef}
        className={'main' + (inSession ? ' in-session' : '') + (wide ? ' wide' : '')}
        tabIndex={-1}
      >
        <h1 className={inSession || (role === 'student' && pathname === '/') ? 'sr-only' : 'fx-title'}>
          {title}
        </h1>
        <Outlet />
      </main>

      {tabbar}
    </div>
  )
}
