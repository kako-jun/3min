import { describe, it, expect } from 'vitest'
import {
  MIN_VIEW,
  clampToMinMonth,
  isAtMinMonth,
  isAtMinYear,
  isBeforeMinMonth,
  shiftMonth,
} from './month'

// month はすべて 0 始まり（4 = 5月）
describe('isBeforeMinMonth', () => {
  it.each([
    [2019, 3, true],
    [2019, 4, false],
    [2019, 5, false],
    [2018, 11, true],
    [2020, 0, false],
    [2019, -1, true],
    [2020, -1, false],
  ])('(%d, %d) -> %s', (year, month, expected) => {
    expect(isBeforeMinMonth(year, month)).toBe(expected)
  })
})

describe('clampToMinMonth', () => {
  it('下限より前は 2019年5月に丸める', () => {
    expect(clampToMinMonth(2019, 3)).toEqual({ year: 2019, month: 4 })
  })

  it('有効な年月は変えない', () => {
    expect(clampToMinMonth(2025, 11)).toEqual({ year: 2025, month: 11 })
  })

  it('丸めた返り値を書き換えても下限定数は変わらない', () => {
    const result = clampToMinMonth(2000, 0)
    result.year = 1
    result.month = 1
    expect(MIN_VIEW).toEqual({ year: 2019, month: 4 })
  })
})

describe('shiftMonth', () => {
  it.each([
    ['12月から翌年1月へ', 2025, 11, 1, 2026, 0],
    ['1月から前年12月へ', 2026, 0, -1, 2025, 11],
    ['下限からは戻らない', 2019, 4, -1, 2019, 4],
    ['下限の翌月から下限へ戻る', 2019, 5, -1, 2019, 4],
    ['大きく戻っても下限で止まる', 2025, 0, -100000, 2019, 4],
    ['25ヶ月先へ進む', 2025, 0, 25, 2027, 1],
    ['遠い未来の年またぎ', 9999, 11, 1, 10000, 0],
  ])('%s', (_label, year, month, delta, expectedYear, expectedMonth) => {
    expect(shiftMonth({ year, month }, delta)).toEqual({ year: expectedYear, month: expectedMonth })
  })
})

describe('isAtMinMonth', () => {
  it.each([
    [2019, 4, true],
    [2019, 5, false],
    [2020, 0, false],
  ])('%d-%i -> %s', (year, month, expected) => {
    expect(isAtMinMonth({ year, month })).toBe(expected)
  })
})

describe('isAtMinYear', () => {
  it.each([
    [2019, true],
    [2020, false],
  ])('%d -> %s', (year, expected) => {
    expect(isAtMinYear(year)).toBe(expected)
  })
})
