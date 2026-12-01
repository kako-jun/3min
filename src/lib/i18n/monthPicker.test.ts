import { describe, it, expect } from 'vitest'
import ja from './ja.json'
import en from './en.json'
import zh from './zh.json'
import ko from './ko.json'
import ne from './ne.json'
import th from './th.json'
import vi from './vi.json'
import tl from './tl.json'
import es from './es.json'
import pt from './pt.json'
import fr from './fr.json'
import { SUPPORTED_LANGUAGES } from './index'

type Catalog = {
  aria: Record<string, string>
  calendar: { yearSuffix: string; monthSuffix: string; monthNames?: string[] }
}

const CATALOGS: Record<string, Catalog> = { ja, en, zh, ko, ne, th, vi, tl, es, pt, fr }

describe('年月選択 i18n完備', () => {
  it('全SUPPORTED_LANGUAGES分のカタログを検証している', () => {
    expect(Object.keys(CATALOGS).sort()).toEqual([...SUPPORTED_LANGUAGES].sort())
  })

  it.each(['openMonthPicker', 'monthPicker', 'previousYear', 'nextYear'])(
    'aria.%s は全対応言語で空でない文言を持つ',
    (key) => {
      for (const [lang, catalog] of Object.entries(CATALOGS)) {
        const value = catalog.aria[key]
        expect(value, `${lang}.aria.${key} が欠落している`).toBeTypeOf('string')
        expect(value!.length, `${lang}.aria.${key} が空文字`).toBeGreaterThan(0)
      }
    }
  )

  it('aria.openMonthPicker は全対応言語で {{title}} を含む', () => {
    for (const [lang, catalog] of Object.entries(CATALOGS)) {
      expect(catalog.aria.openMonthPicker, lang).toContain('{{title}}')
    }
  })

  // MonthPicker は yearSuffix の有無で月の表記形式を決める
  it.each(Object.entries(CATALOGS))('%s は月の一覧を表記できる', (_lang, { calendar }) => {
    if (calendar.yearSuffix) {
      expect(calendar.monthSuffix).not.toBe('')
    } else {
      expect(calendar.monthNames).toHaveLength(12)
    }
  })
})
