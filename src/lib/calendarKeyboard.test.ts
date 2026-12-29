import { describe, it, expect } from 'vitest'
import {
  isArrowKey,
  isSelectionKey,
  moveFocusedDate,
  initialFocusedDate,
  focusWithinGrid,
  type FocusableDay,
} from './calendarKeyboard'
import { getCalendarDays } from './calendar'

describe('moveFocusedDate', () => {
  it('moves by one day with ArrowLeft / ArrowRight', () => {
    expect(moveFocusedDate('2025-01-15', 'ArrowRight')).toBe('2025-01-16')
    expect(moveFocusedDate('2025-01-15', 'ArrowLeft')).toBe('2025-01-14')
  })

  it('moves by one week with ArrowUp / ArrowDown', () => {
    expect(moveFocusedDate('2025-01-15', 'ArrowDown')).toBe('2025-01-22')
    expect(moveFocusedDate('2025-01-15', 'ArrowUp')).toBe('2025-01-08')
  })

  it('crosses month and year boundaries as plain date arithmetic', () => {
    expect(moveFocusedDate('2025-01-31', 'ArrowRight')).toBe('2025-02-01')
    expect(moveFocusedDate('2025-03-01', 'ArrowLeft')).toBe('2025-02-28')
    expect(moveFocusedDate('2024-02-28', 'ArrowRight')).toBe('2024-02-29') // leap year
    expect(moveFocusedDate('2025-12-31', 'ArrowDown')).toBe('2026-01-07')
    expect(moveFocusedDate('2025-01-01', 'ArrowUp')).toBe('2024-12-25')
  })

  it('returns null for non-arrow keys', () => {
    expect(moveFocusedDate('2025-01-15', 'Enter')).toBeNull()
    expect(moveFocusedDate('2025-01-15', ' ')).toBeNull()
    expect(moveFocusedDate('2025-01-15', 'a')).toBeNull()
    expect(moveFocusedDate('2025-01-15', 'Tab')).toBeNull()
  })

  it('returns null (does not throw) for inherited property names', () => {
    // 'constructor' 等は Object の継承プロパティ。矢印キー扱いしてはいけない
    expect(moveFocusedDate('2025-01-15', 'constructor')).toBeNull()
    expect(moveFocusedDate('2025-01-15', 'toString')).toBeNull()
    expect(moveFocusedDate('2025-01-15', 'hasOwnProperty')).toBeNull()
    expect(moveFocusedDate('2025-01-15', '__proto__')).toBeNull()
  })
})

describe('key classification', () => {
  it('recognises arrow keys and selection keys', () => {
    expect(isArrowKey('ArrowUp')).toBe(true)
    expect(isArrowKey('Enter')).toBe(false)
    expect(isSelectionKey('Enter')).toBe(true)
    expect(isSelectionKey(' ')).toBe(true)
    expect(isSelectionKey('ArrowDown')).toBe(false)
  })

  it('does not treat inherited property names as arrow keys', () => {
    expect(isArrowKey('constructor')).toBe(false)
    expect(isArrowKey('toString')).toBe(false)
    expect(isArrowKey('hasOwnProperty')).toBe(false)
    expect(isArrowKey('__proto__')).toBe(false)
  })
})

describe('initialFocusedDate', () => {
  const days: FocusableDay[] = getCalendarDays(2025, 0, 0)

  it('prefers the selected date when it is in the grid', () => {
    expect(initialFocusedDate(days, '2025-01-20')).toBe('2025-01-20')
  })

  it('falls back to the first current-month day when selection is outside the grid', () => {
    // 2025-06-15 is not in the Jan 2025 grid, and "today" depends on the
    // run date, so only assert the fallback is a current-month day.
    const result = initialFocusedDate(days, '2025-06-15')
    expect(result).not.toBeNull()
    const day = days.find((d) => d.dateString === result)
    expect(day?.isCurrentMonth || day?.isToday).toBe(true)
  })

  it('returns null for an empty grid', () => {
    expect(initialFocusedDate([], null)).toBeNull()
  })
})

describe('focusWithinGrid', () => {
  const days: FocusableDay[] = getCalendarDays(2025, 0, 0)

  it('keeps dates inside the grid, including spill-over days', () => {
    expect(focusWithinGrid(days, '2025-01-15')).toBe('2025-01-15')
    expect(focusWithinGrid(days, '2024-12-29')).toBe('2024-12-29') // prev-month spill
    expect(focusWithinGrid(days, '2025-02-01')).toBe('2025-02-01') // next-month spill
  })

  it('returns null for dates outside the grid (no month switch is invented)', () => {
    expect(focusWithinGrid(days, '2025-02-02')).toBeNull()
    expect(focusWithinGrid(days, '2024-12-28')).toBeNull()
    expect(focusWithinGrid(days, null)).toBeNull()
  })
})
