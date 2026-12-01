/**
 * 年月選択に並べる12ヶ月の表示名。
 * monthNames を持たない言語は英語の monthNames にフォールバックするため、
 * 年の接尾辞があれば「数字 + 月の接尾辞」にする。
 */
export function getMonthLabels(
  yearSuffix: string,
  monthNames: string[] | string,
  monthSuffix: string
): string[] {
  return Array.from({ length: 12 }, (_, month) => {
    const name = !yearSuffix && Array.isArray(monthNames) ? monthNames[month] : undefined
    return name ?? `${month + 1}${monthSuffix}`
  })
}

/**
 * 操作やフォーカスの先が、年月選択を開いたままにする要素（ポップアップと開閉ボタン）の
 * どれにも含まれないか
 */
export function isOutsideElements<T>(
  target: T,
  elements: ReadonlyArray<{ contains: (target: T) => boolean } | null | undefined>
): boolean {
  return !elements.some((element) => element?.contains(target))
}
