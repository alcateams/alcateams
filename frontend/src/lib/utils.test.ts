import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { formatCount, formatTimeAgo, pluralize } from './utils'

// French separators are non-breaking spaces (U+202F, U+00A0): normalize them to compare.
const plain = (text: string) => text.replace(/\s/g, ' ')

describe('pluralize', () => {
  it.each([0, 1])('uses the singular for %i', (count) => {
    expect(pluralize(count, 'membre', 'membres')).toBe('membre')
  })

  it.each([2, 1000])('uses the plural for %i', (count) => {
    expect(pluralize(count, 'membre', 'membres')).toBe('membres')
  })
})

describe('formatCount', () => {
  it.each([
    [0, '0'],
    [999, '999'],
    [9999, '9 999'],
  ])('writes %i in full', (count, expected) => {
    expect(plain(formatCount(count))).toBe(expected)
  })

  it.each([
    [10_000, '10 k'],
    [12_345, '12,3 k'],
    [1_234_567, '1,2 M'],
  ])('shortens %i from 10 000 on', (count, expected) => {
    expect(plain(formatCount(count))).toBe(expected)
  })
})

describe('formatTimeAgo', () => {
  const NOW = new Date('2026-12-03T12:00:00Z')
  const ago = (ms: number) => new Date(NOW.getTime() - ms)

  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('says "à l\'instant" under a minute', () => {
    expect(formatTimeAgo(ago(59_999))).toBe("à l'instant")
  })

  it('says "à l\'instant" for a date ahead of the browser clock', () => {
    expect(formatTimeAgo(ago(-90_000))).toBe("à l'instant")
  })

  it('says how long ago from a minute on', () => {
    expect(formatTimeAgo(ago(60_000))).toBe('il y a 1 minute')
    expect(formatTimeAgo(ago(5 * 24 * 60 * 60_000))).toBe('il y a 5 jours')
  })
})
