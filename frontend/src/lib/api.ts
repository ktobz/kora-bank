import type { SignInResponse } from '../types'
import { clearSession, getDeviceId, deviceLabel, loadTokens, saveTokens, saveUser } from './session'

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? '/api/v1'

export class ApiError extends Error {
  status: number
  code: string
  details: Record<string, unknown>
  errors: Record<string, string[]>
  traceId: string | null

  constructor(
    status: number,
    code: string,
    message: string,
    details: Record<string, unknown> = {},
    errors: Record<string, string[]> = {},
    traceId: string | null = null,
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
    this.errors = errors
    this.traceId = traceId
  }

  get isNetworkError(): boolean {
    return this.status === 0 || this.code === 'network_error' || this.code === 'offline'
  }

  fieldError(field: string): string | undefined {
    return this.errors[field]?.[0]
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
  body?: unknown
  query?: Record<string, string | number | boolean | undefined | null>
  timeoutMs?: number
  skipAuth?: boolean
  retryOn401?: boolean
}

function traceparent(): string {
  const randomHex = (bytes: number): string => {
    const buffer = new Uint8Array(bytes)
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      crypto.getRandomValues(buffer)
    } else {
      for (let index = 0; index < bytes; index += 1) {
        buffer[index] = Math.floor(Math.random() * 256)
      }
    }
    return Array.from(buffer, (byte) => byte.toString(16).padStart(2, '0')).join('')
  }

  return `00-${randomHex(16)}-${randomHex(8)}-01`
}

function buildUrl(path: string, query?: RequestOptions['query']): string {
  const base = path.startsWith('http') ? path : `${API_BASE}${path}`
  if (!query) return base

  const url = new URL(base, typeof window !== 'undefined' ? window.location.origin : 'http://localhost')
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value))
    }
  })

  return base.startsWith('http') ? url.toString() : `${url.pathname}${url.search}`
}

function baseHeaders(skipAuth: boolean): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Client': 'kora-web',
    traceparent: traceparent(),
  }

  if (!skipAuth) {
    const token = loadTokens()?.accessToken
    if (token) headers.Authorization = `Bearer ${token}`
  }

  return headers
}

function extractError(status: number, payload: unknown, traceId: string | null): ApiError {
  const body = (payload ?? {}) as {
    message?: unknown
    code?: unknown
    details?: unknown
    errors?: unknown
  }

  const message =
    typeof body.message === 'string' && body.message !== ''
      ? body.message
      : status >= 500
        ? 'Something went wrong on our side. Please try again.'
        : 'The request could not be completed.'

  const code =
    typeof body.code === 'string' && body.code !== ''
      ? body.code
      : status === 422
        ? 'validation_error'
        : status === 401
          ? 'unauthenticated'
          : status === 403
            ? 'forbidden'
            : status === 404
              ? 'not_found'
              : status >= 500
                ? 'server_error'
                : 'request_failed'

  const details =
    typeof body.details === 'object' && body.details !== null
      ? (body.details as Record<string, unknown>)
      : {}

  const errors =
    typeof body.errors === 'object' && body.errors !== null
      ? (body.errors as Record<string, string[]>)
      : {}

  return new ApiError(status, code, message, details, errors, traceId)
}

let refreshPromise: Promise<void> | null = null

async function performRefresh(): Promise<void> {
  const tokens = loadTokens()

  if (!tokens?.refreshToken) {
    throw new ApiError(401, 'session_expired', 'Your session has expired. Please sign in again.')
  }

  const response = await fetch(buildUrl('/auth/refresh'), {
    method: 'POST',
    headers: {
      ...baseHeaders(true),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ refreshToken: tokens.refreshToken, deviceName: deviceLabel() }),
  })

  if (!response.ok) {
    clearSession()
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('kora:unauthorized'))
    }
    throw new ApiError(401, 'session_expired', 'Your session has expired. Please sign in again.')
  }

  const data = (await response.json()) as { user: unknown; tokens: SignInResponse['tokens'] }
  if (data.tokens) saveTokens(data.tokens)
  if (data.user) saveUser(data.user as Parameters<typeof saveUser>[0])

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('kora:session', { detail: data.user }))
  }
}

export function refreshSession(): Promise<void> {
  if (!refreshPromise) {
    refreshPromise = performRefresh().finally(() => {
      refreshPromise = null
    })
  }

  return refreshPromise
}

async function rawRequest(path: string, options: RequestOptions = {}): Promise<Response> {
  const { method = 'GET', body, query, timeoutMs = 15_000, skipAuth = false } = options

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new ApiError(0, 'offline', 'You appear to be offline. Reconnect and try again.')
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)

  try {
    return await fetch(buildUrl(path, query), {
      method,
      headers: {
        ...baseHeaders(skipAuth),
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiError(408, 'timeout', 'The request took too long. Please try again.')
    }

    throw new ApiError(0, 'network_error', 'We could not reach Kora. Check your connection and try again.')
  } finally {
    clearTimeout(timer)
  }
}

async function parseResponse<T>(response: Response): Promise<T> {
  if (response.status === 204) return undefined as T

  const text = await response.text()

  if (!text) return undefined as T

  const contentType = response.headers.get('Content-Type') ?? ''
  if (contentType.includes('application/json')) {
    try {
      return JSON.parse(text) as T
    } catch {
      return text as unknown as T
    }
  }

  return text as unknown as T
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const isAuthPath = path.startsWith('/auth/')
  const canRefresh = options.skipAuth !== true && options.retryOn401 !== false && !isAuthPath

  let response = await rawRequest(path, options)

  if (response.status === 401 && canRefresh && loadTokens()?.refreshToken) {
    try {
      await refreshSession()
      response = await rawRequest(path, options)
    } catch (error) {
      if (error instanceof ApiError) throw error
      throw new ApiError(401, 'session_expired', 'Your session has expired. Please sign in again.')
    }
  }

  const traceId = response.headers.get('X-Trace-Id')
  const payload = await parseResponse<unknown>(response)

  if (!response.ok) {
    const apiError = extractError(response.status, payload, traceId)

    if (response.status === 401) {
      clearSession()
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('kora:unauthorized'))
      }
    }

    throw apiError
  }

  return payload as T
}

export async function downloadFile(path: string, fallbackName: string): Promise<void> {
  let response = await rawRequest(path)

  if (response.status === 401 && loadTokens()?.refreshToken) {
    await refreshSession()
    response = await rawRequest(path)
  }

  if (!response.ok) {
    const payload = await parseResponse<unknown>(response)
    throw extractError(response.status, payload, response.headers.get('X-Trace-Id'))
  }

  const blob = await response.blob()
  const disposition = response.headers.get('Content-Disposition') ?? ''
  const match = /filename="?([^";]+)"?/i.exec(disposition)
  const fileName = match?.[1] ?? fallbackName

  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

/** PUT directly to a short-lived signed object-storage URL. */
export async function putSigned(url: string, body: Blob | ArrayBuffer, headers: Record<string, string> = {}): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new ApiError(0, 'offline', 'You appear to be offline. Reconnect and try again.')
  }

  let response: Response

  try {
    response = await fetch(url, { method: 'PUT', headers, body })
  } catch {
    throw new ApiError(0, 'network_error', 'The upload could not reach Kora. Please try again.')
  }

  if (!response.ok) {
    throw new ApiError(response.status, 'upload_failed', 'The document upload failed. Please try again.')
  }
}

type Query = RequestOptions['query']

export const api = {
  get: <T>(path: string, query?: Query, options: Omit<RequestOptions, 'method' | 'query'> = {}) =>
    request<T>(path, { ...options, method: 'GET', query }),
  post: <T>(path: string, body?: unknown, options: Omit<RequestOptions, 'method' | 'body'> = {}) =>
    request<T>(path, { ...options, method: 'POST', body }),
  patch: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PATCH', body }),
  put: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PUT', body }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
  downloadFile,
  putSigned,
}

export function apiBaseUrl(): string {
  return API_BASE
}

export { getDeviceId }
