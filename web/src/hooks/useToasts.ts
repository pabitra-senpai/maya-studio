import { useCallback, useState } from 'react'
import { uid } from '../lib/utils'

export interface Toast {
  id: string
  kind: 'success' | 'error' | 'info'
  message: string
}

export function useToasts() {
  const [toasts, setToasts] = useState<Toast[]>([])

  const dismiss = useCallback((id: string) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  const push = useCallback(
    (message: string, kind: Toast['kind'] = 'info') => {
      const id = uid()
      setToasts((current) => [...current.slice(-2), { id, kind, message }])
      window.setTimeout(() => dismiss(id), 5200)
    },
    [dismiss],
  )

  return { toasts, push, dismiss }
}
