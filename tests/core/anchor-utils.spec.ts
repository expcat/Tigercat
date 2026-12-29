/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import {
  getAnchorTargetElement,
  getContainerScrollTop,
  getElementOffsetTop,
  findAnchorLinkElement,
  shouldHandleAnchorClick,
  replaceAnchorHash,
  scrollToAnchor,
  findActiveAnchorAtOffsetLine,
  findNearestAnchorToOffsetLine,
  createAnchorObserver,
  createProgrammaticScrollLock,
  getAnchorWrapperClasses,
  getAnchorInkContainerClasses,
  getAnchorInkActiveClasses,
  getAnchorLinkListClasses,
  getAnchorLinkClasses
} from '@expcat/tigercat-core'
import { MockIntersectionObserver } from '../utils/mock-observers'
import { findActiveAnchor } from '../../packages/core/src/utils/anchor-utils'

function hideScrollEnd(): () => void {
  const saved: Array<{ target: object; descriptor: PropertyDescriptor }> = []
  let current: object | null = window
  while (current) {
    if (Object.prototype.hasOwnProperty.call(current, 'onscrollend')) {
      const descriptor = Object.getOwnPropertyDescriptor(current, 'onscrollend')
      if (descriptor) saved.push({ target: current, descriptor })
      Reflect.deleteProperty(current, 'onscrollend')
    }
    current = Object.getPrototypeOf(current)
  }
  return () => {
    for (const entry of saved.reverse()) {
      Object.defineProperty(entry.target, 'onscrollend', entry.descriptor)
    }
  }
}

describe('anchor-utils', () => {
  let container: HTMLDivElement
  let section1: HTMLDivElement
  let section2: HTMLDivElement
  let section3: HTMLDivElement

  beforeEach(() => {
    // Create a scrollable container
    container = document.createElement('div')
    container.style.height = '200px'
    container.style.overflow = 'auto'
    container.style.position = 'relative'

    // Create content with sections
    const content = document.createElement('div')
    content.style.height = '2000px'
    content.style.position = 'relative'

    section1 = document.createElement('div')
    section1.id = 'section1'
    section1.style.position = 'absolute'
    section1.style.top = '100px'
    section1.style.height = '100px'

    section2 = document.createElement('div')
    section2.id = 'section2'
    section2.style.position = 'absolute'
    section2.style.top = '500px'
    section2.style.height = '100px'

    section3 = document.createElement('div')
    section3.id = 'section3'
    section3.style.position = 'absolute'
    section3.style.top = '900px'
    section3.style.height = '100px'

    content.appendChild(section1)
    content.appendChild(section2)
    content.appendChild(section3)
    container.appendChild(content)
    document.body.appendChild(container)
  })

  afterEach(() => {
    document.body.removeChild(container)
  })

  describe('getAnchorTargetElement', () => {
    it('should return element by href with #', () => {
      const element = getAnchorTargetElement('#section1')
      expect(element).toBe(section1)
    })

    it('should return null for invalid href', () => {
      expect(getAnchorTargetElement('')).toBeNull()
      expect(getAnchorTargetElement('section1')).toBeNull()
      expect(getAnchorTargetElement('#')).toBeNull()
    })

    it('should return null for non-existent element', () => {
      expect(getAnchorTargetElement('#nonexistent')).toBeNull()
    })
  })

  describe('getContainerScrollTop', () => {
    it('should return scroll top for element container', () => {
      container.scrollTop = 150
      expect(getContainerScrollTop(container)).toBe(150)
    })

    it('should return scroll top for window', () => {
      // Note: In happy-dom, window.scrollY may not work exactly as in a real browser
      expect(typeof getContainerScrollTop(window)).toBe('number')
    })
  })

  describe('shouldHandleAnchorClick', () => {
    it('handles a primary click when the section exists', () => {
      expect(shouldHandleAnchorClick({ button: 0 }, { hasTargetElement: true })).toBe(true)
    })

    it('lets modifier clicks and _blank through', () => {
      expect(
        shouldHandleAnchorClick({ button: 0, ctrlKey: true }, { hasTargetElement: true })
      ).toBe(false)
      expect(
        shouldHandleAnchorClick({ button: 0 }, { target: '_blank', hasTargetElement: true })
      ).toBe(false)
      expect(shouldHandleAnchorClick({ button: 0 }, { hasTargetElement: false })).toBe(false)
    })
  })

  describe('findAnchorLinkElement', () => {
    it('matches href by attribute equality instead of concatenating a selector', () => {
      const root = document.createElement('div')
      const link = document.createElement('a')
      link.setAttribute('data-anchor-href', '#a"b]')
      root.appendChild(link)
      expect(findAnchorLinkElement(root, '#a"b]')).toBe(link)
    })
  })

  describe('getElementOffsetTop', () => {
    it('should return offset top relative to container', () => {
      // In happy-dom, getBoundingClientRect may return 0s, so we check the function doesn't throw
      const offset = getElementOffsetTop(section1, container)
      expect(typeof offset).toBe('number')
    })
  })

  describe('findActiveAnchorAtOffsetLine', () => {
    const links = ['#a', '#b', '#c']
    const tops: Record<string, number> = {
      '#a': 10,
      '#b': 50,
      '#c': 120
    }
    const getTop = (href: string): number | null => tops[href] ?? null

    it('picks the last section at or above the offset line, not the first', () => {
      expect(findActiveAnchorAtOffsetLine(links, getTop, 50)).toBe('#b')
      expect(findActiveAnchorAtOffsetLine(links, getTop, 49)).toBe('#a')
      expect(findActiveAnchorAtOffsetLine(links, getTop, 120)).toBe('#c')
      expect(findActiveAnchorAtOffsetLine(links, getTop, 9)).toBe('#a')
    })

    it('moves the offset line with bounds at the same scrollTop', () => {
      // offset line = scrollTop + bounds; tops 10 / 50 / 120
      // scrollTop 48, bounds 0 → line 48 → #a stays active
      // scrollTop 48, bounds 5 → line 53 → #b
      expect(findActiveAnchorAtOffsetLine(links, getTop, 48)).toBe('#a')
      expect(findActiveAnchorAtOffsetLine(links, getTop, 48 + 5)).toBe('#b')
    })

    it('returns the first link when no section is at or above the line', () => {
      expect(findActiveAnchorAtOffsetLine(links, getTop, 0)).toBe('#a')
    })

    it('returns empty string for empty links', () => {
      expect(findActiveAnchorAtOffsetLine([], getTop, 50)).toBe('')
    })
  })

  describe('findNearestAnchorToOffsetLine', () => {
    const links = ['#a', '#b', '#c']
    const tops: Record<string, number> = {
      '#a': -113,
      '#b': 154,
      '#c': 421
    }
    const getTop = (href: string): number | null => tops[href] ?? null

    it('picks the heading closest to the line when the next one never reaches it', () => {
      expect(findNearestAnchorToOffsetLine(links, getTop, 49)).toBe('#b')
    })

    it('keeps the heading above the line when it is closer', () => {
      expect(findNearestAnchorToOffsetLine(links, getTop, 0)).toBe('#a')
    })

    it('returns empty string for empty links', () => {
      expect(findNearestAnchorToOffsetLine([], getTop, 49)).toBe('')
    })
  })

  describe('findActiveAnchor', () => {
    it('should return empty string for empty links array', () => {
      const result = findActiveAnchor([], container, 5, 0)
      expect(result).toBe('')
    })

    it('should return first link even if element does not exist', () => {
      const links = ['#nonexistent']
      const result = findActiveAnchor(links, container, 5, 0)
      expect(result).toBe('#nonexistent')
    })

    it('picks the last section at or above the offset line from rect space', () => {
      const links = ['#section1', '#section2', '#section3']
      const links12 = ['#section1', '#section2']
      const spies = [
        vi.spyOn(container, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 200)),
        vi
          .spyOn(section1, 'getBoundingClientRect')
          .mockImplementation(() => new DOMRect(0, 10 - container.scrollTop, 100, 20)),
        vi
          .spyOn(section2, 'getBoundingClientRect')
          .mockImplementation(() => new DOMRect(0, 50 - container.scrollTop, 100, 20)),
        vi
          .spyOn(section3, 'getBoundingClientRect')
          .mockImplementation(() => new DOMRect(0, 120 - container.scrollTop, 100, 20))
      ]

      try {
        // Content coordinates stay 10 / 50 / 120 regardless of scrollTop.
        container.scrollTop = 0
        expect(getElementOffsetTop(section1, container)).toBe(10)
        expect(getElementOffsetTop(section2, container)).toBe(50)
        expect(getElementOffsetTop(section3, container)).toBe(120)
        container.scrollTop = 600
        expect(getElementOffsetTop(section1, container)).toBe(10)
        expect(getElementOffsetTop(section2, container)).toBe(50)
        expect(getElementOffsetTop(section3, container)).toBe(120)

        // offsetLine = scrollTop + targetOffset + bounds (scrollTop = 0)
        container.scrollTop = 0
        expect(findActiveAnchor(links, container, 0, 0)).toBe('#section1')
        expect(findActiveAnchor(links, container, 5, 0)).toBe('#section1')
        expect(findActiveAnchor(links, container, 50, 0)).toBe('#section2')
        expect(findActiveAnchor(links, container, 120, 0)).toBe('#section3')
        expect(findActiveAnchor(links12, container, 10, 0)).toBe('#section1')
        expect(findActiveAnchor(links12, container, 0, 0)).toBe('#section1')

        // targetOffset moves the line even with bounds fixed (original 5/50 and 5/100 inputs)
        expect(findActiveAnchor(links12, container, 5, 50)).toBe('#section2')
        expect(findActiveAnchor(links12, container, 5, 100)).toBe('#section2')
        expect(findActiveAnchor(links, container, 0, 0)).toBe('#section1')
        expect(findActiveAnchor(links, container, 0, 50)).toBe('#section2')
        expect(findActiveAnchor(links, container, 0, 120)).toBe('#section3')

        // scrollTop moves the line with bounds/targetOffset fixed (original scrollTop 0/200/600)
        container.scrollTop = 20
        expect(findActiveAnchor(links, container, 5, 0)).toBe('#section1')
        container.scrollTop = 45
        expect(findActiveAnchor(links, container, 5, 0)).toBe('#section2')
        container.scrollTop = 115
        expect(findActiveAnchor(links, container, 5, 0)).toBe('#section3')
        container.scrollTop = 200
        expect(findActiveAnchor(links, container, 5, 0)).toBe('#section3')
        container.scrollTop = 600
        expect(findActiveAnchor(links, container, 5, 0)).toBe('#section3')
      } finally {
        container.scrollTop = 0
        for (const spy of spies) spy.mockRestore()
      }
    })
  })

  describe('createAnchorObserver', () => {
    beforeEach(() => {
      MockIntersectionObserver.reset()
      vi.stubGlobal('IntersectionObserver', MockIntersectionObserver)
    })

    afterEach(() => {
      vi.unstubAllGlobals()
    })

    it('reports the heading nearest to the offset line regardless of later document order', () => {
      const spy1 = vi
        .spyOn(section1, 'getBoundingClientRect')
        .mockReturnValue(new DOMRect(0, 1000, 100, 40))
      const spy2 = vi
        .spyOn(section2, 'getBoundingClientRect')
        .mockReturnValue(new DOMRect(0, 1100, 100, 40))
      const spy3 = vi
        .spyOn(section3, 'getBoundingClientRect')
        .mockReturnValue(new DOMRect(0, 1200, 100, 40))

      const onChange = vi.fn()
      const stop = createAnchorObserver(['#section1', '#section2', '#section3'], {
        offsetTop: 0,
        bounds: 5,
        onChange
      })

      try {
        expect(onChange).toHaveBeenLastCalledWith('#section1')

        // Offset line is 5 (offsetTop 0 + bounds 5): #section1 is 1px above the line,
        // #section3 is later in links and above the line at -30 (35px away).
        // Nearest picks #section1; last-at-offset-line would pick #section3.
        spy1.mockReturnValue(new DOMRect(0, 4, 100, 40))
        spy3.mockReturnValue(new DOMRect(0, -30, 100, 40))

        const observer = MockIntersectionObserver.instances.at(-1)
        expect(observer).toBeDefined()
        observer?.trigger([
          { target: section1, isIntersecting: true },
          { target: section3, isIntersecting: true }
        ])

        expect(onChange).toHaveBeenLastCalledWith('#section1')
      } finally {
        stop()
        spy1.mockRestore()
        spy2.mockRestore()
        spy3.mockRestore()
      }
    })
  })

  describe('createProgrammaticScrollLock', () => {
    beforeEach(() => {
      vi.useFakeTimers()
    })

    afterEach(() => {
      vi.useRealTimers()
      Reflect.deleteProperty(window, 'onscrollend')
    })

    it('ignores updates while locked and accepts them after idle', () => {
      const restore = hideScrollEnd()
      const target = document.createElement('div')
      const lock = createProgrammaticScrollLock(() => target)
      const accepted: string[] = []
      const apply = (href: string) => {
        if (lock.isLocked()) return
        accepted.push(href)
      }

      lock.lock()
      apply('#first')
      expect(accepted).toEqual([])
      expect(lock.isLocked()).toBe(true)

      vi.advanceTimersByTime(149)
      expect(lock.isLocked()).toBe(true)
      apply('#first')
      expect(accepted).toEqual([])

      vi.advanceTimersByTime(1)
      expect(lock.isLocked()).toBe(false)
      apply('#first')
      expect(accepted).toEqual(['#first'])
      restore()
    })

    it('subscribes only to scrollend when supported and ignores scroll until scrollend', () => {
      Object.defineProperty(window, 'onscrollend', {
        configurable: true,
        enumerable: true,
        writable: true,
        value: null
      })
      const target = document.createElement('div')
      const add = vi.spyOn(target, 'addEventListener')
      const remove = vi.spyOn(target, 'removeEventListener')
      const lock = createProgrammaticScrollLock(() => target)
      lock.lock()
      expect(add.mock.calls.filter(([type]) => type === 'scroll')).toHaveLength(0)
      expect(add.mock.calls.filter(([type]) => type === 'scrollend')).toHaveLength(1)
      target.dispatchEvent(new Event('scroll'))
      vi.advanceTimersByTime(500)
      expect(lock.isLocked()).toBe(true)
      target.dispatchEvent(new Event('scrollend'))
      expect(lock.isLocked()).toBe(false)
      expect(remove.mock.calls.filter(([type]) => type === 'scroll')).toHaveLength(0)
      expect(remove.mock.calls.filter(([type]) => type === 'scrollend')).toHaveLength(1)
      lock.dispose()
    })

    it('subscribes only to scroll and unlocks after idle when scrollend is unsupported', () => {
      const restore = hideScrollEnd()
      try {
        const target = document.createElement('div')
        const add = vi.spyOn(target, 'addEventListener')
        const remove = vi.spyOn(target, 'removeEventListener')
        const lock = createProgrammaticScrollLock(() => target)
        lock.lock()
        expect('onscrollend' in window).toBe(false)
        expect(add.mock.calls.filter(([type]) => type === 'scroll')).toHaveLength(1)
        expect(add.mock.calls.filter(([type]) => type === 'scrollend')).toHaveLength(0)
        vi.advanceTimersByTime(100)
        target.dispatchEvent(new Event('scroll'))
        vi.advanceTimersByTime(149)
        expect(lock.isLocked()).toBe(true)
        vi.advanceTimersByTime(1)
        expect(lock.isLocked()).toBe(false)
        expect(remove.mock.calls.filter(([type]) => type === 'scroll')).toHaveLength(1)
        expect(remove.mock.calls.filter(([type]) => type === 'scrollend')).toHaveLength(0)
        lock.dispose()
      } finally {
        restore()
      }
    })

    it('unlocks on scrollend when the event exists', () => {
      Object.defineProperty(window, 'onscrollend', {
        configurable: true,
        enumerable: true,
        writable: true,
        value: null
      })
      const target = document.createElement('div')
      const lock = createProgrammaticScrollLock(() => target)
      lock.lock()
      expect(lock.isLocked()).toBe(true)
      target.dispatchEvent(new Event('scrollend'))
      expect(lock.isLocked()).toBe(false)
    })

    it('resets idle on rapid lock so the last click wins', () => {
      const restore = hideScrollEnd()
      const target = document.createElement('div')
      const lock = createProgrammaticScrollLock(() => target)
      lock.lock()
      vi.advanceTimersByTime(100)
      lock.lock()
      vi.advanceTimersByTime(100)
      expect(lock.isLocked()).toBe(true)
      vi.advanceTimersByTime(50)
      expect(lock.isLocked()).toBe(false)
      restore()
    })

    it('unlocks after the safety timeout while scroll events keep resetting idle', () => {
      const target = document.createElement('div')
      const lock = createProgrammaticScrollLock(() => target)
      lock.lock()
      const interval = setInterval(() => {
        target.dispatchEvent(new Event('scroll'))
      }, 40)
      vi.advanceTimersByTime(1999)
      expect(lock.isLocked()).toBe(true)
      vi.advanceTimersByTime(1)
      expect(lock.isLocked()).toBe(false)
      clearInterval(interval)
    })
  })

  describe('replaceAnchorHash', () => {
    it('writes an absolute http(s) URL with the hash', () => {
      const replaceState = vi.spyOn(window.history, 'replaceState').mockImplementation(() => {})
      replaceAnchorHash('#spy-workflow')
      expect(replaceState).toHaveBeenCalledWith(
        window.history.state,
        '',
        `${window.location.href.split('#')[0]}#spy-workflow`
      )
    })

    it('does not throw when replaceState refuses the write', () => {
      vi.spyOn(window.history, 'replaceState').mockImplementation(() => {
        throw new DOMException(
          "Failed to execute 'replaceState' on 'History': A history state object with URL 'about:srcdoc' cannot be created",
          'SecurityError'
        )
      })
      expect(() => replaceAnchorHash('#spy-workflow')).not.toThrow()
    })

    it.each(['about:srcdoc', 'http://localhost/#/divider'])(
      'preserves the document URL when its fragment cannot be replaced: %s',
      (url) => {
        const happyDOM = (window as unknown as { happyDOM: { setURL: (url: string) => void } })
          .happyDOM
        const previous = window.location.href
        const replaceState = vi.spyOn(window.history, 'replaceState').mockImplementation(() => {})
        happyDOM.setURL(url)
        try {
          expect(window.location.href).toBe(url)
          replaceState.mockClear()
          replaceAnchorHash('#spy-workflow')
          expect(replaceState).not.toHaveBeenCalled()
        } finally {
          happyDOM.setURL(previous)
        }
      }
    )
  })

  describe('scrollToAnchor', () => {
    it('should call scrollTo on container for valid element', () => {
      const scrollToSpy = vi.spyOn(container, 'scrollTo').mockImplementation(() => {})
      const rectSpy = vi
        .spyOn(section1, 'getBoundingClientRect')
        .mockImplementation(() => new DOMRect(0, 100 - container.scrollTop, 100, 20))
      try {
        container.scrollTop = 0
        scrollToAnchor('#section1', container, 50)
        expect(scrollToSpy).toHaveBeenCalledTimes(1)
        expect(scrollToSpy).toHaveBeenLastCalledWith({ top: 50, behavior: 'smooth' })

        container.scrollTop = 120
        scrollToAnchor('#section1', container, 0)
        expect(scrollToSpy).toHaveBeenCalledTimes(2)
        expect(scrollToSpy).toHaveBeenLastCalledWith({ top: 100, behavior: 'smooth' })
      } finally {
        rectSpy.mockRestore()
        scrollToSpy.mockRestore()
      }
    })

    it('should not call scrollTo for non-existent element', () => {
      const scrollToSpy = vi.spyOn(container, 'scrollTo').mockImplementation(() => {})
      try {
        scrollToAnchor('#nonexistent', container, 0)
        expect(scrollToSpy).not.toHaveBeenCalled()
      } finally {
        scrollToSpy.mockRestore()
      }
    })

    it('should pass smooth behavior to scrollTo', () => {
      const scrollToSpy = vi.spyOn(container, 'scrollTo').mockImplementation(() => {})
      const rectSpy = vi
        .spyOn(section1, 'getBoundingClientRect')
        .mockImplementation(() => new DOMRect(0, 100 - container.scrollTop, 100, 20))
      try {
        container.scrollTop = 20
        scrollToAnchor('#section1', container, 0)
        expect(scrollToSpy).toHaveBeenCalledTimes(1)
        expect(scrollToSpy).toHaveBeenCalledWith({ top: 100, behavior: 'smooth' })
      } finally {
        rectSpy.mockRestore()
        scrollToSpy.mockRestore()
      }
    })
  })

  describe('CSS class generators', () => {
    describe('getAnchorWrapperClasses', () => {
      it('is in-flow relative and never a naked fixed', () => {
        expect(getAnchorWrapperClasses()).toContain('relative')
        expect(getAnchorWrapperClasses()).not.toContain('fixed')
        expect(getAnchorWrapperClasses('custom-class')).toContain('custom-class')
      })
    })

    describe('getAnchorInkContainerClasses', () => {
      it('should return vertical classes for vertical direction', () => {
        const classes = getAnchorInkContainerClasses('vertical')
        expect(classes).toContain('start-0')
        expect(classes).toContain('w-0.5')
      })

      it('should return horizontal classes for horizontal direction', () => {
        const classes = getAnchorInkContainerClasses('horizontal')
        expect(classes).toContain('bottom-0')
        expect(classes).toContain('h-0.5')
      })
    })

    describe('getAnchorInkActiveClasses', () => {
      it('should return vertical classes for vertical direction', () => {
        const classes = getAnchorInkActiveClasses('vertical')
        expect(classes).toContain('w-0.5')
        expect(classes).toContain('transition')
      })

      it('should return horizontal classes for horizontal direction', () => {
        const classes = getAnchorInkActiveClasses('horizontal')
        expect(classes).toContain('h-0.5')
        expect(classes).toContain('transition')
      })
    })

    describe('getAnchorLinkListClasses', () => {
      it('should return vertical classes for vertical direction', () => {
        const classes = getAnchorLinkListClasses('vertical')
        expect(classes).toContain('ps-4')
        expect(classes).toContain('space-y-2')
      })

      it('should return horizontal classes for horizontal direction', () => {
        const classes = getAnchorLinkListClasses('horizontal')
        expect(classes).toContain('flex')
        expect(classes).toContain('gap-x-4')
      })
    })

    describe('getAnchorLinkClasses', () => {
      it('should include active classes when active', () => {
        const classes = getAnchorLinkClasses(true).split(/\s+/)
        expect(classes).toContain('font-medium')
        expect(classes).toContain('aria-[current=location]:text-[var(--tiger-primary)]')
      })

      it('should not include active classes when not active', () => {
        const classes = getAnchorLinkClasses(false).split(/\s+/)
        expect(classes).not.toContain('font-medium')
      })

      it('should include custom className', () => {
        const classes = getAnchorLinkClasses(false, 'custom-link')
        expect(classes).toContain('custom-link')
      })

      it('should include base link styles', () => {
        const classes = getAnchorLinkClasses(false)
        expect(classes).toContain('text-sm')
        expect(classes).toContain('transition')
      })
    })
  })
})

describe('createAnchorObserver across realms', () => {
  it('finds headings in the root document and binds resize on its window with teardown', () => {
    const frame = document.createElement('iframe')
    document.body.appendChild(frame)
    try {
      const fwin = frame.contentWindow!
      const fdoc = frame.contentDocument!
      const heading = fdoc.createElement('h2')
      heading.id = 'frame-heading'
      fdoc.body.appendChild(heading)
      const add = vi.spyOn(fwin, 'addEventListener')
      const remove = vi.spyOn(fwin, 'removeEventListener')
      vi.stubGlobal('IntersectionObserver', undefined)
      const onChange = vi.fn()

      const stop = createAnchorObserver(['#frame-heading'], {
        rootWindow: fwin,
        holdUntilScroll: false,
        onChange
      })
      expect(add.mock.calls.some(([type]) => type === 'scroll')).toBe(true)
      expect(add.mock.calls.some(([type]) => type === 'resize')).toBe(true)
      fwin.dispatchEvent(new fwin.Event('resize'))
      expect(onChange).toHaveBeenCalledWith('#frame-heading')
      stop()
      expect(remove.mock.calls.filter(([type]) => type === 'scroll')).toHaveLength(
        add.mock.calls.filter(([type]) => type === 'scroll').length
      )
      expect(remove.mock.calls.filter(([type]) => type === 'resize')).toHaveLength(
        add.mock.calls.filter(([type]) => type === 'resize').length
      )
      vi.unstubAllGlobals()
    } finally {
      frame.remove()
    }
  })
})
