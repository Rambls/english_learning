import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { telegram } from '../lib/telegram'

/** Telegram's own back button, shown on every screen but the first one. */
export function useTelegramBack() {
  const { pathname } = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    const app = telegram()
    if (!app?.isVersionAtLeast('6.1')) return
    const button = app.BackButton
    if (pathname === '/') {
      button.hide()
      return
    }
    const back = () => {
      // the router numbers its history entries; on the first one there is nothing to go back to
      const { idx } = (window.history.state ?? {}) as { idx?: number }
      if (idx) navigate(-1)
      else navigate('/')
    }
    button.show()
    button.onClick(back)
    return () => button.offClick(back)
  }, [pathname, navigate])
}
