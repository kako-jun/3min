import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { useCalendarStore } from './store'
import type { DayEntry } from './types'

const view = () => useCalendarStore.getState().view
const initialState = useCalendarStore.getState()

beforeEach(() => {
  useCalendarStore.setState({ view: { year: 2025, month: 5 }, selectedDate: null, entries: [] })
})

afterEach(() => {
  vi.useRealTimers()
  useCalendarStore.setState(initialState, true)
})

// month はすべて 0 始まり（4 = 5月）
describe('表示月の移動', () => {
  it('setView は下限より前を 2019年5月に丸める', () => {
    useCalendarStore.getState().setView(2018, 11)
    expect(view()).toEqual({ year: 2019, month: 4 })
  })

  it('setView は離れた月へ直接移動できる', () => {
    useCalendarStore.getState().setView(2040, 1)
    expect(view()).toEqual({ year: 2040, month: 1 })
  })

  it('goToPrevMonth は下限で止まる', () => {
    useCalendarStore.setState({ view: { year: 2019, month: 4 } })
    useCalendarStore.getState().goToPrevMonth()
    expect(view()).toEqual({ year: 2019, month: 4 })
  })

  it('goToPrevMonth は1月から前年12月へ移る', () => {
    useCalendarStore.setState({ view: { year: 2026, month: 0 } })
    useCalendarStore.getState().goToPrevMonth()
    expect(view()).toEqual({ year: 2025, month: 11 })
  })

  it('goToNextMonth は12月から翌年1月へ移る', () => {
    useCalendarStore.setState({ view: { year: 2025, month: 11 } })
    useCalendarStore.getState().goToNextMonth()
    expect(view()).toEqual({ year: 2026, month: 0 })
  })

  it('goToToday は端末の時計が下限より前なら丸める', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2019, 3, 15))
    useCalendarStore.getState().goToToday()
    expect(view()).toEqual({ year: 2019, month: 4 })
  })

  it('初期表示月も下限より前にならない', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2019, 3, 15))
    vi.resetModules()
    const fresh = await import('./store')
    expect(fresh.useCalendarStore).not.toBe(useCalendarStore)
    expect(fresh.useCalendarStore.getState().view).toEqual({ year: 2019, month: 4 })
  })

  it('月を移動しても selectedDate と entries は変わらない', () => {
    const entries: DayEntry[] = [{ date: '2025-06-10', text: 'x' }]
    useCalendarStore.setState({ selectedDate: '2025-06-10', entries })

    const { setView, goToPrevMonth, goToNextMonth, goToToday } = useCalendarStore.getState()
    setView(2030, 0)
    goToPrevMonth()
    goToNextMonth()
    goToToday()

    expect(useCalendarStore.getState().selectedDate).toBe('2025-06-10')
    expect(useCalendarStore.getState().entries).toBe(entries)
    expect(entries).toEqual([{ date: '2025-06-10', text: 'x' }])
  })
})
