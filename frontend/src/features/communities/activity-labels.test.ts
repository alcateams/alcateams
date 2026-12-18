import { describe, expect, it } from 'vitest'
import { formatActivityDate, formatActivityTick } from './activity-labels'

// French separators are non-breaking spaces (U+202F, U+00A0): normalize them to compare.
const plain = (text: string) => text.replace(/\s/g, ' ')

describe('formatActivityTick', () => {
  it('shows the day and short month for a daily bar', () => {
    expect(plain(formatActivityTick('2026-11-19', 'day'))).toBe('19 nov.')
  })

  it('shows the short month and year for a monthly bar', () => {
    expect(plain(formatActivityTick('2026-11', 'month'))).toBe('nov. 26')
  })
})

describe('formatActivityDate', () => {
  it('names the weekday, day and month for a daily bar', () => {
    expect(plain(formatActivityDate('2026-11-19', 'day'))).toBe(
      'jeudi 19 novembre'
    )
  })

  it('names the month and year for a monthly bar', () => {
    expect(plain(formatActivityDate('2026-01', 'month'))).toBe('janvier 2026')
  })

  it('does not slip to the previous month on the first day', () => {
    // Parsed as local midnight, the 1st would show as the 30th for a viewer west of UTC.
    expect(plain(formatActivityDate('2026-12-01', 'day'))).toBe(
      'mardi 1 décembre'
    )
  })
})
