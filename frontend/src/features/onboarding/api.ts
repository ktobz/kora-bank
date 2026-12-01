import { api, putSigned } from '../../lib/api'
import type { KycDocument, OnboardingStatus, User } from '../../types'

export function fetchOnboardingStatus(): Promise<{ onboarding: OnboardingStatus }> {
  return api.get<{ onboarding: OnboardingStatus }>('/onboarding')
}

export function submitIdentity(payload: {
  bvn: string
  nin?: string
  dateOfBirth: string
  accountType?: 'current' | 'savings'
}): Promise<{ user: User; onboarding: OnboardingStatus }> {
  return api.post('/onboarding/identity', payload)
}

export function updateAccountType(accountType: 'current' | 'savings'): Promise<{
  user: User
  onboarding: OnboardingStatus
}> {
  return api.post('/onboarding/account-type', { accountType })
}

export function submitAddress(payload: {
  address: string
  city: string
  state: string
}): Promise<{ user: User; onboarding: OnboardingStatus }> {
  return api.post('/onboarding/address', payload)
}

export function completeOnboarding(): Promise<{ user: User; onboarding: OnboardingStatus }> {
  return api.post('/onboarding/complete')
}

export async function uploadKycDocument(payload: {
  type: 'bvn' | 'nin' | 'id_card' | 'selfie' | 'address'
  file: File
}): Promise<KycDocument> {
  const presign = await api.post<{
    document: KycDocument
    upload: { url: string; method: string; headers: Record<string, string>; expiresAt: string }
  }>('/kyc/uploads/presign', {
    type: payload.type,
    fileName: payload.file.name,
    mime: payload.file.type,
    sizeBytes: payload.file.size,
  })

  await putSigned(presign.upload.url, payload.file, presign.upload.headers)

  const refreshed = await api.get<{ document: KycDocument }>(
    `/kyc/documents/${presign.document.id}`,
  )

  return refreshed.document
}
