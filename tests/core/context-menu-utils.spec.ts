/**
 * @vitest-environment node
 */

import { describe, expect, it } from 'vitest'
import {
  CONTEXT_MENU_ENTER_CLASS,
  CONTEXT_MENU_SUB_CHEVRON_PATH,
  createContextMenuVirtualReference,
  DROPDOWN_ENTER_CLASS,
  getContextMenuContainerClasses,
  getContextMenuItemClasses,
  getContextMenuMenuClasses,
  getContextMenuOpenPoint,
  getContextMenuSubTriggerClasses,
  getDropdownItemClasses,
  getDropdownMenuClasses,
  isContextMenuKeyboardEvent
} from '@expcat/tigercat-core'

describe('context-menu-utils', () => {
  describe('getContextMenuOpenPoint', () => {
    it('prefers pointer event coordinates', () => {
      expect(
        getContextMenuOpenPoint(
          { clientX: 80, clientY: 40 },
          { getBoundingClientRect: () => ({ left: 1, top: 2 }) }
        )
      ).toEqual({
        x: 80,
        y: 40
      })
    })

    it('falls back to an element rect when no event is given', () => {
      expect(
        getContextMenuOpenPoint(null, {
          getBoundingClientRect: () => ({ left: 12, top: 24 })
        })
      ).toEqual({ x: 12, y: 24 })
    })

    it('returns the origin when neither event nor element is available', () => {
      expect(getContextMenuOpenPoint(undefined, undefined)).toEqual({ x: 0, y: 0 })
    })

    it('reads client coordinates from an event', () => {
      expect(getContextMenuOpenPoint({ clientX: 3, clientY: 7 }, null)).toEqual({ x: 3, y: 7 })
    })
  })

  describe('createContextMenuVirtualReference', () => {
    it('exposes a zero-size reference at the cursor point without a DOM node', () => {
      const reference = createContextMenuVirtualReference({ x: 16, y: 32 })
      expect(reference.getBoundingClientRect()).toMatchObject({
        x: 16,
        y: 32,
        left: 16,
        top: 32,
        right: 16,
        bottom: 32,
        width: 0,
        height: 0
      })
      reference.setPoint({ x: 1, y: 2 })
      expect(reference.getBoundingClientRect()).toMatchObject({ left: 1, top: 2 })
    })
  })

  describe('isContextMenuKeyboardEvent', () => {
    it('treats ContextMenu and Shift+F10 as open keys', () => {
      expect(isContextMenuKeyboardEvent({ key: 'ContextMenu', shiftKey: false })).toBe(true)
      expect(isContextMenuKeyboardEvent({ key: 'F10', shiftKey: true })).toBe(true)
      expect(isContextMenuKeyboardEvent({ key: 'F10', shiftKey: false })).toBe(false)
      expect(isContextMenuKeyboardEvent({ key: 'Enter', shiftKey: false })).toBe(false)
    })
  })

  describe('class helpers', () => {
    it('reuses dropdown menu and item chrome', () => {
      expect(getContextMenuMenuClasses()).toContain(getDropdownMenuClasses())
      expect(getContextMenuItemClasses(true, true)).toContain(getDropdownItemClasses(true, true))
      expect(getContextMenuSubTriggerClasses(false)).toContain(
        getContextMenuItemClasses(false, false)
      )
      expect(getContextMenuContainerClasses()).toContain('tiger-context-menu')
      expect(CONTEXT_MENU_ENTER_CLASS).toBe(DROPDOWN_ENTER_CLASS)
      expect(CONTEXT_MENU_SUB_CHEVRON_PATH.length).toBeGreaterThan(0)
    })
  })
})
