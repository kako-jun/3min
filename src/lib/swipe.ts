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

/** 操作を無効にする（以後、タップにもスワイプにもならない） */
export function cancelGesture(gesture: Gesture): Gesture {
  return { ...gesture, cancelled: true }
}

/**
 * 画面上の指を、対象の中で触れ始めた指と外の指に分ける。
 * TouchEvent.touches は画面全体の指を含むため、そのまま数えない。
 */
export function splitTouches<T extends { target: unknown }>(
  touches: ArrayLike<T>,
  isInside: (target: T['target']) => boolean
): { inside: T[]; outside: T[] } {
  const inside: T[] = []
  const outside: T[] = []
  for (const touch of Array.from(touches)) {
    ;(isInside(touch.target) ? inside : outside).push(touch)
  }
  return { inside, outside }
}

/** 指の識別子ごとの、最初に確認した位置 */
export type FingerOrigins = ReadonlyMap<number, { x: number; y: number }>

/**
 * 対象の外の指を追う。置いたままの指は無視してよいが、
 * TAP_SLOP を超えて動いた指があれば、内外にまたがるピンチなどの複数指操作とみなす。
 */
export function trackOutsideFingers(
  origins: FingerOrigins,
  outside: ReadonlyArray<{ identifier: number; clientX: number; clientY: number }>
): { origins: FingerOrigins; moved: boolean } {
  const next = new Map(origins)
  let moved = false
  for (const { identifier, clientX, clientY } of outside) {
    const origin = next.get(identifier)
    if (!origin) next.set(identifier, { x: clientX, y: clientY })
    else if (Math.hypot(clientX - origin.x, clientY - origin.y) > TAP_SLOP) moved = true
  }
  return { origins: next, moved }
}

/** スライドのアニメ時間（ミリ秒） */
export const SLIDE_DURATION_MS = 180

/**
 * 横方向の操作と確定したか（追従を始めてよいか）。
 * 縦スクロールとの取り違えを避けるため、TAP_SLOP を超え、かつ横が縦の SWIPE_AXIS_RATIO 倍を超えたときだけ。
 */
export function isHorizontalIntent(dx: number, dy: number): boolean {
  return Math.abs(dx) > TAP_SLOP && Math.abs(dx) > Math.abs(dy) * SWIPE_AXIS_RATIO
}

/** 指の横移動量から、カレンダー部分の表示位置のずれを求める（幅を超えては動かさない） */
export function followOffset(dx: number, width: number): number {
  if (width <= 0) return 0
  return Math.max(-width, Math.min(width, dx))
}

/** 月を切り替えるとき、現在の月が滑り出る先の位置。翌月は左へ、前月は右へ送る */
export function slideOutOffset(direction: 'prev' | 'next', width: number): number {
  return direction === 'next' ? -width : width
}
