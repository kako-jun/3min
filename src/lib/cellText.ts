/** 予定テキストの文字サイズの下限と、試す候補（大きい順） */
const MIN_FREE_TEXT_FONT_SIZE = 10
const FREE_TEXT_FONT_SIZES = [13, 12, 11, MIN_FREE_TEXT_FONT_SIZE]

/**
 * 予定テキストの文字サイズを決める。折り返した全文が高さに収まる最大のサイズを返し、
 * どれも収まらなければ下限を返す（呼び出し側は使える高さを全部使って、入る行まで描く）。
 * 行の高さは文字サイズと同じ（Konva の lineHeight=1）。
 *
 * @param countLines 指定の文字サイズで全文を折り返したときの行数。描画と同じエンジンで実測する
 */
export function fitFreeTextFontSize(
  availableH: number,
  countLines: (fontSize: number) => number
): number {
  return (
    FREE_TEXT_FONT_SIZES.find((fontSize) => countLines(fontSize) * fontSize <= availableH) ??
    MIN_FREE_TEXT_FONT_SIZE
  )
}

/** 行数の計測に使う設定。太さと折り返し方は描画側の予定テキストと揃える */
export interface TextMeasureConfig {
  text: string
  width: number
  fontSize: number
  fontFamily: string
}

/** 行数の計測に使うノード（Konva.Text のうち使う部分） */
export interface TextMeasureNode {
  textArr: ReadonlyArray<unknown>
  destroy: () => void
}

/**
 * 描画と同じ折り返しで、全文が何行になるかを数える。
 * Konva のノードは破棄するまで内部の一覧に残るため、計測のたびに必ず破棄する
 */
export function countTextLines(
  createNode: (config: TextMeasureConfig & { fontStyle: 'bold'; wrap: 'char' }) => TextMeasureNode,
  config: TextMeasureConfig
): number {
  const node = createNode({ ...config, fontStyle: 'bold', wrap: 'char' })
  try {
    return node.textArr.length
  } finally {
    node.destroy()
  }
}
