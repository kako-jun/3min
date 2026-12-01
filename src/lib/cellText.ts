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
