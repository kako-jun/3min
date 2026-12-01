/** これを超えて指が動いたらタップとみなさない（CSSピクセル） */
export const TAP_SLOP = 10
/** 月移動のスワイプに必要な横移動量（CSSピクセル） */
export const SWIPE_MIN_DISTANCE = 50
/** 横移動量が縦移動量の何倍を超えればスワイプとみなすか */
export const SWIPE_AXIS_RATIO = 1.5

/** 1本指の操作1回分 */
export interface Gesture {
  startX: number
  startY: number
  /** 一度でも TAP_SLOP を超えて動いたか */
  moved: boolean
  /** 複数指が触れた・中断されたなどで無効になったか */
  cancelled: boolean
}

export type GestureResult = 'tap' | 'prev' | 'next' | 'none'

export function startGesture(x: number, y: number, touchCount: number): Gesture {
  return { startX: x, startY: y, moved: false, cancelled: touchCount > 1 }
}

export function moveGesture(gesture: Gesture, x: number, y: number, touchCount: number): Gesture {
  return {
    ...gesture,
    moved: gesture.moved || Math.hypot(x - gesture.startX, y - gesture.startY) > TAP_SLOP,
    cancelled: gesture.cancelled || touchCount > 1,
  }
}

/**
 * 指を離した位置から操作を判定する。
 * 左へ払うと翌月（next）、右へ払うと前月（prev）。
 */
export function endGesture(gesture: Gesture, x: number, y: number): GestureResult {
  if (gesture.cancelled) return 'none'
  const { moved } = moveGesture(gesture, x, y, 1)
  if (!moved) return 'tap'
  const dx = x - gesture.startX
  const dy = y - gesture.startY
  if (Math.abs(dx) < SWIPE_MIN_DISTANCE) return 'none'
  if (Math.abs(dx) <= Math.abs(dy) * SWIPE_AXIS_RATIO) return 'none'
  return dx < 0 ? 'next' : 'prev'
}
