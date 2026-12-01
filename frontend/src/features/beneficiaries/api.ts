import { api } from '../../lib/api'
import type { Bank, Beneficiary } from '../../types'

export function fetchBeneficiaries(): Promise<{ beneficiaries: Beneficiary[] }> {
  return api.get<{ beneficiaries: Beneficiary[] }>('/beneficiaries')
}

export function fetchBanks(): Promise<{ banks: Bank[] }> {
  return api.get<{ banks: Bank[] }>('/meta/banks')
}

export function createBeneficiary(payload: {
  name: string
  bankName: string
  bankCode: string
  accountNumber: string
  nickname?: string
}): Promise<{ beneficiary: Beneficiary }> {
  return api.post<{ beneficiary: Beneficiary }>('/beneficiaries', payload)
}

export function deleteBeneficiary(id: string): Promise<{ message: string }> {
  return api.delete<{ message: string }>(`/beneficiaries/${id}`)
}
