import { describe, it, expect } from 'vitest'
import { getMonthLabels, isOutsideElements } from './monthPicker'
import ja from './i18n/ja.json'
import en from './i18n/en.json'

describe('getMonthLabels', () => {
  const english = en.calendar.monthNames

  it('年の接尾辞がある言語は、英語にフォールバックした monthNames を使わない', () => {
    const labels = getMonthLabels(ja.calendar.yearSuffix, english, ja.calendar.monthSuffix)
    expect(labels).toHaveLength(12)
    expect(labels[0]).toBe('1月')
    expect(labels[11]).toBe('12月')
  })

  it('年の接尾辞がない言語は monthNames を使う', () => {
    expect(getMonthLabels(en.calendar.yearSuffix, english, '')).toEqual(english)
  })

  it('monthNames が配列でなければ数字にする', () => {
    expect(getMonthLabels('', 'calendar.monthNames', '')[4]).toBe('5')
  })
})

describe('isOutsideElements', () => {
  const element = (...children: string[]) => ({ contains: (t: string) => children.includes(t) })
  const elements = [element('trigger'), element('year', 'month')]

  it.each(['trigger', 'year', 'month'])('%s は内側', (target) => {
    expect(isOutsideElements(target, elements)).toBe(false)
  })

  it('どれにも含まれなければ外側', () => {
    expect(isOutsideElements('canvas', elements)).toBe(true)
  })

  it('存在しない要素は無視する', () => {
    expect(isOutsideElements('year', [null, undefined])).toBe(true)
  })
})
