/**
 * @vitest-environment happy-dom
 */

import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  buildAffixRootMargin,
  calculateAffixState,
  createAffixController
} from '@expcat/tigercat-core'

describe('calculateAffixState', () => {
  it('window-like container keeps offsetBottom as viewport bottom offset', () => {
    const result = calculateAffixState(
      { top: 550, left: 10, width: 200, height: 40 },
      { top: 0, bottom: 600 },
      undefined,
      16,
      10,
      600
    )

    expect(result.affixed).toBe(true)
    expect(result.style).toMatchObject({
      position: 'fixed',
      bottom: '16px',
      left: '10px',
      width: '200px',
      zIndex: 10
    })
  })

  it('custom target offsetBottom is innerHeight - containerRect.bottom + offset', () => {
    const result = calculateAffixState(
      { top: 140, left: 10, width: 200, height: 40 },
      { top: 20, bottom: 180 },
      undefined,
      8,
      10,
      200
    )

    expect(result.affixed).toBe(true)
    expect(result.style.bottom).toBe('28px')
    expect(result.style.bottom).not.toBe('8px')
    expect(result.style.position).toBe('fixed')
  })

  it('NaN and negative offsets become 0 in rootMargin', () => {
    expect(buildAffixRootMargin(Number.NaN, undefined)).toBe('0px 0px 0px 0px')
    expect(buildAffixRootMargin(undefined, Number.NaN)).toBe('0px 0px -0px 0px')
    expect(buildAffixRootMargin(undefined, -20)).toBe('0px 0px -0px 0px')
    expect(buildAffixRootMargin(24, undefined)).toBe('-24px 0px 0px 0px')
  })

  it('custom target offsetTop still uses containerRect.top + offset', () => {
    const result = calculateAffixState(
      { top: 20, left: 10, width: 200, height: 40 },
      { top: 20, bottom: 180 },
      8,
      undefined,
      10,
      200
    )

    expect(result.affixed).toBe(true)
    expect(result.style.top).toBe('28px')
    expect(result.style.bottom).toBeUndefined()
  })
})

describe('createAffixController without IntersectionObserver', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('reads each position once per bind and scroll and commits state once', () => {
    vi.stubGlobal('IntersectionObserver', undefined)
    let rootTop = 0
    let flowTop = 100
    const root = document.createElement('div')
    document.body.appendChild(root)
    const sentinel = document.createElement('div')
    const placeholder = document.createElement('div')
    const content = document.createElement('div')
    root.append(sentinel, placeholder, content)
    root.getBoundingClientRect = () => new DOMRect(20, rootTop, 440, 320)
    content.getBoundingClientRect = () => new DOMRect(20, flowTop, 200, 40)

    const onChange = vi.fn()
    const onState = vi.fn()
    const controller = createAffixController({
      getSentinel: () => sentinel,
      getContent: () => content,
      getPlaceholder: () => placeholder,
      getTarget: () => root,
      getOffsetTop: () => 12,
      getOffsetBottom: () => undefined,
      getZIndex: () => 10,
      onState: (state) => {
        onState(state)
        if (state.affixed) {
          Object.assign(content.style, state.style)
          Object.assign(placeholder.style, state.placeholder)
        } else {
          content.style.position = ''
          content.style.top = ''
          content.style.left = ''
          content.style.width = ''
          placeholder.style.width = ''
          placeholder.style.height = ''
        }
      },
      onChange
    })

    flowTop = -40
    let rects = 0
    const wrapRect = (el: Element) => {
      const original = el.getBoundingClientRect
      vi.spyOn(el, 'getBoundingClientRect').mockImplementation(() => {
        rects += 1
        return original.call(el)
      })
    }
    wrapRect(root)
    wrapRect(content)

    controller.bind()
    expect(rects).toBe(2)
    expect(onChange.mock.calls).toEqual([[true]])
    expect(content.style.position).toBe('fixed')
    expect(content.style.top).toBe('12px')
    expect(content.style.left).toBe('20px')
    expect(content.style.width).toBe('200px')
    expect(placeholder.style.width).toBe('200px')
    expect(placeholder.style.height).toBe('40px')

    rects = 0
    root.dispatchEvent(new Event('scroll'))
    expect(rects).toBe(2)
    window.dispatchEvent(new Event('resize'))
    expect(rects).toBe(4)
    expect(onChange).toHaveBeenCalledTimes(1)

    flowTop = 60
    root.dispatchEvent(new Event('scroll'))
    expect(content.style.position).toBe('')
    expect(onChange.mock.calls).toEqual([[true], [false]])
    expect(onState).toHaveBeenCalledTimes(2)

    controller.unbind()
    rects = 0
    root.dispatchEvent(new Event('scroll'))
    window.dispatchEvent(new Event('resize'))
    expect(rects).toBe(0)
    root.remove()
  })
})

describe('createAffixController across realms', () => {
  it('listens and unlistens scroll and resize on an iframe window root', () => {
    const frame = document.createElement('iframe')
    document.body.appendChild(frame)
    const fwin = frame.contentWindow!
    const fdoc = frame.contentDocument!
    const scroller = fdoc.createElement('div')
    scroller.style.overflowY = 'auto'
    const sentinel = fdoc.createElement('div')
    const content = fdoc.createElement('div')
    scroller.append(sentinel, content)
    fdoc.body.appendChild(scroller)
    vi.stubGlobal('IntersectionObserver', undefined)

    const adds: Array<{ target: EventTarget; type: string }> = []
    const removes: Array<{ target: EventTarget; type: string }> = []
    const wrap = (proto: EventTarget, kind: 'add' | 'remove') => {
      const key = kind === 'add' ? 'addEventListener' : 'removeEventListener'
      const orig = proto[key].bind(proto) as EventTarget['addEventListener']
      vi.spyOn(proto, key).mockImplementation(function (
        this: EventTarget,
        type: string,
        ...rest: unknown[]
      ) {
        if (type === 'scroll' || type === 'resize') {
          ;(kind === 'add' ? adds : removes).push({ target: this, type })
        }
        return (orig as (...a: unknown[]) => void)(type, ...rest)
      })
    }
    wrap(fwin, 'add')
    wrap(fwin, 'remove')

    try {
      const controller = createAffixController({
        getSentinel: () => sentinel as unknown as HTMLElement,
        getContent: () => content as unknown as HTMLElement,
        getPlaceholder: () => null,
        getTarget: () => fwin,
        getOffsetTop: () => 0,
        getOffsetBottom: () => undefined,
        getZIndex: () => 10,
        onState: () => {}
      })
      controller.bind()
      expect(adds).toEqual(
        expect.arrayContaining([
          { target: fwin, type: 'scroll' },
          { target: fwin, type: 'resize' }
        ])
      )
      expect(adds.every((entry) => entry.target === fwin)).toBe(true)
      controller.unbind()
      expect(
        removes
          .filter((entry) => entry.target === fwin)
          .map((entry) => entry.type)
          .sort()
      ).toEqual(['resize', 'scroll'])
    } finally {
      vi.unstubAllGlobals()
      vi.restoreAllMocks()
      frame.remove()
    }
  })
})
