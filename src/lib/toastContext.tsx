import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

export type ToastTone = 'success' | 'info' | 'warning' | 'error'
export type SyncState = 'connected' | 'syncing' | 'saved' | 'offline' | 'error'

export interface ToastItem {
  id: string
  message: string
  tone: ToastTone
  createdAt: string
  route?: string
  actionLabel?: string
}

interface ToastContextValue {
  toasts: ToastItem[]
  recentToasts: ToastItem[]
  syncState: SyncState
  setSyncState: (next: SyncState) => void
  pushToast: (message: string, opts?: { tone?: ToastTone; route?: string; actionLabel?: string; durationMs?: number }) => void
  dismissToast: (id: string) => void
  pauseToast: (id: string) => void
  resumeToast: (id: string) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [recentToasts, setRecentToasts] = useState<ToastItem[]>([])
  const [syncState, setSyncState] = useState<SyncState>('saved')
  const timersRef = useRef<Map<string, number>>(new Map())

  const dismissToast = useCallback((id: string) => {
    const t = timersRef.current.get(id)
    if (t) {
      window.clearTimeout(t)
      timersRef.current.delete(id)
    }
    setToasts((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const scheduleDismiss = useCallback(
    (id: string, durationMs = 4200) => {
      const existing = timersRef.current.get(id)
      if (existing) window.clearTimeout(existing)
      const timer = window.setTimeout(() => {
        timersRef.current.delete(id)
        setToasts((prev) => prev.filter((item) => item.id !== id))
      }, durationMs)
      timersRef.current.set(id, timer)
    },
    [],
  )

  const pushToast = useCallback(
    (
      message: string,
      opts: { tone?: ToastTone; route?: string; actionLabel?: string; durationMs?: number } = {},
    ) => {
      const id = `tst-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
      const item: ToastItem = {
        id,
        message,
        tone: opts.tone ?? 'success',
        createdAt: new Date().toISOString(),
        route: opts.route,
        actionLabel: opts.actionLabel,
      }
      setToasts((prev) => [item, ...prev].slice(0, 4))
      setRecentToasts((prev) => [item, ...prev].slice(0, 20))
      setSyncState('saved')
      scheduleDismiss(id, opts.durationMs ?? 4200)
    },
    [scheduleDismiss],
  )

  const pauseToast = useCallback((id: string) => {
    const existing = timersRef.current.get(id)
    if (existing) {
      window.clearTimeout(existing)
      timersRef.current.delete(id)
    }
  }, [])

  const resumeToast = useCallback(
    (id: string) => {
      scheduleDismiss(id, 2600)
    },
    [scheduleDismiss],
  )

  useEffect(() => {
    const onOffline = () => setSyncState('offline')
    const onOnline = () => setSyncState('connected')
    window.addEventListener('offline', onOffline)
    window.addEventListener('online', onOnline)
    return () => {
      window.removeEventListener('offline', onOffline)
      window.removeEventListener('online', onOnline)
      for (const timer of timersRef.current.values()) window.clearTimeout(timer)
      timersRef.current.clear()
    }
  }, [])

  const value = useMemo<ToastContextValue>(
    () => ({
      toasts,
      recentToasts,
      syncState,
      setSyncState,
      pushToast,
      dismissToast,
      pauseToast,
      resumeToast,
    }),
    [toasts, recentToasts, syncState, pushToast, dismissToast, pauseToast, resumeToast],
  )

  return <ToastContext.Provider value={value}>{children}</ToastContext.Provider>
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext)
  if (!ctx) {
    return {
      toasts: [],
      recentToasts: [],
      syncState: 'saved',
      setSyncState: () => {},
      pushToast: () => {},
      dismissToast: () => {},
      pauseToast: () => {},
      resumeToast: () => {},
    }
  }
  return ctx
}

export function getSyncStateLabel(state: SyncState): string {
  switch (state) {
    case 'connected':
      return 'Conectado'
    case 'syncing':
      return 'Sincronizando…'
    case 'saved':
      return 'Alterações salvas'
    case 'offline':
      return 'Conexão indisponível'
    case 'error':
      return 'Não foi possível sincronizar'
  }
}
