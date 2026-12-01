/**
 * キャッチコピーを 1 行で置けるか。
 * アプリ名ピルの幅に収まるか、右隣の要素の手前までの空きに収まれば置ける。
 * コピーは列の幅を広げないので、他の要素は動かない。
 *
 * @param textWidth 1 行で描いたコピーの幅
 * @param columnWidth コピーを置く列（ピル）の幅
 * @param columnLeft 列の左端の位置。ピルより長い 1 行はここから右へ伸びる
 * @param limitLeft 右隣の要素の左端の位置
 */
export function fitsTaglineOnOneLine(
  textWidth: number,
  columnWidth: number,
  columnLeft: number,
  limitLeft: number
): boolean {
  return textWidth <= Math.max(columnWidth, limitLeft - columnLeft)
}
