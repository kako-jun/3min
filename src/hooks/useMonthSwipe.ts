import { useEffect, useRef, type RefObject } from 'react'
import {
  cancelGesture,
  endGesture,
  followOffset,
  isHorizontalIntent,
  moveGesture,
  slideOutOffset,
  SLIDE_DURATION_MS,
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
    // 横方向と確定して追従中か
    let following = false
    let animating = false
    let timer: ReturnType<typeof setTimeout> | undefined
    // スライドイン開始を遅らせる rAF（新しい月の描画後に動かす）
    let rafIds: number[] = []
    const cancelRafs = () => {
      rafIds.forEach((id) => cancelAnimationFrame(id))
      rafIds = []
    }
    // 戻しアニメ終了後に inline の transform/transition を空にするタイマー（常に1本だけ）
    let resetTimer: ReturnType<typeof setTimeout> | undefined
    const clearResetTimer = () => {
      if (resetTimer !== undefined) clearTimeout(resetTimer)
      resetTimer = undefined
    }

    // style を持たない環境（テスト用スタブ等）では見た目の動きを付けず、月だけ切り替える
    const canAnimate = !!target.style
    const reduceMotion = () =>
      !canAnimate || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const setX = (x: number, transition: string) => {
      if (!canAnimate) return
      target.style.transition = transition
      target.style.transform = x === 0 && !transition ? '' : `translateX(${x}px)`
    }
    const slideEase = `transform ${SLIDE_DURATION_MS}ms ease-out`
    const reset = (animate: boolean) => {
      following = false
      clearResetTimer()
      if (!animate || reduceMotion()) {
        setX(0, '')
        return
      }
      setX(0, slideEase)
      resetTimer = setTimeout(() => {
        resetTimer = undefined
        setX(0, '')
      }, SLIDE_DURATION_MS)
    }

    const split = (touches: TouchList) =>
      splitTouches(touches, (node) => target.contains(node as Node))

    // 外の指が動いていたら、この操作を無効にする
    const checkOutside = (outside: Touch[]) => {
      const tracked = trackOutsideFingers(outsideOrigins, outside)
      outsideOrigins = tracked.origins
      if (gesture && tracked.moved) {
        gesture = cancelGesture(gesture)
        suppressTapRef.current = true
        reset(true)
      }
    }

    const handleStart = (e: TouchEvent) => {
      const { inside, outside } = split(e.touches)
      const touch = inside[0]
      if (!touch) return
      if (animating) {
        // スライド中の操作は無視する。suppressTapRef は意図して更新しない
        // （直前のスワイプが立てた true のまま、このタッチ由来の tap も抑止される）
        gesture = null
        return
      }
      if (inside.length === 1) {
        if (resetTimer !== undefined) {
          clearResetTimer()
          setX(0, '')
        }
        gesture = startGesture(touch.clientX, touch.clientY, 1)
        outsideOrigins = new Map()
        suppressTapRef.current = false
      } else {
        gesture = gesture && moveGesture(gesture, touch.clientX, touch.clientY, inside.length)
        suppressTapRef.current = true
        if (following) reset(true)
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
      if (!gesture) return
      if (gesture.cancelled) {
        if (following) reset(true)
        return
      }
      const dx = touch.clientX - gesture.startX
      const dy = touch.clientY - gesture.startY
      if (!following && isHorizontalIntent(dx, dy)) following = true
      if (following) setX(followOffset(dx, target.clientWidth), 'none')
    }

    const handleEnd = (e: TouchEvent) => {
      const touch = split(e.changedTouches).inside[0]
      if (!gesture || !touch) return
      const { inside, outside } = split(e.touches)
      checkOutside(outside)
      // 対象内が複数指のときは、全ての指が離れるまで無効のままにする
      if (inside.length > 0) return
      const wasFollowing = following
      const result = endGesture(gesture, touch.clientX, touch.clientY)
      gesture = null
      suppressTapRef.current = result !== 'tap'
      // ピンチで拡大中の横移動は表示位置の移動の意図とみなし、月は変えない
      const zoomed = (window.visualViewport?.scale ?? 1) > 1.01
      if ((result === 'prev' || result === 'next') && !zoomed) {
        const direction = result
        if (reduceMotion()) {
          reset(false)
          onSwipeRef.current(direction)
          return
        }
        // 現在の月が滑り出る → 月を更新 → 反対側から滑り込む
        const width = target.clientWidth
        animating = true
        following = false
        setX(slideOutOffset(direction, width), slideEase)
        timer = setTimeout(() => {
          onSwipeRef.current(direction)
          setX(-slideOutOffset(direction, width), 'none')
          // 新しい月が描画（Konva の再描画）されるまで画面外で待ち、2フレーム後にスライドインさせる。
          // 即座に動かすと旧月が1フレーム映るため
          rafIds = [
            requestAnimationFrame(() => {
              rafIds = [
                requestAnimationFrame(() => {
                  rafIds = []
                  setX(0, slideEase)
                  timer = setTimeout(() => {
                    animating = false
                    setX(0, '')
                  }, SLIDE_DURATION_MS)
                }),
              ]
            }),
          ]
        }, SLIDE_DURATION_MS)
      } else if (wasFollowing) {
        reset(true)
      }
    }

    const handleCancel = () => {
      gesture = null
      suppressTapRef.current = true
      if (following) reset(true)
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
      if (timer !== undefined) clearTimeout(timer)
      cancelRafs()
      clearResetTimer()
      if (canAnimate) {
        target.style.transition = ''
        target.style.transform = ''
      }
    }
  }, [targetRef])

  return suppressTapRef
}
