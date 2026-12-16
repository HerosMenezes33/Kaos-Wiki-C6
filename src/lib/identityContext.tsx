import { createContext, useContext, type ReactNode } from 'react'
import type { GoogleUserProfile } from './googleAuth'

export interface KaosIdentityContextValue {
  user: GoogleUserProfile | null
  requestAuth: (actionLabel?: string) => void
}

const KaosIdentityContext = createContext<KaosIdentityContextValue>({
  user: null,
  requestAuth: () => {},
})

export function KaosIdentityProvider({
  user,
  onRequestAuth,
  children,
}: {
  user: GoogleUserProfile | null
  onRequestAuth: (actionLabel?: string) => void
  children: ReactNode
}) {
  return (
    <KaosIdentityContext.Provider value={{ user, requestAuth: onRequestAuth }}>
      {children}
    </KaosIdentityContext.Provider>
  )
}

export function useKaosIdentity(): KaosIdentityContextValue {
  return useContext(KaosIdentityContext)
}
