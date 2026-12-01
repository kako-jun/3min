/** Konva の tap イベントのうち、ここで使う部分 */
interface TapEvent {
  evt: { cancelable: boolean; preventDefault: () => void }
}

/**
 * カレンダー上のタップ・クリックを受ける透明な領域の共通設定。
 * @param suppressTapRef 直近のタッチ操作がタップでないとき true（スワイプや縦スクロール）
 */
export function createHitAreaProps(onPress: () => void, suppressTapRef: { current: boolean }) {
  return {
    fill: 'transparent',
    // Konva の既定（true）は touchstart を打ち消し、カレンダー上からの縦スクロールを止める
    preventDefault: false,
    onClick: () => onPress(),
    onTap: ({ evt }: TapEvent) => {
      // 後続の擬似 click を止める（二重実行や、開いた直後のポップアップの誤タップを防ぐ）
      if (evt.cancelable) evt.preventDefault()
      if (!suppressTapRef.current) onPress()
    },
  }
}
