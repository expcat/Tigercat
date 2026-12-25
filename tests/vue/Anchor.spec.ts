/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/vue'
import { defineComponent, h, nextTick, ref } from 'vue'
import userEvent from '@testing-library/user-event'
import { Anchor, AnchorLink } from '@expcat/tigercat-vue/Anchor'
import { expectNoA11yViolationsIsolated } from '../utils'
import { MockIntersectionObserver } from '../utils/mock-observers'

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
describe('Anchor', () => {
  let scrollContainer: HTMLDivElement

  beforeEach(() => {
    scrollContainer = document.createElement('div')
    scrollContainer.style.height = '200px'
    scrollContainer.style.overflow = 'auto'
    scrollContainer.innerHTML = `
      <div style="height: 2000px">
        <div id="section1" style="margin-top: 100px">Content 1</div>
        <div id="section2" style="margin-top: 500px">Content 2</div>
      </div>
    `
    document.body.appendChild(scrollContainer)
  })

  afterEach(() => {
    document.body.removeChild(scrollContainer)
  })

  describe('Rendering', () => {
    it('lets keyboard navigation be cancelled and tracks a stable getter reading external state', async () => {
      const scroll = vi.spyOn(scrollContainer, 'scrollTo')
      const replace = vi.spyOn(window.history, 'replaceState')
      const active = ref('#section1')
      const getCurrentAnchor = () => active.value
      render(Anchor, {
        props: {
          affix: false,
          getContainer: () => scrollContainer,
          getCurrentAnchor,
          onClick: (event: Event, href: string) => {
            event.preventDefault()
            active.value = href
          }
        },
        slots: {
          default: () => [
            h(AnchorLink, { href: '#section1', title: 'Overview' }),
            h(AnchorLink, { href: '#section2', title: 'Members' }),
            h(AnchorLink, { href: '#not-mounted', title: 'Activity' })
          ]
        }
      })
      const members = screen.getByRole('link', { name: 'Members' })
      active.value = '#section2'
      await waitFor(() => expect(members).toHaveAttribute('aria-current', 'location'))
      const activity = screen.getByRole('link', { name: 'Activity' })
      for (const link of [members, activity]) {
        link.focus()
        await userEvent.keyboard('{Enter}')
        expect(link).toHaveFocus()
        expect(link).toHaveAttribute('aria-current', 'location')
      }
      expect(screen.getByRole('link', { name: 'Members' })).toBe(members)
      expect(scroll).not.toHaveBeenCalled()
      expect(replace).not.toHaveBeenCalled()
      scroll.mockRestore()
      replace.mockRestore()
    })
    it('should render with default props', () => {
      const { container } = render(Anchor, {
        props: {
          getContainer: () => scrollContainer
        },
        slots: {
          default: () => [
            h(AnchorLink, { href: '#section1', title: 'Link 1' }),
            h(AnchorLink, { href: '#section2', title: 'Link 2' })
          ]
        }
      })

      expect(screen.getByText('Link 1')).toBeInTheDocument()
      expect(screen.getByText('Link 2')).toBeInTheDocument()
      expect(screen.getByRole('navigation')).toHaveClass('relative')
    })

    it('does not use a naked fixed class for default affix', () => {
      render(Anchor, {
        props: { affix: true, getContainer: () => scrollContainer },
        slots: {
          default: () => [h(AnchorLink, { href: '#section1', title: 'Link 1' })]
        }
      })

      expect(screen.getByRole('navigation')).not.toHaveClass('fixed')
    })

    it('should not render with affix class when affix is false', () => {
      render(Anchor, {
        props: { affix: false, getContainer: () => scrollContainer },
        slots: {
          default: () => [h(AnchorLink, { href: '#section1', title: 'Link 1' })]
        }
      })

      expect(screen.getByRole('navigation')).not.toHaveClass('fixed')
    })

    it('should render with vertical direction by default', () => {
      render(Anchor, {
        props: { getContainer: () => scrollContainer, affix: false },
        slots: {
          default: () => [h(AnchorLink, { href: '#section1', title: 'Link 1' })]
        }
      })

      const linkList = screen.getByRole('navigation').querySelector('ul')
      expect(linkList).toHaveClass('ps-4')
      expect(linkList).toHaveClass('space-y-2')
    })

    it('should render with horizontal direction', () => {
      render(Anchor, {
        props: { orientation: 'horizontal', getContainer: () => scrollContainer, affix: false },
        slots: {
          default: () => [h(AnchorLink, { href: '#section1', title: 'Link 1' })]
        }
      })

      const linkList = screen.getByRole('navigation').querySelector('ul')
      expect(linkList).toHaveClass('flex')
      expect(linkList).toHaveClass('gap-x-4')
    })

    it('should apply custom className', () => {
      render(Anchor, {
        props: { className: 'custom-class', getContainer: () => scrollContainer, affix: false },
        slots: {
          default: () => [h(AnchorLink, { href: '#section1', title: 'Section 1' })]
        }
      })

      expect(screen.getByRole('navigation')).toHaveClass('custom-class')
    })
  })

  describe('AnchorLink', () => {
    it('should render link with title prop', () => {
      render(Anchor, {
        props: { getContainer: () => scrollContainer },
        slots: {
          default: () => [h(AnchorLink, { href: '#section1', title: 'My Title' })]
        }
      })

      const link = screen.getByText('My Title')
      expect(link).toBeInTheDocument()
      expect(link.tagName).toBe('A')
    })

    it('should render link with slot content', () => {
      render(Anchor, {
        props: { getContainer: () => scrollContainer },
        slots: {
          default: () => [h(AnchorLink, { href: '#section1' }, () => h('span', 'Custom Content'))]
        }
      })

      expect(screen.getByText('Custom Content')).toBeInTheDocument()
    })

    it('should have correct href attribute', () => {
      render(Anchor, {
        props: { getContainer: () => scrollContainer },
        slots: {
          default: () => [h(AnchorLink, { href: '#my-section', title: 'Link' })]
        }
      })

      const link = screen.getByText('Link')
      expect(link).toHaveAttribute('href', '#my-section')
    })

    it('should have data-anchor-href attribute', () => {
      render(Anchor, {
        props: { getContainer: () => scrollContainer },
        slots: {
          default: () => [h(AnchorLink, { href: '#my-section', title: 'Link' })]
        }
      })

      const link = screen.getByText('Link')
      expect(link).toHaveAttribute('data-anchor-href', '#my-section')
    })

    it.each([
      ['_blank', 'nofollow noopener noreferrer'],
      ['_self', 'nofollow']
    ])('preserves caller rel and secures target %s', (target, rel) => {
      render(Anchor, {
        props: { getContainer: () => scrollContainer },
        slots: {
          default: () => [
            h(AnchorLink, { href: '#section1', title: 'Link', target, rel: 'nofollow' })
          ]
        }
      })

      const link = screen.getByText('Link')
      expect(link).toHaveAttribute('target', target)
      expect(link).toHaveAttribute('rel', rel)
    })

    it('should apply custom className', () => {
      render(Anchor, {
        props: { getContainer: () => scrollContainer },
        slots: {
          default: () => [h(AnchorLink, { href: '#section1', title: 'Link', className: 'my-link' })]
        }
      })

      const link = screen.getByText('Link')
      expect(link).toHaveClass('my-link')
    })
  })

  describe('Events', () => {
    it('should emit click event when link is clicked', async () => {
      const onClick = vi.fn()

      render(Anchor, {
        props: { onClick, getContainer: () => scrollContainer },
        slots: {
          default: () => [h(AnchorLink, { href: '#section1', title: 'Link' })]
        }
      })

      const link = screen.getByText('Link')
      await fireEvent.click(link)

      expect(onClick).toHaveBeenCalledTimes(1)
      expect(onClick).toHaveBeenCalledWith(expect.any(Event), '#section1')
    })

    it('emits change when a link is clicked', async () => {
      const onChange = vi.fn()

      render(Anchor, {
        props: { affix: false, onChange, getContainer: () => scrollContainer },
        slots: {
          default: () => [
            h(AnchorLink, { href: '#section1', title: 'Link 1' }),
            h(AnchorLink, { href: '#section2', title: 'Link 2' })
          ]
        }
      })

      await fireEvent.click(screen.getByText('Link 2'))
      expect(onChange).toHaveBeenCalledWith('#section2')
      expect(screen.getByText('Link 2')).toHaveAttribute('aria-current', 'location')
    })

    it('should prevent default behavior on link click', async () => {
      render(Anchor, {
        props: { getContainer: () => scrollContainer },
        slots: {
          default: () => [h(AnchorLink, { href: '#section1', title: 'Link' })]
        }
      })

      const link = screen.getByText('Link')
      const event = new MouseEvent('click', { bubbles: true, cancelable: true })
      const preventDefaultSpy = vi.spyOn(event, 'preventDefault')

      link.dispatchEvent(event)

      expect(preventDefaultSpy).toHaveBeenCalled()
    })
  })

  describe('Ink Indicator', () => {
    it('positions horizontal ink from the right edge in RTL', async () => {
      render(Anchor, {
        props: {
          affix: false,
          orientation: 'horizontal',
          style: { direction: 'rtl' },
          getContainer: () => scrollContainer
        },
        slots: {
          default: () => [
            h(AnchorLink, { href: '#section1', title: 'Link 1' }),
            h(AnchorLink, { href: '#section2', title: 'Link 2' })
          ]
        }
      })
      const nav = screen.getByRole('navigation')
      const link = screen.getByRole('link', { name: 'Link 2' })
      vi.spyOn(nav, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 0, 300, 40))
      vi.spyOn(link, 'getBoundingClientRect').mockReturnValue(new DOMRect(300, 0, 100, 40))

      await fireEvent.click(link)

      expect(link).toHaveAttribute('aria-current', 'location')
      expect(nav.querySelector('div > div')).toHaveStyle({
        insetInlineStart: '0px',
        width: '100px'
      })
    })

    it('should show ink indicator when affix is false', () => {
      const { container } = render(Anchor, {
        props: { affix: false, getContainer: () => scrollContainer },
        slots: {
          default: () => [h(AnchorLink, { href: '#section1', title: 'Section 1' })]
        }
      })

      // Ink container should be present
      const inkContainer = container.querySelector('[class*="--tiger-border"]')
      expect(inkContainer).toBeInTheDocument()
    })

    it('should not show ink indicator when affix is true and showInkInFixed is false', () => {
      const { container } = render(Anchor, {
        props: { affix: true, showInkInFixed: false, getContainer: () => scrollContainer },
        slots: {
          default: () => [h(AnchorLink, { href: '#section1', title: 'Section 1' })]
        }
      })

      // Ink container should not be present
      const inkContainer = container.querySelector('[class*="--tiger-border"]')
      expect(inkContainer).not.toBeInTheDocument()
    })

    it('should show ink indicator when affix is true and showInkInFixed is true', () => {
      const { container } = render(Anchor, {
        props: { affix: true, showInkInFixed: true, getContainer: () => scrollContainer },
        slots: {
          default: () => [h(AnchorLink, { href: '#section1', title: 'Section 1' })]
        }
      })

      // Ink container should be present
      const inkContainer = container.querySelector('[class*="--tiger-border"]')
      expect(inkContainer).toBeInTheDocument()
    })
  })

  describe('Props', () => {
    it('should use custom getContainer', async () => {
      const customContainer = document.createElement('div')
      const getContainer = vi.fn(() => customContainer)

      render(Anchor, {
        props: { getContainer },
        slots: {
          default: () => [h(AnchorLink, { href: '#section1', title: 'Link' })]
        }
      })

      await waitFor(() => {
        expect(getContainer).toHaveBeenCalled()
      })
    })

    it('should emit change event when active link is detected on scroll', async () => {
      const onChange = vi.fn()

      render(Anchor, {
        props: {
          getContainer: () => scrollContainer,
          onChange
        },
        slots: {
          default: () => [
            h(AnchorLink, { href: '#section1', title: 'Link 1' }),
            h(AnchorLink, { href: '#section2', title: 'Link 2' })
          ]
        }
      })

      // The scroll handler fires on mount and should detect the initial active link
      await waitFor(() => {
        expect(onChange).toHaveBeenCalled()
      })
    })
  })

  describe('Accessibility', () => {
    it('should render links as anchor elements', () => {
      render(Anchor, {
        props: { getContainer: () => scrollContainer },
        slots: {
          default: () => [
            h(AnchorLink, { href: '#section1', title: 'Section 1' }),
            h(AnchorLink, { href: '#section2', title: 'Section 2' })
          ]
        }
      })

      const links = screen.getAllByRole('link')
      expect(links).toHaveLength(2)
    })

    it('should have correct link text', () => {
      render(Anchor, {
        props: { getContainer: () => scrollContainer },
        slots: {
          default: () => [h(AnchorLink, { href: '#section1', title: 'Go to Section' })]
        }
      })

      const link = screen.getByRole('link', { name: 'Go to Section' })
      expect(link).toBeInTheDocument()
    })

    it('should have no accessibility violations', async () => {
      const { container } = render(Anchor, {
        props: { affix: false, getContainer: () => scrollContainer },
        slots: {
          default: () => [
            h(AnchorLink, { href: '#section1', title: 'Link 1' }),
            h(AnchorLink, { href: '#section2', title: 'Link 2' })
          ]
        }
      })
      expect(screen.getByRole('navigation')).toBeInTheDocument()
      await expectNoA11yViolationsIsolated(container)
    })
  })

  describe('AnchorLink href lifecycle', () => {
    beforeEach(() => {
      MockIntersectionObserver.reset()
      vi.stubGlobal('IntersectionObserver', MockIntersectionObserver)
    })

    afterEach(() => {
      vi.unstubAllGlobals()
    })

    // Wrapper exposes a reactive href so rerender() can mutate the child AnchorLink
    const HrefWrapper = defineComponent({
      props: { linkHref: { type: String, required: true } },
      setup(props) {
        return () =>
          h(
            Anchor,
            { getContainer: () => scrollContainer, affix: false },
            { default: () => [h(AnchorLink, { href: props.linkHref, title: 'Dynamic' })] }
          )
      }
    })

    const latestObservedIds = () => {
      const latest = MockIntersectionObserver.instances.at(-1)
      return latest ? latest.observe.mock.calls.map((call) => (call[0] as Element).id) : []
    }

    it('observes normalized hrefs on mount and when href changes dynamically', async () => {
      const { rerender } = render(HrefWrapper, { props: { linkHref: ' #section1 ' } })

      expect(screen.getByRole('link', { name: 'Dynamic' })).toHaveAttribute('href', '#section1')

      await waitFor(() => {
        expect(latestObservedIds()).toContain('section1')
      })

      await rerender({ linkHref: ' #section2 ' })

      expect(screen.getByRole('link', { name: 'Dynamic' })).toHaveAttribute('href', '#section2')

      // After the change the observer tracks the new target, not the stale one
      await waitFor(() => {
        expect(latestObservedIds()).toContain('section2')
      })
      expect(latestObservedIds()).not.toContain('section1')
    })
  })

  describe('Click lock', () => {
    beforeEach(() => {
      MockIntersectionObserver.reset()
      vi.stubGlobal('IntersectionObserver', MockIntersectionObserver)
      const first = document.getElementById('section1')
      const last = document.getElementById('section2')
      vi.spyOn(first as HTMLElement, 'getBoundingClientRect').mockReturnValue(
        new DOMRect(0, 0, 100, 40)
      )
      vi.spyOn(last as HTMLElement, 'getBoundingClientRect').mockReturnValue(
        new DOMRect(0, 800, 100, 40)
      )
    })

    afterEach(() => {
      vi.unstubAllGlobals()
    })

    it('keeps the clicked last link active while a first-href IO update fires', async () => {
      const onChange = vi.fn()
      render(Anchor, {
        props: {
          getContainer: () => scrollContainer,
          affix: false,
          onChange
        },
        slots: {
          default: () => [
            h(AnchorLink, { href: '#section1', title: 'Link 1' }),
            h(AnchorLink, { href: '#section2', title: 'Link 2' })
          ]
        }
      })

      await waitFor(() => {
        expect(MockIntersectionObserver.instances.length).toBeGreaterThan(0)
      })

      await fireEvent.click(screen.getByText('Link 2'))
      expect(screen.getByText('Link 2')).toHaveClass('font-medium')
      expect(screen.getByText('Link 1')).not.toHaveClass('font-medium')
      const changeCallsAfterClick = onChange.mock.calls.length

      const observer = MockIntersectionObserver.instances.at(-1)
      observer?.trigger([
        {
          target: document.getElementById('section1') as Element,
          isIntersecting: true
        },
        {
          target: document.getElementById('section2') as Element,
          isIntersecting: true
        }
      ])

      expect(screen.getByText('Link 2')).toHaveClass('font-medium')
      expect(screen.getByText('Link 1')).not.toHaveClass('font-medium')
      expect(onChange.mock.calls.length).toBe(changeCallsAfterClick)
    })
  })

  it('migrates on updates when a stable getContainer getter or ancestor overflow changes, never without render', async () => {
    const outerA = document.createElement('div')
    const outerB = document.createElement('div')
    const bpOuter = document.createElement('div')
    for (const el of [outerA, outerB, bpOuter]) {
      el.style.cssText = 'width:300px;height:200px;overflow-y:auto'
      document.body.appendChild(el)
    }
    let current = outerA
    const stableGetter = () => current
    const ta = trackListeners(outerA)
    const tb = trackListeners(outerB)
    const tbp = trackListeners(bpOuter)
    const tw = trackListeners(window)
    const slot = () => h(AnchorLink, { href: '#section1', title: 'One' })
    try {
      const { rerender, unmount } = render(Anchor, {
        props: { affix: false, getContainer: stableGetter },
        slots: { default: slot }
      })
      await waitFor(() => expect(ta.net('scroll')).toBe(1))
      await nextTick()
      await new Promise((r) => setTimeout(r, 20))

      current = outerB
      await new Promise((r) => setTimeout(r, 30))
      expect(ta.net('scroll')).toBe(1)
      expect(tb.net('scroll')).toBe(0)

      await rerender({ affix: false, getContainer: stableGetter, class: 'tick-1' })
      await waitFor(() => expect(tb.net('scroll')).toBe(1))
      expect(ta.net('scroll')).toBe(0)
      unmount()
      expect(tb.net('scroll')).toBe(0)

      const mountHost = document.createElement('div')
      bpOuter.appendChild(mountHost)
      const bpRender = render(Anchor, {
        props: { affix: false },
        container: mountHost,
        slots: { default: slot }
      })
      await waitFor(() => expect(tbp.net('scroll')).toBe(1))
      await new Promise((r) => setTimeout(r, 20))
      bpOuter.style.overflowY = 'visible'
      await new Promise((r) => setTimeout(r, 30))
      expect(tbp.net('scroll')).toBe(1)
      expect(tw.net('scroll')).toBe(0)
      await bpRender.rerender({ affix: false, class: 'bp-tick' })
      await waitFor(() => expect(tw.net('scroll')).toBe(1))
      expect(tbp.net('scroll')).toBe(0)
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

  it('binds an implicit overflow ancestor once on mount and unbinds it symmetrically', async () => {
    const outer = document.createElement('div')
    outer.style.cssText = 'width:400px;height:300px;overflow:auto'
    const mountHost = document.createElement('div')
    outer.appendChild(mountHost)
    document.body.appendChild(outer)
    const tw = trackListeners(window)
    const adds = vi.spyOn(outer, 'addEventListener')
    const rems = vi.spyOn(outer, 'removeEventListener')
    const countType = (spy: typeof adds, type: string) =>
      spy.mock.calls.filter(([name]) => name === type).length
    const slot = () => [
      h(AnchorLink, { href: '#section1', title: 'One' }),
      h(AnchorLink, { href: '#section2', title: 'Two' })
    ]
    try {
      const { rerender, unmount } = render(Anchor, {
        props: { affix: false },
        container: mountHost,
        slots: { default: slot }
      })
      await new Promise((r) => setTimeout(r, 40))
      expect(countType(adds, 'scroll')).toBe(1)
      expect(countType(rems, 'scroll')).toBe(0)
      expect(tw.net('scroll')).toBe(0)

      await rerender({ affix: false, class: 'tick' })
      await new Promise((r) => setTimeout(r, 20))
      expect(countType(adds, 'scroll')).toBe(1)
      expect(countType(rems, 'scroll')).toBe(0)

      unmount()
      expect(countType(rems, 'scroll')).toBe(1)
      expect(tw.net('scroll')).toBe(0)
    } finally {
      adds.mockRestore()
      rems.mockRestore()
      tw.restore()
      outer.remove()
    }
  })
})
