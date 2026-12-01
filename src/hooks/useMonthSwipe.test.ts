import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import type { RefObject } from 'react'
import { useMonthSwipe } from './useMonthSwipe'

// node 環境でフックを直接呼ぶための最小スタブ。effect は即時実行して cleanup を控える
const react = vi.hoisted(() => ({ cleanup: undefined as (() => void) | undefined }))
vi.mock('react', () => ({
  useRef: <T>(initial: T) => ({ current: initial }),
  useEffect: (effect: () => (() => void) | undefined) => {
    react.cleanup = effect()
  },
}))

type TouchType = 'touchstart' | 'touchmove' | 'touchend' | 'touchcancel'
type Point = [number, number]

/** 対象内で触れた指と、対象外で触れた指の target */
const INSIDE = { name: 'inside' }
const OUTSIDE = { name: 'outside' }

interface FakeTouch {
  identifier: number
  clientX: number
  clientY: number
  target: object
}

const toTouches = (points: Point[]): FakeTouch[] =>
  points.map(([clientX, clientY], identifier) => ({
    identifier,
    clientX,
    clientY,
    target: INSIDE,
  }))

const outsideTouch = (identifier: number, clientX: number, clientY: number): FakeTouch => ({
  identifier,
  clientX,
  clientY,
  target: OUTSIDE,
})

function setup() {
  const listeners = new Map<string, (e: unknown) => void>()
  const target = {
    addEventListener: vi.fn((type: string, listener: (e: unknown) => void) => {
      listeners.set(type, listener)
    }),
    removeEventListener: vi.fn(),
    contains: (node: unknown) => node === INSIDE,
  }
  const onSwipe = vi.fn()
  const suppressTap = useMonthSwipe(
    { current: target } as unknown as RefObject<HTMLElement>,
    onSwipe
  )
  const emit = (type: TouchType, touches: FakeTouch[], changedTouches: FakeTouch[] = []) => {
    const listener = listeners.get(type)
    if (!listener) throw new Error(`${type} is not registered`)
    listener({ touches, changedTouches })
  }
  /** 対象内の指だけのイベント */
  const fire = (type: TouchType, touches: Point[], changed: Point[] = []) =>
    emit(type, toTouches(touches), toTouches(changed))
  /** 1本指で from から to へ動かして離す */
  const drag = (from: Point, to: Point) => {
    fire('touchstart', [from], [from])
    fire('touchmove', [to], [to])
    fire('touchend', [], [to])
  }
  return { target, onSwipe, suppressTap, emit, fire, drag }
}

beforeEach(() => {
  react.cleanup = undefined
  vi.stubGlobal('window', { visualViewport: { scale: 1 } })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('useMonthSwipe: 1本指', () => {
  it('左へ払うと next を1回呼ぶ', () => {
    const { drag, onSwipe } = setup()
    drag([200, 100], [100, 100])
    expect(onSwipe.mock.calls).toEqual([['next']])
  })

  it('右へ払うと prev を1回呼ぶ', () => {
    const { drag, onSwipe } = setup()
    drag([100, 100], [200, 100])
    expect(onSwipe.mock.calls).toEqual([['prev']])
  })

  it('タップは月を変えず、タップを抑止しない', () => {
    const { fire, onSwipe, suppressTap } = setup()
    fire('touchstart', [[100, 100]])
    fire('touchend', [], [[100, 100]])
    expect(onSwipe).not.toHaveBeenCalled()
    expect(suppressTap.current).toBe(false)
  })

  it('遊びを超えて動いた時点で、指を離す前からタップを抑止する', () => {
    const { fire, suppressTap } = setup()
    fire('touchstart', [[100, 100]])
    fire('touchmove', [[111, 100]])
    expect(suppressTap.current).toBe(true)
  })

  it('縦移動は月を変えず、タップを抑止する', () => {
    const { drag, onSwipe, suppressTap } = setup()
    drag([100, 100], [100, 300])
    expect(onSwipe).not.toHaveBeenCalled()
    expect(suppressTap.current).toBe(true)
  })

  it('次の1本指の操作を始めるとタップの抑止を解除する', () => {
    const { drag, fire, suppressTap } = setup()
    drag([200, 100], [100, 100])
    expect(suppressTap.current).toBe(true)
    fire('touchstart', [[100, 100]])
    expect(suppressTap.current).toBe(false)
  })
})

describe('useMonthSwipe: 複数指', () => {
  it('2本目が触れた時点でタップを抑止する', () => {
    const { fire, suppressTap } = setup()
    fire('touchstart', [[200, 100]])
    fire('touchstart', [
      [200, 100],
      [250, 100],
    ])
    expect(suppressTap.current).toBe(true)
  })

  it('指が残っている間は何もしない', () => {
    const { fire, onSwipe, suppressTap } = setup()
    fire('touchstart', [[200, 100]])
    fire('touchend', [[250, 100]], [[100, 100]])
    expect(onSwipe).not.toHaveBeenCalled()
    expect(suppressTap.current).toBe(false)
  })

  it('全部の指を離しても月を変えない', () => {
    const { fire, onSwipe, suppressTap } = setup()
    fire('touchstart', [[200, 100]])
    fire('touchstart', [
      [200, 100],
      [250, 100],
    ])
    fire('touchend', [[200, 100]], [[250, 100]])
    fire('touchmove', [[100, 100]])
    fire('touchend', [], [[100, 100]])
    expect(onSwipe).not.toHaveBeenCalled()
    expect(suppressTap.current).toBe(true)
  })

  it('最初から2本で触れた操作は月を変えず、タップを抑止する', () => {
    const { fire, onSwipe, suppressTap } = setup()
    fire('touchstart', [
      [200, 100],
      [250, 100],
    ])
    fire('touchmove', [
      [100, 100],
      [150, 100],
    ])
    fire(
      'touchend',
      [],
      [
        [100, 100],
        [150, 100],
      ]
    )
    expect(onSwipe).not.toHaveBeenCalled()
    expect(suppressTap.current).toBe(true)
  })
})

describe('useMonthSwipe: 対象の外にある指', () => {
  // 外の指を touches の先頭に置く（先に触れた指が先に並ぶ）
  const rest = outsideTouch(9, 20, 700)
  const finger = (x: number, y: number): FakeTouch => ({
    identifier: 1,
    clientX: x,
    clientY: y,
    target: INSIDE,
  })

  it('外に指を置いたままでも、対象内のタップは抑止しない', () => {
    const { emit, onSwipe, suppressTap } = setup()
    emit('touchstart', [rest, finger(100, 100)], [finger(100, 100)])
    emit('touchend', [rest], [finger(100, 100)])
    expect(suppressTap.current).toBe(false)
    expect(onSwipe).not.toHaveBeenCalled()
  })

  it('外に指を置いたままでも、対象内のスワイプで月を変える', () => {
    const { emit, onSwipe } = setup()
    emit('touchstart', [rest, finger(200, 100)], [finger(200, 100)])
    emit('touchmove', [rest, finger(100, 100)], [finger(100, 100)])
    emit('touchend', [rest], [finger(100, 100)])
    expect(onSwipe.mock.calls).toEqual([['next']])
  })

  it('置いた指の遊び以内の揺れは無視する', () => {
    const { emit, onSwipe } = setup()
    emit('touchstart', [rest, finger(200, 100)], [finger(200, 100)])
    emit('touchmove', [outsideTouch(9, 26, 708), finger(100, 100)])
    emit('touchend', [outsideTouch(9, 26, 708)], [finger(100, 100)])
    expect(onSwipe).toHaveBeenCalledTimes(1)
  })

  it.each([
    [10, 1, '無効にしない'],
    [11, 0, '無効にする'],
  ])('外の指が %ipx 動くと onSwipe は %i 回（操作を%s）', (distance, calls) => {
    const { emit, onSwipe } = setup()
    const moved = outsideTouch(9, 20 + distance, 700)
    emit('touchstart', [rest, finger(200, 100)], [finger(200, 100)])
    emit('touchmove', [moved, finger(100, 100)], [finger(100, 100)])
    emit('touchend', [moved], [finger(100, 100)])
    expect(onSwipe).toHaveBeenCalledTimes(calls)
  })

  it('外の指の移動が指を離した時点で初めて分かる場合も、月を変えない', () => {
    const { emit, onSwipe, suppressTap } = setup()
    emit('touchstart', [rest, finger(200, 100)], [finger(200, 100)])
    emit('touchmove', [rest, finger(100, 100)], [finger(100, 100)])
    emit('touchend', [outsideTouch(9, 31, 700)], [finger(100, 100)])
    expect(onSwipe).not.toHaveBeenCalled()
    expect(suppressTap.current).toBe(true)
  })

  it('内外にまたがるピンチ（外の指も動く）では月を変えず、タップを抑止する', () => {
    const { emit, onSwipe, suppressTap } = setup()
    emit('touchstart', [finger(100, 100)], [finger(100, 100)])
    emit('touchmove', [finger(130, 100), outsideTouch(9, 300, 700)])
    emit('touchmove', [finger(180, 100), outsideTouch(9, 250, 700)])
    // 外の指を先に離しても無効のまま
    emit('touchend', [], [finger(200, 100)])
    expect(onSwipe).not.toHaveBeenCalled()
    expect(suppressTap.current).toBe(true)
  })

  it('次の操作には、前の操作の外の指の位置を持ち越さない', () => {
    const { emit, onSwipe } = setup()
    emit('touchstart', [rest, finger(200, 100)])
    emit('touchend', [rest], [finger(200, 100)])
    const moved = outsideTouch(9, 200, 500)
    emit('touchstart', [moved, finger(200, 100)])
    emit('touchmove', [moved, finger(100, 100)])
    emit('touchend', [moved], [finger(100, 100)])
    expect(onSwipe.mock.calls).toEqual([['next']])
  })
})

describe('useMonthSwipe: 中断と不完全なイベント', () => {
  it('touchcancel 後の touchend は無視し、タップを抑止したままにする', () => {
    const { fire, onSwipe, suppressTap } = setup()
    fire('touchstart', [[200, 100]])
    fire('touchcancel', [], [[200, 100]])
    fire('touchend', [], [[100, 100]])
    expect(onSwipe).not.toHaveBeenCalled()
    expect(suppressTap.current).toBe(true)
  })

  it('touchstart のない touchend は無視する', () => {
    const { fire, onSwipe, suppressTap } = setup()
    fire('touchend', [], [[100, 100]])
    expect(onSwipe).not.toHaveBeenCalled()
    expect(suppressTap.current).toBe(false)
  })

  it.each(['touchstart', 'touchmove'] as const)('%s の touches が空でも例外を出さない', (type) => {
    const { fire } = setup()
    expect(() => fire(type, [])).not.toThrow()
  })

  it('touchend の changedTouches が空でも例外を出さない', () => {
    const { fire, onSwipe } = setup()
    fire('touchstart', [[200, 100]])
    expect(() => fire('touchend', [], [])).not.toThrow()
    expect(onSwipe).not.toHaveBeenCalled()
  })
})

describe('useMonthSwipe: ピンチ拡大', () => {
  it.each([
    [1.0, 1],
    [1.01, 1],
    [1.0101, 0],
  ])('visualViewport.scale=%d のとき onSwipe は %d 回', (scale, calls) => {
    vi.stubGlobal('window', { visualViewport: { scale } })
    const { drag, onSwipe } = setup()
    drag([200, 100], [100, 100])
    expect(onSwipe).toHaveBeenCalledTimes(calls)
  })

  it('visualViewport がない環境でも月を変えられる', () => {
    vi.stubGlobal('window', {})
    const { drag, onSwipe } = setup()
    drag([200, 100], [100, 100])
    expect(onSwipe).toHaveBeenCalledTimes(1)
  })

  it('拡大中の横移動でもタップは抑止する', () => {
    vi.stubGlobal('window', { visualViewport: { scale: 2 } })
    const { drag, suppressTap } = setup()
    drag([200, 100], [100, 100])
    expect(suppressTap.current).toBe(true)
  })
})

describe('useMonthSwipe: リスナーの登録と解除', () => {
  const TYPES = ['touchstart', 'touchmove', 'touchend', 'touchcancel']

  it('4つのリスナーを capture + passive で登録する', () => {
    const { target } = setup()
    expect(target.addEventListener.mock.calls).toEqual(
      TYPES.map((type) => [type, expect.any(Function), { capture: true, passive: true }])
    )
  })

  it('cleanup で登録時と同じ関数と指定を使って解除する', () => {
    const { target } = setup()
    react.cleanup?.()
    const added: unknown[][] = target.addEventListener.mock.calls
    const removed: unknown[][] = target.removeEventListener.mock.calls
    expect(removed).toHaveLength(TYPES.length)
    removed.forEach((call, i) => {
      expect(call[0]).toBe(added[i]?.[0])
      expect(call[1]).toBe(added[i]?.[1])
      expect(call[2]).toEqual({ capture: true, passive: true })
    })
  })

  it('対象要素がなければ何も登録せず、例外も出さない', () => {
    expect(() => useMonthSwipe({ current: null }, vi.fn())).not.toThrow()
    expect(react.cleanup).toBeUndefined()
  })
})
