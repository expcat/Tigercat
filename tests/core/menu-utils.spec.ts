import { describe, it, expect, vi, afterEach } from 'vitest'
import {
  createSubmenuHeightTransitionController,
  filterMenuItems,
  focusFirstChildItem,
  focusMenuEdge,
  getMenuButtons,
  getMenuClasses,
  getMenuItemClasses,
  getMenuItemIndent,
  getSubMenuTitleClasses,
  getMenuNavigationKeys,
  getMenuSearchExpandKeys,
  getInitialSubmenuHeightTransitionStyle,
  initRovingTabIndex,
  matchesMenuSearch,
  menuCollapsedIconClasses,
  menuItemIconClasses,
  moveFocusInMenu,
  normalizeMenuSearchQuery,
  submenuHeightTransitionClasses,
  type MenuItem,
  type SubmenuHeightTransitionElement
} from '@expcat/tigercat-core'
import {
  menuBaseClasses,
  menuDarkThemeClasses,
  menuLightThemeClasses
} from '../../packages/core/src/utils/menu-utils'

function createFrameScheduler() {
  let nextFrame = 1
  const callbacks = new Map<number, FrameRequestCallback>()
  const requestAnimationFrame = vi.fn((callback: FrameRequestCallback) => {
    const frame = nextFrame++
    callbacks.set(frame, callback)
    return frame
  })
  const cancelAnimationFrame = vi.fn((frame: number) => {
    callbacks.delete(frame)
  })

  return {
    requestAnimationFrame,
    cancelAnimationFrame,
    flush(frame = [...callbacks.keys()][0]) {
      const callback = callbacks.get(frame)
      callbacks.delete(frame)
      callback?.(16)
    }
  }
}

function createTransitionElement(scrollHeight = 96) {
  const listeners = new Map<string, EventListener>()
  const element = {
    scrollHeight,
    style: {
      height: '',
      opacity: '',
      overflow: ''
    },
    addEventListener: vi.fn((type: string, listener: EventListener) => {
      listeners.set(type, listener)
    }),
    removeEventListener: vi.fn((type: string, listener: EventListener) => {
      if (listeners.get(type) === listener) {
        listeners.delete(type)
      }
    })
  } as unknown as SubmenuHeightTransitionElement

  return {
    element,
    dispatchTransitionEnd(propertyName = 'height') {
      listeners.get('transitionend')?.({ target: element, propertyName } as unknown as Event)
    }
  }
}

describe('menu-utils submenu height transition', () => {
  it('returns initial styles for expanded and collapsed submenus', () => {
    expect(getInitialSubmenuHeightTransitionStyle(false)).toEqual({
      height: '0px',
      opacity: '0',
      overflow: 'hidden'
    })
    expect(getInitialSubmenuHeightTransitionStyle(true)).toEqual({
      height: 'auto',
      opacity: '1',
      overflow: 'hidden'
    })
  })

  it('uses height transition classes without max-height or grid rows', () => {
    expect(submenuHeightTransitionClasses).toContain('transition-[height,opacity]')
    expect(submenuHeightTransitionClasses).not.toContain('max-height')
    expect(submenuHeightTransitionClasses).not.toContain('grid-template-rows')
  })

  it('expands by measuring scrollHeight on an animation frame', () => {
    const scheduler = createFrameScheduler()
    const { element, dispatchTransitionEnd } = createTransitionElement(144)
    const controller = createSubmenuHeightTransitionController(element, {
      expanded: false,
      requestAnimationFrame: scheduler.requestAnimationFrame,
      cancelAnimationFrame: scheduler.cancelAnimationFrame
    })

    controller.update(true)

    expect(element.style.height).toBe('0px')
    expect(element.style.opacity).toBe('1')
    expect(scheduler.requestAnimationFrame).toHaveBeenCalledTimes(1)

    scheduler.flush()
    expect(element.style.height).toBe('144px')

    dispatchTransitionEnd()
    expect(element.style.height).toBe('auto')
  })

  it('collapses from measured height on an animation frame', () => {
    const scheduler = createFrameScheduler()
    const { element } = createTransitionElement(88)
    const controller = createSubmenuHeightTransitionController(element, {
      expanded: true,
      requestAnimationFrame: scheduler.requestAnimationFrame,
      cancelAnimationFrame: scheduler.cancelAnimationFrame
    })

    controller.update(false)

    expect(element.style.height).toBe('88px')
    expect(element.style.opacity).toBe('1')

    scheduler.flush()
    expect(element.style.height).toBe('0px')
    expect(element.style.opacity).toBe('0')
  })

  it('jumps to the end state when prefers-reduced-motion is set', () => {
    const scheduler = createFrameScheduler()
    const { element } = createTransitionElement(96)
    const controller = createSubmenuHeightTransitionController(element, {
      expanded: true,
      requestAnimationFrame: scheduler.requestAnimationFrame,
      cancelAnimationFrame: scheduler.cancelAnimationFrame,
      prefersReducedMotion: () => true
    })

    controller.update(false)

    expect(scheduler.requestAnimationFrame).not.toHaveBeenCalled()
    expect(element.style.height).toBe('0px')
    expect(element.style.opacity).toBe('0')
  })

  it('cancels pending frames and removes listeners when disposed', () => {
    const scheduler = createFrameScheduler()
    const { element } = createTransitionElement()
    const controller = createSubmenuHeightTransitionController(element, {
      expanded: false,
      requestAnimationFrame: scheduler.requestAnimationFrame,
      cancelAnimationFrame: scheduler.cancelAnimationFrame
    })

    controller.update(true)
    controller.dispose()

    expect(scheduler.cancelAnimationFrame).toHaveBeenCalledWith(1)
    expect(element.removeEventListener).toHaveBeenCalledWith('transitionend', expect.any(Function))
  })
})

describe('menu-utils search filtering', () => {
  const items: MenuItem[] = [
    { key: 'dashboard', label: 'Dashboard' },
    {
      key: 'admin',
      label: 'Administration',
      children: [
        { key: 'users', label: 'Users' },
        { key: 'roles', label: 'Roles' }
      ]
    },
    { key: 'settings', label: 'Settings' }
  ]

  it('normalizes search queries', () => {
    expect(normalizeMenuSearchQuery('  Users  ')).toBe('users')
  })

  it('matches labels case-insensitively', () => {
    expect(matchesMenuSearch('Dashboard', 'dash')).toBe(true)
    expect(matchesMenuSearch('Dashboard', 'settings')).toBe(false)
  })

  it('preserves ancestors of matching children', () => {
    expect(filterMenuItems(items, 'roles')).toEqual([
      {
        key: 'admin',
        label: 'Administration',
        children: [{ key: 'roles', label: 'Roles' }]
      }
    ])
  })

  it('keeps a matching parent as a submenu with its children', () => {
    const filtered = filterMenuItems(items, 'Administration')
    expect(filtered).toHaveLength(1)
    expect(filtered[0].key).toBe('admin')
    expect(filtered[0].children).toEqual([
      { key: 'users', label: 'Users' },
      { key: 'roles', label: 'Roles' }
    ])
  })

  it('match-only strips unmatched children of a matching parent', () => {
    const filtered = filterMenuItems(items, 'Administration', 'match-only')
    expect(filtered[0].children).toEqual([])
  })

  it('returns the original items for an empty query', () => {
    expect(filterMenuItems(items, '   ')).toBe(items)
  })

  it('collects ancestor keys that must open for a nested match', () => {
    expect(getMenuSearchExpandKeys(items, 'roles')).toEqual(['admin'])
    expect(getMenuSearchExpandKeys(items, 'Administration')).toEqual(['admin'])
    expect(getMenuSearchExpandKeys(items, '')).toEqual([])
  })
})

describe('menu-utils classes', () => {
  const LIGHT_TOKEN_LOCKS = [
    '[--tiger-surface:#ffffff]',
    '[--tiger-text:#111827]',
    '[--tiger-text-secondary:#6b7280]',
    '[--tiger-border:#e5e7eb]',
    '[--tiger-surface-muted:#f9fafb]'
  ] as const

  it('uses the collapsed width without retaining the default vertical min width', () => {
    const classes = getMenuClasses('vertical', 'light', true)

    expect(classes).toContain('w-[64px]')
    expect(classes).not.toContain('min-w-[64px]')
    expect(classes).not.toContain('min-w-[200px]')
  })

  it('centers a collapsed item without the expanded padding or submenu justify', () => {
    const item = getMenuItemClasses(false, false, 'light', true)
    const title = getSubMenuTitleClasses('light', false, { collapsed: true })

    for (const classes of [item, title]) {
      expect(classes).toContain('justify-center')
      expect(classes).toContain('px-2')
      expect(classes).not.toContain('px-4')
      expect(classes).not.toContain('justify-between')
    }

    expect(getMenuItemClasses(false, false, 'light', false)).toContain('px-4')
    expect(getSubMenuTitleClasses('light', false, { collapsed: false })).toContain(
      'justify-between'
    )
  })

  it('does not lock default light theme tokens to light hexes', () => {
    expect(menuLightThemeClasses).toBe('')

    for (const lock of LIGHT_TOKEN_LOCKS) {
      expect(menuLightThemeClasses).not.toContain(lock)
    }
  })

  it('lets default light menu classes inherit page tokens via menuBaseClasses', () => {
    const inline = getMenuClasses('inline', 'light')
    const vertical = getMenuClasses('vertical', 'light')

    for (const classes of [inline, vertical]) {
      expect(classes).toContain(menuBaseClasses)
      expect(classes).toContain('--tiger-surface')
      expect(classes).toContain('bg-[var(--tiger-surface)]')
      expect(classes).toContain('text-[var(--tiger-text)]')
      expect(classes).toContain('border-[var(--tiger-border)]')

      for (const lock of LIGHT_TOKEN_LOCKS) {
        expect(classes).not.toContain(lock)
      }
    }
  })

  it('keeps explicit dark theme as a forced chrome lock', () => {
    const classes = getMenuClasses('inline', 'dark')

    expect(menuDarkThemeClasses).toBe('dark')
    expect(menuDarkThemeClasses).not.toMatch(/#[0-9a-fA-F]{3,8}/)
    expect(classes).toContain(menuDarkThemeClasses)
    expect(classes).not.toMatch(/#[0-9a-fA-F]{3,8}/)
  })

  it('uses logical icon spacing instead of physical right margin', () => {
    expect(menuItemIconClasses.split(/\s+/)).toContain('me-2')
    expect(menuItemIconClasses.split(/\s+/)).not.toContain('mr-2')
    expect(menuCollapsedIconClasses.split(/\s+/)).not.toContain('me-2')
  })

  it('indents nested items from the inline start', () => {
    expect(getMenuItemIndent(1, 24)).toEqual({ paddingInlineStart: '24px' })
    expect(getMenuItemIndent(2, 24).paddingInlineStart).toBe('48px')
  })
})

describe('getMenuNavigationKeys', () => {
  it('uses horizontal arrows for a horizontal root menu', () => {
    expect(getMenuNavigationKeys('horizontal', true)).toMatchObject({
      nextKey: 'ArrowRight',
      prevKey: 'ArrowLeft',
      openKey: 'ArrowDown'
    })
  })

  it('flips horizontal next/prev under rtl', () => {
    expect(getMenuNavigationKeys('horizontal', true, 'rtl')).toMatchObject({
      nextKey: 'ArrowLeft',
      prevKey: 'ArrowRight',
      openKey: 'ArrowDown'
    })
  })

  it('uses vertical arrows for vertical and inline roots', () => {
    expect(getMenuNavigationKeys('vertical', true)).toMatchObject({
      nextKey: 'ArrowDown',
      prevKey: 'ArrowUp',
      openKey: 'ArrowRight',
      closeKey: 'ArrowLeft'
    })
    expect(getMenuNavigationKeys('inline', true, 'rtl')).toMatchObject({
      nextKey: 'ArrowDown',
      prevKey: 'ArrowUp',
      openKey: 'ArrowLeft',
      closeKey: 'ArrowRight'
    })
  })

  it('uses vertical arrows for non-root menus regardless of mode', () => {
    expect(getMenuNavigationKeys('horizontal', false)).toMatchObject({
      nextKey: 'ArrowDown',
      prevKey: 'ArrowUp'
    })
  })
})

describe('menu-utils roving tabindex helpers', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  /**
   * Build:
   *   <ul role="menu" id="root">
   *     <li><button data-tiger-menuitem>0</button></li>
   *     <li><button data-tiger-menuitem disabled>1</button></li>   (disabled → filtered)
   *     <li data-tiger-menu-hidden="true"><button data-tiger-menuitem>2</button></li> (hidden → filtered)
   *     <li class="title"><button data-tiger-menuitem data-tiger-selected="true">3</button>
   *       <ul role="menu"><li><button data-tiger-menuitem>3a</button></li></ul>  (nested → not in root)
   *     </li>
   *     <li><button data-tiger-menuitem>4</button></li>
   *   </ul>
   */
  function buildMenu(): HTMLElement {
    // Buttons render with an explicit tabindex="-1" (the roving baseline the
    // Menu component sets), since native <button> reports tabIndex 0 by default.
    document.body.innerHTML = `
      <ul role="menu" id="root">
        <li><button data-tiger-menuitem="true" id="b0" tabindex="-1">0</button></li>
        <li><button data-tiger-menuitem="true" id="b1" tabindex="-1" disabled>1</button></li>
        <li data-tiger-menu-hidden="true"><button data-tiger-menuitem="true" id="b2" tabindex="-1">2</button></li>
        <li class="title">
          <button data-tiger-menuitem="true" id="b3" tabindex="-1" data-tiger-selected="true">3</button>
          <ul role="menu" id="sub"><li><button data-tiger-menuitem="true" id="b3a" tabindex="-1">3a</button></li></ul>
        </li>
        <li><button data-tiger-menuitem="true" id="b4" tabindex="-1">4</button></li>
      </ul>
    `
    return document.getElementById('root') as HTMLElement
  }

  it('getMenuButtons returns only enabled, visible, direct items of the container', () => {
    const root = buildMenu()
    const ids = getMenuButtons(root).map((b) => b.id)
    expect(ids).toEqual(['b0', 'b3', 'b4'])
  })

  it('moveFocusInMenu moves roving focus forward and wraps, updating tabIndex', () => {
    const root = buildMenu()
    const items = getMenuButtons(root)
    moveFocusInMenu(items[0], 1)
    expect(document.activeElement).toBe(items[1])
    expect(items[1].tabIndex).toBe(0)
    expect(items[0].tabIndex).toBe(-1)
    expect(items[2].tabIndex).toBe(-1)

    // wrap from last back to first
    moveFocusInMenu(items[2], 1)
    expect(document.activeElement).toBe(items[0])
    expect(items[0].tabIndex).toBe(0)
  })

  it('moveFocusInMenu moves backward and wraps from first to last', () => {
    const root = buildMenu()
    const items = getMenuButtons(root)
    moveFocusInMenu(items[0], -1)
    expect(document.activeElement).toBe(items[items.length - 1])
    expect(items[items.length - 1].tabIndex).toBe(0)
  })

  it('focusMenuEdge focuses the first or last item', () => {
    const root = buildMenu()
    const items = getMenuButtons(root)
    focusMenuEdge(items[1], 'start')
    expect(document.activeElement).toBe(items[0])
    expect(items[0].tabIndex).toBe(0)

    focusMenuEdge(items[0], 'end')
    expect(document.activeElement).toBe(items[items.length - 1])
    expect(items[items.length - 1].tabIndex).toBe(0)
  })

  it('initRovingTabIndex sets tabindex 0 on the selected item, -1 on the rest', () => {
    const root = buildMenu()
    initRovingTabIndex(root)
    const items = getMenuButtons(root)
    // b3 is data-tiger-selected
    expect(items.find((b) => b.id === 'b3')?.tabIndex).toBe(0)
    expect(items.filter((b) => b.id !== 'b3').every((b) => b.tabIndex === -1)).toBe(true)
  })

  it('initRovingTabIndex falls back to the first item when none selected', () => {
    document.body.innerHTML = `
      <ul role="menu" id="root">
        <li><button data-tiger-menuitem="true" id="a" tabindex="-1">a</button></li>
        <li><button data-tiger-menuitem="true" id="b" tabindex="-1">b</button></li>
      </ul>
    `
    const root = document.getElementById('root') as HTMLElement
    initRovingTabIndex(root)
    const items = getMenuButtons(root)
    expect(items[0].tabIndex).toBe(0)
    expect(items[1].tabIndex).toBe(-1)
  })

  it('initRovingTabIndex is a no-op when an item already has tabindex 0', () => {
    const root = buildMenu()
    const items = getMenuButtons(root)
    items[2].tabIndex = 0
    initRovingTabIndex(root)
    // unchanged: b3 not forced to 0
    expect(items[2].tabIndex).toBe(0)
    expect(items.find((b) => b.id === 'b3')?.tabIndex).not.toBe(0)
  })

  it('focusFirstChildItem focuses the first item of the submenu under the title', () => {
    const _root = buildMenu()
    const title = document.getElementById('b3') as HTMLElement
    focusFirstChildItem(title)
    const first = document.getElementById('b3a') as HTMLButtonElement
    expect(document.activeElement).toBe(first)
    expect(first.tabIndex).toBe(0)
  })

  it('initRovingTabIndex re-pins when the current tab stop left the container', () => {
    const root = buildMenu()
    const items = getMenuButtons(root)
    items[0].tabIndex = 0
    const stray = document.createElement('button')
    stray.tabIndex = 0
    document.body.appendChild(stray)
    items[0].tabIndex = -1
    initRovingTabIndex(root)
    expect(items.find((b) => b.id === 'b3')?.tabIndex).toBe(0)
    expect(items.filter((b) => b.id !== 'b3').every((b) => b.tabIndex === -1)).toBe(true)
  })

  it('focusFirstChildItem uses the popup node when the list is not under the title', () => {
    document.body.innerHTML = `
      <button data-tiger-menuitem="true" id="title" tabindex="-1">Title</button>
      <ul role="menu" id="popup">
        <li><button data-tiger-menuitem="true" id="child" tabindex="-1">Child</button></li>
      </ul>
    `
    const title = document.getElementById('title') as HTMLElement
    const popup = document.getElementById('popup') as HTMLElement
    focusFirstChildItem(title, popup)
    const child = document.getElementById('child') as HTMLButtonElement
    expect(document.activeElement).toBe(child)
    expect(child.tabIndex).toBe(0)
  })
})
