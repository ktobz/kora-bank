import { afterEach, describe, expect, it } from 'vitest'
import {
  TRANSFER_DRAFT_KEY,
  clearTransferDraft,
  createTransferDraft,
  ensureTransferDraft,
  generateIdempotencyKey,
  loadTransferDraft,
  saveTransferDraft,
} from './idempotency'

afterEach(() => {
  window.sessionStorage.clear()
})

describe('transfer idempotency keys', () => {
  it('generates a UUID-shaped key', () => {
    const key = generateIdempotencyKey()
    expect(key).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i)
    expect(generateIdempotencyKey()).not.toBe(key)
  })

  it('creates a draft with all transfer fields', () => {
    const draft = createTransferDraft({ sourceAccountId: 'account-1' })
    expect(draft.idempotencyKey).toBeTruthy()
    expect(draft.sourceAccountId).toBe('account-1')
    expect(draft.amountMinor).toBe(0)
    expect(draft.status).toBe('draft')
    expect(draft.scheduleType).toBe('immediate')
  })
})

describe('sessionStorage persistence', () => {
  it('persists the key and form fields across a reload', () => {
    const draft = ensureTransferDraft({
      sourceAccountId: 'acct-1',
      beneficiaryId: 'ben-1',
      amountMinor: 5_000_000,
      memo: 'Rent',
      scheduleType: 'scheduled',
      scheduledFor: '2026-12-01T09:00:00.000Z',
    })

    const raw = window.sessionStorage.getItem(TRANSFER_DRAFT_KEY)
    expect(raw).toBeTruthy()
    expect(raw).toContain(draft.idempotencyKey)

    const restored = loadTransferDraft()
    expect(restored?.idempotencyKey).toBe(draft.idempotencyKey)
    expect(restored?.amountMinor).toBe(5_000_000)
    expect(restored?.memo).toBe('Rent')
    expect(restored?.scheduleType).toBe('scheduled')
    expect(restored?.scheduledFor).toBe('2026-12-01T09:00:00.000Z')
  })

  it('reuses the same key on every ensure call for the same draft', () => {
    const first = ensureTransferDraft({ sourceAccountId: 'acct-1' })
    const second = ensureTransferDraft({ amountMinor: 250_000 })

    expect(second.idempotencyKey).toBe(first.idempotencyKey)
    expect(second.sourceAccountId).toBe('acct-1')
    expect(second.amountMinor).toBe(250_000)
  })

  it('keeps the key when the form fields are saved repeatedly', () => {
    const draft = createTransferDraft({ sourceAccountId: 'acct-2' })
    saveTransferDraft(draft)
    saveTransferDraft({ ...draft, amountMinor: 100_000, memo: 'First edit' })
    saveTransferDraft({ ...draft, amountMinor: 200_000, memo: 'Second edit' })

    const restored = loadTransferDraft()
    expect(restored?.idempotencyKey).toBe(draft.idempotencyKey)
    expect(restored?.amountMinor).toBe(200_000)
  })

  it('clears the draft after a confirmed transfer', () => {
    ensureTransferDraft({ amountMinor: 100_000 })
    expect(loadTransferDraft()).not.toBeNull()

    clearTransferDraft()
    expect(loadTransferDraft()).toBeNull()
    expect(window.sessionStorage.getItem(TRANSFER_DRAFT_KEY)).toBeNull()
  })

  it('ignores corrupt or incomplete storage payloads', () => {
    window.sessionStorage.setItem(TRANSFER_DRAFT_KEY, '{not-json')
    expect(loadTransferDraft()).toBeNull()

    window.sessionStorage.setItem(TRANSFER_DRAFT_KEY, JSON.stringify({ amountMinor: 10 }))
    expect(loadTransferDraft()).toBeNull()
  })
})
