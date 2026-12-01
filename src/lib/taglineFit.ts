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

/**
 * 年月が一番広くなりうる表記の一覧（全部の月 × 同じ数字を 4 つ並べた年）。
 * 数字の幅はフォントで違うので、どの数字が広いかは描いて測る。表示中の年月によらず同じになる。
 *
 * @param format 年（4 桁の文字列）と月（0 始まり）を年月の表記にする
 */
export function widestTitleCandidates(format: (year: string, month: number) => string): string[] {
  return Array.from({ length: 10 }, (_, digit) => String(digit).repeat(4)).flatMap((year) =>
    Array.from({ length: 12 }, (_, month) => format(year, month))
  )
}

/** 年月の表示中に測った、ヘッダー行の各要素の幅と位置 */
export interface HeaderRowMetrics {
  rowWidth: number
  /** アプリ名の側（ロゴとピル） */
  appHeaderWidth: number
  appHeaderRight: number
  monthSelectorWidth: number
  titleWidth: number
  settingsButtonWidth: number
}

/**
 * 年月の幅が titleWidth だった場合の、月セレクターの左端の位置。
 * 行は両端揃え（justify-between）なので、余りの半分がアプリ名の側との間に空く。
 * 余りがなければ（年月を縮めて収める場合を含む）アプリ名の側のすぐ右になる。
 */
export function monthSelectorLeftForTitle(row: HeaderRowMetrics, titleWidth: number): number {
  const selectorWidth = row.monthSelectorWidth - row.titleWidth + titleWidth
  const free = row.rowWidth - row.appHeaderWidth - selectorWidth - row.settingsButtonWidth
  return row.appHeaderRight + Math.max(0, free) / 2
}
