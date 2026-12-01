import { describe, it, expect } from 'vitest'

type Messages = { actions: { clear?: string; clearDay?: string } }

const modules = import.meta.glob<Messages>('./*.json', { eager: true, import: 'default' })
const LANGUAGES = ['en', 'es', 'fr', 'ja', 'ko', 'ne', 'pt', 'th', 'tl', 'vi', 'zh']

describe('actions.clearDay', () => {
  it('全11言語の翻訳ファイルを検査している', () => {
    expect(Object.keys(modules).sort()).toEqual(LANGUAGES.map((l) => `./${l}.json`))
  })

  it.each(LANGUAGES)('%s にあり、空でない', (language) => {
    expect(modules[`./${language}.json`]?.actions.clearDay?.trim()).toBeTruthy()
  })

  it.each(LANGUAGES)('%s で actions.clear と異なる', (language) => {
    const actions = modules[`./${language}.json`]?.actions
    expect(actions?.clear).toBeTruthy()
    expect(actions?.clearDay?.trim()).not.toBe(actions?.clear?.trim())
  })
})
