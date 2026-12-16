import { focusElement } from '../utils/focus-utils'

const hourOptionSelector = '[data-tiger-timepicker-unit="hour"]:not([aria-disabled="true"])'

// The first enabled hour can have tabindex=-1 when the selected hour is disabled.
// Check the rendered layout so programmatic focus can still reach that option.
function hasVisibleBox(node: HTMLElement | null | undefined): node is HTMLElement {
  if (!node?.isConnected || node.closest('[hidden], [inert], [aria-hidden="true"]')) return false
  const visibility = node.ownerDocument.defaultView?.getComputedStyle(node).visibility
  if (visibility === 'hidden' || visibility === 'collapse') return false
  const { width, height } = node.getBoundingClientRect()
  return width > 0 && height > 0
}

function focusTimePickerPanel(panel: HTMLElement, crossesDocuments: boolean): boolean {
  if (!hasVisibleBox(panel)) return false

  const hours = Array.from(panel.querySelectorAll<HTMLElement>(hourOptionSelector))
  const desktopHour = hasVisibleBox(hours[0]?.parentElement)
    ? (hours.find((hour) => hour.getAttribute('aria-selected') === 'true' && hasVisibleBox(hour)) ??
      hours.find(hasVisibleBox))
    : undefined
  const select = panel.querySelector('select')
  const target =
    desktopHour ?? (hasVisibleBox(select) && !select.matches(':disabled') ? select : null)
  if (!target) return false

  const doc = panel.ownerDocument
  if (crossesDocuments && !doc.hasFocus()) {
    // Firefox can activate the iframe on the first focus() call and leave its body focused.
    const view = doc.defaultView
    if (view && view.parent !== view) view.focus()
  }
  if (doc.activeElement !== target) focusElement(target)
  if (doc.activeElement !== target) return false

  if (desktopHour) {
    panel
      .querySelectorAll<HTMLElement>(
        '[data-tiger-timepicker-unit][aria-selected="true"]:not([aria-disabled="true"])'
      )
      .forEach((option) => option.scrollIntoView({ block: 'nearest' }))
  }
  return true
}

type TimePickerPart = 'start' | 'end' | null

export function createTimePickerPanelFocus(): {
  update: (
    part: TimePickerPart,
    root: HTMLElement | null,
    panel: HTMLElement | null,
    positioned: boolean
  ) => void
  isMovingFrom: (target: EventTarget | null) => boolean
} {
  let previousPart: TimePickerPart = null
  let focused = false
  let movingFrom: Element | null = null

  return {
    update(part, root, panel, positioned) {
      if (part !== previousPart) {
        previousPart = part
        focused = false
      }
      if (!part || !panel || !positioned || focused) return

      // The browser clears relatedTarget when focus crosses documents.
      const crossesDocuments = root !== null && root.ownerDocument !== panel.ownerDocument
      const opener = root?.ownerDocument.activeElement ?? null
      if (crossesDocuments && root.contains(opener)) movingFrom = opener
      try {
        focused = focusTimePickerPanel(panel, crossesDocuments)
      } finally {
        movingFrom = null
      }
    },
    isMovingFrom(target) {
      return movingFrom !== null && target === movingFrom
    }
  }
}
