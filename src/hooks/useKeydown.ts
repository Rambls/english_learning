import { useEffect, useRef } from 'react'

/** Subscribes once to window keydown and always calls the latest handler. */
export function useKeydown(handler: (e: KeyboardEvent) => void): void {
  const ref = useRef(handler)
  useEffect(() => {
    ref.current = handler
  })
  useEffect(() => {
    const on = (e: KeyboardEvent) => ref.current(e)
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [])
}
