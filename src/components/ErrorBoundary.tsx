import { Component, type ErrorInfo, type ReactNode } from 'react'
import i18n from '../i18n'
import { STORAGE_KEY } from '../storage'

/** Last line of defence: shows a recovery screen instead of a blank page. */
interface Props {
  children: ReactNode
}
interface State {
  error: unknown
}

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: unknown): State {
    return { error }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error('App crashed:', error, info.componentStack)
  }

  resetAndReload = () => {
    try {
      localStorage.removeItem(STORAGE_KEY)
    } catch {
      /* ignore */
    }
    window.location.hash = '#/'
    window.location.reload()
  }

  render() {
    if (!this.state.error) return this.props.children
    // Rendered outside the React providers, so it uses the i18n instance directly.
    const t = i18n.t.bind(i18n)
    return (
      <main className="crash" role="alert">
        <h1>{t('crash.title')}</h1>
        <p>{t('crash.text')}</p>
        <div className="row">
          <button className="btn primary" onClick={() => window.location.reload()}>
            {t('crash.reload')}
          </button>
          <button className="btn danger" onClick={this.resetAndReload}>
            {t('crash.reset')}
          </button>
        </div>
        <pre className="crash-detail">
          {this.state.error instanceof Error ? this.state.error.message : String(this.state.error)}
        </pre>
      </main>
    )
  }
}
