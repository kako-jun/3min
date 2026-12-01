import { useLayoutEffect, type RefObject } from 'react'
import { fitsTaglineOnOneLine } from '../lib/taglineFit'
import { useFontLoadCount } from './useFontLoadCount'

export interface TaglineRefs {
  row: RefObject<HTMLElement>
  appName: RefObject<HTMLElement>
  tagline: RefObject<HTMLElement>
  /** コピーの右隣の要素。1 行のコピーはこの手前まで伸ばせる */
  limit: RefObject<HTMLElement>
}

/**
 * キャッチコピーを、1 行で置ける空きがあれば折り返さない。
 * 行を描くコンポーネントで呼ぶ（子で呼ぶと、後ろの要素の ref がまだ入っていない）。
 * 年月の縮小で右隣の位置が決まるので、useFitHeaderTitle より後に呼ぶ。
 *
 * @param text 表示中のコピー（言語の切り替えで測り直す）
 * @param neighborText 右隣に表示中の文字（年月）。変わると右隣の位置が動くので、
 *   重なりが 1 フレームも描かれないよう同じコミット内で測り直す
 */
export function useFitTagline(refs: TaglineRefs, text: string, neighborText?: string) {
  const fontLoadCount = useFontLoadCount()
  const { row: rowRef, appName: appNameRef, tagline: taglineRef, limit: limitRef } = refs

  useLayoutEffect(() => {
    const row = rowRef.current
    const appName = appNameRef.current
    const tagline = taglineRef.current
    const limit = limitRef.current
    if (!row || !appName || !tagline || !limit) return

    const fit = () => {
      tagline.style.whiteSpace = 'nowrap'
      const range = document.createRange()
      range.selectNodeContents(tagline)
      const column = tagline.getBoundingClientRect()
      const fits = fitsTaglineOnOneLine(
        range.getBoundingClientRect().width,
        column.width,
        column.left,
        limit.getBoundingClientRect().left
      )
      // 置けないときは元の折り返し（列の幅で中央寄せ）に戻す
      if (!fits) tagline.style.whiteSpace = ''
    }

    fit()
    // 折り返しの有無で行の高さが変わるので、監視の通知中には書き換えず次のフレームで測り直す
    //（通知中に書き換えると ResizeObserver のループ警告が出る）
    let frame = 0
    const scheduleFit = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(fit)
    }
    // 画面幅の変化、アプリ名の幅の変化、右隣の幅の変化（年月の切り替えと縮小）で測り直す
    const observer = new ResizeObserver(scheduleFit)
    observer.observe(row)
    observer.observe(appName)
    observer.observe(limit)
    window.addEventListener('resize', scheduleFit)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('resize', scheduleFit)
    }
  }, [rowRef, appNameRef, taglineRef, limitRef, text, neighborText, fontLoadCount])
}
