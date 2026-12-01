import { describe, it, expect, vi } from 'vitest'
import { createHitAreaProps } from './hitArea'

const setup = (suppressed: boolean) => {
  const onPress = vi.fn()
  const suppressTapRef = { current: suppressed }
  return { onPress, suppressTapRef, props: createHitAreaProps(onPress, suppressTapRef) }
}

const tapEvent = (cancelable: boolean) => ({ evt: { cancelable, preventDefault: vi.fn() } })

describe('createHitAreaProps', () => {
  it('縦スクロールを妨げないよう preventDefault を無効にし、描画は透明にする', () => {
    const { props } = setup(false)
    expect(props.preventDefault).toBe(false)
    expect(props.fill).toBe('transparent')
  })

  it('タップは実行し、後続の擬似 click を止める', () => {
    const { props, onPress } = setup(false)
    const event = tapEvent(true)
    props.onTap(event)
    expect(onPress).toHaveBeenCalledTimes(1)
    expect(event.evt.preventDefault).toHaveBeenCalledTimes(1)
  })

  it('スワイプや縦スクロールの後の tap は実行しない', () => {
    const { props, onPress } = setup(true)
    props.onTap(tapEvent(true))
    expect(onPress).not.toHaveBeenCalled()
  })

  it('抑止するかは tap の時点の値で決める', () => {
    const { props, onPress, suppressTapRef } = setup(false)
    suppressTapRef.current = true
    props.onTap(tapEvent(true))
    expect(onPress).not.toHaveBeenCalled()
  })

  it('取り消せないイベントでは preventDefault を呼ばない', () => {
    const { props } = setup(false)
    const event = tapEvent(false)
    props.onTap(event)
    expect(event.evt.preventDefault).not.toHaveBeenCalled()
  })

  it('マウスのクリックはタッチの抑止の影響を受けない', () => {
    const { props, onPress } = setup(true)
    props.onClick()
    expect(onPress).toHaveBeenCalledTimes(1)
  })
})
