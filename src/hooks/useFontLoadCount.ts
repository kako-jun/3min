import { useEffect, useState } from 'react'

/**
 * Web フォントの読み込みが終わるたびに増える値。
 * Canvas の文字は読み込み前の代替フォントで測られるため、測り直しのきっかけに使う
 */
export function useFontLoadCount(): number {
  const [count, setCount] = useState(0)

  useEffect(() => {
    const fonts = document.fonts
    if (!fonts) return
    const bump = () => setCount((c) => c + 1)
    // 購読する前に読み込みが終わった場合の分
    fonts.ready.then(bump)
    fonts.addEventListener('loadingdone', bump)
    return () => fonts.removeEventListener('loadingdone', bump)
  }, [])

  return count
}
