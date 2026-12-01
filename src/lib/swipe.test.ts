import { describe, it, expect } from 'vitest'
import { endGesture, moveGesture, startGesture } from './swipe'

const ORIGIN = 100

/** 原点から (dx, dy) の位置で指を離した1本指操作を判定する（move なし） */
const release = (dx: number, dy: number) =>
  endGesture(startGesture(ORIGIN, ORIGIN, 1), ORIGIN + dx, ORIGIN + dy)

describe('タップの遊び', () => {
  it.each([
    [9, 0, 'tap'],
    [10, 0, 'tap'],
    [11, 0, 'none'],
    [6, 8, 'tap'],
    [8, 8, 'none'],
  ] as const)('ユークリッド距離で判定する: (%d, %d) -> %s', (dx, dy, expected) => {
    expect(release(dx, dy)).toBe(expected)
  })

  it('一度でも遊びを超えて動いたら、原点へ戻って離してもタップにしない', () => {
    const moved = moveGesture(startGesture(ORIGIN, ORIGIN, 1), ORIGIN + 11, ORIGIN, 1)
    const back = moveGesture(moved, ORIGIN, ORIGIN, 1)
    expect(endGesture(back, ORIGIN, ORIGIN)).toBe('none')
  })

  it('touchmove がなくても終了位置でスワイプを判定する', () => {
    expect(release(-80, 0)).toBe('next')
  })
})

describe('スワイプの横移動量', () => {
  it.each([
    [-49, 'none'],
    [-50, 'next'],
    [-51, 'next'],
    [49, 'none'],
    [50, 'prev'],
    [51, 'prev'],
  ] as const)('dx=%d -> %s', (dx, expected) => {
    expect(release(dx, 0)).toBe(expected)
  })

  it('遊びを超えても横移動量が足りなければ何もしない', () => {
    expect(release(40, 0)).toBe('none')
  })
})

describe('スワイプの縦横比', () => {
  it.each([
    [-59, 40, 'none'],
    [-60, 40, 'none'],
    [-61, 40, 'next'],
    [59, 40, 'none'],
    [60, 40, 'none'],
    [61, 40, 'prev'],
    [-59, -40, 'none'],
    [-60, -40, 'none'],
    [-61, -40, 'next'],
    [59, -40, 'none'],
    [60, -40, 'none'],
    [61, -40, 'prev'],
  ] as const)('dx=%d dy=%d -> %s', (dx, dy, expected) => {
    expect(release(dx, dy)).toBe(expected)
  })

  it.each([200, -200])('縦長の移動 (dy=%d) では月を変えない', (dy) => {
    expect(release(80, dy)).toBe('none')
  })
})

describe('複数指', () => {
  it('開始時に2本なら、横に払っても無効', () => {
    expect(endGesture(startGesture(ORIGIN, ORIGIN, 2), 0, ORIGIN)).toBe('none')
  })

  it('移動中に2本になったら、横に払っても無効', () => {
    const two = moveGesture(startGesture(ORIGIN, ORIGIN, 1), ORIGIN - 20, ORIGIN, 2)
    expect(endGesture(two, 0, ORIGIN)).toBe('none')
  })

  it('1本に戻っても無効のまま', () => {
    const two = moveGesture(startGesture(ORIGIN, ORIGIN, 1), ORIGIN, ORIGIN, 2)
    const one = moveGesture(two, ORIGIN - 20, ORIGIN, 1)
    expect(one.cancelled).toBe(true)
    expect(endGesture(one, 0, ORIGIN)).toBe('none')
  })

  it('無効になった操作は、動いていなくてもタップにしない', () => {
    const two = moveGesture(startGesture(ORIGIN, ORIGIN, 1), ORIGIN, ORIGIN, 2)
    expect(endGesture(two, ORIGIN, ORIGIN)).toBe('none')
  })
})

describe('moveGesture', () => {
  it('入力の gesture を書き換えない', () => {
    const gesture = startGesture(ORIGIN, ORIGIN, 1)
    moveGesture(gesture, 0, 0, 2)
    expect(gesture).toEqual({ startX: ORIGIN, startY: ORIGIN, moved: false, cancelled: false })
  })
})
