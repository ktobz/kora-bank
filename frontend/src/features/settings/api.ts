import { api } from '../../lib/api'
import type { AuditLog, SettingsResponse, User } from '../../types'

export function fetchSettings(): Promise<SettingsResponse> {
  return api.get<SettingsResponse>('/settings')
}

export function updateProfile(payload: {
  name?: string
  phone?: string
  address?: string | null
  city?: string | null
  state?: string | null
}): Promise<{ profile: User }> {
  return api.patch<{ profile: User }>('/settings/profile', payload)
}

export function updatePreferences(payload: {
  timezone?: string
  notifications?: Record<string, boolean>
}): Promise<{ profile: User }> {
  return api.patch<{ profile: User }>('/settings/preferences', payload)
}

export function fetchAuditLogs(): Promise<{ auditLogs: AuditLog[]; chainValid: boolean }> {
  return api.get<{ auditLogs: AuditLog[]; chainValid: boolean }>('/settings/audit-logs')
}

export function setupTwoFactor(): Promise<{
  secret: string
  otpauthUri: string
  expiresInSeconds: number
}> {
  return api.post('/settings/security/2fa/setup')
}

export function enableTwoFactor(code: string): Promise<{ profile: User }> {
  return api.post('/settings/security/2fa/enable', { code })
}

export function disableTwoFactor(code: string): Promise<{ profile: User }> {
  return api.post('/settings/security/2fa/disable', { code })
}

export function updateDeviceTrust(deviceId: string, trusted: boolean): Promise<{ device: unknown }> {
  return api.patch(`/settings/devices/${deviceId}`, { trusted })
}

export function revokeDevice(deviceId: string): Promise<{ message: string }> {
  return api.delete(`/settings/devices/${deviceId}`)
}

export function revokeOtherSessions(): Promise<{ message: string }> {
  return api.post('/settings/security/revoke-sessions')
}
