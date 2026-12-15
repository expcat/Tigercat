/**
 * @vitest-environment happy-dom
 */

import { describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/vue'
import { h, getCurrentInstance, type ComponentInternalInstance } from 'vue'
import { BreadcrumbItem } from '@expcat/tigercat-vue/Breadcrumb'
import { Checkbox } from '@expcat/tigercat-vue/Checkbox'
import { Link } from '@expcat/tigercat-vue/Link'
import { PageHeader } from '@expcat/tigercat-vue/PageHeader'
import { Radio } from '@expcat/tigercat-vue/Radio'

/**
 * happy-dom shares one `Event` / `MouseEvent` class across its windows, so another realm cannot
 * be reproduced here. To this realm, another window's `MouseEvent` is just a different class with
 * that name: its instances fail `instanceof MouseEvent`, and its subclasses carry it in their
 * prototype chain, which is what the validators walk. A real browser's `click` is such a subclass,
 * `PointerEvent`. An `Event` has no chain the validator reads, so that stand-in carries the native
 * brand tag `[object Event]` that every realm's `Object.prototype.toString` yields instead. The
 * real cross-realm case is covered by the Chromium probe in the O291 report.
 */
const eventsOfOtherWindow = () => {
  class MouseEvent extends Event {}
  class PointerEvent extends MouseEvent {}
  return {
    change: { [Symbol.toStringTag]: 'Event', type: 'change' } as unknown as Event,
    click: new MouseEvent('click'),
    pointerClick: new PointerEvent('click')
  }
}

type Validator = (...args: unknown[]) => boolean
const validatorOf = (component: { emits: Record<string, Validator> }, event: string): Validator =>
  component.emits[event]

describe('emits validators accept events from another realm', () => {
  it('accept them and emit them without a Vue warning', () => {
    const other = eventsOfOtherWindow()
    expect(other.change instanceof Event).toBe(false)
    expect(other.click instanceof MouseEvent).toBe(false)
    expect(other.pointerClick instanceof MouseEvent).toBe(false)

    // change: an Event of another realm.
    expect(validatorOf(Checkbox, 'change')(true, other.change)).toBe(true)
    expect(validatorOf(Radio, 'change')(true, other.change)).toBe(true)
    // click / back: a MouseEvent of another realm, and the PointerEvent a real click is.
    expect(validatorOf(Link, 'click')(other.click)).toBe(true)
    expect(validatorOf(Link, 'click')(other.pointerClick)).toBe(true)
    expect(validatorOf(BreadcrumbItem, 'click')(other.pointerClick)).toBe(true)
    expect(validatorOf(PageHeader, 'back')(other.pointerClick)).toBe(true)
    // This realm's events pass as before.
    expect(validatorOf(Checkbox, 'change')(true, new Event('change'))).toBe(true)
    expect(validatorOf(Link, 'click')(new MouseEvent('click'))).toBe(true)
    expect(validatorOf(Link, 'click')(new PointerEvent('click'))).toBe(true)

    // Drive the component's own `emit` with the foreign event, as runtime-core does.
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const onChange = vi.fn()
    let wrapper: ComponentInternalInstance | null = null
    render({
      setup() {
        wrapper = getCurrentInstance()
        return () => h(Checkbox, { onChange })
      }
    })
    const checkbox = wrapper?.subTree.component
    if (!checkbox) throw new Error('Checkbox did not mount')
    checkbox.emit('change', true, other.change)

    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange.mock.calls[0][0]).toBe(true)
    expect(warn.mock.calls.flat().join(' ')).not.toContain('Invalid event arguments')
    warn.mockRestore()
  })

  it('still reject values that are not the expected event', () => {
    expect(validatorOf(Checkbox, 'change')('yes', new Event('change'))).toBe(false)
    expect(validatorOf(Checkbox, 'change')(true, { type: 'change' })).toBe(false)
    expect(validatorOf(Checkbox, 'change')(true, null)).toBe(false)
    expect(validatorOf(Link, 'click')({ type: 'click' })).toBe(false)
    expect(validatorOf(Link, 'click')(eventsOfOtherWindow().change)).toBe(false)
    expect(validatorOf(Link, 'click')(new KeyboardEvent('keydown'))).toBe(false)
  })
})
