/**
 * Menu select / open / search commits.
 * Vue/React bind DOM and controlled props; they must not copy this machine.
 */

import type { MenuFilterMode, MenuItem, MenuKey, MenuMode } from '../types/menu'
import { devWarn } from './dev-warn'
import {
  filterMenuItems,
  getMenuSearchExpandKeys,
  isKeyOpen,
  isKeySelected,
  menuKeyId,
  sameMenuKey,
  uniqueMenuKeys
} from './menu-utils'

export const EMPTY_MENU_KEYS: MenuKey[] = []

export function resolveMenuMode(mode: MenuMode, collapsed: boolean): MenuMode {
  return collapsed && mode === 'inline' ? 'vertical' : mode
}

export function resolveMenuCollapsed(mode: MenuMode, collapsed: boolean | undefined): boolean {
  if (!collapsed) return false
  if (mode === 'horizontal') {
    devWarn(
      'Menu.collapsed.horizontal',
      'Menu: `collapsed` applies to vertical/inline. Horizontal ignores it.'
    )
    return false
  }
  return true
}

/**
 * Collapsed menus never show the search field. `'auto'` means searchable
 * only while expanded; `true` is the same visually once collapsed.
 */
export function shouldShowMenuSearch(
  searchable: boolean | 'auto' | undefined,
  collapsed: boolean
): boolean {
  if (!searchable) return false
  if (collapsed) return false
  return searchable === true || searchable === 'auto'
}

export function resolveMenuSearchQuery(
  searchable: boolean | 'auto' | undefined,
  collapsed: boolean,
  searchValue: string
): string {
  if (collapsed && (searchable === true || searchable === 'auto')) return ''
  return searchValue
}

export function isSubmenuPopup(mode: MenuMode, collapsed: boolean): boolean {
  return mode === 'horizontal' || (mode === 'vertical' && collapsed)
}

export function nextSelectedKeys(current: readonly MenuKey[], key: MenuKey): MenuKey[] {
  if (isKeySelected(key, current)) {
    const kept = current.find((item) => sameMenuKey(item, key))
    return [kept ?? key]
  }
  return [key]
}

export function nextOpenKeys(options: {
  current: readonly MenuKey[]
  key: MenuKey
  openMultiple: boolean
  open?: boolean
}): MenuKey[] {
  const isOpen = isKeyOpen(options.key, options.current)
  const shouldOpen = options.open ?? !isOpen
  if (shouldOpen) {
    if (options.openMultiple) {
      return isOpen
        ? uniqueMenuKeys(options.current)
        : uniqueMenuKeys([...options.current, options.key])
    }
    return [options.key]
  }
  return uniqueMenuKeys(options.current).filter((item) => !sameMenuKey(item, options.key))
}

export function reconcileSearchOpenKeys(options: {
  openKeys: readonly MenuKey[]
  previousSearchExpandKeys: readonly MenuKey[]
  nextSearchExpandKeys: readonly MenuKey[]
}): { openKeys: MenuKey[]; searchExpandKeys: MenuKey[] } {
  const previousIds = new Set(options.previousSearchExpandKeys.map(menuKeyId))
  const userKeys = options.openKeys.filter((key) => !previousIds.has(menuKeyId(key)))
  const userKeyIds = new Set(userKeys.map(menuKeyId))
  const added = options.nextSearchExpandKeys.filter((key) => !userKeyIds.has(menuKeyId(key)))
  return {
    openKeys: uniqueMenuKeys([...userKeys, ...added]),
    searchExpandKeys: added
  }
}

export function resolveSearchFilter(options: {
  items: MenuItem[] | undefined
  query: string | undefined
  filterMode?: MenuFilterMode
}): { filtered: MenuItem[]; expandKeys: MenuKey[] } {
  const items = options.items ?? []
  const filtered = filterMenuItems(items, options.query, options.filterMode)
  return {
    filtered,
    expandKeys: getMenuSearchExpandKeys(items, options.query)
  }
}

/** Ancestors search must open, shown before the parent writes `openKeys` back. */
export function resolveDisplayedOpenKeys(options: {
  openKeys: readonly MenuKey[]
  searchExpandKeys: readonly MenuKey[]
}): MenuKey[] {
  if (options.searchExpandKeys.length === 0) return uniqueMenuKeys(options.openKeys)
  return uniqueMenuKeys([...options.openKeys, ...options.searchExpandKeys])
}

export function warnControlledSearchOpenKeys(options: {
  controlled: boolean
  openKeys: readonly MenuKey[]
  searchExpandKeys: readonly MenuKey[]
}): void {
  if (!options.controlled || options.searchExpandKeys.length === 0) return
  const missing = options.searchExpandKeys.filter((key) => !isKeyOpen(key, options.openKeys))
  if (missing.length === 0) return
  devWarn(
    'Menu.searchOpenKeys',
    'Menu: search opened ancestor keys before `openKeys` was written back. Accept `onOpenKeysChange` / `update:openKeys`.'
  )
}
