import type { StyleValue } from '@expcat/tigercat-core'

/**
 * `style` prop for `h()` that is omitted when the merged value carries no
 * declaration Vue would serialize.
 *
 * Vue's `h()` writes `style=""` whenever the `style` key is present, even when
 * its value is `undefined`, `{}`, `[]` or an object whose values are all
 * `undefined` (`normalizeStyle` turns `[]` and `[{}]` into `{}` first). Every
 * component that merges caller styles through `mergeStyleValues` spreads the
 * result of this helper, so an element without any declaration gets no `style`
 * attribute at all. Not exported from the package.
 */
export function styleProp(value: StyleValue | undefined): { style: StyleValue } | undefined {
  if (value == null || !hasStyleDeclarations(value)) return undefined
  return { style: value }
}

function hasStyleDeclarations(value: StyleValue): boolean {
  if (value == null) return false
  if (typeof value === 'string') return true
  if (Array.isArray(value)) return value.some(hasStyleDeclarations)
  return Object.values(value).some((declaration) => declaration !== undefined)
}
