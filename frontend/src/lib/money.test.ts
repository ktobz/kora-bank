import { describe, expect, it } from 'vitest'
import {
  estimatedFeeMinor,
  formatNaira,
  formatNairaCompact,
  parseNairaToMinor,
} from './money'

describe('kobo to Naira formatting', () => {
  it('formats integer kobo with two decimals and thousands separators', () => {
    expect(formatNaira(142_801_500)).toBe('₦1,428,015.00')
    expect(formatNaira(0)).toBe('₦0.00')
    expect(formatNaira(100)).toBe('₦1.00')
    expect(formatNaira(1)).toBe('₦0.01')
    expect(formatNaira(999_999_999_99)).toBe('₦999,999,999.99')
  })

  it('renders negative and signed amounts without losing precision', () => {
    expect(formatNaira(-145_000)).toBe('-₦1,450.00')
    expect(formatNaira(145_000, { signed: true })).toBe('+₦1,450.00')
    expect(formatNaira(-1)).toBe('-₦0.01')
  })

  it('supports symbol-free and whole-Naira display', () => {
    expect(formatNaira(142_801_500, { symbol: false })).toBe('1,428,015.00')
    expect(formatNaira(142_801_500, { decimals: 0 })).toBe('₦1,428,015')
  })

  it('never uses floating point rounding for display', () => {
    expect(formatNaira(10_005)).toBe('₦100.05')
    expect(formatNaira(10_050)).toBe('₦100.50')
  })

  it('compacts large values for cards and charts', () => {
    expect(formatNairaCompact(185_552_500)).toBe('₦1.9m')
    expect(formatNairaCompact(8_500_000)).toBe('₦85.0k')
    expect(formatNairaCompact(50_000)).toBe('₦500')
  })
})

describe('Naira input parsing', () => {
  it('parses user input into integer kobo', () => {
    expect(parseNairaToMinor('1,428,015.00')).toBe(142_801_500)
    expect(parseNairaToMinor('₦1,000')).toBe(100_000)
    expect(parseNairaToMinor('NGN 12.34')).toBe(1_234)
    expect(parseNairaToMinor('0.5')).toBe(50)
    expect(parseNairaToMinor('250000')).toBe(25_000_000)
  })

  it('rejects invalid, negative, or over-precise input', () => {
    expect(parseNairaToMinor('')).toBeNull()
    expect(parseNairaToMinor('abc')).toBeNull()
    expect(parseNairaToMinor('-500')).toBeNull()
    expect(parseNairaToMinor('1.234')).toBeNull()
    expect(parseNairaToMinor('1,2,3')).toBeNull()
    expect(parseNairaToMinor('₦')).toBeNull()
  })
})

describe('server fee parity', () => {
  it('mirrors the Laravel fee tiers in kobo', () => {
    expect(estimatedFeeMinor(500_000)).toBe(1_000)
    expect(estimatedFeeMinor(1_000_000)).toBe(2_500)
    expect(estimatedFeeMinor(9_999_999)).toBe(2_500)
    expect(estimatedFeeMinor(10_000_000)).toBe(5_000)
  })
})
