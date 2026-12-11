import { describe, expect, it } from 'vitest'
import { humanize, monthlyEquivalent, parseDate, shiftMonth } from './format'

describe('format helpers', () => {
  it('parses API dates as local dates (no time-zone day shift)', () => {
    const d = parseDate('2026-03-01')
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 2, 1])
  })

  it('moves between months across year boundaries', () => {
    expect(shiftMonth('2026-01', -1)).toBe('2025-12')
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
  })

  it('converts recurring costs to a monthly figure', () => {
    expect(monthlyEquivalent(120, 'Yearly')).toBe(10)
    expect(monthlyEquivalent(10, 'Monthly')).toBe(10)
    expect(monthlyEquivalent(12, 'Weekly')).toBe(52)
  })

  it('humanizes enum names', () => {
    expect(humanize('BankTransfer')).toBe('Bank transfer')
  })
})
