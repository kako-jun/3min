/** 文字幅は文字サイズに厳密には比例しないため、縮めるときに残す余裕（px） */
const ROUNDING_MARGIN = 0.5
/** 縮める下限（px）。ブラウザの文字サイズを大きくしても読める大きさを保ち、足りない分の重なりは許す */
const MIN_TITLE_FONT_SIZE = 12

/**
 * 年月タイトルが元の大きさでは収まらないときの文字サイズを返す。収まるなら null（元のまま）。
 * 必要な分だけ縮める（0.1px 刻みで切り下げ）が、下限より小さくはしない。
 * 元が下限以下なら縮めない（拡大もしない）。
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
  if (titleWidth <= availableWidth || baseFontSize <= MIN_TITLE_FONT_SIZE) return null
  const scaled = (baseFontSize * (availableWidth - ROUNDING_MARGIN)) / titleWidth
  return Math.max(MIN_TITLE_FONT_SIZE, Math.floor(scaled * 10) / 10)
}
