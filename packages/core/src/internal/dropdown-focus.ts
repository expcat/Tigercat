export function restoreDropdownFocus(
  restoreFocus: typeof import('../utils/focus-utils').restoreFocus,
  previous: HTMLElement | null,
  escapeMenu: HTMLElement | null,
  trigger: HTMLElement | null
): void {
  if (previous) {
    restoreFocus(previous)
    return
  }

  // An initially open menu has no saved opener. Its portal may live in another document.
  if (!escapeMenu?.contains(escapeMenu.ownerDocument.activeElement) || !trigger?.isConnected) return
  if (
    trigger.closest(
      ':disabled,[disabled],[aria-disabled="true"],[hidden],[inert],[aria-hidden="true"]'
    ) ||
    trigger.checkVisibility?.({ visibilityProperty: true }) === false
  ) {
    return
  }

  // A custom trigger with tabindex="-1" can receive focus even though Tab skips it.
  if (trigger.tabIndex >= 0 || trigger.hasAttribute('tabindex') || trigger.isContentEditable) {
    restoreFocus(trigger, { preventScroll: true })
  }
}
