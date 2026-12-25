/**
 * @vitest-environment happy-dom
 */

import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { ScrollSpy } from '@expcat/tigercat-react/ScrollSpy'
import { ConfigProvider } from '@expcat/tigercat-react/ConfigProvider'
import type { ScrollSpyItem } from '@expcat/tigercat-core'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { expectNoA11yViolations } from '../utils/react'
import { MockIntersectionObserver } from '../utils/mock-observers'

const scrollLockCounts = vi.hoisted(() => ({ create: 0, dispose: 0 }))
vi.mock('@expcat/tigercat-core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@expcat/tigercat-core')>()
  return {
    ...actual,
    createProgrammaticScrollLock: (
      ...args: Parameters<typeof actual.createProgrammaticScrollLock>
    ) => {
      scrollLockCounts.create += 1
      const inner = actual.createProgrammaticScrollLock(...args)
      return {
        ...inner,
        dispose: () => {
          scrollLockCounts.dispose += 1
          inner.dispose()
        }
      }
    }
  }
})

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

  const renderScrollSpy = (props: Partial<React.ComponentProps<typeof ScrollSpy>> = {}) =>
    render(<ScrollSpy items={items} getContainer={() => scrollContainer} {...props} />)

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
      const { container } = renderScrollSpy({ className: 'custom-spy', style: { marginTop: 8 } })
      expect(container.firstChild).toHaveClass('custom-spy')
      expect(container.firstChild).toHaveStyle({ marginTop: '8px' })
    })

    it('applies sticky classes', () => {
      const { container } = renderScrollSpy({ sticky: true })
      expect(container.firstChild).toHaveClass('sticky')
    })

    it('renders nested items with depth data', () => {
      renderScrollSpy()
      expect(screen.getByText('API').closest('li')).toHaveAttribute('data-depth', '1')
    })

    it('uses the first matched depth for duplicate keys while distinguishing key types', () => {
      const duplicateItems: ScrollSpyItem[] = [
        {
          key: 'root',
          href: '#intro',
          label: 'Root',
          children: [
            {
              key: 'dup',
              href: '#usage',
              label: 'First dup',
              children: [
                {
                  key: 1,
                  href: '#api',
                  label: 'Num 1',
                  children: [{ key: 1, href: '#dup-num', label: 'Dup num deep' }]
                }
              ]
            },
            { key: '1', href: '#str1-early', label: 'String 1 early' }
          ]
        },
        {
          key: 'second',
          href: '#second',
          label: 'Second',
          children: [
            { key: 'dup', href: '#dup-late', label: 'Second dup' },
            { key: '1', href: '#str1-late', label: 'String 1 late' }
          ]
        }
      ]
      render(
        <ScrollSpy items={duplicateItems} activeKey="dup" getContainer={() => scrollContainer} />
      )

      expect(screen.getByText('Root').closest('li')).toHaveAttribute('data-depth', '0')
      expect(screen.getByText('First dup').closest('li')).toHaveAttribute('data-depth', '1')
      expect(screen.getByText('Num 1').closest('li')).toHaveAttribute('data-depth', '2')
      expect(screen.getByText('Dup num deep').closest('li')).toHaveAttribute('data-depth', '2')
      expect(screen.getByText('String 1 early').closest('li')).toHaveAttribute('data-depth', '1')
      expect(screen.getByText('Second').closest('li')).toHaveAttribute('data-depth', '0')
      expect(screen.getByText('Second dup').closest('li')).toHaveAttribute('data-depth', '1')
      expect(screen.getByText('String 1 late').closest('li')).toHaveAttribute('data-depth', '1')
      expect(screen.getByText('First dup')).toHaveAttribute('aria-current', 'location')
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

    it('does not read getContainer for section attributes when activeKey re-renders', () => {
      const getContainer = vi.fn(() => scrollContainer)
      const { rerender } = render(
        <ScrollSpy items={items} activeKey="intro" getContainer={getContainer} />
      )
      expect(screen.getByRole('navigation')).toHaveAttribute('data-tiger-section-active', '#intro')

      getContainer.mockClear()
      rerender(<ScrollSpy items={items} activeKey="usage" getContainer={getContainer} />)

      // Only the subscription containerKey resolves the container once; section attributes add none.
      expect(getContainer).toHaveBeenCalledTimes(1)
      expect(screen.getByRole('navigation')).toHaveAttribute('data-tiger-section-active', '#usage')
    })

    it('keeps a controlled disabled activeKey without notifying the parent', () => {
      const onActiveKeyChange = vi.fn()
      const probe: ScrollSpyItem[] = [
        { key: 'off', href: '#off', label: 'Off', disabled: true },
        { key: 'on', href: '#on', label: 'On' }
      ]
      render(
        <ScrollSpy
          items={probe}
          activeKey="off"
          onActiveKeyChange={onActiveKeyChange}
          getContainer={() => scrollContainer}
        />
      )
      expect(screen.getByText('Off')).toHaveAttribute('aria-current', 'location')
      expect(screen.getByText('On')).not.toHaveAttribute('aria-current')
      expect(onActiveKeyChange).not.toHaveBeenCalled()
    })

    it('does not change the rendered active item in controlled mode after click', () => {
      renderScrollSpy({ activeKey: 'intro', onActiveKeyChange: vi.fn() })
      fireEvent.click(screen.getByText('Usage'))
      expect(screen.getByText('Intro')).toHaveAttribute('aria-current', 'location')
    })
  })

  describe('Events', () => {
    it('calls onClick when an enabled item is clicked', () => {
      const onClick = vi.fn()
      renderScrollSpy({ onClick })
      fireEvent.click(screen.getByText('Usage'))
      expect(onClick).toHaveBeenCalledWith(
        expect.objectContaining({ key: 'usage' }),
        expect.any(Object)
      )
    })

    it('calls onActiveKeyChange with payload when active item changes by click', () => {
      const onActiveKeyChange = vi.fn()
      renderScrollSpy({ onActiveKeyChange })
      fireEvent.click(screen.getByText('Usage'))
      expect(onActiveKeyChange).toHaveBeenCalledWith(
        'usage',
        expect.objectContaining({ href: '#usage' }),
        expect.objectContaining({ source: 'click' })
      )
    })

    it('prevents default anchor navigation', () => {
      renderScrollSpy()
      const event = new MouseEvent('click', { bubbles: true, cancelable: true })
      const preventDefaultSpy = vi.spyOn(event, 'preventDefault')
      act(() => {
        screen.getByText('Usage').dispatchEvent(event)
      })
      expect(preventDefaultSpy).toHaveBeenCalled()
    })

    it('scrolls the section container when the nav is outside it', () => {
      const scrollToSpy = vi.spyOn(scrollContainer, 'scrollTo')
      vi.spyOn(window.history, 'replaceState').mockImplementation(() => {
        throw new DOMException('replaceState', 'SecurityError')
      })
      render(<ScrollSpy items={items} orientation="horizontal" />)
      fireEvent.click(screen.getByText('Usage'))
      expect(scrollToSpy).toHaveBeenCalled()
      expect(screen.getByText('Usage')).toHaveAttribute('aria-current', 'location')
    })

    it('scrolls to the clicked target', () => {
      const scrollToSpy = vi.spyOn(scrollContainer, 'scrollTo')
      renderScrollSpy({ targetOffset: 24 })
      fireEvent.click(screen.getByText('Usage'))
      expect(scrollToSpy).toHaveBeenCalledWith(expect.objectContaining({ behavior: 'smooth' }))
    })

    it('does not emit events for disabled items', () => {
      const onActiveKeyChange = vi.fn()
      const onClick = vi.fn()
      renderScrollSpy({ onActiveKeyChange, onClick })
      fireEvent.click(screen.getByText('Disabled'))
      expect(onActiveKeyChange).not.toHaveBeenCalled()
      expect(onClick).not.toHaveBeenCalled()
    })

    it('does not emit change when clicking the active item', () => {
      const onActiveKeyChange = vi.fn()
      renderScrollSpy({ onActiveKeyChange })
      fireEvent.click(screen.getByText('Intro'))
      expect(onActiveKeyChange).not.toHaveBeenCalled()
    })

    it('keeps aria-current on the clicked last item while a scroll update would pick the first', () => {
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

      const onActiveKeyChange = vi.fn()
      renderScrollSpy({ onActiveKeyChange })

      fireEvent.click(screen.getByText('API'))
      expect(screen.getByText('API')).toHaveAttribute('aria-current', 'location')
      const changeCalls = onActiveKeyChange.mock.calls.length

      act(() => {
        scrollContainer.dispatchEvent(new Event('scroll'))
      })

      expect(screen.getByText('API')).toHaveAttribute('aria-current', 'location')
      expect(screen.getByText('Intro')).not.toHaveAttribute('aria-current')
      expect(onActiveKeyChange.mock.calls.length).toBe(changeCalls)
    })

    it('highlights the last section when the scroll container is at the end', () => {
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
      act(() => {
        scrollContainer.dispatchEvent(new Event('scroll'))
      })

      expect(screen.getByText('API')).toHaveAttribute('aria-current', 'location')
      expect(screen.getByText('Usage')).not.toHaveAttribute('aria-current')
    })
  })

  describe('Accessibility', () => {
    it('has no accessibility violations', async () => {
      const { container } = renderScrollSpy()
      await expectNoA11yViolations(container)
    })

    it('names the landmark from locale and skips disabled items in the tab order', () => {
      render(
        <ConfigProvider locale={zhCN}>
          <ScrollSpy items={items} getContainer={() => scrollContainer} />
        </ConfigProvider>
      )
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
      const { container } = render(<ScrollSpy items={[]} getContainer={() => scrollContainer} />)
      expect(container.querySelectorAll('a')).toHaveLength(0)
    })

    it('supports numeric keys', () => {
      render(
        <ScrollSpy
          items={[{ key: 1, href: '#intro', label: 'One' }]}
          activeKey={1}
          getContainer={() => scrollContainer}
        />
      )
      expect(screen.getByText('One')).toHaveAttribute('data-key', 'n:1')
      expect(screen.getByText('One')).toHaveAttribute('aria-current', 'location')
    })

    it('handles missing target elements without throwing', () => {
      render(
        <ScrollSpy
          items={[
            { key: 'intro', href: '#intro', label: 'Intro' },
            { key: 'missing', href: '#missing', label: 'Missing' }
          ]}
        />
      )
      expect(() => fireEvent.click(screen.getByText('Missing'))).not.toThrow()
      expect(screen.getByText('Missing')).not.toHaveAttribute('aria-current')
      expect(screen.getByText('Intro')).toHaveAttribute('aria-current', 'location')
    })

    it('does not prevent modifier clicks', () => {
      renderScrollSpy()
      const link = screen.getByText('Usage')
      const event = new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true })
      const preventDefaultSpy = vi.spyOn(event, 'preventDefault')
      act(() => {
        link.dispatchEvent(event)
      })
      expect(preventDefaultSpy).not.toHaveBeenCalled()
    })

    it('uses the same offset for sticky top', () => {
      const { container } = renderScrollSpy({ sticky: true, offsetTop: 48 })
      expect((container.firstChild as HTMLElement).style.top).toBe('48px')
    })
  })

  describe('scroll following', () => {
    it('keeps defaultActiveKey until the user scrolls, then follows the viewport', () => {
      MockIntersectionObserver.reset()
      vi.stubGlobal('IntersectionObserver', MockIntersectionObserver)
      const usage = document.getElementById('usage') as HTMLElement
      const intro = document.getElementById('intro') as HTMLElement
      const api = document.getElementById('api') as HTMLElement
      vi.spyOn(intro, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, -200, 100, 40))
      vi.spyOn(usage, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 4, 100, 40))
      vi.spyOn(api, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 400, 100, 40))

      renderScrollSpy({ defaultActiveKey: 'intro' })
      expect(screen.getByText('Intro')).toHaveAttribute('aria-current', 'location')

      const observer = MockIntersectionObserver.instances.at(-1)
      observer?.trigger([{ target: usage, isIntersecting: true }])
      expect(screen.getByText('Intro')).toHaveAttribute('aria-current', 'location')

      act(() => {
        scrollContainer.dispatchEvent(new Event('scroll'))
      })
      expect(screen.getByText('Usage')).toHaveAttribute('aria-current', 'location')
    })
  })

  it('migrates on updates when a stable getContainer getter or ancestor overflow changes with stable items', async () => {
    const outerA = makeEl('div', 'width:300px;height:200px;overflow-y:auto')
    const outerB = makeEl('div', 'width:300px;height:200px;overflow-y:auto')
    const bpOuter = makeEl('div', 'width:300px;height:200px;overflow-y:auto')
    const stableItems: ScrollSpyItem[] = [{ key: 'intro', href: '#intro', label: 'Intro' }]
    const bpHeading = document.createElement('h2')
    bpHeading.id = 'rs317-bp-heading'
    bpOuter.prepend(bpHeading)
    const bpItems: ScrollSpyItem[] = [
      { key: 'rs317-bp-heading', href: '#rs317-bp-heading', label: 'Bp' }
    ]
    let current = outerA
    const stableGetter = () => current
    const ta = trackListeners(outerA)
    const tb = trackListeners(outerB)
    const tbp = trackListeners(bpOuter)
    const tw = trackListeners(window)
    try {
      const { rerender, unmount } = render(
        <ScrollSpy items={stableItems} getContainer={stableGetter} />
      )
      await waitFor(() => expect(ta.net('scroll')).toBe(1))
      await new Promise((r) => setTimeout(r, 20))
      current = outerB
      await new Promise((r) => setTimeout(r, 30))
      expect(ta.net('scroll')).toBe(1)
      expect(tb.net('scroll')).toBe(0)
      rerender(<ScrollSpy items={stableItems} getContainer={stableGetter} className="tick-1" />)
      expect(tb.net('scroll')).toBe(1)
      expect(ta.net('scroll')).toBe(0)
      unmount()
      expect(tb.net('scroll')).toBe(0)

      const mountHost = document.createElement('div')
      bpOuter.appendChild(mountHost)
      const bpRender = render(<ScrollSpy items={bpItems} />, { container: mountHost })
      await waitFor(() => expect(tbp.net('scroll')).toBe(1))
      await new Promise((r) => setTimeout(r, 20))
      bpOuter.style.overflowY = 'visible'
      await new Promise((r) => setTimeout(r, 30))
      expect(tbp.net('scroll')).toBe(1)
      bpRender.rerender(<ScrollSpy items={bpItems} className="bp-tick" />)
      expect(tbp.net('scroll')).toBe(0)
      expect(tw.net('scroll')).toBe(1)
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

  it('creates the programmatic scroll lock once on demand across rerenders and disposes it on unmount', () => {
    scrollLockCounts.create = 0
    scrollLockCounts.dispose = 0
    const getContainer = () => scrollContainer
    const view = render(<ScrollSpy items={items} getContainer={getContainer} />)
    expect(scrollLockCounts.create).toBe(0)
    for (let i = 1; i <= 5; i++) {
      view.rerender(
        <ScrollSpy
          items={items}
          getContainer={getContainer}
          activeKey={i % 2 ? 'intro' : 'usage'}
        />
      )
    }
    expect(scrollLockCounts.create).toBe(0)
    fireEvent.click(screen.getByText('Usage'))
    expect(scrollLockCounts.create).toBe(1)
    for (let i = 6; i <= 10; i++) {
      view.rerender(
        <ScrollSpy
          items={items}
          getContainer={getContainer}
          activeKey={i % 2 ? 'intro' : 'usage'}
        />
      )
    }
    expect(scrollLockCounts.create).toBe(1)
    expect(scrollLockCounts.dispose).toBe(0)
    view.unmount()
    expect(scrollLockCounts.dispose).toBe(1)
  })
})
