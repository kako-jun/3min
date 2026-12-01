import { describe, it, expect, vi } from 'vitest'
import { countTextLines, fitFreeTextFontSize } from './cellText'

const always = (lines: number) => () => lines
const bySize = (lines: Record<number, number>) => (fontSize: number) => {
  const count = lines[fontSize]
  if (count === undefined) throw new Error(`想定外の文字サイズ: ${fontSize}`)
  return count
}

describe('fitFreeTextFontSize: 行数×サイズと高さの境界', () => {
  // 2行固定。[高さ, 期待サイズ] を各サイズの 2s-1 / 2s / 2s+1 で見る
  it.each([
    [25, 12],
    [26, 13],
    [27, 13],
    [23, 11],
    [24, 12],
    [25, 12],
    [21, 10],
    [22, 11],
    [23, 11],
    [19, 10],
    [20, 10],
    [21, 10],
  ])('2行で高さ %d なら %dpx', (availableH, expected) => {
    expect(fitFreeTextFontSize(availableH, always(2))).toBe(expected)
  })

  it.each([
    [25.9, 12],
    [26, 13],
    [26.1, 13],
  ])('小数の高さ %d は丸めずに比べて %dpx', (availableH, expected) => {
    expect(fitFreeTextFontSize(availableH, always(2))).toBe(expected)
  })
})

describe('fitFreeTextFontSize: 下限', () => {
  it('どのサイズでも収まらなければ 10px', () => {
    expect(fitFreeTextFontSize(34, always(20))).toBe(10)
  })

  it.each([0, -1])('高さ %d でも 10px', (availableH) => {
    expect(fitFreeTextFontSize(availableH, always(1))).toBe(10)
  })
})

describe('fitFreeTextFontSize: 行数がサイズで変わる', () => {
  it.each([
    [{ 13: 3, 12: 2, 11: 2, 10: 2 }, 12],
    [{ 13: 3, 12: 3, 11: 2, 10: 2 }, 11],
    [{ 13: 3, 12: 3, 11: 3, 10: 2 }, 10],
  ])('そのサイズで数えた行数で判定する %o -> %dpx', (lines, expected) => {
    expect(fitFreeTextFontSize(24, bySize(lines))).toBe(expected)
  })

  it('より小さいサイズで行数が増えても、収まる最大のサイズを選ぶ', () => {
    expect(fitFreeTextFontSize(24, bySize({ 13: 4, 12: 2, 11: 3, 10: 3 }))).toBe(12)
  })
})

/**
 * 6週の月の角丸グリッドと罫線グリッドの高さ・幅（CalendarGridCanvas の寸法から算出）。
 * 実フォントは node で測れないため、太字の半角大文字を 0.72em と仮定した文字単位の折り返しで模擬する。
 */
describe('fitFreeTextFontSize: 半角大文字・6週の高さ', () => {
  const UPPERCASE_EM = 0.72
  const uppercaseLines = (text: string, width: number) => (fontSize: number) =>
    Math.ceil(text.length / Math.floor(width / (fontSize * UPPERCASE_EM)))

  const ROUNDED_WIDTH = (476 - 4 * 6) / 7 - 8
  const LINED_WIDTH = 476 / 7 - 8

  it.each([
    // [条件, 高さ, 幅, 文字列, 期待サイズ]
    ['角丸・時刻あり・コメントあり', 60 - 44, ROUNDED_WIDTH, 'ABCDEFGHIJKLMN', 10],
    ['角丸・時刻あり', 64 - 44, ROUNDED_WIDTH, 'ABCDEFGHIJKLMN', 10],
    ['角丸・時刻なし・コメントあり', 60 - 30, ROUNDED_WIDTH, 'ABCDEFGHIJKLMN', 11],
    ['角丸・時刻なし', 64 - 30, ROUNDED_WIDTH, 'ABCDEFGHIJKLMN', 11],
    ['罫線・時刻あり', 68 - 44, LINED_WIDTH, 'ABCDEFGHIJKL', 12],
    ['罫線・時刻なし', 68 - 30, LINED_WIDTH, 'ABCDEFGHIJKL', 13],
  ])('%s (高さ %d)', (_label, availableH, width, text, expected) => {
    expect(fitFreeTextFontSize(availableH, uppercaseLines(text, width))).toBe(expected)
  })
})

describe('countTextLines: 計測ノードの扱い', () => {
  const config = { text: 'ABC', width: 60, fontSize: 12, fontFamily: 'sans-serif', availableH: 34 }

  it('描画と同じ太字・文字単位の折り返しでノードを作り、行数を返して破棄する', () => {
    const destroy = vi.fn()
    const createNode = vi.fn(() => ({ textArr: [{}, {}, {}], destroy }))

    expect(countTextLines(createNode, config)).toBe(3)
    const { text, width, fontSize, fontFamily } = config
    expect(createNode).toHaveBeenCalledWith({
      text,
      width,
      fontSize,
      fontFamily,
      height: 36,
      fontStyle: 'bold',
      wrap: 'char',
    })
    expect(destroy).toHaveBeenCalledTimes(1)
  })

  it('作ったノードは、文字サイズを試すたびにすべて破棄する', () => {
    const destroys: ReturnType<typeof vi.fn>[] = []
    const createNode = () => {
      const destroy = vi.fn()
      destroys.push(destroy)
      return { textArr: [{}, {}, {}], destroy }
    }

    fitFreeTextFontSize(20, (fontSize) => countTextLines(createNode, { ...config, fontSize }))

    expect(destroys).toHaveLength(4)
    for (const destroy of destroys) expect(destroy).toHaveBeenCalledTimes(1)
  })

  it('行数の読み取りに失敗しても破棄する', () => {
    const destroy = vi.fn()
    const createNode = () => ({
      get textArr(): unknown[] {
        throw new Error('measure failed')
      },
      destroy,
    })

    expect(() => countTextLines(createNode, config)).toThrow('measure failed')
    expect(destroy).toHaveBeenCalledTimes(1)
  })
})

/**
 * Konva の打ち切り（高さに次の行が入らなくなったら折り返しをやめる）を模擬するノード。
 * 本文全体は totalLines 行になるが、返すのは高さに入る行まで。
 */
const cappedNode =
  (totalLines: number) =>
  ({ height, fontSize }: { height: number; fontSize: number }) => ({
    textArr: Array.from({ length: Math.min(totalLines, Math.floor(height / fontSize)) }),
    destroy: () => {},
  })

describe('countTextLines: 収まらないと分かる行数で打ち切る', () => {
  const base = { text: 'long', width: 60, fontFamily: 'sans-serif' }

  // [高さ, サイズ, 計測ノードに渡す高さ]。収まる行数 + 1 行ぶん
  it.each([
    [34, 13, 39],
    [34, 11, 44],
    [33.6, 11, 44],
    [26, 13, 39],
    [25.9, 13, 26],
    [20, 10, 30],
  ])('高さ %d・%dpx なら計測の高さは %d', (availableH, fontSize, height) => {
    const createNode = vi.fn(cappedNode(100))
    countTextLines(createNode, { ...base, availableH, fontSize })
    expect(createNode).toHaveBeenCalledWith(expect.objectContaining({ height }))
  })

  it.each([
    ['ちょうど収まる', 2, 2],
    ['1行超過', 3, 3],
    ['大幅に超過しても 1行超過ぶんで止まる', 500, 3],
  ])('%s', (_label, totalLines, counted) => {
    const config = { ...base, availableH: 26, fontSize: 13 }
    expect(countTextLines(cappedNode(totalLines), config)).toBe(counted)
  })

  it.each([20, 25.9, 26, 33.6, 34, 39, 47.6])(
    '高さ %d では、打ち切っても選ぶサイズが全文を数えた場合と同じ',
    (availableH) => {
      for (let totalLines = 1; totalLines <= 8; totalLines++) {
        const capped = fitFreeTextFontSize(availableH, (fontSize) =>
          countTextLines(cappedNode(totalLines), { ...base, availableH, fontSize })
        )
        expect(capped).toBe(fitFreeTextFontSize(availableH, () => totalLines))
      }
    }
  )
})
