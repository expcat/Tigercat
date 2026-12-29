// [role^=menuitem] covers menuitem, menuitemcheckbox, and menuitemradio.
export const TREE_INLINE_CONTROL_SELECTOR =
  'input,button,select,textarea,summary,a[href],[contenteditable]:not([contenteditable=false]),[role=button],[role=checkbox],[role=switch],[role=link],[role^=menuitem],[role=option],[role=tab],[role=slider],[role=spinbutton],[role=textbox],[role=combobox]'

const TREE_ROW_CLICK_CONTROL_SELECTOR = `${TREE_INLINE_CONTROL_SELECTOR},label`

export function isTreeRowEventTarget(event: {
  target: EventTarget | null
  currentTarget: EventTarget | null
}): boolean {
  const raw = event.target as Element | null
  const target = typeof raw?.closest === 'function' ? raw : raw?.parentElement
  if (!target) return false
  const rowEl = target.closest('[data-tiger-treeitem-key]')
  if (!rowEl || rowEl !== event.currentTarget) return false
  const control = target.closest(TREE_ROW_CLICK_CONTROL_SELECTOR)
  return !(
    control && !(control.parentElement === rowEl && control.getAttribute('aria-hidden') === 'true')
  )
}

export function shouldPreventTreeRowMouseDown(event: {
  target: EventTarget | null
  currentTarget: EventTarget | null
}): boolean {
  const raw = event.target as Element | null
  const target = typeof raw?.closest === 'function' ? raw : raw?.parentElement
  if (!target || target.closest('input,button,select,textarea,summary,a[href]')) return false
  const tabIndex =
    'tabIndex' in target && typeof target.tabIndex === 'number' ? target.tabIndex : -1
  if (tabIndex >= 0 || target.closest('[contenteditable]:not([contenteditable=false])')) {
    return false
  }
  const rowEl = target.closest('[data-tiger-treeitem-key]')
  if (!rowEl || rowEl !== event.currentTarget) return false
  const control = target.closest(TREE_ROW_CLICK_CONTROL_SELECTOR)
  return Boolean(
    control && !(control.parentElement === rowEl && control.getAttribute('aria-hidden') === 'true')
  )
}

export function hasTreeInlineDescendantFocus(targetRow: HTMLElement | null | undefined): boolean {
  if (!targetRow?.isConnected) return false
  const treeRoot = targetRow.closest('[data-tiger-tree-root]')
  const active = targetRow.ownerDocument.activeElement as HTMLElement | null
  if (!active || active === targetRow || !treeRoot?.contains(active)) {
    return false
  }
  if (active.hasAttribute('data-tiger-treeitem-key')) {
    return active.closest('[data-tiger-tree-root]') !== treeRoot
  }
  const rowEl = active.closest('[data-tiger-treeitem-key]')
  const control = active.closest(TREE_INLINE_CONTROL_SELECTOR)
  return rowEl !== control?.parentElement || control?.getAttribute('aria-hidden') !== 'true'
}
