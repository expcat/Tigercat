/**
 * @vitest-environment happy-dom
 */

import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h, withModifiers } from 'vue'
import { fireEvent, render, screen, waitFor } from '@testing-library/vue'
import { NumberKeyboard } from '@expcat/tigercat-vue/NumberKeyboard'
import { ConfigProvider } from '@expcat/tigercat-vue/ConfigProvider'
import { Form } from '@expcat/tigercat-vue/Form'
import { FormItem } from '@expcat/tigercat-vue/FormItem'
import { enUS } from '@expcat/tigercat-core/locales/en-US'
import { zhTW } from '@expcat/tigercat-core/locales/zh-TW'
import { jaJP } from '@expcat/tigercat-core/locales/ja-JP'
import { axe, expectNoA11yViolations } from '../utils'

const deleteName = enUS.numberKeyboard!.deleteText!
const confirmName = enUS.common!.okText!
const keypad = () =>
  (document.querySelector('[data-tiger-number-keyboard]') as HTMLElement) ??
  screen.getByRole('group')

describe('NumberKeyboard', () => {
  it('renders digit, delete, and confirm keys', () => {
    render(NumberKeyboard)
    expect(screen.getByRole('button', { name: '1' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: deleteName })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: confirmName })).toBeInTheDocument()
  })

  it('uses a roving tabindex on the active key', () => {
    render(NumberKeyboard)
    expect(screen.getByRole('button', { name: '1' })).toHaveAttribute('tabindex', '0')
    expect(screen.getByRole('button', { name: '2' })).toHaveAttribute('tabindex', '-1')
    expect(screen.getByRole('button', { name: '1' }).className).toContain('focus-visible:ring-2')
    expect(screen.getByRole('button', { name: '1' }).className).not.toContain('outline-offset')
  })

  it('does not keep a focus ring on a pressed digit', async () => {
    render(NumberKeyboard)
    const eight = screen.getByRole('button', { name: '8' })
    eight.focus()
    await fireEvent.mouseDown(eight)
    await fireEvent.click(eight)
    expect(document.activeElement).toBe(keypad())
    expect(eight).toHaveAttribute('tabindex', '0')
    expect(eight.className).not.toContain('outline-offset')
    expect(eight.className).not.toMatch(/(?:^|\s)ring-2(?:\s|$)/)
  })

  it('moves pointer focus off the sheet key that opened focused', async () => {
    render(NumberKeyboard, { props: { defaultOpen: true } })
    const dialog = screen.getByRole('dialog')
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole('button', { name: '1' }))
    })
    const eight = screen.getByRole('button', { name: '8' })
    await fireEvent.mouseDown(eight)
    await fireEvent.click(eight)
    expect(document.activeElement).toBe(dialog)
    expect(eight).toHaveAttribute('tabindex', '0')
  })

  it('does not expose the empty spacer as a button', () => {
    render(NumberKeyboard, { props: { mode: 'phone' } })
    expect(screen.queryByRole('button', { name: 'Empty' })).not.toBeInTheDocument()
  })

  it('applies className prop', () => {
    const { container } = render(NumberKeyboard, { props: { className: 'custom-keyboard' } })
    expect(container.querySelector('.custom-keyboard')).toBeInTheDocument()
  })

  it('emits value changes in uncontrolled mode', async () => {
    const { emitted } = render(NumberKeyboard)
    await fireEvent.click(screen.getByRole('button', { name: '1' }))
    await fireEvent.click(screen.getByRole('button', { name: '2' }))
    expect(emitted()['update:modelValue'].map(([value]) => value)).toEqual(['1', '12'])
  })

  it('uses modelValue when provided', async () => {
    const onUpdate = vi.fn()
    render(NumberKeyboard, { props: { modelValue: '9', 'onUpdate:modelValue': onUpdate } })
    await fireEvent.click(screen.getByRole('button', { name: '1' }))
    expect(onUpdate).toHaveBeenCalledWith('91')
  })

  it('deletes the last character', async () => {
    const { emitted } = render(NumberKeyboard, { props: { defaultValue: '123' } })
    await fireEvent.click(screen.getByRole('button', { name: deleteName }))
    expect(emitted().delete[0][0]).toBe('12')
  })

  it('does not emit when disabled', async () => {
    const { emitted } = render(NumberKeyboard, { props: { disabled: true } })
    await fireEvent.click(screen.getByRole('button', { name: '1' }))
    expect(emitted()['update:modelValue']).toBeUndefined()
    expect(keypad()).toHaveAttribute('aria-disabled', 'true')
  })

  it.each([false, true])(
    'does not emit when readOnly but stays focusable (sheet=%s)',
    async (sheet) => {
      const { emitted } = render(NumberKeyboard, {
        props: { readOnly: true, ...(sheet ? { defaultOpen: true } : {}) }
      })
      expect(keypad()).not.toHaveAttribute('aria-readonly')
      expect(keypad()).toHaveAttribute('role', sheet ? 'dialog' : 'group')
      await fireEvent.click(screen.getByRole('button', { name: '1' }))
      expect(emitted()['update:modelValue']).toBeUndefined()
      expect(keypad()).toHaveAttribute('tabindex', '0')
      expect(screen.getByRole('button', { name: '1' })).toHaveAttribute('aria-disabled', 'true')
      const results = await axe(keypad(), { runOnly: ['aria-allowed-attr'] })
      expect(results.violations).toEqual([])
    }
  )

  it('runs native keydown before typing and bubbles the same event', async () => {
    const order: string[] = []
    const onKeydown = vi.fn((event: KeyboardEvent) => {
      expect(event.currentTarget).toBe(keypad())
      expect(event.defaultPrevented).toBe(false)
      order.push('keydown')
    })
    const onBubble = vi.fn((event: KeyboardEvent) => {
      expect(event.defaultPrevented).toBe(true)
      order.push('bubble')
    })
    const { container } = render(
      defineComponent({
        render: () =>
          h('div', { onKeydown: onBubble }, [
            h(NumberKeyboard, {
              name: 'pin',
              onKeydown,
              'onUpdate:modelValue': (value: string) => order.push(value)
            })
          ])
      })
    )
    const key = screen.getByRole('button', { name: '1' })
    key.focus()
    const event = new KeyboardEvent('keydown', { key: '5', bubbles: true, cancelable: true })
    await fireEvent(key, event)
    expect(order).toEqual(['keydown', '5', 'bubble'])
    expect(onKeydown).toHaveBeenCalledWith(event)
    expect(onBubble).toHaveBeenCalledWith(event)
    expect(container.querySelector('input[name="pin"]')).toHaveValue('5')
  })

  it.each([false, true])(
    'honors keydown.prevent on the focused keypad (sheet=%s)',
    async (sheet) => {
      const observed = vi.fn((event: KeyboardEvent) => expect(event.defaultPrevented).toBe(true))
      const cancelled = vi.fn((event: KeyboardEvent) => expect(event.currentTarget).toBe(keypad()))
      const onKeyPress = vi.fn()
      const onClose = vi.fn()
      const { container } = render(
        defineComponent({
          render: () =>
            h(NumberKeyboard, {
              ...(sheet ? { open: true } : {}),
              name: 'pin',
              defaultValue: '7',
              onKeydown: [withModifiers(cancelled, ['prevent']), observed],
              onKeyPress,
              'onUpdate:open': onClose
            })
        })
      )
      const firstKey = screen.getByRole('button', { name: '1' })
      firstKey.focus()
      for (const key of ['5', 'Backspace', 'ArrowRight', 'Enter']) {
        await fireEvent.keyDown(firstKey, { key })
      }
      expect(cancelled.mock.calls.map(([event]) => event.key)).toEqual([
        '5',
        'Backspace',
        'ArrowRight',
        'Enter'
      ])
      expect(observed.mock.calls).toEqual(cancelled.mock.calls)
      expect(firstKey).toHaveFocus()
      expect(firstKey).toHaveAttribute('tabindex', '0')
      expect(container.querySelector('input[name="pin"]')).toHaveValue('7')
      expect(onKeyPress).not.toHaveBeenCalled()
      expect(onClose).not.toHaveBeenCalled()
    }
  )

  it('does not submit an overlong decimal candidate from an empty amount', async () => {
    const { container, emitted } = render(NumberKeyboard, {
      props: { name: 'amt', mode: 'amount', maxLength: 1 }
    })
    await fireEvent.click(
      screen.getByRole('button', { name: enUS.numberKeyboard!.decimalAriaLabel })
    )
    expect(emitted()['key-press'][0][1]).toMatchObject({ value: '' })
    expect(container.querySelector('input[name="amt"]')).toHaveValue('')
    expect(emitted()['update:modelValue']).toBeUndefined()
  })

  it('revalidates the uncontrolled value when the mode changes', async () => {
    const { container, rerender, emitted } = render(NumberKeyboard, {
      props: { name: 'amt', defaultValue: '12.34', mode: 'amount' }
    })
    expect(container.querySelector('input[name="amt"]')).toHaveValue('12.34')
    await rerender({ mode: 'number' })
    expect(container.querySelector('input[name="amt"]')).toHaveValue('')
    expect(keypad()).toHaveAttribute('aria-invalid', 'true')
    expect(container.querySelector('[data-tiger-number-keyboard-error]')).toBeInTheDocument()
    expect(emitted()['update:modelValue']).toBeUndefined()
  })

  it('does not restore an invalid default error after correcting and clearing the value', async () => {
    const { container } = render(NumberKeyboard, { props: { name: 'pin', defaultValue: 'bad' } })
    expect(keypad()).toHaveAttribute('aria-invalid', 'true')
    expect(container.querySelector('[data-tiger-number-keyboard-error]')).toBeInTheDocument()
    await fireEvent.click(screen.getByRole('button', { name: '1' }))
    expect(container.querySelector('input[name="pin"]')).toHaveValue('1')
    expect(container.querySelector('[data-tiger-number-keyboard-error]')).not.toBeInTheDocument()
    await fireEvent.click(screen.getByRole('button', { name: deleteName }))
    expect(container.querySelector('input[name="pin"]')).toHaveValue('')
    expect(keypad()).not.toHaveAttribute('aria-invalid', 'true')
    expect(container.querySelector('[data-tiger-number-keyboard-error]')).not.toBeInTheDocument()
  })

  it('clears an illegal amount instead of extending it', async () => {
    const onUpdate = vi.fn()
    const { container } = render(NumberKeyboard, {
      props: { mode: 'amount', modelValue: '1.2.3', name: 'amt', 'onUpdate:modelValue': onUpdate }
    })
    expect(container.querySelector('input[name="amt"]')).toHaveValue('')
    expect(container.querySelector('[data-tiger-number-keyboard-error]')).toHaveTextContent(
      /does not match/
    )
    await fireEvent.click(screen.getByRole('button', { name: '4' }))
    expect(onUpdate).toHaveBeenCalledWith('4')
  })

  it('keeps a single named field while the sheet is open', () => {
    render(NumberKeyboard, { props: { name: 'pin', defaultOpen: true, defaultValue: '8' } })
    expect(document.querySelectorAll('input[name="pin"]')).toHaveLength(1)
  })

  it('closes the overlay on confirm', async () => {
    const onOpenChange = vi.fn()
    render(NumberKeyboard, {
      props: {
        defaultOpen: true,
        defaultValue: '8',
        'onUpdate:open': onOpenChange,
        onOpenChange: onOpenChange
      }
    })
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    await fireEvent.click(screen.getByRole('button', { name: confirmName }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('writes the committed string into FormItem', async () => {
    const validator = vi.fn(() => undefined)
    const Wrapper = defineComponent({
      setup() {
        return () =>
          h(Form, null, () =>
            h(FormItem, { name: 'pin', label: 'PIN', rules: [{ validator }] }, () =>
              h(NumberKeyboard)
            )
          )
      }
    })
    render(Wrapper)
    expect(keypad().id).toBeTruthy()
    await fireEvent.click(screen.getByRole('button', { name: '1' }))
    await waitFor(() => expect(validator).toHaveBeenCalled())
    expect(validator.mock.calls.at(-1)?.[0]).toBe('1')
  })

  it('uses official locale objects', () => {
    const Wrapper = defineComponent({
      setup() {
        return () => h(ConfigProvider, { locale: zhTW }, () => h(NumberKeyboard))
      }
    })
    render(Wrapper)
    expect(screen.getByRole('group', { name: zhTW.numberKeyboard?.ariaLabel })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: zhTW.common?.okText })).toBeInTheDocument()
  })

  it('uses ja-JP locale objects', () => {
    const Wrapper = defineComponent({
      setup() {
        return () =>
          h(ConfigProvider, { locale: jaJP }, () => h(NumberKeyboard, { mode: 'amount' }))
      }
    })
    render(Wrapper)
    expect(
      screen.getByRole('button', { name: jaJP.numberKeyboard?.decimalAriaLabel })
    ).toBeInTheDocument()
  })

  describe('Accessibility', () => {
    it.each([false, true])('uses allowed ARIA in a required FormItem (sheet=%s)', async (sheet) => {
      render(
        defineComponent({
          setup: () => () =>
            h(Form, null, () =>
              h(FormItem, { name: 'pin', label: 'PIN', required: true }, () =>
                h(NumberKeyboard, sheet ? { defaultOpen: true } : {})
              )
            )
        })
      )
      expect(keypad()).toHaveAttribute('role', sheet ? 'dialog' : 'group')
      expect(keypad()).toHaveAccessibleName('PIN')
      const results = await axe(keypad(), { runOnly: ['aria-allowed-attr'] })
      expect(results.violations).toEqual([])
    })

    it('has no accessibility violations', async () => {
      const { container } = render(NumberKeyboard)
      await expectNoA11yViolations(container)
    })
  })
})
