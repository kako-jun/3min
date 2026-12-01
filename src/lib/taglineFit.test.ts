import { describe, it, expect } from 'vitest'
import { fitsTaglineOnOneLine } from './taglineFit'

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
