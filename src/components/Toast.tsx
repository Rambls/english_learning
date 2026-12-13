import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { ToastContext } from '../hooks/useToast'
import Icon from './Icon'

const SHOWN_MS = 3500

/** A short confirmation after an action, announced to screen readers. */
export default function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ text: string; id: number } | null>(null)
  const show = useCallback((text: string) => setToast({ text, id: Date.now() }), [])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), SHOWN_MS)
    return () => window.clearTimeout(timer)
  }, [toast])

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="toast-area" role="status">
        {toast && (
          <p key={toast.id} className="toast">
            <Icon name="check" size={18} /> {toast.text}
          </p>
        )}
      </div>
    </ToastContext.Provider>
  )
}
