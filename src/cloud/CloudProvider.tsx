import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useApp } from '../store'
import { WORDS } from '../domain/words'
import type { Card } from '../types'
import { supabase } from './client'
import { fetchProgress, fetchUserData, removeProgress, saveUserData, upsertProgress } from './api'
import { diffCards, mergeCards } from './sync'
import { memByIndex, mergeProfile, needsRestart, same, stable } from './profile'
import { loadCustomWords, saveCustomWords } from '../customWords'
import { readLocalProfile, readRemoteProfile, readBase, saveBase, writeLocalExtras } from './profileStore'
import { EXTRAS_EVENT } from '../assignmentStore'

const OWNER_KEY = 'vocab-cloud-owner'
const RESTART_KEY = 'vocab-words-restart'
const DEBOUNCE_MS = 1500

export interface CloudUser {
  id: string
  email: string
}

interface CloudValue {
  user: CloudUser | null
  sync: 'off' | 'syncing' | 'ok' | 'error'
}

const Ctx = createContext<CloudValue>({ user: null, sync: 'off' })
export const useCloud = (): CloudValue => useContext(Ctx)

/** Signed-in user plus local-first progress sync. Does nothing when Supabase is not configured. */
export function CloudProvider({ children }: { children: ReactNode }) {
  const { state, replaceCards, applyProfile } = useApp()
  const [user, setUser] = useState<CloudUser | null>(null)
  const [sync, setSync] = useState<CloudValue['sync']>('off')
  const [ready, setReady] = useState(false)
  const [extras, setExtras] = useState(0)
  const cards = useRef(state.cards)
  const latest = useRef(state)
  const apply = useRef(applyProfile)
  const synced = useRef<Record<number, Card>>({})
  const replace = useRef(replaceCards)

  useEffect(() => {
    cards.current = state.cards
    latest.current = state
    apply.current = applyProfile
    replace.current = replaceCards
  })

  useEffect(() => {
    if (!supabase) return
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const u = session?.user
      setUser((prev) => (u?.id === prev?.id ? prev : u ? { id: u.id, email: u.email ?? '' } : null))
    })
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    const on = () => setExtras((n) => n + 1)
    window.addEventListener(EXTRAS_EVENT, on)
    return () => window.removeEventListener(EXTRAS_EVENT, on)
  }, [])

  // First sync after sign-in: merge both sides, then keep pushing changes.
  useEffect(() => {
    if (!user) return
    let cancelled = false
    setSync('syncing')
    void (async () => {
      try {
        const owner = localStorage.getItem(OWNER_KEY)
        const otherPerson = !!owner && owner !== user.id

        // 1. Account data first: imported words must be in place before progress is matched to them.
        const account = readRemoteProfile(await fetchUserData(user.id))
        if (cancelled) return
        const local = readLocalProfile(latest.current, otherPerson)
        const profile = mergeProfile(otherPerson ? null : readBase(user.id), local, account)

        // New imported words: store them and start over, because the word list is read at start-up.
        // Nothing else is saved yet, so associations of those words cannot get lost in between.
        if (needsRestart(loadCustomWords(), profile.words, sessionStorage.getItem(RESTART_KEY))) {
          sessionStorage.setItem(RESTART_KEY, stable(profile.words))
          saveCustomWords(profile.words)
          window.location.reload()
          return
        }
        sessionStorage.removeItem(RESTART_KEY)
        await saveUserData(user.id, profile)
        if (cancelled) return
        saveBase(user.id, profile)
        writeLocalExtras(profile)
        apply.current({ set: profile.set, log: profile.log, mem: memByIndex(profile.mem, WORDS) })

        // 2. Card progress.
        const remote = await fetchProgress(user.id)
        if (cancelled) return
        const merged = mergeCards(cards.current, remote, WORDS, otherPerson)
        await upsertProgress(user.id, merged.push)
        if (cancelled) return
        localStorage.setItem(OWNER_KEY, user.id)
        synced.current = merged.cards
        replace.current(merged.cards)
        setReady(true)
        setSync('ok')
      } catch {
        if (!cancelled) setSync('error')
      }
    })()
    return () => {
      cancelled = true
      setReady(false)
      setSync('off')
    }
  }, [user])

  useEffect(() => {
    if (!user || !ready) return
    const { upsert, remove } = diffCards(synced.current, state.cards, WORDS)
    if (!upsert.length && !remove.length) return
    const timer = window.setTimeout(async () => {
      const snapshot = state.cards
      setSync('syncing')
      try {
        await upsertProgress(user.id, upsert)
        await removeProgress(user.id, remove)
        synced.current = snapshot // on failure the same changes are retried with the next one
        setSync('ok')
      } catch {
        setSync('error')
      }
    }, DEBOUNCE_MS)
    return () => window.clearTimeout(timer)
  }, [state.cards, user, ready])

  useEffect(() => {
    if (!user || !ready) return
    const profile = readLocalProfile(state, false)
    if (same(profile, readBase(user.id))) return
    const timer = window.setTimeout(async () => {
      try {
        await saveUserData(user.id, profile)
        saveBase(user.id, profile)
      } catch {
        setSync('error')
      }
    }, DEBOUNCE_MS)
    return () => window.clearTimeout(timer)
  }, [state, user, ready, extras])

  return <Ctx.Provider value={{ user, sync }}>{children}</Ctx.Provider>
}
