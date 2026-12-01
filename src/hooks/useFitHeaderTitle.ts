import { useLayoutEffect, type RefObject } from 'react'
import { fitTitleFontSize } from '../lib/titleFit'
import { useFontLoadCount } from './useFontLoadCount'

/** ヘッダー1行を構成する要素 */
export interface HeaderRowRefs {
  row: RefObject<HTMLElement>
  appHeader: RefObject<HTMLElement>
  appName: RefObject<HTMLElement>
  monthSelector: RefObject<HTMLDivElement>
  title: RefObject<HTMLHeadingElement>
  settingsButton: RefObject<HTMLElement>
}

/**
 * ヘッダー1行（アプリ名・月セレクター・歯車）に収まらないときだけ、年月の文字を縮める。
 * 他の要素の大きさは変えない。
 * 行を描くコンポーネントで呼ぶ（子で呼ぶと、後ろの要素の ref がまだ入っていない）。
 */
export function useFitHeaderTitle(refs: HeaderRowRefs, title: string) {
  const fontLoadCount = useFontLoadCount()
  const {
    row: rowRef,
    appHeader: appHeaderRef,
    appName: appNameRef,
    monthSelector: selectorRef,
    title: titleRef,
    settingsButton: settingsButtonRef,
  } = refs

  useLayoutEffect(() => {
    const row = rowRef.current
    const appHeader = appHeaderRef.current
    const appName = appNameRef.current
    const selector = selectorRef.current
    const heading = titleRef.current
    const settingsButton = settingsButtonRef.current
    if (!row || !appHeader || !appName || !selector || !heading || !settingsButton) return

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
  }, [
    rowRef,
    appHeaderRef,
    appNameRef,
    selectorRef,
    titleRef,
    settingsButtonRef,
    title,
    fontLoadCount,
  ])
}
