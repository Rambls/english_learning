// The site opened as a Telegram Mini App: https://core.telegram.org/bots/webapps
// Telegram's script is loaded only inside Telegram; other visitors never request it.

const SDK = 'https://telegram.org/js/telegram-web-app.js'
const FLAG = 'vocab-telegram'
/** Do not keep a blank screen if Telegram's script is slow or blocked. */
const SDK_TIMEOUT = 4000

export interface TelegramWebApp {
  ready(): void
  expand(): void
  isVersionAtLeast(version: string): boolean
  setHeaderColor(color: string): void
  setBackgroundColor(color: string): void
  disableVerticalSwipes(): void
  openLink(url: string): void
  BackButton: {
    show(): void
    hide(): void
    onClick(handler: () => void): void
    offClick(handler: () => void): void
  }
}

declare global {
  interface Window {
    Telegram?: { WebApp: TelegramWebApp }
  }
}

/** Telegram puts its launch data into the hash: "#tgWebAppData=…&tgWebAppVersion=…". */
export const isTelegramLaunch = (hash: string): boolean => /[#&]tgWebAppVersion=/.test(hash)

let inside = false

export const inTelegram = (): boolean => inside

export const telegram = (): TelegramWebApp | undefined => (inside ? window.Telegram?.WebApp : undefined)

/** The launch data is gone after a reload of the page, so remember it for this tab. */
function remembered(): boolean {
  try {
    return sessionStorage.getItem(FLAG) === 'on'
  } catch {
    return false
  }
}

function remember() {
  try {
    sessionStorage.setItem(FLAG, 'on')
  } catch {
    /* ignore */
  }
}

function loadSdk(): Promise<void> {
  return new Promise((resolve) => {
    const script = document.createElement('script')
    script.src = SDK
    const timer = setTimeout(resolve, SDK_TIMEOUT)
    script.onload = script.onerror = () => {
      clearTimeout(timer)
      resolve()
    }
    document.head.append(script)
  })
}

/** Telegram's in-app browser ignores target="_blank": hand such links to Telegram. */
function openLinksOutside(app: TelegramWebApp) {
  document.addEventListener('click', (e) => {
    const link = (e.target as Element).closest?.('a[target="_blank"]')
    const href = link?.getAttribute('href')
    if (!href?.startsWith('https://')) return
    e.preventDefault()
    app.openLink(href)
  })
}

/** Call once, before the router mounts. Does nothing outside Telegram. */
export async function startTelegram(): Promise<void> {
  const launched = isTelegramLaunch(window.location.hash)
  inside = launched || remembered()
  if (!inside) return
  remember()
  // the script reads the hash, so it has to load before the hash is cleared for the router
  await loadSdk()
  if (launched) {
    window.history.replaceState(null, '', window.location.pathname + window.location.search + '#/')
  }
  const app = window.Telegram?.WebApp
  if (!app) return
  app.ready()
  app.expand()
  if (app.isVersionAtLeast('6.1')) {
    app.setHeaderColor('#fcfbff')
    app.setBackgroundColor('#fcfbff')
  }
  // scrolling a long list must not drag the whole app closed
  if (app.isVersionAtLeast('7.7')) app.disableVerticalSwipes()
  openLinksOutside(app)
}
