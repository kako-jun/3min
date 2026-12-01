import { useEffect, useRef, type RefObject } from 'react'
import {
  cancelGesture,
  endGesture,
  moveGesture,
  splitTouches,
  startGesture,
  trackOutsideFingers,
  type FingerOrigins,
  type Gesture,
} from '../lib/swipe'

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
    let outsideOrigins: FingerOrigins = new Map()

    const split = (touches: TouchList) =>
      splitTouches(touches, (node) => target.contains(node as Node))

    // 外の指が動いていたら、この操作を無効にする
    const checkOutside = (outside: Touch[]) => {
      const tracked = trackOutsideFingers(outsideOrigins, outside)
      outsideOrigins = tracked.origins
      if (gesture && tracked.moved) {
        gesture = cancelGesture(gesture)
        suppressTapRef.current = true
      }
    }

    const handleStart = (e: TouchEvent) => {
      const { inside, outside } = split(e.touches)
      const touch = inside[0]
      if (!touch) return
      if (inside.length === 1) {
        gesture = startGesture(touch.clientX, touch.clientY, 1)
        outsideOrigins = new Map()
        suppressTapRef.current = false
      } else {
        gesture = gesture && moveGesture(gesture, touch.clientX, touch.clientY, inside.length)
        suppressTapRef.current = true
      }
      checkOutside(outside)
    }

    const handleMove = (e: TouchEvent) => {
      const { inside, outside } = split(e.touches)
      const touch = inside[0]
      if (!gesture || !touch) return
      gesture = moveGesture(gesture, touch.clientX, touch.clientY, inside.length)
      if (gesture.moved || gesture.cancelled) suppressTapRef.current = true
      checkOutside(outside)
    }

    const handleEnd = (e: TouchEvent) => {
      const touch = split(e.changedTouches).inside[0]
      if (!gesture || !touch) return
      const { inside, outside } = split(e.touches)
      checkOutside(outside)
      // 対象内が複数指のときは、全ての指が離れるまで無効のままにする
      if (inside.length > 0) return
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
