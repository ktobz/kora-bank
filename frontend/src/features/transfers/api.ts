import { api } from '../../lib/api'
import type { Transfer, TransferQuote } from '../../types'

export interface RevalidatePayload {
  sourceAccountId: string
  beneficiaryId: string
  amountMinor: number
  scheduleType: 'immediate' | 'scheduled'
  scheduledFor?: string | null
}

export interface SubmitTransferPayload extends RevalidatePayload {
  idempotencyKey: string
  memo?: string
  revalidationHash: string
  acceptedValues?: Record<string, unknown> | null
}

export function revalidateTransfer(payload: RevalidatePayload): Promise<{ quote: TransferQuote }> {
  return api.post<{ quote: TransferQuote }>('/transfers/revalidate', payload)
}

export function submitTransfer(
  payload: SubmitTransferPayload,
): Promise<{ transfer: Transfer; replayed: boolean }> {
  return api.post<{ transfer: Transfer; replayed: boolean }>('/transfers', payload)
}

export function fetchTransfers(params: { status?: string; limit?: number } = {}): Promise<{
  transfers: Transfer[]
}> {
  return api.get<{ transfers: Transfer[] }>('/transfers', params)
}

export function fetchTransfer(transferId: string): Promise<{ transfer: Transfer }> {
  return api.get<{ transfer: Transfer }>(`/transfers/${transferId}`)
}
