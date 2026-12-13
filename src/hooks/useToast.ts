import { createContext, useContext } from 'react'

export const ToastContext = createContext<(text: string) => void>(() => {})

/** `useToast()('Saved')` */
export const useToast = () => useContext(ToastContext)
