/** 文字幅は文字サイズに厳密には比例しないため、縮めるときに残す余裕（px） */
const ROUNDING_MARGIN = 0.5

/**
 * 年月タイトルが元の大きさでは収まらないときの文字サイズを返す。収まるなら null（元のまま）。
 * 必要な分だけ縮める（0.1px 刻みで切り下げ）。
 *
 * @param baseFontSize 元の文字サイズ
 * @param titleWidth 元の文字サイズで描いたタイトルの幅
 * @param availableWidth タイトルに使える幅
 */
export function fitTitleFontSize(
  baseFontSize: number,
  titleWidth: number,
  availableWidth: number
): number | null {
  if (titleWidth <= availableWidth) return null
  const scaled = (baseFontSize * (availableWidth - ROUNDING_MARGIN)) / titleWidth
  return Math.max(0, Math.floor(scaled * 10) / 10)
}
