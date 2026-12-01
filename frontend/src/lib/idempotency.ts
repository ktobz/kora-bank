export const TRANSFER_DRAFT_KEY = 'kora.transfer.draft.v1'

export type TransferDraftStatus =
  | 'draft'
  | 'reviewing'
  | 'revalidating'
  | 'awaiting_acceptance'
  | 'submitting'
  | 'confirmed'

export interface TransferDraft {
  idempotencyKey: string
  sourceAccountId: string
  beneficiaryId: string
  amountMinor: number
  memo: string
  scheduleType: 'immediate' | 'scheduled'
  scheduledFor: string | null
  createdAt: string
  status: TransferDraftStatus
  acceptedRevalidationHash?: string | null
  acceptedValues?: Record<string, unknown> | null
}

export function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }

  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = (Math.random() * 16) | 0
    const value = char === 'x' ? random : (random & 0x3) | 0x8
    return value.toString(16)
  })
}

function resolveStorage(storage?: Storage): Storage | null {
  if (storage) return storage
  if (typeof window === 'undefined') return null

  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

export function createTransferDraft(
  overrides: Partial<TransferDraft> = {},
): TransferDraft {
  return {
    idempotencyKey: generateIdempotencyKey(),
    sourceAccountId: '',
    beneficiaryId: '',
    amountMinor: 0,
    memo: '',
    scheduleType: 'immediate',
    scheduledFor: null,
    createdAt: new Date().toISOString(),
    status: 'draft',
    acceptedRevalidationHash: null,
    acceptedValues: null,
    ...overrides,
  }
}

export function saveTransferDraft(draft: TransferDraft, storage?: Storage): void {
  const target = resolveStorage(storage)
  if (!target) return

  try {
    target.setItem(TRANSFER_DRAFT_KEY, JSON.stringify(draft))
  } catch {
    // Storage can be unavailable in private mode; the in-memory draft still works.
  }
}

export function loadTransferDraft(storage?: Storage): TransferDraft | null {
  const target = resolveStorage(storage)
  if (!target) return null

  try {
    const raw = target.getItem(TRANSFER_DRAFT_KEY)
    if (!raw) return null

    const parsed: unknown = JSON.parse(raw)
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      typeof (parsed as TransferDraft).idempotencyKey !== 'string' ||
      (parsed as TransferDraft).idempotencyKey.length < 8
    ) {
      return null
    }

    return parsed as TransferDraft
  } catch {
    return null
  }
}

export function clearTransferDraft(storage?: Storage): void {
  const target = resolveStorage(storage)
  if (!target) return

  try {
    target.removeItem(TRANSFER_DRAFT_KEY)
  } catch {
    // ignore
  }
}

/** Restores an existing draft (and its idempotency key) or creates a new one. */
export function ensureTransferDraft(
  overrides: Partial<TransferDraft> = {},
  storage?: Storage,
): TransferDraft {
  const existing = loadTransferDraft(storage)

  if (existing) {
    const merged = { ...existing, ...overrides }
    saveTransferDraft(merged, storage)
    return merged
  }

  const draft = createTransferDraft(overrides)
  saveTransferDraft(draft, storage)
  return draft
}
