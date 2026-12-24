function isClippingOverflow(value: string): boolean {
  return value === 'hidden' || value === 'auto' || value === 'scroll' || value === 'clip'
}

/** Inline submenus are already clipped by ancestor menus; only hide when the panel itself is out of view. */
export function isPanelWithinClippingBounds(panel: HTMLElement): boolean {
  const view = panel.ownerDocument?.defaultView
  if (!view) return false
  const rect = panel.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return false
  let left = Math.max(0, rect.left)
  let top = Math.max(0, rect.top)
  let right = Math.min(view.innerWidth, rect.right)
  let bottom = Math.min(view.innerHeight, rect.bottom)
  let current = panel.parentElement
  while (current && current !== panel.ownerDocument.body) {
    const style = view.getComputedStyle(current)
    const bound = current.getBoundingClientRect()
    if (isClippingOverflow(style.overflowY)) {
      top = Math.max(top, bound.top)
      bottom = Math.min(bottom, bound.bottom)
    }
    if (isClippingOverflow(style.overflowX)) {
      left = Math.max(left, bound.left)
      right = Math.min(right, bound.right)
    }
    current = current.parentElement
  }
  return right > left && bottom > top
}
