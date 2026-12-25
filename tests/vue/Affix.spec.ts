/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/vue'
import { nextTick } from 'vue'
import { Affix } from '@expcat/tigercat-vue/Affix'
import { MockIntersectionObserver, MockResizeObserver } from '../utils/mock-observers'

import { expectNoA11yViolationsIsolated } from '../utils'

function latestIntersection(): MockIntersectionObserver {
  const instances = MockIntersectionObserver.instances
  return instances[instances.length - 1]
}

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
describe('Affix', () => {
  beforeEach(() => {
    MockIntersectionObserver.reset()
    MockResizeObserver.reset()
    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver)
    vi.stubGlobal('ResizeObserver', MockResizeObserver)
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 600 })
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('renders children and forwards wrapper attributes while not affixed', () => {
    const { emitted } = render(Affix, {
      props: {
        className: 'custom-affix',
        style: { color: 'red' }
      },
      attrs: {
        'data-testid': 'affix-content',
        class: 'from-attrs'
      },
      slots: {
        default: '<span>Pinned content</span>'
      }
    })

    const content = screen.getByTestId('affix-content')
    expect(content).toHaveTextContent('Pinned content')
    expect(content).toHaveClass('custom-affix')
    expect(content).toHaveClass('from-attrs')
    expect(content).toHaveStyle({ color: 'red' })
    expect(content.previousElementSibling).toHaveAttribute('aria-hidden', 'true')
  })

  it('uses an IntersectionObserver sentinel with the configured offset and target root', async () => {
    const root = document.createElement('div')
    root.id = 'affix-root'
    vi.spyOn(root, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 320, 500))
    document.body.appendChild(root)

    const { unmount } = render(Affix, {
      props: {
        target: '#affix-root',
        offsetTop: 24
      },
      attrs: {
        'data-testid': 'affix-content'
      },
      slots: {
        default: 'Pinned content'
      }
    })

    await waitFor(() => expect(MockIntersectionObserver.instances.length).toBeGreaterThan(0))
    await waitFor(() => expect(MockResizeObserver.instances.length).toBeGreaterThan(0))

    const observer = latestIntersection()
    expect(observer.root).toBe(root)
    expect(observer.rootMargin).toBe('-24px 0px 0px 0px')
    expect(observer.observe).toHaveBeenCalledWith(expect.any(HTMLElement))
    expect(
      MockResizeObserver.instances.some((instance) =>
        instance.observe.mock.calls.some((call) => call[0] === screen.getByTestId('affix-content'))
      )
    ).toBe(true)

    unmount()
    expect(observer.disconnect).toHaveBeenCalledTimes(1)
    expect(
      MockResizeObserver.instances.some((instance) => instance.disconnect.mock.calls.length > 0)
    ).toBe(true)
    document.body.removeChild(root)
  })

  it('toggles fixed styles, placeholder dimensions, and change events', async () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(24, 40, 180, 36)
    )
    const { emitted } = render(Affix, {
      props: {
        offsetTop: 12,
        zIndex: 42,
        style: { color: 'red' }
      },
      attrs: {
        'data-testid': 'affix-content'
      },
      slots: {
        default: 'Pinned content'
      }
    })

    await waitFor(() => expect(MockIntersectionObserver.instances.length).toBeGreaterThan(0))

    latestIntersection().trigger({
      isIntersecting: false,
      boundingClientRect: new DOMRect(0, -1, 0, 0),
      rootBounds: new DOMRect(0, 0, 100, 600)
    })

    await waitFor(() => expect(screen.getByTestId('affix-content')).toHaveStyle('position: fixed'))
    expect(screen.getByTestId('affix-content')).toHaveStyle({
      top: '12px',
      left: '24px',
      width: '180px',
      zIndex: '42',
      color: 'red'
    })
    expect(screen.getByTestId('affix-content').previousElementSibling).toHaveStyle({
      width: '180px',
      height: '36px'
    })
    expect(emitted().change).toEqual([[true]])

    latestIntersection().trigger({
      isIntersecting: true,
      boundingClientRect: new DOMRect(0, 20, 0, 0),
      rootBounds: new DOMRect(0, 0, 100, 600)
    })

    await waitFor(() =>
      expect(screen.getByTestId('affix-content')).not.toHaveStyle('position: fixed')
    )
    expect(emitted().change).toEqual([[true], [false]])
  })
  it('applies offsetBottom with bottom-affixed rootMargin', async () => {
    render(Affix, {
      props: { offsetBottom: 20 },
      attrs: { 'data-testid': 'affix-bottom' },
      slots: { default: 'Bottom pinned' }
    })

    const content = screen.getByTestId('affix-bottom')
    vi.spyOn(content, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 500, 200, 40))
    await waitFor(() => expect(MockIntersectionObserver.instances.length).toBeGreaterThan(0))

    const observer = latestIntersection()
    expect(observer.rootMargin).toBe('0px 0px -20px 0px')
  })

  it('uses default zIndex of 10 when not specified', async () => {
    render(Affix, {
      props: { offsetTop: 0 },
      attrs: { 'data-testid': 'affix-z' },
      slots: { default: 'Content' }
    })

    const content = screen.getByTestId('affix-z')
    vi.spyOn(content, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 30))
    await waitFor(() => expect(MockIntersectionObserver.instances.length).toBeGreaterThan(0))

    latestIntersection().trigger({
      isIntersecting: false,
      boundingClientRect: new DOMRect(0, -1, 0, 0),
      rootBounds: new DOMRect(0, 0, 100, 600)
    })

    await waitFor(() => expect(screen.getByTestId('affix-z').style.position).toBe('fixed'))
    expect(screen.getByTestId('affix-z')).toHaveStyle({ zIndex: '10' })
  })

  it('falls back to window when target selector matches nothing', async () => {
    render(Affix, {
      props: { target: '#does-not-exist', offsetTop: 0 },
      attrs: { 'data-testid': 'affix-fallback' },
      slots: { default: 'Content' }
    })

    await waitFor(() => expect(MockIntersectionObserver.instances.length).toBeGreaterThan(0))
    expect(latestIntersection().root).toBeNull()
  })

  it('renders placeholder sentinel with aria-hidden', () => {
    render(Affix, {
      attrs: { 'data-testid': 'affix-sentinel' },
      slots: { default: 'Content' }
    })

    const wrapper = screen.getByTestId('affix-sentinel')
    const sentinel = wrapper.previousElementSibling
    expect(sentinel).toHaveAttribute('aria-hidden', 'true')
  })

  it('renders without any children', () => {
    const { container } = render(Affix)
    expect(container.querySelector('[aria-hidden="true"]')).toBeInTheDocument()
  })

  it('does not re-emit change when affixed state is unchanged', async () => {
    const { emitted } = render(Affix, {
      props: { offsetTop: 10 },
      attrs: { 'data-testid': 'affix-dedup' },
      slots: { default: 'Content' }
    })

    const content = screen.getByTestId('affix-dedup')
    vi.spyOn(content, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 30))
    await waitFor(() => expect(MockIntersectionObserver.instances.length).toBeGreaterThan(0))

    latestIntersection().trigger({
      isIntersecting: false,
      boundingClientRect: new DOMRect(0, -1, 0, 0),
      rootBounds: new DOMRect(0, 0, 100, 600)
    })

    await waitFor(() => expect(screen.getByTestId('affix-dedup').style.position).toBe('fixed'))

    latestIntersection().trigger({
      isIntersecting: false,
      boundingClientRect: new DOMRect(0, -5, 0, 0),
      rootBounds: new DOMRect(0, 0, 100, 600)
    })

    await waitFor(() => {
      const changes = emitted().change || []
      expect(changes).toHaveLength(1)
    })
  })

  it('applies bottom fixed position with offsetBottom', async () => {
    render(Affix, {
      props: { offsetBottom: 16, zIndex: 50 },
      attrs: { 'data-testid': 'affix-bot-style' },
      slots: { default: 'Bottom' }
    })

    const content = screen.getByTestId('affix-bot-style')
    vi.spyOn(content, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 550, 200, 40))
    await waitFor(() => expect(MockIntersectionObserver.instances.length).toBeGreaterThan(0))

    latestIntersection().trigger({
      isIntersecting: false,
      boundingClientRect: new DOMRect(0, 610, 0, 0),
      rootBounds: new DOMRect(0, 0, 100, 600)
    })

    await waitFor(() => expect(screen.getByTestId('affix-bot-style').style.position).toBe('fixed'))
    expect(screen.getByTestId('affix-bot-style')).toHaveStyle({ bottom: '16px', zIndex: '50' })
  })

  it('pins offsetBottom to the custom target container bottom, not the viewport', async () => {
    const root = document.createElement('div')
    root.id = 'affix-bottom-root'
    vi.spyOn(root, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 20, 320, 160))
    document.body.appendChild(root)
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 200 })

    render(Affix, {
      props: {
        target: '#affix-bottom-root',
        offsetBottom: 8
      },
      attrs: { 'data-testid': 'affix-target-bottom' },
      slots: { default: 'Bottom pinned' }
    })

    const content = screen.getByTestId('affix-target-bottom')
    vi.spyOn(content, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 140, 200, 40))
    const sentinel = content.nextElementSibling as HTMLElement
    expect(sentinel).toHaveAttribute('aria-hidden', 'true')

    await waitFor(() => expect(MockIntersectionObserver.instances.length).toBeGreaterThan(0))

    latestIntersection().trigger({
      isIntersecting: false,
      boundingClientRect: new DOMRect(0, 190, 0, 0),
      rootBounds: new DOMRect(0, 20, 320, 160)
    })

    await waitFor(() =>
      expect(screen.getByTestId('affix-target-bottom').style.position).toBe('fixed')
    )
    expect(screen.getByTestId('affix-target-bottom')).toHaveStyle({ bottom: '28px' })
    expect(screen.getByTestId('affix-target-bottom')).not.toHaveStyle({ bottom: '8px' })

    const affixed = screen.getByTestId('affix-target-bottom')
    expect(affixed.nextElementSibling).toHaveAttribute('aria-hidden', 'true')

    document.body.removeChild(root)
  })

  it('uses default offsetTop of 0 when no offset is specified', async () => {
    render(Affix, {
      attrs: { 'data-testid': 'affix-default' },
      slots: { default: 'Content' }
    })

    await waitFor(() => expect(MockIntersectionObserver.instances.length).toBeGreaterThan(0))
    expect(latestIntersection().rootMargin).toBe('0px 0px 0px 0px')
  })

  it('resets placeholder dimensions when un-affixed', async () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 10, 150, 25)
    )
    render(Affix, {
      props: { offsetTop: 5 },
      attrs: { 'data-testid': 'affix-reset' },
      slots: { default: 'Content' }
    })

    await waitFor(() => expect(MockIntersectionObserver.instances.length).toBeGreaterThan(0))

    latestIntersection().trigger({
      isIntersecting: false,
      boundingClientRect: new DOMRect(0, -1, 0, 0),
      rootBounds: new DOMRect(0, 0, 100, 600)
    })

    await waitFor(() => expect(screen.getByTestId('affix-reset').style.position).toBe('fixed'))
    const placeholder = screen.getByTestId('affix-reset').previousElementSibling as HTMLElement
    expect(placeholder).toHaveStyle({ width: '150px', height: '25px' })

    latestIntersection().trigger({
      isIntersecting: true,
      boundingClientRect: new DOMRect(0, 20, 0, 0),
      rootBounds: new DOMRect(0, 0, 100, 600)
    })

    await waitFor(() => expect(screen.getByTestId('affix-reset').style.position).not.toBe('fixed'))
  })

  it('disconnects observers on unmount', async () => {
    const { unmount } = render(Affix, {
      props: { offsetTop: 0 },
      slots: { default: 'Content' }
    })

    await waitFor(() => expect(MockIntersectionObserver.instances.length).toBeGreaterThan(0))
    await waitFor(() => expect(MockResizeObserver.instances.length).toBeGreaterThan(0))

    unmount()

    expect(latestIntersection().disconnect).toHaveBeenCalled()
    expect(
      MockResizeObserver.instances.some((instance) => instance.disconnect.mock.calls.length > 0)
    ).toBe(true)
  })

  it('does not throw when the target selector is illegal', async () => {
    expect(() => {
      render(Affix, {
        props: { target: '[', offsetTop: 0 },
        attrs: { 'data-testid': 'affix-bad' },
        slots: { default: 'Content' }
      })
    }).not.toThrow()

    await waitFor(() => expect(MockIntersectionObserver.instances.length).toBeGreaterThan(0))
    expect(latestIntersection().root).toBeNull()
  })

  it('follows live parent width and content height while pinned', async () => {
    const flowWidth = (element: HTMLElement | null): number => {
      if (!element) return 0
      return element.style.width.endsWith('px')
        ? parseFloat(element.style.width)
        : flowWidth(element.parentElement)
    }
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement
    ) {
      if (this.style.display === 'contents') return new DOMRect()
      return new DOMRect(24, 40, flowWidth(this), parseFloat(this.style.height) || 0)
    })
    const parent = document.createElement('div')
    parent.style.width = '200px'
    document.body.appendChild(parent)
    const { unmount } = render(Affix, {
      container: parent,
      props: { offsetTop: 0, style: { height: '40px' } },
      attrs: { 'data-testid': 'affix-follow' },
      slots: { default: 'Header' }
    })

    await waitFor(() => expect(MockIntersectionObserver.instances.length).toBeGreaterThan(0))

    latestIntersection().trigger({
      isIntersecting: false,
      boundingClientRect: new DOMRect(0, -1, 0, 0),
      rootBounds: new DOMRect(0, 0, 100, 600)
    })

    await waitFor(() => expect(screen.getByTestId('affix-follow')).toHaveStyle('position: fixed'))
    const content = screen.getByTestId('affix-follow')
    const placeholder = content.previousElementSibling as HTMLElement
    expect(placeholder).toHaveStyle({ width: '200px', height: '40px' })

    parent.style.width = '400px'
    // A saved px width cannot grow just because the parent's box grew.
    expect(placeholder.getBoundingClientRect().width).toBe(200)
    MockResizeObserver.instances
      .filter((observer) => !observer.disconnect.mock.calls.length)
      .filter((observer) => observer.observe.mock.calls.some(([element]) => element === parent))
      .forEach((observer) => observer.trigger(400, 40))
    await nextTick()
    expect.soft(content).toHaveStyle({ width: '400px' })
    expect.soft(placeholder).toHaveStyle({ width: '400px', height: '40px' })

    content.style.height = '80px'
    expect(placeholder.getBoundingClientRect().height).toBe(40)
    MockResizeObserver.instances
      .filter((observer) => !observer.disconnect.mock.calls.length)
      .filter((observer) => observer.observe.mock.calls.some(([element]) => element === content))
      .forEach((observer) => observer.trigger(400, 80))
    await nextTick()
    expect.soft(placeholder).toHaveStyle({ width: '400px', height: '80px' })

    unmount()
    parent.remove()
  })

  it('notifies once when an offset rebind unpins the content', async () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement
    ) {
      return new DOMRect(24, this.style.position === 'fixed' ? 60 : 40, 200, 40)
    })
    const { rerender, emitted } = render(Affix, {
      props: { offsetTop: 60 },
      attrs: { 'data-testid': 'affix-rebind' },
      slots: { default: 'Header' }
    })
    await waitFor(() => expect(screen.getByTestId('affix-rebind')).toHaveStyle('position: fixed'))
    expect(emitted().change).toEqual([[true]])

    await rerender({ offsetTop: 0 })
    expect(screen.getByTestId('affix-rebind')).not.toHaveStyle('position: fixed')
    expect.soft(emitted().change).toEqual([[true], [false]])
    latestIntersection().trigger({
      isIntersecting: true,
      boundingClientRect: new DOMRect(24, 40, 0, 0)
    })
    window.dispatchEvent(new Event('resize'))
    await waitFor(() => expect(emitted().change).toEqual([[true], [false]]))
  })

  it('updates z-index without rebuilding the observer', async () => {
    const { rerender } = render(Affix, {
      props: { offsetTop: 0, zIndex: 10 },
      attrs: { 'data-testid': 'affix-z-live' },
      slots: { default: 'Content' }
    })

    const content = screen.getByTestId('affix-z-live')
    vi.spyOn(content, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 30))
    await waitFor(() => expect(MockIntersectionObserver.instances.length).toBeGreaterThan(0))

    latestIntersection().trigger({
      isIntersecting: false,
      boundingClientRect: new DOMRect(0, -1, 0, 0),
      rootBounds: new DOMRect(0, 0, 100, 600)
    })

    await waitFor(() => expect(screen.getByTestId('affix-z-live')).toHaveStyle({ zIndex: '10' }))
    const observer = latestIntersection()

    await rerender({ offsetTop: 0, zIndex: 99 })

    expect(MockIntersectionObserver.instances.length).toBeGreaterThan(0)
    expect(observer.disconnect).not.toHaveBeenCalled()
    await waitFor(() => expect(screen.getByTestId('affix-z-live')).toHaveStyle({ zIndex: '99' }))
    expect(screen.getByTestId('affix-z-live')).toHaveStyle({ position: 'fixed' })
  })

  describe('Accessibility', () => {
    it('keeps focusable content when pinned', async () => {
      const { container } = render(Affix, {
        props: { offsetTop: 0 },
        slots: { default: '<button type="button">Toolbar</button>' }
      })

      const button = screen.getByRole('button', { name: 'Toolbar' })
      const content = button.parentElement as HTMLElement
      vi.spyOn(content, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 200, 40))
      await waitFor(() => expect(MockIntersectionObserver.instances.length).toBeGreaterThan(0))

      latestIntersection().trigger({
        isIntersecting: false,
        boundingClientRect: new DOMRect(0, -1, 0, 0),
        rootBounds: new DOMRect(0, 0, 100, 600)
      })

      await waitFor(() => expect(content).toHaveStyle({ position: 'fixed' }))
      expect(button).not.toHaveAttribute('tabindex', '-1')
      await expectNoA11yViolationsIsolated(container)
    })
  })

  it('migrates on updates when a stable getter or ancestor overflow changes, never without render', async () => {
    const outerA = document.createElement('div')
    const outerB = document.createElement('div')
    for (const el of [outerA, outerB]) {
      el.style.cssText = 'width:300px;height:200px;overflow-y:auto'
      document.body.appendChild(el)
    }
    const bpOuter = document.createElement('div')
    bpOuter.style.cssText = 'width:300px;height:200px;overflow-y:auto'
    document.body.appendChild(bpOuter)
    let current = outerA
    const stableGetter = () => current
    const ta = trackListeners(outerA)
    const tb = trackListeners(outerB)
    const tbp = trackListeners(bpOuter)
    const tw = trackListeners(window)
    try {
      const { rerender, unmount } = render(Affix, {
        props: { target: stableGetter },
        slots: { default: 'Pinned' }
      })
      await nextTick()
      expect(ta.net('scroll')).toBe(1)
      await new Promise((r) => setTimeout(r, 20))

      current = outerB
      await new Promise((r) => setTimeout(r, 30))
      expect(ta.net('scroll')).toBe(1)
      expect(tb.net('scroll')).toBe(0)

      await rerender({ target: stableGetter, class: 'tick-1' })
      expect(ta.net('scroll')).toBe(0)
      expect(tb.net('scroll')).toBe(1)

      unmount()
      expect(tb.net('scroll')).toBe(0)

      const mountHost = document.createElement('div')
      bpOuter.appendChild(mountHost)
      const bpRender = render(Affix, { container: mountHost, slots: { default: 'Bp' } })
      await nextTick()
      expect(tbp.net('scroll')).toBe(1)
      await new Promise((r) => setTimeout(r, 20))

      bpOuter.style.overflowY = 'visible'
      await new Promise((r) => setTimeout(r, 30))
      expect(tbp.net('scroll')).toBe(1)
      expect(tw.net('scroll')).toBe(0)

      await bpRender.rerender({ class: 'bp-tick' })
      expect(tbp.net('scroll')).toBe(0)
      expect(tw.net('scroll')).toBe(1)

      bpRender.unmount()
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
    }
  })
})
