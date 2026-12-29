/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect } from 'vitest'
import { isSwipeBlockedByNestedScroll } from '@expcat/tigercat-core'

describe('Tabs nested scroll', () => {
  it.each(['x', 'y'] as const)('blocks only scrollable ancestors on the %s swipe axis', (axis) => {
    const root = document.createElement('div')
    const scroller = document.createElement('div')
    const target = document.createElement('span')
    scroller.style[axis === 'x' ? 'overflowX' : 'overflowY'] = 'auto'
    Object.defineProperties(scroller, {
      scrollWidth: { value: axis === 'x' ? 200 : 100 },
      clientWidth: { value: 100 },
      scrollHeight: { value: axis === 'y' ? 200 : 100 },
      clientHeight: { value: 100 }
    })
    root.append(scroller)
    scroller.append(target)
    document.body.append(root)

    try {
      expect(isSwipeBlockedByNestedScroll(target, root, axis)).toBe(true)
      expect(isSwipeBlockedByNestedScroll(target, root, axis === 'x' ? 'y' : 'x')).toBe(false)
    } finally {
      root.remove()
    }
  })

  it("blocks a nested scroller under a target that fails this realm's instanceof", () => {
    const root = document.createElement('div')
    const scroller = document.createElement('div')
    const target = document.createElement('span')
    // 另一 realm 创建的元素：原型链上没有本 realm 的 Element，仍是 Node。
    Object.setPrototypeOf(target, Node.prototype)
    scroller.style.overflowX = 'auto'
    Object.defineProperties(scroller, {
      scrollWidth: { value: 200 },
      clientWidth: { value: 100 }
    })
    root.append(scroller)
    scroller.append(target)
    document.body.append(root)

    try {
      expect(target instanceof Element).toBe(false)
      expect(isSwipeBlockedByNestedScroll(target, root)).toBe(true)
    } finally {
      root.remove()
    }
  })
})
