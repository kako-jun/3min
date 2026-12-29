import { addDays, format, parseISO } from 'date-fns'

/**
 * カレンダーグリッドのキーボード操作に関する純粋ロジック。
 * Canvas 描画や React の状態管理から切り離し、単体テストできるようにする。
 */

/** 矢印キーごとの日付の増減（日数）。左右は前後の日、上下は前後の週。 */
const ARROW_KEY_DELTAS: Record<string, number> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -7,
  ArrowDown: 7,
}

/** そのキーが矢印キーによる日付移動かどうか */
export function isArrowKey(key: string): boolean {
  // `in` だと継承プロパティ（'constructor' 等）も一致してしまうため、自前プロパティのみを見る
  // （Object.hasOwn と同等。tsconfig の lib が ES2022 未満のため hasOwnProperty 経由にする）
  return Object.prototype.hasOwnProperty.call(ARROW_KEY_DELTAS, key)
}

/** そのキーが日付の確定（選択）キーかどうか */
export function isSelectionKey(key: string): boolean {
  return key === 'Enter' || key === ' '
}

/**
 * 矢印キーでフォーカス日を移動した先の日付（YYYY-MM-DD）を返す。
 * 矢印キーでなければ null。月の境界もそのまま跨ぐ（表示グリッド内に
 * 収まるかどうかは呼び出し側が判定する）。
 */
export function moveFocusedDate(dateString: string, key: string): string | null {
  // 継承プロパティ（'constructor' 等）は矢印キーではないので null を返す
  if (!Object.prototype.hasOwnProperty.call(ARROW_KEY_DELTAS, key)) return null
  const delta = ARROW_KEY_DELTAS[key]
  if (delta === undefined) return null
  return format(addDays(parseISO(dateString), delta), 'yyyy-MM-dd')
}

/** グリッドの1セル分の最小情報 */
export interface FocusableDay {
  dateString: string
  isCurrentMonth: boolean
  isToday: boolean
}

/**
 * フォーカス日の初期値を決める。優先順位は
 * 選択中の日付 → 今日 → 表示月の初日（いずれもグリッドに含まれる場合のみ）。
 * どれも無ければ null。
 */
export function initialFocusedDate(
  days: FocusableDay[],
  selectedDate: string | null
): string | null {
  if (selectedDate && days.some((d) => d.dateString === selectedDate)) {
    return selectedDate
  }
  const today = days.find((d) => d.isToday)
  if (today) return today.dateString
  const firstOfMonth = days.find((d) => d.isCurrentMonth)
  return firstOfMonth ? firstOfMonth.dateString : null
}

/**
 * フォーカス日をグリッドの範囲内に収める。
 * グリッド（前月・翌月の食み出しセルを含む）に含まれていればそのまま、
 * 含まれていなければ null を返す（呼び出し側は移動しない／初期値を使う）。
 * 表示月そのものを切り替えることはしない。
 */
export function focusWithinGrid(days: FocusableDay[], dateString: string | null): string | null {
  if (!dateString) return null
  return days.some((d) => d.dateString === dateString) ? dateString : null
}
