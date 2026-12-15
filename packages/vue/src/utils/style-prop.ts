import type { StyleValue } from '@expcat/tigercat-core'

/**
 * `style` prop for `h()` that is omitted when the value carries no declaration
 * Vue would serialize.
 *
 * Vue SSR writes `style=""` if the key is present with an empty value such as
 * `undefined`, `''`, `{}` or an object whose values are all `undefined`.
 * Vue normalizes arrays such as `[]` and `[{}]` into `{}` before serialization.
 */
export function styleProp(value: StyleValue | undefined): { style: StyleValue } | undefined {
  if (value == null || !hasStyleDeclarations(value)) return undefined
  return { style: value }
}

function hasStyleDeclarations(value: StyleValue): boolean {
  if (value == null) return false
  if (typeof value === 'string') return value.length > 0
  if (Array.isArray(value)) return value.some(hasStyleDeclarations)
  return Object.values(value).some((declaration) => declaration !== undefined)
}
