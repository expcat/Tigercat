/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import React from 'react'
import { Affix } from '@expcat/tigercat-react/Affix'
import { MockIntersectionObserver, MockResizeObserver } from '../utils/mock-observers'
import { expectNoA11yViolationsIsolated } from '../utils/react'

function latestIntersection(): MockIntersectionObserver {
  const instances = MockIntersectionObserver.instances
  return instances[instances.length - 1]
}

const makeEl = (tag: string, css: string) => {
  const el = document.createElement(tag)
  el.style.cssText = css
  document.body.appendChild(el)
  return el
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
    render(
      <Affix className="custom-affix" style={{ color: 'red' }} data-testid="affix-content">
        <span>Pinned content</span>
      </Affix>
    )

    const content = screen.getByTestId('affix-content')
    expect(content).toHaveTextContent('Pinned content')
    expect(content).toHaveClass('custom-affix')
    expect(content).toHaveStyle({ color: 'red' })
    expect(content.previousElementSibling).toHaveAttribute('aria-hidden', 'true')
  })

  it('uses an IntersectionObserver sentinel with the configured offset and target root', async () => {
    const root = document.createElement('div')
    root.id = 'affix-root'
    vi.spyOn(root, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 320, 500))
    document.body.appendChild(root)

    const { unmount } = render(
      <Affix target="#affix-root" offsetTop={24} data-testid="affix-content">
        Pinned content
      </Affix>
    )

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
    const handleChange = vi.fn()
    render(
      <Affix
        offsetTop={12}
        zIndex={42}
        style={{ color: 'red' }}
        data-testid="affix-content"
        onChange={handleChange}>
        Pinned content
      </Affix>
    )

    await waitFor(() => expect(MockIntersectionObserver.instances.length).toBeGreaterThan(0))

    act(() => {
      latestIntersection().trigger({
        isIntersecting: false,
        boundingClientRect: new DOMRect(0, -1, 0, 0),
        rootBounds: new DOMRect(0, 0, 100, 600)
      })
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
    expect(handleChange).toHaveBeenCalledWith(true)

    act(() => {
      latestIntersection().trigger({
        isIntersecting: true,
        boundingClientRect: new DOMRect(0, 20, 0, 0),
        rootBounds: new DOMRect(0, 0, 100, 600)
      })
    })

    await waitFor(() =>
      expect(screen.getByTestId('affix-content')).not.toHaveStyle('position: fixed')
    )
    expect(handleChange).toHaveBeenLastCalledWith(false)
    expect(handleChange).toHaveBeenCalledTimes(2)
  })
  it('applies offsetBottom with bottom-affixed rootMargin', async () => {
    render(
      <Affix offsetBottom={20} data-testid="affix-bottom">
        Bottom pinned
      </Affix>
    )

    const content = screen.getByTestId('affix-bottom')
    vi.spyOn(content, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 500, 200, 40))
    await waitFor(() => expect(MockIntersectionObserver.instances.length).toBeGreaterThan(0))

    const observer = latestIntersection()
    expect(observer.rootMargin).toBe('0px 0px -20px 0px')
  })

  it('uses default zIndex of 10 when not specified', async () => {
    render(
      <Affix offsetTop={0} data-testid="affix-z">
        Content
      </Affix>
    )

    const content = screen.getByTestId('affix-z')
    vi.spyOn(content, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 30))
    await waitFor(() => expect(MockIntersectionObserver.instances.length).toBeGreaterThan(0))

    act(() => {
      latestIntersection().trigger({
        isIntersecting: false,
        boundingClientRect: new DOMRect(0, -1, 0, 0),
        rootBounds: new DOMRect(0, 0, 100, 600)
      })
    })

    await waitFor(() => expect(screen.getByTestId('affix-z').style.position).toBe('fixed'))
    expect(screen.getByTestId('affix-z')).toHaveStyle({ zIndex: '10' })
  })

  it('falls back to window when target selector matches nothing', async () => {
    render(
      <Affix target="#does-not-exist" offsetTop={0} data-testid="affix-fallback">
        Content
      </Affix>
    )

    await waitFor(() => expect(MockIntersectionObserver.instances.length).toBeGreaterThan(0))
    expect(latestIntersection().root).toBeNull()
  })

  it('renders placeholder sentinel with aria-hidden', () => {
    render(<Affix data-testid="affix-sentinel">Content</Affix>)

    const wrapper = screen.getByTestId('affix-sentinel')
    const sentinel = wrapper.previousElementSibling
    expect(sentinel).toHaveAttribute('aria-hidden', 'true')
  })

  it('renders without any children', () => {
    const { container } = render(<Affix />)
    expect(container.querySelector('[aria-hidden="true"]')).toBeInTheDocument()
  })

  it('does not fire onChange again when affixed state is unchanged', async () => {
    const handleChange = vi.fn()
    render(
      <Affix offsetTop={10} data-testid="affix-dedup" onChange={handleChange}>
        Content
      </Affix>
    )

    const content = screen.getByTestId('affix-dedup')
    vi.spyOn(content, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 30))
    await waitFor(() => expect(MockIntersectionObserver.instances.length).toBeGreaterThan(0))

    act(() => {
      latestIntersection().trigger({
        isIntersecting: false,
        boundingClientRect: new DOMRect(0, -1, 0, 0),
        rootBounds: new DOMRect(0, 0, 100, 600)
      })
    })

    await waitFor(() => expect(screen.getByTestId('affix-dedup').style.position).toBe('fixed'))

    act(() => {
      latestIntersection().trigger({
        isIntersecting: false,
        boundingClientRect: new DOMRect(0, -5, 0, 0),
        rootBounds: new DOMRect(0, 0, 100, 600)
      })
    })

    await waitFor(() => expect(handleChange).toHaveBeenCalledTimes(1))
  })

  it('applies bottom fixed position with offsetBottom', async () => {
    render(
      <Affix offsetBottom={16} zIndex={50} data-testid="affix-bot-style">
        Bottom
      </Affix>
    )

    const content = screen.getByTestId('affix-bot-style')
    vi.spyOn(content, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 550, 200, 40))
    await waitFor(() => expect(MockIntersectionObserver.instances.length).toBeGreaterThan(0))

    act(() => {
      latestIntersection().trigger({
        isIntersecting: false,
        boundingClientRect: new DOMRect(0, 610, 0, 0),
        rootBounds: new DOMRect(0, 0, 100, 600)
      })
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

    render(
      <Affix target="#affix-bottom-root" offsetBottom={8} data-testid="affix-target-bottom">
        Bottom pinned
      </Affix>
    )

    const content = screen.getByTestId('affix-target-bottom')
    vi.spyOn(content, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 140, 200, 40))
    expect(content.nextElementSibling).toHaveAttribute('aria-hidden', 'true')

    await waitFor(() => expect(MockIntersectionObserver.instances.length).toBeGreaterThan(0))

    act(() => {
      latestIntersection().trigger({
        isIntersecting: false,
        boundingClientRect: new DOMRect(0, 190, 0, 0),
        rootBounds: new DOMRect(0, 20, 320, 160)
      })
    })

    await waitFor(() =>
      expect(screen.getByTestId('affix-target-bottom').style.position).toBe('fixed')
    )
    expect(screen.getByTestId('affix-target-bottom')).toHaveStyle({ bottom: '28px' })
    expect(screen.getByTestId('affix-target-bottom')).not.toHaveStyle({ bottom: '8px' })
    expect(screen.getByTestId('affix-target-bottom').nextElementSibling).toHaveAttribute(
      'aria-hidden',
      'true'
    )

    document.body.removeChild(root)
  })

  it('uses default offsetTop of 0 when no offset is specified', async () => {
    render(<Affix data-testid="affix-default">Content</Affix>)

    await waitFor(() => expect(MockIntersectionObserver.instances.length).toBeGreaterThan(0))
    expect(latestIntersection().rootMargin).toBe('0px 0px 0px 0px')
  })

  it('resets placeholder dimensions when un-affixed', async () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 10, 150, 25)
    )
    render(
      <Affix offsetTop={5} data-testid="affix-reset">
        Content
      </Affix>
    )

    await waitFor(() => expect(MockIntersectionObserver.instances.length).toBeGreaterThan(0))

    act(() => {
      latestIntersection().trigger({
        isIntersecting: false,
        boundingClientRect: new DOMRect(0, -1, 0, 0),
        rootBounds: new DOMRect(0, 0, 100, 600)
      })
    })

    await waitFor(() => expect(screen.getByTestId('affix-reset').style.position).toBe('fixed'))
    const placeholder = screen.getByTestId('affix-reset').previousElementSibling as HTMLElement
    expect(placeholder).toHaveStyle({ width: '150px', height: '25px' })

    act(() => {
      latestIntersection().trigger({
        isIntersecting: true,
        boundingClientRect: new DOMRect(0, 20, 0, 0),
        rootBounds: new DOMRect(0, 0, 100, 600)
      })
    })

    await waitFor(() => expect(screen.getByTestId('affix-reset').style.position).not.toBe('fixed'))
  })

  it('disconnects observers on unmount', async () => {
    const { unmount } = render(<Affix offsetTop={0}>Content</Affix>)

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
      render(
        <Affix target="[" offsetTop={0} data-testid="affix-bad">
          Content
        </Affix>
      )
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
    render(
      <div data-testid="affix-parent" style={{ width: 200 }}>
        <Affix offsetTop={0} style={{ height: '40px' }} data-testid="affix-follow">
          Header
        </Affix>
      </div>
    )

    await waitFor(() => expect(MockIntersectionObserver.instances.length).toBeGreaterThan(0))

    act(() => {
      latestIntersection().trigger({
        isIntersecting: false,
        boundingClientRect: new DOMRect(0, -1, 0, 0),
        rootBounds: new DOMRect(0, 0, 100, 600)
      })
    })

    await waitFor(() => expect(screen.getByTestId('affix-follow')).toHaveStyle('position: fixed'))
    const content = screen.getByTestId('affix-follow')
    const placeholder = content.previousElementSibling as HTMLElement
    expect(placeholder).toHaveStyle({ width: '200px', height: '40px' })

    const parent = screen.getByTestId('affix-parent')
    parent.style.width = '400px'
    // A saved px width cannot grow just because the parent's box grew.
    expect(placeholder.getBoundingClientRect().width).toBe(200)
    act(() => {
      MockResizeObserver.instances
        .filter((observer) => !observer.disconnect.mock.calls.length)
        .filter((observer) => observer.observe.mock.calls.some(([element]) => element === parent))
        .forEach((observer) => observer.trigger(400, 40))
    })
    expect.soft(content).toHaveStyle({ width: '400px' })
    expect.soft(placeholder).toHaveStyle({ width: '400px', height: '40px' })

    content.style.height = '80px'
    expect(placeholder.getBoundingClientRect().height).toBe(40)
    act(() => {
      MockResizeObserver.instances
        .filter((observer) => !observer.disconnect.mock.calls.length)
        .filter((observer) => observer.observe.mock.calls.some(([element]) => element === content))
        .forEach((observer) => observer.trigger(400, 80))
    })
    expect.soft(content).toHaveStyle({ width: '400px' })
    expect.soft(placeholder).toHaveStyle({ width: '400px', height: '80px' })
  })

  it('notifies once when an offset rebind unpins the content', async () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement
    ) {
      return new DOMRect(24, this.style.position === 'fixed' ? 60 : 40, 200, 40)
    })
    const handleChange = vi.fn()
    const { rerender } = render(
      <Affix offsetTop={60} data-testid="affix-rebind" onChange={handleChange}>
        Header
      </Affix>
    )
    await waitFor(() => expect(screen.getByTestId('affix-rebind')).toHaveStyle('position: fixed'))
    expect(handleChange.mock.calls).toEqual([[true]])

    rerender(
      <Affix offsetTop={0} data-testid="affix-rebind" onChange={handleChange}>
        Header
      </Affix>
    )
    expect(screen.getByTestId('affix-rebind')).not.toHaveStyle('position: fixed')
    expect.soft(handleChange.mock.calls).toEqual([[true], [false]])
    act(() => {
      latestIntersection().trigger({
        isIntersecting: true,
        boundingClientRect: new DOMRect(24, 40, 0, 0)
      })
      window.dispatchEvent(new Event('resize'))
    })
    expect(handleChange.mock.calls).toEqual([[true], [false]])
  })

  it('updates z-index without rebuilding the observer', async () => {
    const { rerender } = render(
      <Affix offsetTop={0} zIndex={10} data-testid="affix-z-live">
        Content
      </Affix>
    )

    const content = screen.getByTestId('affix-z-live')
    vi.spyOn(content, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 30))
    await waitFor(() => expect(MockIntersectionObserver.instances.length).toBeGreaterThan(0))

    act(() => {
      latestIntersection().trigger({
        isIntersecting: false,
        boundingClientRect: new DOMRect(0, -1, 0, 0),
        rootBounds: new DOMRect(0, 0, 100, 600)
      })
    })

    await waitFor(() => expect(screen.getByTestId('affix-z-live')).toHaveStyle({ zIndex: '10' }))
    const observer = latestIntersection()

    rerender(
      <Affix offsetTop={0} zIndex={99} data-testid="affix-z-live">
        Content
      </Affix>
    )

    expect(MockIntersectionObserver.instances.length).toBeGreaterThan(0)
    expect(observer.disconnect).not.toHaveBeenCalled()
    await waitFor(() => expect(screen.getByTestId('affix-z-live')).toHaveStyle({ zIndex: '99' }))
    expect(screen.getByTestId('affix-z-live')).toHaveStyle({ position: 'fixed' })
  })

  it('reads flow and root once per event when IntersectionObserver is missing', async () => {
    vi.stubGlobal('IntersectionObserver', undefined)
    const root = document.createElement('div')
    root.style.overflow = 'auto'
    document.body.appendChild(root)
    let flowTop = -30
    const handleChange = vi.fn()
    let rects = 0
    const rectSpy = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: HTMLElement) {
        rects += 1
        if (this === root) return new DOMRect(20, 0, 440, 320)
        if (this.dataset.testid === 'affix-no-io') return new DOMRect(20, flowTop, 200, 40)
        return new DOMRect(0, 0, 0, 0)
      })
    const { unmount } = render(
      <Affix target={root} offsetTop={12} data-testid="affix-no-io" onChange={handleChange}>
        Content
      </Affix>
    )
    const content = screen.getByTestId('affix-no-io')
    expect(content).toHaveStyle({ position: 'fixed', top: '12px', left: '20px' })
    expect(handleChange.mock.calls).toEqual([[true]])
    rects = 0
    act(() => {
      root.dispatchEvent(new Event('scroll'))
    })
    expect(rects).toBe(2)
    expect(content).toHaveStyle({ position: 'fixed', top: '12px', left: '20px' })
    expect(handleChange.mock.calls).toEqual([[true]])

    act(() => {
      MockResizeObserver.instances
        .filter((observer) => !observer.disconnect.mock.calls.length)
        .filter((observer) => observer.observe.mock.calls.some(([el]) => el === content))
        .forEach((observer) => observer.trigger(200, 40))
    })
    expect(rects).toBe(4)
    expect(content).toHaveStyle({ position: 'fixed', width: '200px' })

    flowTop = 80
    act(() => {
      root.dispatchEvent(new Event('scroll'))
    })
    expect(content.style.position).toBe('')
    expect(handleChange.mock.calls).toEqual([[true], [false]])

    rects = 0
    unmount()
    act(() => {
      root.dispatchEvent(new Event('scroll'))
      window.dispatchEvent(new Event('resize'))
    })
    expect(rects).toBe(0)
    rectSpy.mockRestore()
    root.remove()
  })

  describe('Accessibility', () => {
    it('keeps focusable content when pinned', async () => {
      const { container } = render(
        <Affix offsetTop={0}>
          <button type="button">Toolbar</button>
        </Affix>
      )

      const button = screen.getByRole('button', { name: 'Toolbar' })
      const content = button.parentElement as HTMLElement
      vi.spyOn(content, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 200, 40))
      await waitFor(() => expect(MockIntersectionObserver.instances.length).toBeGreaterThan(0))

      act(() => {
        latestIntersection().trigger({
          isIntersecting: false,
          boundingClientRect: new DOMRect(0, -1, 0, 0),
          rootBounds: new DOMRect(0, 0, 100, 600)
        })
      })

      await waitFor(() => expect(content).toHaveStyle({ position: 'fixed' }))
      expect(button).not.toHaveAttribute('tabindex', '-1')
      await expectNoA11yViolationsIsolated(container)
    })
  })

  it('migrates on updates when a stable getter or ancestor overflow changes, never without render', async () => {
    const outerA = makeEl('div', 'width:300px;height:200px;overflow-y:auto')
    const outerB = makeEl('div', 'width:300px;height:200px;overflow-y:auto')
    const bpOuter = makeEl('div', 'width:300px;height:200px;overflow-y:auto')
    let current = outerA
    const stableGetter = () => current
    const ta = trackListeners(outerA)
    const tb = trackListeners(outerB)
    const tbp = trackListeners(bpOuter)
    const tw = trackListeners(window)
    try {
      const { rerender, unmount } = render(<Affix target={stableGetter}>Pinned</Affix>)
      expect(ta.net('scroll')).toBe(1)
      await new Promise((r) => setTimeout(r, 20))

      current = outerB
      await new Promise((r) => setTimeout(r, 30))
      expect(ta.net('scroll')).toBe(1)
      expect(tb.net('scroll')).toBe(0)
      rerender(
        <Affix target={stableGetter} className="tick-1">
          Pinned
        </Affix>
      )
      expect(ta.net('scroll')).toBe(0)
      expect(tb.net('scroll')).toBe(1)
      unmount()
      expect(tb.net('scroll')).toBe(0)

      const mountHost = document.createElement('div')
      bpOuter.appendChild(mountHost)
      const bpRender = render(<Affix>Pinned</Affix>, { container: mountHost })
      expect(tbp.net('scroll')).toBe(1)
      bpOuter.style.overflowY = 'visible'
      await new Promise((r) => setTimeout(r, 30))
      expect(tbp.net('scroll')).toBe(1)
      expect(tw.net('scroll')).toBe(0)
      bpRender.rerender(<Affix className="bp-tick">Pinned</Affix>)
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
