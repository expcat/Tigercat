import { watch, type Ref } from 'vue'
import {
  createTypeaheadHighlight,
  getMenuItems,
  isHTMLElement,
  isTextEditingTarget,
  isTypeaheadCharacter,
  markTypeaheadMatch
} from '@expcat/tigercat-core'

export function usePopupMenuTypeahead(
  options: { stopPropagation?: boolean; openKey?: Ref<string | number | null> } = {}
): (event: KeyboardEvent) => boolean {
  const typeahead = createTypeaheadHighlight()
  // A schema branch reuses the same listener for its sibling submenus.
  if (options.openKey) watch(options.openKey, () => typeahead.reset())

  return (event) => {
    if (!isTypeaheadCharacter(event.key)) return false
    const { target, currentTarget } = event
    if (!isHTMLElement(target) || isTextEditingTarget(target)) return false

    // Vue binds keydown to the floating wrapper or directly to a schema submenu.
    const panel = currentTarget as HTMLElement
    const menu = panel.matches('[role="menu"]')
      ? panel
      : panel.querySelector<HTMLElement>('[role="menu"]')
    if (!menu || (target !== panel && target.closest('[role="menu"]') !== menu)) return false

    const nodes = getMenuItems(menu)
    const hit = typeahead.push(
      event.key,
      nodes.map((node) => node.textContent ?? ''),
      -1
    )
    if (!hit || hit.index < 0) return false
    event.preventDefault()
    if (options.stopPropagation) event.stopPropagation()
    markTypeaheadMatch(nodes, hit.index)
    nodes[hit.index]?.focus()
    return true
  }
}
