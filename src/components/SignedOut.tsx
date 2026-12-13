import { useEffect, useRef, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import Landing from './Landing'
import LoginPage from './LoginPage'
import { inTelegram } from '../lib/telegram'

export const LOGIN_HASH = '#/login'

const subscribe = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

/** A failed Google or email-link redirect comes back as "?error=…": show the sign-in screen then. */
const wantsLogin = () =>
  window.location.hash === LOGIN_HASH || new URLSearchParams(window.location.search).has('error')

/**
 * What a visitor without a session sees: the landing page, or the sign-in screen at #/login.
 * There is no router yet at this point, so the hash is read directly.
 */
export default function SignedOut() {
  const { t, i18n } = useTranslation()
  const login = useSyncExternalStore(subscribe, wantsLogin)
  const shown = useRef(login)

  useEffect(() => {
    document.documentElement.lang = i18n.language
    document.title = t('app.brand')
  }, [t, i18n.language])

  // after switching screens start at the top, with focus on the new content
  useEffect(() => {
    if (shown.current === login) return
    shown.current = login
    window.scrollTo(0, 0)
    document.querySelector('main')?.focus({ preventScroll: true })
  }, [login])

  // someone who opened the bot already knows what the app is: straight to sign-in
  return login || inTelegram() ? <LoginPage /> : <Landing />
}
