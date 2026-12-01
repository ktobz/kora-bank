const nairaFormatter = new Intl.NumberFormat('en-NG', {
  maximumFractionDigits: 0,
})

export interface FormatNairaOptions {
  symbol?: boolean
  decimals?: 0 | 2
  signed?: boolean
}

/**
 * Formats integer kobo into a consistent Naira string, e.g. ₦1,428,015.00.
 * Money is never represented as a float in the ledger; this only formats.
 */
export function formatNaira(minor: number, options: FormatNairaOptions = {}): string {
  const { symbol = true, decimals = 2, signed = false } = options
  const safeMinor = Number.isFinite(minor) ? Math.trunc(minor) : 0
  const absolute = Math.abs(safeMinor)
  const major = Math.floor(absolute / 100)
  const kobo = absolute % 100

  let output = nairaFormatter.format(major)

  if (decimals === 2) {
    output += `.${String(kobo).padStart(2, '0')}`
  }

  if (symbol) {
    output = `₦${output}`
  }

  if (safeMinor < 0) {
    return `-${output}`
  }

  if (signed && safeMinor > 0) {
    return `+${output}`
  }

  return output
}

export function formatNairaCompact(minor: number): string {
  const absolute = Math.abs(minor)
  const sign = minor < 0 ? '-' : ''

  if (absolute >= 100_000_000_000) {
    return `${sign}₦${(absolute / 100_000_000_000).toFixed(1)}b`
  }

  if (absolute >= 100_000_000) {
    return `${sign}₦${(absolute / 100_000_000).toFixed(1)}m`
  }

  if (absolute >= 100_000) {
    return `${sign}₦${(absolute / 100_000).toFixed(1)}k`
  }

  return formatNaira(minor, { decimals: 0 })
}

/**
 * Parses a user-typed Naira amount into integer kobo.
 * Returns null for invalid, negative, or over-precise input.
 */
export function parseNairaToMinor(input: string): number | null {
  let cleaned = input
    .trim()
    .replace(/^NGN\s*/i, '')
    .replace(/^₦/, '')
    .replace(/\s+/g, '')

  if (cleaned.includes(',')) {
    if (!/^\d{1,3}(,\d{3})+(\.\d{0,2})?$/.test(cleaned)) {
      return null
    }
    cleaned = cleaned.replace(/,/g, '')
  }

  if (cleaned === '' || !/^\d+(\.\d{0,2})?$/.test(cleaned)) {
    return null
  }

  const [whole, fraction = ''] = cleaned.split('.')
  const major = Number(whole)
  const kobo = Number((fraction + '00').slice(0, 2))
  const minor = major * 100 + kobo

  return Number.isSafeInteger(minor) ? minor : null
}

/** Mirrors the server fee tiers so the review step can preview a fee. */
export function estimatedFeeMinor(amountMinor: number): number {
  if (amountMinor >= 10_000_000) return 5_000
  if (amountMinor >= 1_000_000) return 2_500
  return 1_000
}

export function koboToNaira(minor: number): number {
  return minor / 100
}
