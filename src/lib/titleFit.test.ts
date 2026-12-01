import { describe, it, expect } from 'vitest'
import { fitTitleFontSize } from './titleFit'

describe('fitTitleFontSize: 収まる場合は null', () => {
  it.each([
    ['利用幅より 1px 狭い', 99],
    ['利用幅と同幅', 100],
    ['余りが余裕 0.5px 未満', 99.8],
  ])('%s', (_label, titleWidth) => {
    expect(fitTitleFontSize(18, titleWidth, 100)).toBeNull()
  })

  it('幅も利用幅も 0 なら null', () => {
    expect(fitTitleFontSize(18, 0, 0)).toBeNull()
  })
})

describe('fitTitleFontSize: 縮める場合', () => {
  it('1px はみ出したら縮める', () => {
    expect(fitTitleFontSize(18, 101, 100)).toBe(17.7)
  })

  it('0.1px のはみ出しでも縮める', () => {
    expect(fitTitleFontSize(18, 100.1, 100)).toBe(17.8)
  })

  it('利用幅から余裕 0.5px を引いて計算する（引かなければ 10）', () => {
    expect(fitTitleFontSize(20, 200, 100)).toBe(9.9)
  })

  it('0.1px 刻みは四捨五入でなく切り下げる（14.47... -> 14.4）', () => {
    expect(fitTitleFontSize(16, 110, 100)).toBe(14.4)
  })

  it('ちょうど 0.1px 刻みの値はそのまま返す', () => {
    expect(fitTitleFontSize(20, 199, 100)).toBe(10)
  })
})

describe('fitTitleFontSize: 利用幅が足りない', () => {
  it.each([
    [1, 0.1],
    [0.5, 0],
    [0, 0],
    [-1, 0],
    [-100, 0],
  ])('利用幅 %d なら %d（負にしない）', (availableWidth, expected) => {
    expect(fitTitleFontSize(20, 100, availableWidth)).toBe(expected)
  })
})
