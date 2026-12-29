/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/vue'
import { createApp, h as vueH, nextTick, ref } from 'vue'
import { BackTop } from '@expcat/tigercat-vue/BackTop'
import { expectNoA11yViolationsIsolated } from '../utils'

const trackListeners = (target: EventTarget) => {
  const add = vi.spyOn(target, 'addEventListener')
  const remove = vi.spyOn(target, 'removeEventListener')
  const count = (spy: typeof add, type: string) =>
    spy.mock.calls.filter(([name]) => name === type).length
  return {
    net: (type: string) => count(add, type) - count(remove, type),
    restore: () => {
      add.mockRestore()
      remove.mockRestore()
    }
  }
}
describe('BackTop', () => {
  let scrollContainer: HTMLDivElement

  beforeEach(() => {
    scrollContainer = document.createElement('div')
    scrollContainer.style.height = '200px'
    scrollContainer.style.overflow = 'auto'
    scrollContainer.innerHTML = '<div style="height: 2000px"></div>'
    document.body.appendChild(scrollContainer)
  })

  afterEach(() => {
    scrollContainer.remove()
  })

  it('renders with default props', () => {
    const { container } = render(BackTop, {
      props: {
        target: () => scrollContainer
      }
    })

    const button = container.querySelector('button')
    expect(button).toBeInTheDocument()
    expect(button).toHaveAttribute('aria-label', 'Back to top')
    expect(button).toHaveAttribute('type', 'button')
    expect(button).toHaveAttribute('tabindex', '-1')
    expect(button).toHaveAttribute('aria-hidden', 'true')
  })

  it('renders custom content via slot', () => {
    render(BackTop, {
      props: {
        target: () => scrollContainer
      },
      slots: { default: '<span data-testid="custom">Custom</span>' }
    })

    const custom = screen.getByTestId('custom')
    expect(custom).toBeInTheDocument()
    expect(custom).toHaveTextContent('Custom')
  })

  it('is hidden when scroll position is below visibilityHeight', async () => {
    const { container } = render(BackTop, {
      props: {
        visibilityHeight: 400,
        target: () => scrollContainer
      }
    })

    scrollContainer.scrollTop = 100
    await fireEvent.scroll(scrollContainer)

    const button = container.querySelector('button')
    await waitFor(() => expect(button).toHaveClass('opacity-0'))
  })

  it('becomes visible when scroll position exceeds visibilityHeight', async () => {
    const { container } = render(BackTop, {
      props: {
        visibilityHeight: 100,
        target: () => scrollContainer
      }
    })

    scrollContainer.scrollTop = 200
    await fireEvent.scroll(scrollContainer)

    const button = container.querySelector('button')
    await waitFor(() => expect(button).toHaveClass('opacity-100'))
  })

  it('emits click event when clicked', async () => {
    const handleClick = vi.fn()

    const { container } = render(BackTop, {
      props: {
        visibilityHeight: 0,
        target: () => scrollContainer
      },
      attrs: {
        onClick: handleClick
      }
    })

    const button = container.querySelector('button')
    expect(button).toBeInTheDocument()

    await fireEvent.click(button!)
    expect(handleClick).toHaveBeenCalledTimes(1)
  })

  it('merges custom className', () => {
    const { container } = render(BackTop, {
      props: {
        className: 'custom-class',
        target: () => scrollContainer
      }
    })

    const button = container.querySelector('button')
    expect(button).toHaveClass('custom-class')
    expect(button).toHaveClass('fixed')
  })

  it('uses fixed positioning when target is window', () => {
    const { container } = render(BackTop, {
      props: {
        target: () => window
      }
    })

    const button = container.querySelector('button')
    expect(button).toHaveClass('fixed')
  })

  it('binds an omitted target once to the overflow ancestor until unmount', async () => {
    const outer = document.createElement('div')
    outer.style.width = '400px'
    outer.style.height = '300px'
    outer.style.overflow = 'auto'
    document.body.appendChild(outer)
    const mountHost = document.createElement('div')
    outer.appendChild(mountHost)
    const addSpy = vi.spyOn(outer, 'addEventListener')
    const removeSpy = vi.spyOn(outer, 'removeEventListener')
    const winAddSpy = vi.spyOn(window, 'addEventListener')
    const countType = (spy: typeof addSpy, type: string) =>
      spy.mock.calls.filter(([eventType]) => eventType === type).length
    try {
      const { unmount } = render(BackTop, {
        props: { visibilityHeight: 0 },
        container: mountHost
      })
      await waitFor(() => expect(outer.querySelector('button')).toHaveAttribute('tabindex', '0'))
      expect(countType(addSpy, 'scroll')).toBe(1)
      expect(countType(removeSpy, 'scroll')).toBe(0)
      expect(countType(winAddSpy, 'scroll')).toBe(0)
      unmount()
      expect(countType(addSpy, 'scroll')).toBe(1)
      expect(countType(removeSpy, 'scroll')).toBe(1)
    } finally {
      addSpy.mockRestore()
      removeSpy.mockRestore()
      winAddSpy.mockRestore()
      outer.remove()
    }
  })

  it('supports fixed placement for a custom scroll target', async () => {
    scrollContainer.scrollTop = 200
    scrollContainer.scrollTo = vi.fn((options?: ScrollToOptions) => {
      scrollContainer.scrollTop = Number(options?.top ?? 0)
    })

    const { container } = render(BackTop, {
      props: {
        visibilityHeight: 0,
        behavior: 'auto',
        target: () => scrollContainer,
        position: 'fixed',
        placement: 'bottom-left',
        offset: { x: 24, y: '2rem' }
      }
    })

    const button = container.querySelector('button')
    expect(button).toHaveClass('fixed')
    expect(button).toHaveClass('bottom-0')
    expect(button).toHaveClass('start-0')
    expect(button).not.toHaveClass('sticky')
    expect(button?.style.insetInlineStart).toBe('24px')
    expect(button?.style.insetBlockEnd).toBe('2rem')

    await fireEvent.click(button!)
    expect(scrollContainer.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'auto' })
    expect(scrollContainer.scrollTop).toBe(0)
  })

  it('forwards native attributes', () => {
    const { container } = render(BackTop, {
      props: {
        target: () => scrollContainer
      },
      attrs: {
        'data-testid': 'backtop-btn',
        'aria-label': 'Custom label'
      }
    })

    const button = container.querySelector('button')
    expect(button).toHaveAttribute('data-testid', 'backtop-btn')
    expect(button).toHaveAttribute('aria-label', 'Custom label')
  })

  describe('Accessibility', () => {
    it('should have no accessibility violations when visible', async () => {
      const { container } = render(BackTop, {
        props: {
          visibilityHeight: 0,
          target: () => scrollContainer
        }
      })

      await waitFor(() =>
        expect(container.querySelector('button')).toHaveAttribute('tabindex', '0')
      )
      await expectNoA11yViolationsIsolated(container)
    })

    it('uses custom aria-label when provided', () => {
      const { container } = render(BackTop, {
        props: {
          target: () => scrollContainer
        },
        attrs: {
          'aria-label': 'Scroll to top'
        }
      })

      const button = container.querySelector('button')
      expect(button).toHaveAttribute('aria-label', 'Scroll to top')
    })
  })

  it('migrates on updates when a stable target getter or ancestor overflow changes, never without render', async () => {
    const outerA = document.createElement('div')
    const outerB = document.createElement('div')
    const bpOuter = document.createElement('div')
    for (const el of [outerA, outerB, bpOuter]) {
      el.style.cssText = 'width:300px;height:200px;overflow-y:auto'
      document.body.appendChild(el)
    }
    const ta = trackListeners(outerA)
    const tb = trackListeners(outerB)
    const tbp = trackListeners(bpOuter)
    const tw = trackListeners(window)
    const hostA = document.createElement('div')
    document.body.appendChild(hostA)
    const hostBp = document.createElement('div')
    bpOuter.appendChild(hostBp)
    const settle = async () => {
      await nextTick()
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null))))
      await new Promise((r) => setTimeout(r, 20))
    }
    try {
      let current = outerA
      const stableGetter = () => current
      let setTick!: (n: number) => void
      const app = createApp({
        setup() {
          const tick = ref(0)
          setTick = (n) => {
            tick.value = n
          }
          return () =>
            vueH(BackTop, {
              target: stableGetter,
              visibilityHeight: 0,
              class: 'tick-' + tick.value
            })
        }
      })
      app.mount(hostA)
      await settle()
      expect(ta.net('scroll')).toBe(1)

      current = outerB
      await settle()
      expect(ta.net('scroll')).toBe(1)
      expect(tb.net('scroll')).toBe(0)

      setTick(1)
      await settle()
      expect(ta.net('scroll')).toBe(0)
      expect(tb.net('scroll')).toBe(1)

      app.unmount()
      expect(tb.net('scroll')).toBe(0)

      let setBpClass!: (v: string) => void
      const bpApp = createApp({
        setup() {
          const cls = ref('bp')
          setBpClass = (v) => {
            cls.value = v
          }
          return () => vueH(BackTop, { visibilityHeight: 0, class: cls.value })
        }
      })
      bpApp.mount(hostBp)
      await settle()
      expect(tbp.net('scroll')).toBe(1)

      bpOuter.style.overflowY = 'visible'
      await settle()
      expect(tbp.net('scroll')).toBe(1)
      expect(tw.net('scroll')).toBe(0)

      setBpClass('bp-tick')
      await settle()
      expect(tbp.net('scroll')).toBe(0)
      expect(tw.net('scroll')).toBe(1)

      bpApp.unmount()
      expect(tw.net('scroll')).toBe(0)
      expect(tbp.net('resize')).toBe(0)
    } finally {
      ta.restore()
      tb.restore()
      tbp.restore()
      tw.restore()
      outerA.remove()
      outerB.remove()
      bpOuter.remove()
      hostA.remove()
    }
  })
})
