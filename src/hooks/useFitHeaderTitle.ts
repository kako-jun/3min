import { useLayoutEffect, type RefObject } from 'react'
import { fitTitleFontSize } from '../lib/titleFit'
import { useFontLoadCount } from './useFontLoadCount'

/**
 * ヘッダー1行（アプリ名・月セレクター・歯車）に収まらないときだけ、年月の文字を縮める。
 * 他の要素の大きさは変えない。
 *
 * @param selectorRef 月セレクターの外枠。親がヘッダーの行で、直前がアプリ名、直後が歯車
 */
export function useFitHeaderTitle(
  selectorRef: RefObject<HTMLElement>,
  titleRef: RefObject<HTMLElement>,
  title: string
) {
  const fontLoadCount = useFontLoadCount()

  useLayoutEffect(() => {
    const selector = selectorRef.current
    const heading = titleRef.current
    const row = selector?.parentElement
    const appHeader = selector?.previousElementSibling
    const appName = appHeader?.querySelector('button')
    const settingsButton = selector?.nextElementSibling
    if (!selector || !heading || !row || !appHeader || !appName || !settingsButton) return

    const fit = () => {
      // 元の大きさに戻してから測る（広くなれば元のサイズに戻る）
      heading.style.fontSize = ''
      const widthOf = (element: Element) => element.getBoundingClientRect().width
      const style = getComputedStyle(row)
      const rowWidth = widthOf(row) - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
      // アプリ名の側はキャッチコピーが折り返せるので、ロゴとアプリ名の幅だけを確保する
      const appNameWidth =
        appName.getBoundingClientRect().right - appHeader.getBoundingClientRect().left
      const titleWidth = widthOf(heading)
      const reservedWidth = appNameWidth + widthOf(selector) - titleWidth + widthOf(settingsButton)
      const fontSize = fitTitleFontSize(
        parseFloat(getComputedStyle(heading).fontSize),
        titleWidth,
        rowWidth - reservedWidth
      )
      if (fontSize !== null) heading.style.fontSize = `${fontSize}px`
    }

    fit()
    // 画面幅の変化と、言語の切り替えなどによるアプリ名の幅の変化で測り直す
    const observer = new ResizeObserver(fit)
    observer.observe(row)
    observer.observe(appName)
    window.addEventListener('resize', fit)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', fit)
    }
  }, [selectorRef, titleRef, title, fontLoadCount])
}
