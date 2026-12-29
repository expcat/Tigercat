import { onTestFinished } from 'vitest'

/**
 * Counts theme stylesheet writes for the current test.
 *
 * Every theme scope paints by assigning `textContent` on its
 * `style[data-tiger-theme-style]`, so one assignment is one write. Returns a
 * reader that yields the scope ids written since its previous call, in write
 * order. The tracker is removed when the test finishes.
 *
 * @example
 * const writes = trackThemeStyleWrites()
 * scope.setThemeAndColorScheme('vibrant', 'dark')
 * expect(writes()).toHaveLength(1)
 */
export function trackThemeStyleWrites(): () => string[] {
  const inherited = Object.getOwnPropertyDescriptor(Element.prototype, 'textContent')!
  const writes: string[] = []
  Object.defineProperty(HTMLStyleElement.prototype, 'textContent', {
    configurable: true,
    get(this: Element) {
      return inherited.get!.call(this)
    },
    set(this: Element, value: string) {
      const scopeId = this.getAttribute('data-tiger-theme-style')
      if (scopeId) writes.push(scopeId)
      inherited.set!.call(this, value)
    }
  })
  onTestFinished(() => {
    delete (HTMLStyleElement.prototype as { textContent?: unknown }).textContent
  })
  return () => writes.splice(0)
}
