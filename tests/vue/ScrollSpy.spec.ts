/**
 * @vitest-environment happy-dom
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/vue'
import { nextTick } from 'vue'
import { ScrollSpy } from '@expcat/tigercat-vue/ScrollSpy'
import { ConfigProvider } from '@expcat/tigercat-vue/ConfigProvider'
import type { ScrollSpyItem } from '@expcat/tigercat-core'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { expectNoA11yViolations } from '../utils'
import { MockIntersectionObserver } from '../utils/mock-observers'
import { h } from 'vue'

const items: ScrollSpyItem[] = [
  { key: 'intro', href: '#intro', label: 'Intro' },
  {
    key: 'usage',
    href: '#usage',
    label: 'Usage',
    children: [{ key: 'api', href: '#api', label: 'API' }]
  },
  { key: 'disabled', href: '#disabled', label: 'Disabled', disabled: true }
]

const _makeEl = (tag: string, css: string) => {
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
describe('ScrollSpy', () => {
  let scrollContainer: HTMLDivElement

  beforeEach(() => {
    vi.stubGlobal('IntersectionObserver', undefined)
    scrollContainer = document.createElement('div')
    scrollContainer.style.height = '200px'
    scrollContainer.style.overflow = 'auto'
    scrollContainer.innerHTML = `
      <div style="height: 1000px">
        <section id="intro">Intro content</section>
        <section id="usage">Usage content</section>
        <section id="api">API content</section>
        <section id="disabled">Disabled content</section>
      </div>
    `
    document.body.appendChild(scrollContainer)
  })

  afterEach(() => {
    document.body.removeChild(scrollContainer)
    vi.unstubAllGlobals()
  })

  const renderScrollSpy = (props: Record<string, unknown> = {}) =>
    render(ScrollSpy, {
      props: {
        items,
        getContainer: () => scrollContainer,
        ...props
      }
    })

  describe('Rendering', () => {
    it('renders all item labels', () => {
      renderScrollSpy()
      expect(screen.getByText('Intro')).toBeInTheDocument()
      expect(screen.getByText('Usage')).toBeInTheDocument()
      expect(screen.getByText('API')).toBeInTheDocument()
    })

    it('renders as a labelled nav landmark', () => {
      renderScrollSpy({ ariaLabel: 'Page sections' })
      expect(screen.getByRole('navigation', { name: 'Page sections' })).toBeInTheDocument()
    })

    it('renders vertical layout by default', () => {
      const { container } = renderScrollSpy()
      expect(container.querySelector('ul')).toHaveClass('flex-col')
    })

    it('renders horizontal layout', () => {
      const { container } = renderScrollSpy({ orientation: 'horizontal' })
      expect(container.querySelector('ul')).toHaveClass('flex-wrap')
    })

    it('applies custom className and style', () => {
      const { container } = renderScrollSpy({
        className: 'custom-spy',
        style: { marginTop: '8px' }
      })
      expect(container.firstChild).toHaveClass('custom-spy')
      expect(container.firstChild).toHaveStyle({ marginTop: '8px' })
    })

    it('applies attrs class', () => {
      const { container } = render(ScrollSpy, {
        props: { items, getContainer: () => scrollContainer },
        attrs: { class: 'attr-class' }
      })
      expect(container.firstChild).toHaveClass('attr-class')
    })

    it('applies sticky classes', () => {
      const { container } = renderScrollSpy({ sticky: true })
      expect(container.firstChild).toHaveClass('sticky')
    })

    it('renders nested items with depth data', () => {
      renderScrollSpy()
      expect(screen.getByText('API').closest('li')).toHaveAttribute('data-depth', '1')
    })

    it('marks disabled items with aria-disabled', () => {
      renderScrollSpy()
      expect(screen.getByText('Disabled')).toHaveAttribute('aria-disabled', 'true')
    })
  })

  describe('Active State', () => {
    it('uses the first enabled item by default', () => {
      renderScrollSpy()
      expect(screen.getByText('Intro')).toHaveAttribute('aria-current', 'location')
    })

    it('uses defaultActiveKey in uncontrolled mode', () => {
      renderScrollSpy({ defaultActiveKey: 'usage' })
      expect(screen.getByText('Usage')).toHaveAttribute('aria-current', 'location')
    })

    it('uses controlled activeKey', () => {
      renderScrollSpy({ activeKey: 'api' })
      expect(screen.getByText('API')).toHaveAttribute('aria-current', 'location')
    })

    it('exposes the nested active section and scroll behavior on the nav', () => {
      renderScrollSpy({ activeKey: 'api' })
      const nav = screen.getByRole('navigation')
      expect(nav).toHaveAttribute('data-tiger-section-active', '#api')
      expect(nav).toHaveAttribute('data-tiger-section-behavior', 'smooth')
    })

    it('resolves getContainer once per update for root checks without rebuilding same-root observers', async () => {
      const getContainer = vi.fn(() => scrollContainer)
      const addSpy = vi.spyOn(scrollContainer, 'addEventListener')
      const removeSpy = vi.spyOn(scrollContainer, 'removeEventListener')
      const scrollCalls = (spy: typeof addSpy) =>
        spy.mock.calls.filter(([type]) => type === 'scroll').length
      const { container, rerender } = render(ScrollSpy, {
        props: { items, activeKey: 'intro', getContainer }
      })
      await nextTick()
      expect(container.querySelector('nav')).toHaveAttribute('data-tiger-section-active', '#intro')
      const initialScrollAdds = scrollCalls(addSpy)
      const initialScrollRemoves = scrollCalls(removeSpy)

      getContainer.mockClear()
      await rerender({ items, activeKey: 'usage', getContainer })
      expect(getContainer).toHaveBeenCalledTimes(1)
      expect(scrollCalls(addSpy)).toBe(initialScrollAdds)
      expect(scrollCalls(removeSpy)).toBe(initialScrollRemoves)

      getContainer.mockClear()
      await rerender({ items, activeKey: 'usage', getContainer, class: 'unrelated-update' })
      expect(getContainer).toHaveBeenCalledTimes(1)
      expect(scrollCalls(addSpy)).toBe(initialScrollAdds)
      expect(scrollCalls(removeSpy)).toBe(initialScrollRemoves)
      expect(container.querySelector('nav')).toHaveAttribute('data-tiger-section-active', '#usage')
      addSpy.mockRestore()
      removeSpy.mockRestore()
    })

    it('does not change the rendered active item in controlled mode after click', async () => {
      renderScrollSpy({ activeKey: 'intro' })
      await fireEvent.click(screen.getByText('Usage'))
      expect(screen.getByText('Intro')).toHaveAttribute('aria-current', 'location')
    })
  })

  describe('Events', () => {
    it('emits click when an enabled item is clicked', async () => {
      const result = renderScrollSpy()
      await fireEvent.click(screen.getByText('Usage'))
      expect(result.emitted('click')?.[0][0]).toMatchObject({ key: 'usage' })
    })

    it('emits change with payload when active item changes by click', async () => {
      const result = renderScrollSpy()
      await fireEvent.click(screen.getByText('Usage'))
      expect(result.emitted('change')?.[0]).toEqual([
        'usage',
        expect.objectContaining({ href: '#usage' }),
        expect.objectContaining({ source: 'click' })
      ])
    })

    it('emits update:activeKey when active item changes', async () => {
      const result = renderScrollSpy()
      await fireEvent.click(screen.getByText('Usage'))
      expect(result.emitted('update:activeKey')?.[0]).toEqual(['usage'])
    })

    it('prevents default anchor navigation', () => {
      renderScrollSpy()
      const event = new MouseEvent('click', { bubbles: true, cancelable: true })
      const preventDefaultSpy = vi.spyOn(event, 'preventDefault')
      screen.getByText('Usage').dispatchEvent(event)
      expect(preventDefaultSpy).toHaveBeenCalled()
    })

    it('scrolls the section container when the nav is outside it', async () => {
      const scrollToSpy = vi.spyOn(scrollContainer, 'scrollTo')
      vi.spyOn(window.history, 'replaceState').mockImplementation(() => {
        throw new DOMException('replaceState', 'SecurityError')
      })
      render(ScrollSpy, { props: { items, orientation: 'horizontal' } })
      await fireEvent.click(screen.getByText('Usage'))
      expect(scrollToSpy).toHaveBeenCalled()
      expect(screen.getByText('Usage')).toHaveAttribute('aria-current', 'location')
    })

    it('scrolls to the clicked target', async () => {
      const scrollToSpy = vi.spyOn(scrollContainer, 'scrollTo')
      renderScrollSpy({ targetOffset: 24 })
      await fireEvent.click(screen.getByText('Usage'))
      expect(scrollToSpy).toHaveBeenCalledWith(expect.objectContaining({ behavior: 'smooth' }))
    })

    it('does not emit events for disabled items', async () => {
      const result = renderScrollSpy()
      await fireEvent.click(screen.getByText('Disabled'))
      expect(result.emitted('change')).toBeUndefined()
      expect(result.emitted('click')).toBeUndefined()
    })

    it('does not emit change when clicking the active item', async () => {
      const result = renderScrollSpy()
      await fireEvent.click(screen.getByText('Intro'))
      expect(result.emitted('change')).toBeUndefined()
    })

    it('keeps aria-current on the clicked last item while a scroll update would pick the first', async () => {
      const intro = document.getElementById('intro') as HTMLElement
      const usage = document.getElementById('usage') as HTMLElement
      const api = document.getElementById('api') as HTMLElement
      Object.defineProperty(intro, 'offsetTop', { value: 10, configurable: true })
      Object.defineProperty(usage, 'offsetTop', { value: 500, configurable: true })
      Object.defineProperty(api, 'offsetTop', { value: 900, configurable: true })
      Object.defineProperty(intro, 'offsetParent', { value: scrollContainer, configurable: true })
      Object.defineProperty(usage, 'offsetParent', { value: scrollContainer, configurable: true })
      Object.defineProperty(api, 'offsetParent', { value: scrollContainer, configurable: true })
      scrollContainer.scrollTop = 0

      const result = renderScrollSpy()
      await nextTick()
      await nextTick()

      await fireEvent.click(screen.getByText('API'))
      expect(screen.getByText('API')).toHaveAttribute('aria-current', 'location')
      const changeCalls = result.emitted('change')?.length ?? 0

      scrollContainer.dispatchEvent(new Event('scroll'))
      await waitFor(() => {
        expect(screen.getByText('API')).toHaveAttribute('aria-current', 'location')
      })
      expect(screen.getByText('Intro')).not.toHaveAttribute('aria-current')
      expect(result.emitted('change')?.length ?? 0).toBe(changeCalls)
    })

    it('highlights the last section when the scroll container is at the end', async () => {
      const intro = document.getElementById('intro') as HTMLElement
      const usage = document.getElementById('usage') as HTMLElement
      const api = document.getElementById('api') as HTMLElement
      vi.spyOn(scrollContainer, 'getBoundingClientRect').mockReturnValue(
        new DOMRect(0, 0, 1440, 900)
      )
      vi.spyOn(intro, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 40, 100, 20))
      vi.spyOn(usage, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 80, 100, 20))
      vi.spyOn(api, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 520, 100, 200))
      Object.defineProperty(scrollContainer, 'clientHeight', { configurable: true, value: 900 })
      Object.defineProperty(scrollContainer, 'scrollHeight', { configurable: true, value: 1800 })
      scrollContainer.scrollTop = 900

      renderScrollSpy({ targetOffset: 64 })
      await nextTick()
      await nextTick()
      scrollContainer.dispatchEvent(new Event('scroll'))

      await waitFor(() => {
        expect(screen.getByText('API')).toHaveAttribute('aria-current', 'location')
      })
      expect(screen.getByText('Usage')).not.toHaveAttribute('aria-current')
    })
  })

  describe('Accessibility', () => {
    it('has no accessibility violations', async () => {
      const { container } = renderScrollSpy()
      await expectNoA11yViolations(container)
    })

    it('names the landmark from locale and skips disabled items in the tab order', () => {
      render({
        setup: () => () =>
          h(ConfigProvider, { locale: zhCN }, () =>
            h(ScrollSpy, { items, getContainer: () => scrollContainer })
          )
      })
      expect(screen.getByRole('navigation', { name: '章节导航' })).toBeInTheDocument()
      expect(screen.getByText('Disabled')).toHaveAttribute('tabindex', '-1')
    })

    it('uses aria-current only on the active item', () => {
      renderScrollSpy({ defaultActiveKey: 'usage' })
      expect(screen.getByText('Usage')).toHaveAttribute('aria-current', 'location')
      expect(screen.getByText('Intro')).not.toHaveAttribute('aria-current')
    })
  })

  describe('Edge Cases', () => {
    it('renders an empty list when items are empty', () => {
      const { container } = render(ScrollSpy, {
        props: { items: [], getContainer: () => scrollContainer }
      })
      expect(container.querySelectorAll('a')).toHaveLength(0)
    })

    it('supports numeric keys', () => {
      render(ScrollSpy, {
        props: {
          items: [{ key: 1, href: '#intro', label: 'One' }],
          activeKey: 1,
          getContainer: () => scrollContainer
        }
      })
      expect(screen.getByText('One')).toHaveAttribute('data-key', 'n:1')
      expect(screen.getByText('One')).toHaveAttribute('aria-current', 'location')
    })

    it('handles missing target elements without throwing', async () => {
      render(ScrollSpy, {
        props: {
          items: [
            { key: 'intro', href: '#intro', label: 'Intro' },
            { key: 'missing', href: '#missing', label: 'Missing' }
          ]
        }
      })
      await expect(fireEvent.click(screen.getByText('Missing'))).resolves.toBeUndefined()
      expect(screen.getByText('Missing')).not.toHaveAttribute('aria-current')
      expect(screen.getByText('Intro')).toHaveAttribute('aria-current', 'location')
    })

    it('uses the same offset for sticky top', () => {
      const { container } = renderScrollSpy({ sticky: true, offsetTop: 48 })
      expect((container.firstChild as HTMLElement).style.top).toBe('48px')
    })
  })

  describe('scroll following', () => {
    it('keeps defaultActiveKey until the user scrolls, then follows the viewport', async () => {
      MockIntersectionObserver.reset()
      vi.stubGlobal('IntersectionObserver', MockIntersectionObserver)
      const usage = document.getElementById('usage') as HTMLElement
      const intro = document.getElementById('intro') as HTMLElement
      const api = document.getElementById('api') as HTMLElement
      vi.spyOn(intro, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, -200, 100, 40))
      vi.spyOn(usage, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 4, 100, 40))
      vi.spyOn(api, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 400, 100, 40))

      renderScrollSpy({ defaultActiveKey: 'intro' })
      await nextTick()
      expect(screen.getByText('Intro')).toHaveAttribute('aria-current', 'location')

      const observer = MockIntersectionObserver.instances.at(-1)
      observer?.trigger([{ target: usage, isIntersecting: true }])
      expect(screen.getByText('Intro')).toHaveAttribute('aria-current', 'location')

      scrollContainer.dispatchEvent(new Event('scroll'))
      await waitFor(() => {
        expect(screen.getByText('Usage')).toHaveAttribute('aria-current', 'location')
      })
    })
  })

  it('migrates on updates when a stable getContainer getter or ancestor overflow changes with stable items', async () => {
    const outerA = document.createElement('div')
    const outerB = document.createElement('div')
    const bpOuter = document.createElement('div')
    for (const el of [outerA, outerB, bpOuter]) {
      el.style.cssText = 'width:300px;height:200px;overflow-y:auto'
      document.body.appendChild(el)
    }
    const stableItems: ScrollSpyItem[] = [{ key: 'intro', href: '#intro', label: 'Intro' }]
    const bpHeading = document.createElement('h2')
    bpHeading.id = 'vs317-bp-heading'
    bpOuter.prepend(bpHeading)
    const bpItems: ScrollSpyItem[] = [
      { key: 'vs317-bp-heading', href: '#vs317-bp-heading', label: 'Bp' }
    ]
    let current = outerA
    const stableGetter = () => current
    const ta = trackListeners(outerA)
    const tb = trackListeners(outerB)
    const tbp = trackListeners(bpOuter)
    const tw = trackListeners(window)
    try {
      const { rerender, unmount } = render(ScrollSpy, {
        props: { items: stableItems, getContainer: stableGetter }
      })
      await waitFor(() => expect(ta.net('scroll')).toBe(1))
      await nextTick()
      await new Promise((r) => setTimeout(r, 20))
      current = outerB
      await new Promise((r) => setTimeout(r, 30))
      expect(ta.net('scroll')).toBe(1)
      expect(tb.net('scroll')).toBe(0)
      await rerender({ items: stableItems, getContainer: stableGetter, class: 'tick-1' })
      await waitFor(() => expect(tb.net('scroll')).toBe(1))
      expect(ta.net('scroll')).toBe(0)
      unmount()
      expect(tb.net('scroll')).toBe(0)

      const mountHost = document.createElement('div')
      bpOuter.appendChild(mountHost)
      const bpRender = render(ScrollSpy, { props: { items: bpItems }, container: mountHost })
      await waitFor(() => expect(tbp.net('scroll')).toBe(1))
      await new Promise((r) => setTimeout(r, 20))
      bpOuter.style.overflowY = 'visible'
      await new Promise((r) => setTimeout(r, 30))
      expect(tbp.net('scroll')).toBe(1)
      await bpRender.rerender({ items: bpItems, class: 'bp-tick' })
      await waitFor(() => expect(tw.net('scroll')).toBe(1))
      expect(tbp.net('scroll')).toBe(0)
      bpRender.unmount()
      expect(tw.net('scroll')).toBe(0)
    } finally {
      ta.restore()
      tb.restore()
      tbp.restore()
      tw.restore()
      bpHeading.remove()
      outerA.remove()
      outerB.remove()
      bpOuter.remove()
    }
  })
})
