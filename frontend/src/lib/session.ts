import type { Tokens, User } from '../types'

const TOKENS_KEY = 'kora.tokens.v1'
const USER_KEY = 'kora.user.v1'
const DEVICE_KEY = 'kora.device.v1'

function storage(): Storage | null {
  if (typeof window === 'undefined') return null

  try {
    return window.localStorage
  } catch {
    return null
  }
}

export function loadTokens(): Tokens | null {
  const store = storage()
  if (!store) return null

  try {
    const raw = store.getItem(TOKENS_KEY)
    if (!raw) return null

    const parsed = JSON.parse(raw) as Tokens
    if (!parsed.accessToken || !parsed.refreshToken) return null

    return parsed
  } catch {
    return null
  }
}

export function saveTokens(tokens: Tokens): void {
  storage()?.setItem(TOKENS_KEY, JSON.stringify(tokens))
}

export function loadUser(): User | null {
  const store = storage()
  if (!store) return null

  try {
    const raw = store.getItem(USER_KEY)
    return raw ? (JSON.parse(raw) as User) : null
  } catch {
    return null
  }
}

export function saveUser(user: User): void {
  storage()?.setItem(USER_KEY, JSON.stringify(user))
}

export function clearSession(): void {
  const store = storage()
  if (!store) return

  store.removeItem(TOKENS_KEY)
  store.removeItem(USER_KEY)
}

export function hasSession(): boolean {
  return loadTokens() !== null
}

export function getDeviceId(): string {
  const store = storage()
  const existing = store?.getItem(DEVICE_KEY)

  if (existing) return existing

  const id =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `device-${Math.random().toString(36).slice(2)}`

  store?.setItem(DEVICE_KEY, id)
  return id
}

export function deviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Kora web'

  const ua = navigator.userAgent
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /Chrome\//.test(ua)
      ? 'Chrome'
      : /Safari\//.test(ua)
        ? 'Safari'
        : /Firefox\//.test(ua)
          ? 'Firefox'
          : 'Browser'

  const platform = /Windows/.test(ua)
    ? 'Windows'
    : /Macintosh|Mac OS X/.test(ua)
      ? 'macOS'
      : /Android/.test(ua)
        ? 'Android'
        : /iPhone|iPad/.test(ua)
          ? 'iOS'
          : 'Web'

  return `${browser} on ${platform}`
}
