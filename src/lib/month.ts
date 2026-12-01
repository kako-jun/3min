import type { CalendarView } from './types'

/** 表示できる最も古い月: 令和元年5月（2019年5月）。month は 0 始まり */
export const MIN_VIEW: Readonly<CalendarView> = { year: 2019, month: 4 }

/** 指定の年月が下限より前かどうか */
export function isBeforeMinMonth(year: number, month: number): boolean {
  return year < MIN_VIEW.year || (year === MIN_VIEW.year && month < MIN_VIEW.month)
}

/** 下限より前の年月は下限に丸める */
export function clampToMinMonth(year: number, month: number): CalendarView {
  return isBeforeMinMonth(year, month) ? { ...MIN_VIEW } : { year, month }
}

/** delta ヶ月ずらした年月を返す（下限より前には行かない） */
export function shiftMonth(view: CalendarView, delta: number): CalendarView {
  const total = view.year * 12 + view.month + delta
  return clampToMinMonth(Math.floor(total / 12), total % 12)
}
