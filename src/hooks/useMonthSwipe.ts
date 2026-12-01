import { useEffect, useRef, type RefObject } from 'react'
import { endGesture, moveGesture, startGesture, type Gesture } from '../lib/swipe'

/**
 * 要素上の左右スワイプを検出する（タッチ操作のみ）。
 * 戻り値の ref は「直近のタッチ操作はタップではない」ときに true。
 * Konva は指が動いても tap を発火するため、tap ハンドラ側でこれを確認する。
 */
export function useMonthSwipe(
  targetRef: RefObject<HTMLElement>,
  onSwipe: (direction: 'prev' | 'next') => void
) {
  const suppressTapRef = useRef(false)
  const onSwipeRef = useRef(onSwipe)
  onSwipeRef.current = onSwipe

  useEffect(() => {
    const target = targetRef.current
    if (!target) return
    let gesture: Gesture | null = null

    const handleStart = (e: TouchEvent) => {
      const touch = e.touches[0]
      if (!touch) return
      if (e.touches.length === 1) {
        gesture = startGesture(touch.clientX, touch.clientY, 1)
        suppressTapRef.current = false
      } else {
        gesture = gesture && moveGesture(gesture, touch.clientX, touch.clientY, e.touches.length)
        suppressTapRef.current = true
      }
    }

    const handleMove = (e: TouchEvent) => {
      const touch = e.touches[0]
      if (!gesture || !touch) return
      gesture = moveGesture(gesture, touch.clientX, touch.clientY, e.touches.length)
      if (gesture.moved || gesture.cancelled) suppressTapRef.current = true
    }

    const handleEnd = (e: TouchEvent) => {
      const touch = e.changedTouches[0]
      if (!gesture || !touch) return
      // 複数指のときは、全ての指が離れるまで無効のままにする
      if (e.touches.length > 0) return
      const result = endGesture(gesture, touch.clientX, touch.clientY)
      gesture = null
      suppressTapRef.current = result !== 'tap'
      // ピンチで拡大中の横移動は表示位置の移動の意図とみなし、月は変えない
      const zoomed = (window.visualViewport?.scale ?? 1) > 1.01
      if ((result === 'prev' || result === 'next') && !zoomed) onSwipeRef.current(result)
    }

    const handleCancel = () => {
      gesture = null
      suppressTapRef.current = true
    }

    // Konva（子要素）の tap 判定より先に走るよう capture で受ける
    const options = { capture: true, passive: true }
    target.addEventListener('touchstart', handleStart, options)
    target.addEventListener('touchmove', handleMove, options)
    target.addEventListener('touchend', handleEnd, options)
    target.addEventListener('touchcancel', handleCancel, options)
    return () => {
      target.removeEventListener('touchstart', handleStart, options)
      target.removeEventListener('touchmove', handleMove, options)
      target.removeEventListener('touchend', handleEnd, options)
      target.removeEventListener('touchcancel', handleCancel, options)
    }
  }, [targetRef])

  return suppressTapRef
}
