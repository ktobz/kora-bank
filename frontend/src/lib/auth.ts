import { useSyncExternalStore } from 'react'
import type { SignInResponse, Tokens, User } from '../types'
import { api } from './api'
import {
  clearSession,
  deviceLabel,
  getDeviceId,
  hasSession,
  loadUser,
  saveUser,
  saveTokens,
} from './session'

export interface AuthState {
  user: User | null
  status: 'authenticated' | 'anonymous'
}

let state: AuthState = {
  user: loadUser(),
  status: hasSession() ? 'authenticated' : 'anonymous',
}

const listeners = new Set<() => void>()

function emit(): void {
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function snapshot(): AuthState {
  return state
}

export function useAuth(): AuthState {
  return useSyncExternalStore(subscribe, snapshot, snapshot)
}

export function setAuthUser(user: User): void {
  saveUser(user)
  state = { user, status: 'authenticated' }
  emit()
}

export function storeSession(user: User, tokens: Tokens): void {
  saveTokens(tokens)
  saveUser(user)
  state = { user, status: 'authenticated' }
  emit()
}

export function clearAuth(): void {
  clearSession()
  state = { user: null, status: 'anonymous' }
  emit()
}

export async function signIn(email: string, password: string, trustedDevice = false): Promise<SignInResponse> {
  const response = await api.post<SignInResponse>(
    '/auth/sign-in',
    {
      email,
      password,
      deviceId: getDeviceId(),
      deviceName: deviceLabel(),
      platform: 'web',
      trustedDevice,
    },
    { skipAuth: true, retryOn401: false },
  )

  if (!response.twoFactorRequired && response.user && response.tokens) {
    storeSession(response.user, response.tokens)
  }

  return response
}

export async function registerAccount(name: string, email: string): Promise<SignInResponse> {
  const response = await api.post<SignInResponse>(
    '/auth/register',
    {
      name,
      email,
      deviceId: getDeviceId(),
      deviceName: deviceLabel(),
      platform: 'web',
      trustedDevice: true,
    },
    { skipAuth: true, retryOn401: false },
  )

  if (response.user && response.tokens) {
    storeSession(response.user, response.tokens)
  }

  return response
}

export async function verifyTwoFactor(challengeToken: string, code: string): Promise<SignInResponse> {
  const response = await api.post<SignInResponse>(
    '/auth/two-factor-challenge',
    { challengeToken, code },
    { skipAuth: true, retryOn401: false },
  )

  if (response.user && response.tokens) {
    storeSession(response.user, response.tokens)
  }

  return response
}

export async function refreshProfile(): Promise<User> {
  const response = await api.get<{ user: User }>('/auth/me')
  setAuthUser(response.user)
  return response.user
}

export async function signOut(): Promise<void> {
  const tokens = (() => {
    try {
      return JSON.parse(window.localStorage.getItem('kora.tokens.v1') ?? 'null') as Tokens | null
    } catch {
      return null
    }
  })()

  try {
    await api.post('/auth/sign-out', { refreshToken: tokens?.refreshToken }, { retryOn401: false })
  } catch {
    // Signing out locally must succeed even if the network call fails.
  } finally {
    clearAuth()
  }
}

export function isAuthenticated(): boolean {
  return state.status === 'authenticated'
}
