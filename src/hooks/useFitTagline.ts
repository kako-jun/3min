import { useLayoutEffect, type RefObject } from 'react'
import { fitsTaglineOnOneLine, monthSelectorLeftForTitle } from '../lib/taglineFit'
import { useFontLoadCount } from './useFontLoadCount'

export interface TaglineRefs {
  row: RefObject<HTMLElement>
  appName: RefObject<HTMLElement>
  tagline: RefObject<HTMLElement>
  /** コピーの右隣の要素。1 行のコピーはこの手前まで伸ばせる */
  limit: RefObject<HTMLElement>
}

/**
 * 右隣が月セレクターの場合の指定。表示中の位置ではなく、年月が一番広いときの位置を手前の端にする。
 * limit には月セレクターを渡す。
 */
export interface WidestTitle {
  appHeader: RefObject<HTMLElement>
  title: RefObject<HTMLElement>
  settingsButton: RefObject<HTMLElement>
  /** 一番広くなりうる年月の表記の一覧。言語が同じ間は同じ配列を渡す */
  candidates: string[]
}

/**
 * 年月を元の文字サイズで描いたときの幅の最大値。
 * 表示中の要素は書き換えず、見えない要素を足して測り、描画される前に取り除く。
 */
function measureWidestTitle(title: HTMLElement, candidates: string[]): number {
  const box = document.createElement('div')
  box.setAttribute('aria-hidden', 'true')
  box.style.cssText = 'position:absolute;top:0;left:0;visibility:hidden'
  const spans = candidates.map((candidate) => {
    const span = document.createElement('span')
    // 見出しと同じ class で文字の大きさを揃える（縮小の inline style は引き継がない）
    span.className = title.className
    span.style.display = 'table'
    span.textContent = candidate
    return box.appendChild(span)
  })
  title.parentElement?.appendChild(box)
  const width = Math.max(0, ...spans.map((span) => span.getBoundingClientRect().width))
  box.remove()
  return width
}

/**
 * キャッチコピーを、1 行で置ける空きがあれば折り返さない。
 * 行を描くコンポーネントで呼ぶ（子で呼ぶと、後ろの要素の ref がまだ入っていない）。
 * 年月の縮小の結果には依存しない（一番広い年月で判定する）ので、useFitHeaderTitle との呼び出し順は問わない。
 *
 * @param text 表示中のコピー（言語の切り替えで測り直す）
 * @param widestTitle 右隣が月セレクターのときに渡す。行数が表示中の年月で変わらなくなる
 */
export function useFitTagline(refs: TaglineRefs, text: string, widestTitle?: WidestTitle) {
  const fontLoadCount = useFontLoadCount()
  const { row: rowRef, appName: appNameRef, tagline: taglineRef, limit: limitRef } = refs
  const { appHeader: appHeaderRef, title: titleRef, settingsButton: buttonRef } = widestTitle ?? {}
  const candidates = widestTitle?.candidates

  useLayoutEffect(() => {
    const row = rowRef.current
    const appName = appNameRef.current
    const tagline = taglineRef.current
    const limit = limitRef.current
    if (!row || !appName || !tagline || !limit) return

    const limitLeft = () => {
      const appHeader = appHeaderRef?.current
      const title = titleRef?.current
      const settingsButton = buttonRef?.current
      if (!appHeader || !title || !settingsButton || !candidates) {
        return limit.getBoundingClientRect().left
      }
      const widthOf = (element: Element) => element.getBoundingClientRect().width
      const style = getComputedStyle(row)
      return monthSelectorLeftForTitle(
        {
          rowWidth: widthOf(row) - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight),
          appHeaderWidth: widthOf(appHeader),
          appHeaderRight: appHeader.getBoundingClientRect().right,
          monthSelectorWidth: widthOf(limit),
          titleWidth: widthOf(title),
          settingsButtonWidth: widthOf(settingsButton),
        },
        measureWidestTitle(title, candidates)
      )
    }

    const fit = () => {
      tagline.style.whiteSpace = 'nowrap'
      const range = document.createRange()
      range.selectNodeContents(tagline)
      const column = tagline.getBoundingClientRect()
      const fits = fitsTaglineOnOneLine(
        range.getBoundingClientRect().width,
        column.width,
        column.left,
        limitLeft()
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
    // 画面幅の変化と、アプリ名の幅の変化で測り直す
    const observer = new ResizeObserver(scheduleFit)
    observer.observe(row)
    observer.observe(appName)
    window.addEventListener('resize', scheduleFit)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('resize', scheduleFit)
    }
  }, [
    rowRef,
    appNameRef,
    taglineRef,
    limitRef,
    appHeaderRef,
    titleRef,
    buttonRef,
    candidates,
    text,
    fontLoadCount,
  ])
}
