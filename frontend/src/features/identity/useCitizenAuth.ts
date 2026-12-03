import { useCallback, useEffect, useRef, useState } from 'react'
import { getCurrentAuthentication, lookupComplaintAddress, postComplaint } from '../../services/api'
import { readCitizen } from './login'
import type { Citizen } from './login'
import { requestProfile } from './profile'
import type { ProfileResult } from './profile'
import type { ProfileFields } from './identity-profile-fields'

export const ACCESS_TOKEN_KEY = 'civiclens.accessToken'
type AuthState =
  | { status: 'anonymous' | 'checking' | 'denied' | 'retry'; profileAccountId?: number }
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

export function useCitizenAuth(activeRoute: boolean, profileRoute = false) {
  const [token, setToken] = useState(readToken)
  const currentToken = useRef(token)
  const generation = useRef(0)
  const authContext = useRef(0)
  const verified = useRef(false)
  const lastVerifiedId = useRef<number | undefined>(undefined)
  const profileName = useRef<{ id: number; name: string } | null>(null)
  const restored = useRef(false)
  const verification = useRef<AbortController | null>(null)
  const expiryTimer = useRef<number | undefined>(undefined)
  const cleanupPending = useRef(false)
  const [state, setState] = useState<AuthState>({ status: token ? 'checking' : 'anonymous' })

  const reset = useCallback(() => {
    generation.current++
    authContext.current++
    verification.current?.abort()
    verification.current = null
    window.clearTimeout(expiryTimer.current)
    verified.current = false
    lastVerifiedId.current = undefined
    profileName.current = null
    currentToken.current = null
    setToken(null)
    setState({ status: 'anonymous' })
  }, [])

  const removeToken = useCallback(() => {
    try {
      sessionStorage.removeItem(ACCESS_TOKEN_KEY)
      cleanupPending.current = false
    } catch {
      cleanupPending.current = true
    }
    return !cleanupPending.current
  }, [])

  const clear = useCallback((expected: string) => {
    if (currentToken.current !== expected) return
    reset()
    removeToken()
  }, [reset, removeToken])

  function logout() {
    reset()
    return removeToken()
  }

  function retryLogout() {
    return currentToken.current === null && cleanupPending.current && removeToken()
  }

  const checkRestoredSession = useCallback(() => {
    if (currentToken.current && currentToken.current !== readToken()) {
      reset()
      return false
    }
    return true
  }, [reset])

  const verify = useCallback(async (background = false) => {
    const candidate = currentToken.current
    if (!candidate) return
    const expiration = expiresAt(candidate)
    if (expiration !== null && expiration <= Date.now()) {
      clear(candidate)
      return
    }

    const request = ++generation.current
    verification.current?.abort()
    const controller = new AbortController()
    verification.current = controller
    const nameAtStart = profileName.current
    if (!background) {
      verified.current = false
      setState({ status: 'checking', profileAccountId: profileRoute ? lastVerifiedId.current : undefined })
    }
    let result: AuthState = { status: 'retry' }
    try {
      const response = await getCurrentAuthentication(candidate, controller.signal)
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
    } finally {
      if (verification.current === controller) verification.current = null
    }
    if (request !== generation.current) return
    verified.current = result.status === 'authenticated'
    if (result.status === 'authenticated') {
      lastVerifiedId.current = result.citizen.id
      const newer = profileName.current
      if (newer && newer !== nameAtStart && newer.id === result.citizen.id) {
        result = { ...result, citizen: { ...result.citizen, fullName: newer.name } }
      }
    } else {
      authContext.current++
      profileName.current = null
      if (result.status === 'retry' && profileRoute) {
        result = { ...result, profileAccountId: lastVerifiedId.current }
      } else {
        lastVerifiedId.current = undefined
      }
    }
    setState(result)
  }, [clear, profileRoute])

  const profile = useCallback(async (accountId: number, changes?: Partial<ProfileFields>, signal?: AbortSignal): Promise<ProfileResult> => {
    const tokenAtStart = currentToken.current
    if (!tokenAtStart || !verified.current) return { kind: 'ignored' }
    const contextAtStart = authContext.current
    const result = await requestProfile(tokenAtStart, changes, signal)
    if (signal?.aborted || contextAtStart !== authContext.current || tokenAtStart !== currentToken.current) {
      return { kind: 'ignored' }
    }
    if (result.kind === 'error' && result.status === 401) {
      clear(tokenAtStart)
      return { kind: 'ignored' }
    }
    if (result.kind === 'error' && result.status === 403) {
      generation.current++
      authContext.current++
      verified.current = false
      lastVerifiedId.current = undefined
      profileName.current = null
      setState({ status: 'denied' })
      return { kind: 'ignored' }
    }
    if (result.kind === 'ok') {
      if (!verified.current) return { kind: 'ignored' }
      if (result.profile.id !== accountId) {
        return { kind: 'error', status: 500, message: 'An unexpected error occurred', errors: {}, retryable: true }
      }
      if (changes) {
        const name = result.profile.fullName
        profileName.current = { id: accountId, name }
        setState(current => current.status === 'authenticated' && current.citizen.id === accountId
          ? { ...current, citizen: { ...current.citizen, fullName: name } } : current)
      }
    }
    return result
  }, [clear])

  useEffect(() => {
    if (!token) return
    const expiration = expiresAt(token)
    const timer = expiration === null ? undefined : window.setTimeout(() => clear(token),
      Math.min(Math.max(0, expiration - Date.now()), 2_147_483_647))
    expiryTimer.current = timer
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
    const focus = () => { void verify(profileRoute && verified.current) }
    window.addEventListener('focus', focus)
    return () => {
      cancelled = true
      window.removeEventListener('focus', focus)
    }
  }, [activeRoute, profileRoute, token, verify])

  function signIn(accessToken: string, citizen: Citizen) {
    sessionStorage.setItem(ACCESS_TOKEN_KEY, accessToken)
    cleanupPending.current = false
    verification.current?.abort()
    generation.current++
    authContext.current++
    verified.current = true
    lastVerifiedId.current = citizen.id
    profileName.current = null
    restored.current = true
    currentToken.current = accessToken
    setToken(accessToken)
    setState({ status: 'authenticated', citizen })
  }

  async function submitComplaint(payload: object, key: string | null, formIsCurrent: () => boolean) {
    const candidate = currentToken.current
    const context = authContext.current
    const isCurrent = () => formIsCurrent() && authContext.current === context && currentToken.current === candidate
    if (!candidate || !verified.current || !isCurrent()) return null
    try {
      const response = key === null
        ? await lookupComplaintAddress(candidate, payload)
        : await postComplaint(candidate, payload, key)
      if (!isCurrent()) return null
      if (response.status === 401) {
        clear(candidate)
        return null
      }
      if (response.status === 403) {
        generation.current++
        authContext.current++
        verification.current?.abort()
        verified.current = false
        lastVerifiedId.current = undefined
        profileName.current = null
        setState({ status: 'denied' })
        return null
      }
      const body = await response.json().catch(() => null)
      return isCurrent() && verified.current ? { status: response.status, body } : null
    } catch (error) {
      if (!isCurrent() || !verified.current) return null
      throw error
    }
  }

  return { state, signIn, verify: () => verify(), profile, logout, retryLogout, checkRestoredSession, submitComplaint }
}
