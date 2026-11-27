import { useCallback, useEffect, useRef, useState } from 'react'
import { getCurrentAuthentication } from '../../services/api'
import { readCitizen } from './login'
import type { Citizen } from './login'

export const ACCESS_TOKEN_KEY = 'civiclens.accessToken'
type AuthState =
  | { status: 'anonymous' | 'checking' | 'denied' | 'retry' }
  | { status: 'authenticated'; citizen: Citizen }

function readToken(): string | null {
  try {
    return sessionStorage.getItem(ACCESS_TOKEN_KEY)
  } catch {
    return null
  }
}

// Only a display timer uses this value. Authorization always depends on the API.
function expiresAt(token: string): number | null {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const seconds: unknown = JSON.parse(atob(payload)).exp
    return typeof seconds === 'number' && Number.isFinite(seconds) ? seconds * 1000 : null
  } catch {
    return null
  }
}

export function useCitizenAuth(activeRoute: boolean) {
  const [token, setToken] = useState(readToken)
  const currentToken = useRef(token)
  const generation = useRef(0)
  const restored = useRef(false)
  const [state, setState] = useState<AuthState>({ status: token ? 'checking' : 'anonymous' })

  const clear = useCallback((expected: string) => {
    if (currentToken.current !== expected) return
    generation.current++
    currentToken.current = null
    sessionStorage.removeItem(ACCESS_TOKEN_KEY)
    setToken(null)
    setState({ status: 'anonymous' })
  }, [])

  const verify = useCallback(async () => {
    const candidate = currentToken.current
    if (!candidate) return
    const expiration = expiresAt(candidate)
    if (expiration !== null && expiration <= Date.now()) {
      clear(candidate)
      return
    }

    const request = ++generation.current
    setState({ status: 'checking' })
    let result: AuthState = { status: 'retry' }
    try {
      const response = await getCurrentAuthentication(candidate)
      if (request !== generation.current) return
      if (response.status === 401) {
        clear(candidate)
        return
      }
      if (response.status === 403) result = { status: 'denied' }
      if (response.ok) {
        const body = await response.json()
        const citizen = body?.success === true ? readCitizen(body.data) : null
        if (citizen) result = { status: 'authenticated', citizen }
      }
    } catch {
      // Keep the token and let the user retry on transient failures.
    }
    if (request === generation.current) setState(result)
  }, [clear])

  useEffect(() => {
    if (!token) return
    const expiration = expiresAt(token)
    const timer = expiration === null ? undefined : window.setTimeout(() => clear(token),
      Math.min(Math.max(0, expiration - Date.now()), 2_147_483_647))
    return () => window.clearTimeout(timer)
  }, [token, clear])

  useEffect(() => {
    if (!activeRoute) return
    let cancelled = false
    if (!restored.current && token) {
      queueMicrotask(() => {
        if (cancelled) return
        restored.current = true
        void verify()
      })
    }
    const focus = () => { void verify() }
    window.addEventListener('focus', focus)
    return () => {
      cancelled = true
      window.removeEventListener('focus', focus)
    }
  }, [activeRoute, token, verify])

  function signIn(accessToken: string, citizen: Citizen) {
    sessionStorage.setItem(ACCESS_TOKEN_KEY, accessToken)
    generation.current++
    restored.current = true
    currentToken.current = accessToken
    setToken(accessToken)
    setState({ status: 'authenticated', citizen })
  }

  return { state, signIn, verify }
}
