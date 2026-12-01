import { describe, expect, it } from 'vitest'
import {
  formatDate,
  formatDateTime,
  formatMonth,
  formatRelativeTime,
  formatTime,
  isoToWatInput,
  watInputToUtcIso,
} from './dates'

describe('UTC to West Africa Time display', () => {
  it('rolls the calendar day forward for late UTC timestamps', () => {
    expect(formatDateTime('2026-01-15T23:30:00Z')).toBe('16 Jan 2026, 00:30')
    expect(formatDate('2026-11-26T23:30:00Z')).toBe('27 Nov 2026')
    expect(formatTime('2026-01-15T23:30:00Z')).toBe('00:30')
  })

  it('formats midday timestamps in WAT', () => {
    expect(formatDateTime('2026-07-01T11:05:00Z')).toBe('01 Jul 2026, 12:05')
  })

  it('handles invalid dates without throwing', () => {
    expect(formatDateTime('not-a-date')).toBe('—')
    expect(formatDate('nope')).toBe('—')
  })

  it('formats statement months deterministically', () => {
    expect(formatMonth('2026-10')).toBe('October 2026')
    expect(formatMonth('2026-01')).toBe('January 2026')
  })
})

describe('relative timestamps', () => {
  const now = Date.parse('2026-11-26T12:00:00Z')

  it('describes recent movement', () => {
    expect(formatRelativeTime(new Date(now - 20_000).toISOString(), now)).toBe('Just now')
    expect(formatRelativeTime(new Date(now - 90_000).toISOString(), now)).toBe('2m ago')
    expect(formatRelativeTime(new Date(now - 3 * 3_600_000).toISOString(), now)).toBe('3h ago')
    expect(formatRelativeTime(new Date(now - 2 * 86_400_000).toISOString(), now)).toBe('2d ago')
    expect(formatRelativeTime(new Date(now - 30 * 86_400_000).toISOString(), now)).toBe('27 Oct 2026')
  })
})

describe('WAT datetime-local conversion', () => {
  it('converts a UTC instant to a WAT input value', () => {
    expect(isoToWatInput('2026-01-15T23:30:00Z')).toBe('2026-01-16T00:30')
  })

  it('treats datetime-local input as WAT when sending to the API', () => {
    expect(watInputToUtcIso('2026-01-16T00:30')).toBe('2026-01-15T23:30:00.000Z')
    expect(watInputToUtcIso('2026-01-16T00:30:00')).toBe('2026-01-15T23:30:00.000Z')
  })

  it('rejects malformed input', () => {
    expect(watInputToUtcIso('')).toBeNull()
    expect(watInputToUtcIso('tomorrow')).toBeNull()
  })
})
