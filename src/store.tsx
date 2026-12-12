import { createContext, useContext, useEffect, useMemo, useReducer, type ReactNode } from 'react'
import i18n from './i18n'
import { reducer } from './domain/progress'
import { loadState, saveState } from './storage'
import type { ProgressState, Settings } from './types'

export { statusOf, computeStats, dayKey, DAY, INTERVALS } from './domain/progress'

export interface AppContextValue {
  state: ProgressState
  /** Language of the translations being learned (e.g. "uk"). */
  lang: string
  answer: (i: number, ok: boolean, strong?: boolean) => void
  setLearned: (i: number, value: boolean) => void
  setMem: (i: number, text: string) => void
  setSet: (patch: Partial<Settings>) => void
  importData: (data: unknown) => void
  reset: () => void
  /** Replaces all cards with the result of a cloud merge. */
  replaceCards: (cards: ProgressState['cards']) => void
  /** Applies settings, associations and daily counts that came from the account. */
  applyProfile: (profile: Pick<ProgressState, 'set' | 'mem' | 'log'>) => void
}

const Ctx = createContext<AppContextValue | null>(null)

export function useApp(): AppContextValue {
  const value = useContext(Ctx)
  if (!value) throw new Error('useApp must be used inside <AppProvider>')
  return value
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, loadState)

  useEffect(() => {
    saveState(state)
  }, [state])

  // Interface language: i18next + <html lang> (used by screen readers and spell checkers)
  useEffect(() => {
    void i18n.changeLanguage(state.set.locale)
    document.documentElement.lang = state.set.locale
  }, [state.set.locale])

  useEffect(() => {
    const r = document.documentElement
    r.style.fontSize = `${state.set.fontScale}%`
    if (state.set.motion === 'reduce') r.setAttribute('data-motion', 'reduce')
    else r.removeAttribute('data-motion')
    if (state.set.contrast) r.setAttribute('data-contrast', 'high')
    else r.removeAttribute('data-contrast')
  }, [state.set.fontScale, state.set.motion, state.set.contrast])

  const value = useMemo<AppContextValue>(
    () => ({
      state,
      lang: state.set.learnLang,
      answer: (i, ok, strong = false) => dispatch({ type: 'answer', i, ok, strong, now: Date.now() }),
      setLearned: (i, value) => dispatch({ type: 'setLearned', i, value, now: Date.now() }),
      setMem: (i, text) => dispatch({ type: 'mem', i, text }),
      setSet: (patch) => dispatch({ type: 'set', patch }),
      importData: (data) => dispatch({ type: 'import', data }),
      reset: () => dispatch({ type: 'reset' }),
      replaceCards: (cards) => dispatch({ type: 'replaceCards', cards }),
      applyProfile: ({ set, mem, log }) => dispatch({ type: 'applyProfile', set, mem, log }),
    }),
    [state],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
