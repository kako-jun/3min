import { describe, it, expect } from 'vitest'
import {
  fitsTaglineOnOneLine,
  monthSelectorLeftForTitle,
  widestTitleCandidates,
} from './taglineFit'

describe('fitsTaglineOnOneLine', () => {
  // ピルは幅 150 で左端 40。右隣が 240 から始まるので、左端からの空きは 200
  it.each([
    ['ピルより短い', 120, true],
    ['ピルと同じ幅', 150, true],
    ['ピルより長いが空きに収まる', 180, true],
    ['空きとちょうど同じ', 200, true],
    ['空きを少しでも超える', 200.1, false],
  ])('%s (幅 %d)', (_label, textWidth, expected) => {
    expect(fitsTaglineOnOneLine(textWidth, 150, 40, 240)).toBe(expected)
  })

  it.each([
    [150, true],
    [150.1, false],
  ])('右隣がピルに重なる狭さでも、ピルの幅に収まれば 1 行（幅 %d）', (textWidth, expected) => {
    expect(fitsTaglineOnOneLine(textWidth, 150, 40, 170)).toBe(expected)
  })
})

describe('widestTitleCandidates', () => {
  const candidates = widestTitleCandidates((year, month) => `${year}/${month}`)

  it('12 か月と、同じ数字を 4 つ並べた年の全部の組み合わせを返す', () => {
    expect(candidates).toHaveLength(120)
    expect(new Set(candidates).size).toBe(120)
    for (let digit = 0; digit <= 9; digit++) {
      const year = String(digit).repeat(4)
      expect(candidates).toContain(`${year}/0`)
      expect(candidates).toContain(`${year}/11`)
    }
  })
})

describe('monthSelectorLeftForTitle', () => {
  // 行 400、アプリ名の側 150（右端 158）、歯車 20。月セレクターは年月 100 + ◀▶ 40
  const row = {
    rowWidth: 400,
    appHeaderWidth: 150,
    appHeaderRight: 158,
    monthSelectorWidth: 140,
    titleWidth: 100,
    settingsButtonWidth: 20,
  }

  it('余りの半分がアプリ名の側との間に空く', () => {
    // 年月 130 なら余りは 400 - 150 - 170 - 20 = 60
    expect(monthSelectorLeftForTitle(row, 130)).toBe(188)
  })

  it('表示中の年月の幅によらず同じ位置になる', () => {
    const narrower = { ...row, monthSelectorWidth: 110, titleWidth: 70 }
    expect(monthSelectorLeftForTitle(narrower, 130)).toBe(monthSelectorLeftForTitle(row, 130))
  })

  it('余りがなければアプリ名の側のすぐ右', () => {
    expect(monthSelectorLeftForTitle(row, 250)).toBe(158)
  })
})
