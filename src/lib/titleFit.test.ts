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

  it('利用幅から余裕 0.5px を引いて計算する（引かなければ 16）', () => {
    expect(fitTitleFontSize(20, 125, 100)).toBe(15.9)
  })

  it('0.1px 刻みは四捨五入でなく切り下げる（14.47... -> 14.4）', () => {
    expect(fitTitleFontSize(16, 110, 100)).toBe(14.4)
  })

  it('ちょうど 0.1px 刻みの値はそのまま返す', () => {
    expect(fitTitleFontSize(30, 199, 100)).toBe(15)
  })
})

describe('fitTitleFontSize: 下限 12px', () => {
  it.each([1, 0.5, 0, -1, -100])('利用幅 %d でも 12px', (availableWidth) => {
    expect(fitTitleFontSize(20, 100, availableWidth)).toBe(12)
  })

  it.each([
    ['計算値が下限の直前', 164, 12.1],
    ['計算値が下限ちょうど', 165.8, 12],
    ['計算値が下限未満', 200, 12],
  ])('%s (幅 %d -> %d)', (_label, titleWidth, expected) => {
    expect(fitTitleFontSize(20, titleWidth, 100)).toBe(expected)
  })

  it('大きい文字サイズ設定（24px）で大きくはみ出しても 12px', () => {
    expect(fitTitleFontSize(24, 135, 14)).toBe(12)
  })

  it.each([12, 11, 8])('元が %dpx なら変えない（拡大しない）', (baseFontSize) => {
    expect(fitTitleFontSize(baseFontSize, 100, 50)).toBeNull()
  })
})
