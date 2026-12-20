/**
 * @vitest-environment happy-dom
 */

import { describe, expect, it, afterEach } from 'vitest'
import {
  captureActiveElement,
  focusElement,
  focusFirst,
  restoreFocus,
  isHTMLElement,
  getActiveElement,
  getMenuItems,
  handleMenuNavigation,
  focusFirstMenuItem,
  focusFirstMenuItemWhenVisible
} from '@expcat/tigercat-core'
import { restoreDropdownFocus } from '../../packages/core/src/internal/dropdown-focus'
import { createAdoptedElement } from '../utils/foreign-node'

describe('focus-utils', () => {
  let cleanup: HTMLElement[] = []

  const createElement = (tag: string = 'button'): HTMLElement => {
    const el = document.createElement(tag)
    document.body.appendChild(el)
    cleanup.push(el)
    return el
  }

  afterEach(() => {
    cleanup.forEach((el) => el.remove())
    cleanup = []
  })

  describe('isHTMLElement', () => {
    it('returns true for HTMLElement', () => {
      const el = document.createElement('div')
      expect(isHTMLElement(el)).toBe(true)
      const iframe = document.createElement('iframe')
      document.body.appendChild(iframe)
      cleanup.push(iframe)
      const button = iframe.contentDocument!.createElement('button')
      iframe.contentDocument!.body.appendChild(button)
      button.focus()
      expect(isHTMLElement(button)).toBe(true)
      expect(captureActiveElement(iframe.contentDocument!)).toBe(button)
    })

    it('returns true for an element adopted from another document', () => {
      // Created by another document and moved into this one: its prototypes stay in
      // the other realm, so every instanceof here fails while ownerDocument is ours.
      const adopted = createAdoptedElement('button')
      document.body.appendChild(adopted)
      cleanup.push(adopted)
      expect(adopted instanceof Element).toBe(false)
      expect(adopted.ownerDocument).toBe(document)
      expect(isHTMLElement(adopted)).toBe(true)
    })

    it('returns false for null', () => {
      expect(isHTMLElement(null)).toBe(false)
    })

    it('returns false for undefined', () => {
      expect(isHTMLElement(undefined)).toBe(false)
    })

    it('returns false for plain objects', () => {
      expect(isHTMLElement({})).toBe(false)
    })

    it('returns false for strings', () => {
      expect(isHTMLElement('div')).toBe(false)
    })

    it('returns false for numbers', () => {
      expect(isHTMLElement(123)).toBe(false)
    })
  })

  describe('getActiveElement', () => {
    it('returns the active element', () => {
      const btn = createElement('button')
      btn.focus()
      expect(getActiveElement(document)).toBe(btn)
    })

    it('returns null when no focusable element is active', () => {
      // Body is active by default, but it's not focusable in the same way
      const result = getActiveElement(document)
      // Result should be body or null depending on environment
      expect(result === null || result === document.body).toBe(true)
    })

    it('handles undefined document gracefully', () => {
      expect(getActiveElement(undefined)).toBe(null)
    })
  })

  describe('captureActiveElement', () => {
    it('captures the currently focused element', () => {
      const btn = createElement('button')
      btn.focus()
      const captured = captureActiveElement(document)
      expect(captured).toBe(btn)
    })

    it('returns null when nothing is focused', () => {
      document.body.focus()
      const captured = captureActiveElement(document)
      // May return body or null
      expect(captured === null || captured === document.body).toBe(true)
    })
  })

  describe('focusElement', () => {
    it('focuses an HTMLElement', () => {
      const btn = createElement('button')
      const result = focusElement(btn)
      expect(result).toBe(true)
      expect(document.activeElement).toBe(btn)
    })

    it('returns false for null', () => {
      expect(focusElement(null)).toBe(false)
    })

    it('returns false for undefined', () => {
      expect(focusElement(undefined)).toBe(false)
    })

    it('supports preventScroll option', () => {
      const btn = createElement('button')
      const result = focusElement(btn, { preventScroll: true })
      expect(result).toBe(true)
      expect(document.activeElement).toBe(btn)
    })

    it('returns false for element without focus method', () => {
      const fakeElement = { focus: undefined } as unknown as HTMLElement
      expect(focusElement(fakeElement)).toBe(false)
    })

    it('handles focus errors gracefully', () => {
      const fakeElement = {
        focus: () => {
          throw new Error('Focus failed')
        }
      } as unknown as HTMLElement
      expect(focusElement(fakeElement)).toBe(false)
    })
  })

  describe('focusFirst', () => {
    it('focuses the first non-null candidate', () => {
      const btn = createElement('button')
      const focused = focusFirst([null, undefined, btn])
      expect(focused).toBe(btn)
      expect(document.activeElement).toBe(btn)
    })

    it('returns the focused element', () => {
      const btn1 = createElement('button')
      const btn2 = createElement('button')
      const focused = focusFirst([btn1, btn2])
      expect(focused).toBe(btn1)
    })

    it('skips null and undefined candidates', () => {
      const btn = createElement('button')
      const focused = focusFirst([null, null, undefined, btn])
      expect(focused).toBe(btn)
    })

    it('returns null when no candidates can be focused', () => {
      const focused = focusFirst([null, undefined])
      expect(focused).toBe(null)
    })

    it('returns null for empty array', () => {
      const focused = focusFirst([])
      expect(focused).toBe(null)
    })

    it('supports preventScroll option', () => {
      const btn = createElement('button')
      const focused = focusFirst([btn], { preventScroll: true })
      expect(focused).toBe(btn)
    })
  })

  describe('restoreFocus', () => {
    it('restores focus to a previously captured element', () => {
      const a = createElement('button')
      const b = createElement('button')

      a.focus()
      const captured = captureActiveElement(document)

      b.focus()
      expect(document.activeElement).toBe(b)

      const restored = restoreFocus(captured)
      expect(restored).toBe(true)
      expect(document.activeElement).toBe(a)
    })

    it('returns false when previous is null', () => {
      expect(restoreFocus(null)).toBe(false)
    })

    it('returns false when previous is undefined', () => {
      expect(restoreFocus(undefined)).toBe(false)
    })

    it('supports preventScroll option', () => {
      const btn = createElement('button')
      btn.focus()
      const captured = captureActiveElement(document)

      createElement('button').focus()

      const restored = restoreFocus(captured, { preventScroll: true })
      expect(restored).toBe(true)
      expect(document.activeElement).toBe(btn)
    })
  })

  describe('integration scenarios', () => {
    it('handles modal focus trap pattern', () => {
      // Simulate: save focus → open modal → close modal → restore focus
      const trigger = createElement('button')
      trigger.focus()

      // Save focus before opening modal
      const savedFocus = captureActiveElement(document)
      expect(savedFocus).toBe(trigger)

      // Modal opens, focus moves to modal content
      const modalButton = createElement('button')
      focusElement(modalButton)
      expect(document.activeElement).toBe(modalButton)

      // Modal closes, restore focus
      const restored = restoreFocus(savedFocus)
      expect(restored).toBe(true)
      expect(document.activeElement).toBe(trigger)
    })

    it('leaves outside focus in place when Escape dismisses an initially open dropdown', () => {
      const trigger = createElement()
      const menu = createElement('div')
      const outside = createElement()
      outside.focus()

      restoreDropdownFocus(restoreFocus, null, menu, trigger)

      expect(document.activeElement).toBe(outside)
    })

    it('handles dropdown focus pattern', () => {
      const trigger = createElement('button')
      const option1 = createElement('button')
      const option2 = createElement('button')
      const option3 = createElement('button')

      // Focus trigger
      focusElement(trigger)
      expect(document.activeElement).toBe(trigger)

      // Open dropdown, focus first option
      const focused = focusFirst([option1, option2, option3])
      expect(focused).toBe(option1)
    })
  })

  describe('getMenuItems', () => {
    it('returns enabled menuitem, checkbox, and radio items in DOM order', () => {
      const container = document.createElement('div')
      const item1 = document.createElement('button')
      item1.setAttribute('role', 'menuitem')
      const item2 = document.createElement('button')
      item2.setAttribute('role', 'menuitemradio')
      item2.setAttribute('disabled', '')
      const item3 = document.createElement('button')
      item3.setAttribute('role', 'menuitemcheckbox')
      const item4 = document.createElement('button')
      item4.setAttribute('role', 'menuitemradio')
      container.append(item1, item2, item3, item4)
      document.body.appendChild(container)
      cleanup.push(container)

      const items = getMenuItems(container)
      expect(items).toEqual([item1, item3, item4])
    })

    it('skips menuitems with aria-disabled even when the value is empty', () => {
      const container = document.createElement('div')
      const item1 = document.createElement('button')
      item1.setAttribute('role', 'menuitem')
      const item2 = document.createElement('a')
      item2.setAttribute('role', 'menuitem')
      item2.setAttribute('aria-disabled', '')
      const item3 = document.createElement('a')
      item3.setAttribute('role', 'menuitem')
      item3.setAttribute('aria-disabled', 'true')
      container.append(item1, item2, item3)
      document.body.appendChild(container)
      cleanup.push(container)

      expect(getMenuItems(container)).toEqual([item1])
    })

    it('skips menuitems inside a hidden nested menu', () => {
      const container = document.createElement('div')
      const menu = document.createElement('div')
      menu.setAttribute('role', 'menu')
      const item1 = document.createElement('button')
      item1.setAttribute('role', 'menuitem')
      const subWrap = document.createElement('div')
      subWrap.hidden = true
      const subMenu = document.createElement('div')
      subMenu.setAttribute('role', 'menu')
      const hiddenItem = document.createElement('button')
      hiddenItem.setAttribute('role', 'menuitem')
      subMenu.appendChild(hiddenItem)
      subWrap.appendChild(subMenu)
      menu.append(item1, subWrap)
      container.appendChild(menu)
      document.body.appendChild(container)
      cleanup.push(container)

      expect(getMenuItems(container)).toEqual([item1])
    })
  })

  describe('handleMenuNavigation', () => {
    const createMenu = () => {
      const container = document.createElement('div')
      const items = Array.from({ length: 3 }, () => {
        const b = document.createElement('button')
        b.setAttribute('role', 'menuitem')
        container.appendChild(b)
        return b
      })
      document.body.appendChild(container)
      cleanup.push(container)
      return { container, items }
    }

    it('ArrowDown moves focus to next item', () => {
      const { container, items } = createMenu()
      items[0].focus()
      const event = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })
      const handled = handleMenuNavigation(container, event)
      expect(handled).toBe(true)
      expect(document.activeElement).toBe(items[1])
    })

    it('ArrowUp moves focus to previous item', () => {
      const { container, items } = createMenu()
      items[2].focus()
      const event = new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true })
      handleMenuNavigation(container, event)
      expect(document.activeElement).toBe(items[1])
    })

    it('Home moves focus to first item', () => {
      const { container, items } = createMenu()
      items[2].focus()
      const event = new KeyboardEvent('keydown', { key: 'Home', bubbles: true })
      handleMenuNavigation(container, event)
      expect(document.activeElement).toBe(items[0])
    })

    it('End moves focus to last item', () => {
      const { container, items } = createMenu()
      items[0].focus()
      const event = new KeyboardEvent('keydown', { key: 'End', bubbles: true })
      handleMenuNavigation(container, event)
      expect(document.activeElement).toBe(items[2])
    })

    it('wraps from last to first on ArrowDown', () => {
      const { container, items } = createMenu()
      items[2].focus()
      const event = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })
      handleMenuNavigation(container, event)
      expect(document.activeElement).toBe(items[0])
    })

    it('returns false for unhandled keys', () => {
      const { container } = createMenu()
      const event = new KeyboardEvent('keydown', { key: 'a', bubbles: true })
      expect(handleMenuNavigation(container, event)).toBe(false)
    })
  })

  describe('focusFirstMenuItem', () => {
    it('focuses the first menuitem in the container', () => {
      const container = document.createElement('div')
      const item = document.createElement('button')
      item.setAttribute('role', 'menuitem')
      container.appendChild(item)
      document.body.appendChild(container)
      cleanup.push(container)

      const result = focusFirstMenuItem(container)
      expect(result).toBe(true)
      expect(document.activeElement).toBe(item)
    })

    it('returns false when no menuitems exist', () => {
      const container = document.createElement('div')
      document.body.appendChild(container)
      cleanup.push(container)

      expect(focusFirstMenuItem(container)).toBe(false)
    })
  })

  describe('focusFirstMenuItemWhenVisible', () => {
    it('focuses once the panel is no longer hidden', () => {
      const container = document.createElement('div')
      container.hidden = true
      const item = document.createElement('button')
      item.setAttribute('role', 'menuitem')
      container.appendChild(item)
      document.body.appendChild(container)
      cleanup.push(container)

      const frames: FrameRequestCallback[] = []
      const originalRaf = globalThis.requestAnimationFrame
      globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) => {
        frames.push(cb)
        return frames.length
      }) as typeof requestAnimationFrame
      try {
        expect(focusFirstMenuItemWhenVisible(container, 3)).toBe(false)
        expect(document.activeElement).not.toBe(item)
        container.hidden = false
        frames[0]?.(0)
        expect(document.activeElement).toBe(item)
      } finally {
        globalThis.requestAnimationFrame = originalRaf
      }
    })
  })
})
