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

function setup(extra: object = {}) {
  const listeners = new Map<string, (e: unknown) => void>()
  const target = {
    addEventListener: vi.fn((type: string, listener: (e: unknown) => void) => {
      listeners.set(type, listener)
    }),
    removeEventListener: vi.fn(),
    contains: (node: unknown) => node === INSIDE,
    ...extra,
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

describe('useMonthSwipe: 指への追従とスライド', () => {
  const WIDTH = 300
  const DURATION = 180

  /** style・clientWidth・offsetWidth を持つ対象で組み立てる */
  function setupStyled(matches = false) {
    vi.stubGlobal('window', {
      visualViewport: { scale: 1 },
      matchMedia: vi.fn(() => ({ matches })),
    })
    const style = { transform: '', transition: '' }
    const base = setup({ style, clientWidth: WIDTH, offsetWidth: WIDTH })
    return { ...base, style }
  }

  const FRAME = 16

  beforeEach(() => {
    vi.useFakeTimers()
    // node 環境には rAF が無いので、フェイクタイマー上の 1 フレーム相当で代用する
    vi.stubGlobal('requestAnimationFrame', (cb: () => void) => setTimeout(cb, FRAME))
    vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('横方向と確定する前は transform を付けない（10px以内・縦優先）', () => {
    const { fire, style } = setupStyled()
    fire('touchstart', [[200, 100]], [[200, 100]])
    fire('touchmove', [[190, 100]], [[190, 100]]) // dx=-10 ちょうど
    expect(style.transform).toBe('')
    fire('touchmove', [[170, 150]], [[170, 150]]) // 縦優先
    expect(style.transform).toBe('')
  })

  it('横方向と確定したら指の移動量だけ追従し、transition は none', () => {
    const { fire, style } = setupStyled()
    fire('touchstart', [[200, 100]], [[200, 100]])
    fire('touchmove', [[150, 100]], [[150, 100]])
    expect(style.transform).toBe('translateX(-50px)')
    expect(style.transition).toBe('none')
    fire('touchmove', [[230, 100]], [[230, 100]])
    expect(style.transform).toBe('translateX(30px)')
  })

  it('追従量は幅で止まる', () => {
    const { fire, style } = setupStyled()
    fire('touchstart', [[400, 100]], [[400, 100]])
    fire('touchmove', [[20, 100]], [[20, 100]])
    expect(style.transform).toBe(`translateX(-${WIDTH}px)`)
  })

  it('確定後に縦へ動いても、追従は続ける', () => {
    const { fire, style } = setupStyled()
    fire('touchstart', [[200, 100]], [[200, 100]])
    fire('touchmove', [[150, 100]], [[150, 100]])
    fire('touchmove', [[140, 200]], [[140, 200]])
    expect(style.transform).toBe('translateX(-60px)')
  })

  it('しきい値以上で離すと、滑り出てから SLIDE_DURATION_MS 後に onSwipe を呼ぶ', () => {
    const { drag, onSwipe, style } = setupStyled()
    drag([200, 100], [100, 100])
    expect(onSwipe).not.toHaveBeenCalled()
    expect(style.transform).toBe(`translateX(-${WIDTH}px)`)
    expect(style.transition).toContain(`${DURATION}ms`)
    vi.advanceTimersByTime(DURATION - 1)
    expect(onSwipe).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(onSwipe.mock.calls).toEqual([['next']])
    // 新しい月の描画を待つ間は、反対側の画面外で止めておく（旧月を見せない）
    expect(style.transform).toBe(`translateX(${WIDTH}px)`)
    expect(style.transition).toBe('none')
    vi.advanceTimersByTime(FRAME)
    expect(style.transform).toBe(`translateX(${WIDTH}px)`)
    // 2フレーム後に反対側から滑り込む
    vi.advanceTimersByTime(FRAME)
    expect(style.transform).toBe('translateX(0px)')
    expect(style.transition).toContain(`${DURATION}ms`)
    vi.advanceTimersByTime(DURATION)
    expect(style.transform).toBe('')
    expect(style.transition).toBe('')
    expect(onSwipe).toHaveBeenCalledTimes(1)
  })

  it('右へ払うと prev で、右（正）へ滑り出る', () => {
    const { drag, onSwipe, style } = setupStyled()
    drag([100, 100], [200, 100])
    expect(style.transform).toBe(`translateX(${WIDTH}px)`)
    vi.advanceTimersByTime(DURATION)
    expect(onSwipe.mock.calls).toEqual([['prev']])
  })

  it('しきい値(50px)ちょうど未満で離すと onSwipe は呼ばず、元へ戻る', () => {
    const { drag, onSwipe, style } = setupStyled()
    drag([200, 100], [151, 100])
    expect(style.transform).toBe('translateX(0px)')
    expect(style.transition).toContain(`${DURATION}ms`)
    vi.advanceTimersByTime(DURATION)
    expect(style.transform).toBe('')
    expect(style.transition).toBe('')
    vi.advanceTimersByTime(1000)
    expect(onSwipe).not.toHaveBeenCalled()
  })

  it('50pxちょうどは月を替える', () => {
    const { drag, onSwipe } = setupStyled()
    drag([200, 100], [150, 100])
    vi.advanceTimersByTime(DURATION)
    expect(onSwipe).toHaveBeenCalledTimes(1)
  })

  it('追従中に2本目が触れたら戻し、離しても onSwipe を呼ばない', () => {
    const { fire, onSwipe, style } = setupStyled()
    fire('touchstart', [[200, 100]], [[200, 100]])
    fire('touchmove', [[120, 100]], [[120, 100]])
    fire(
      'touchstart',
      [
        [120, 100],
        [250, 100],
      ],
      [[250, 100]]
    )
    expect(style.transform).toBe('translateX(0px)')
    expect(style.transition).toContain(`${DURATION}ms`)
    fire(
      'touchend',
      [],
      [
        [120, 100],
        [250, 100],
      ]
    )
    vi.advanceTimersByTime(1000)
    expect(onSwipe).not.toHaveBeenCalled()
    expect(style.transform).toBe('')
    expect(style.transition).toBe('')
  })

  it('追従中に外の指が10pxを超えて動いたら戻し、onSwipe を呼ばない', () => {
    const { emit, onSwipe, style } = setupStyled()
    emit('touchstart', [...toTouches([[200, 100]]), outsideTouch(1, 50, 50)])
    emit('touchmove', [...toTouches([[120, 100]]), outsideTouch(1, 50, 50)])
    expect(style.transform).toBe('translateX(-80px)')
    emit('touchmove', [...toTouches([[110, 100]]), outsideTouch(1, 50, 80)])
    expect(style.transform).toBe('translateX(0px)')
    emit('touchend', [], toTouches([[100, 100]]))
    vi.advanceTimersByTime(1000)
    expect(onSwipe).not.toHaveBeenCalled()
    expect(style.transform).toBe('')
    expect(style.transition).toBe('')
  })

  it('追従中に touchcancel が来たら戻し、onSwipe を呼ばない', () => {
    const { fire, emit, onSwipe, style } = setupStyled()
    fire('touchstart', [[200, 100]], [[200, 100]])
    fire('touchmove', [[120, 100]], [[120, 100]])
    emit('touchcancel', [])
    expect(style.transform).toBe('translateX(0px)')
    fire('touchend', [], [[120, 100]])
    vi.advanceTimersByTime(1000)
    expect(onSwipe).not.toHaveBeenCalled()
    expect(style.transform).toBe('')
    expect(style.transition).toBe('')
  })

  it('戻し中に次の touchstart が来ると、タイマーを整理して空にする', () => {
    const { fire, emit, style } = setupStyled()
    fire('touchstart', [[200, 100]], [[200, 100]])
    fire('touchmove', [[120, 100]], [[120, 100]])
    emit('touchcancel', [])
    expect(style.transform).toBe('translateX(0px)')
    fire('touchstart', [[200, 100]], [[200, 100]])
    expect(style.transform).toBe('')
    expect(style.transition).toBe('')
  })

  it('追従していないときの touchcancel では transform を触らない', () => {
    const { fire, emit, style } = setupStyled()
    fire('touchstart', [[200, 100]], [[200, 100]])
    emit('touchcancel', [])
    expect(style.transform).toBe('')
    expect(style.transition).toBe('')
  })

  it('ピンチ拡大中(scale>1.01)は滑り出さず、onSwipe を呼ばずに戻す', () => {
    const { drag, onSwipe, style } = setupStyled()
    vi.stubGlobal('window', {
      visualViewport: { scale: 1.5 },
      matchMedia: vi.fn(() => ({ matches: false })),
    })
    drag([200, 100], [100, 100])
    expect(style.transform).toBe('translateX(0px)')
    vi.advanceTimersByTime(1000)
    expect(onSwipe).not.toHaveBeenCalled()
    expect(style.transform).toBe('')
  })

  it('scale が 1.01 ちょうどなら拡大中とみなさない', () => {
    const { drag, onSwipe } = setupStyled()
    vi.stubGlobal('window', {
      visualViewport: { scale: 1.01 },
      matchMedia: vi.fn(() => ({ matches: false })),
    })
    drag([200, 100], [100, 100])
    vi.advanceTimersByTime(DURATION)
    expect(onSwipe).toHaveBeenCalledTimes(1)
  })

  it('アニメ中の touchstart は無視する（二重に月が替わらない）', () => {
    const { drag, onSwipe, style } = setupStyled()
    drag([200, 100], [100, 100])
    vi.advanceTimersByTime(50)
    drag([200, 100], [100, 100])
    expect(style.transform).toBe(`translateX(-${WIDTH}px)`)
    vi.advanceTimersByTime(DURATION * 3)
    expect(onSwipe).toHaveBeenCalledTimes(1)
    // アニメ終了後は再び受け付ける
    drag([200, 100], [100, 100])
    vi.advanceTimersByTime(DURATION)
    expect(onSwipe).toHaveBeenCalledTimes(2)
  })

  it('滑り込み中（2段目）の touchstart も無視する', () => {
    const { drag, onSwipe } = setupStyled()
    drag([200, 100], [100, 100])
    vi.advanceTimersByTime(DURATION + 10)
    drag([200, 100], [100, 100])
    vi.advanceTimersByTime(DURATION * 3)
    expect(onSwipe).toHaveBeenCalledTimes(1)
  })

  it('prefers-reduced-motion では即時に onSwipe を呼び、transform は残さない', () => {
    const { drag, onSwipe, style } = setupStyled(true)
    drag([200, 100], [100, 100])
    expect(onSwipe.mock.calls).toEqual([['next']])
    expect(style.transform).toBe('')
    expect(style.transition).toBe('')
    expect(vi.getTimerCount()).toBe(0)
  })

  it('prefers-reduced-motion では追従中の戻しも即時（アニメなし）', () => {
    const { drag, onSwipe, style } = setupStyled(true)
    drag([200, 100], [160, 100])
    expect(style.transform).toBe('')
    expect(style.transition).toBe('')
    expect(onSwipe).not.toHaveBeenCalled()
  })

  it('style を持たない対象でも、従来どおり同期で onSwipe を呼ぶ', () => {
    const { drag, onSwipe } = setup()
    drag([200, 100], [100, 100])
    expect(onSwipe.mock.calls).toEqual([['next']])
    expect(vi.getTimerCount()).toBe(0)
  })

  it('アンマウントで transform・transition とタイマーを消し、onSwipe は呼ばない', () => {
    const { drag, onSwipe, style } = setupStyled()
    drag([200, 100], [100, 100])
    expect(style.transform).not.toBe('')
    react.cleanup?.()
    expect(style.transform).toBe('')
    expect(style.transition).toBe('')
    expect(vi.getTimerCount()).toBe(0)
    vi.advanceTimersByTime(1000)
    expect(onSwipe).not.toHaveBeenCalled()
  })

  it('スライドイン待ち（rAF）の間にアンマウントしても、後から transform を触らない', () => {
    const { drag, style } = setupStyled()
    drag([200, 100], [100, 100])
    vi.advanceTimersByTime(DURATION) // 月を更新し、rAF 待ち
    react.cleanup?.()
    expect(style.transform).toBe('')
    expect(vi.getTimerCount()).toBe(0)
    vi.advanceTimersByTime(1000)
    expect(style.transform).toBe('')
    expect(style.transition).toBe('')
  })

  it('追従中のアンマウントでも transform を消す', () => {
    const { fire, style } = setupStyled()
    fire('touchstart', [[200, 100]], [[200, 100]])
    fire('touchmove', [[120, 100]], [[120, 100]])
    react.cleanup?.()
    expect(style.transform).toBe('')
    expect(style.transition).toBe('')
  })
})
