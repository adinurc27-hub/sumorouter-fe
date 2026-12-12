import { useQuery, useQueryClient } from '@tanstack/react-query'
import { createContext, useContext, useState, type ReactNode } from 'react'
import type { MfaChallenge } from '../components/TwoFactor'
import { api, post, tokenStore, type Me } from './api'
import { clearReferral, referralCode } from './referral'

interface AuthCtx {
  me: Me | undefined
  loading: boolean
  /** What sign-in needs next: a second factor, email verification or an admin's approval. */
  login: (email: string, password: string, turnstileToken?: string | null) => Promise<NextStep>
  register: (email: string, password: string, name: string, turnstileToken?: string | null) => Promise<NextStep>
  logout: () => void
  /** Stores a session token obtained elsewhere (e.g. Google sign-in). */
  acceptToken: (token: string) => void
}

/** `null` when signed in; otherwise the step still needed. */
export type NextStep = { mfa: MfaChallenge } | { verifyEmail: string } | { approvalPending: string } | null

type AuthResponse = { token?: string; mfa?: MfaChallenge; verification_required?: boolean; approval_pending?: boolean; email?: string }

const Ctx = createContext<AuthCtx | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient()
  const [token, setToken] = useState(tokenStore.get())

  const { data: me, isLoading } = useQuery({
    queryKey: ['me', token],
    queryFn: () => api<Me>('/me'),
    enabled: !!token,
  })

  const acceptToken = (t: string) => {
    tokenStore.set(t)
    setToken(t)
  }

  const next = (res: AuthResponse, email: string): NextStep => {
    if (res.mfa) return { mfa: res.mfa }
    if (res.verification_required) return { verifyEmail: res.email ?? email }
    if (res.approval_pending) return { approvalPending: res.email ?? email }
    if (res.token) acceptToken(res.token)
    return null
  }

  const value: AuthCtx = {
    me,
    loading: !!token && isLoading,
    login: async (email, password, turnstile_token) => {
      return next(await post<AuthResponse>('/auth/login', { email, password, turnstile_token }), email)
    },
    register: async (email, password, name, turnstile_token) => {
      const res = await post<AuthResponse>('/auth/register', { email, password, name, turnstile_token, referral_code: referralCode() })
      clearReferral()
      return next(res, email)
    },
    acceptToken,
    logout: () => {
      // End the session on the server too (best effort), so a copied token stops working.
      if (tokenStore.get()) post('/auth/logout', {}).catch(() => {})
      tokenStore.clear()
      setToken(null)
      qc.clear()
    },
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
