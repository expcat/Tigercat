/**
 * @vitest-environment happy-dom
 */

import { describe, expect, it, vi } from 'vitest'
import {
  createApp as createClientApp,
  createSSRApp,
  defineComponent,
  h,
  nextTick,
  ref,
  withModifiers
} from 'vue'
import { renderToString } from '@vue/server-renderer'
import { fireEvent, render, screen, waitFor } from '@testing-library/vue'
import * as core from '@expcat/tigercat-core'
import { enUS } from '@expcat/tigercat-core/locales/en-US'
import { jaJP } from '@expcat/tigercat-core/locales/ja-JP'
import { zhTW } from '@expcat/tigercat-core/locales/zh-TW'
import { NumberKeyboard } from '@expcat/tigercat-vue/NumberKeyboard'
import { ConfigProvider } from '@expcat/tigercat-vue/ConfigProvider'
import { Form } from '@expcat/tigercat-vue/Form'
import { FormItem } from '@expcat/tigercat-vue/FormItem'
import { Modal } from '@expcat/tigercat-vue/Modal'
import { FloatButtonGroup } from '@expcat/tigercat-vue/FloatButton'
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

  it('hydrates an initially open overlay without mismatch and moves it to its host on mount', async () => {
    for (const hostKind of ['none', 'config', 'nested'] as const) {
      const keyboard = () =>
        h(NumberKeyboard, { name: 'pin', defaultValue: '9', defaultOpen: true })
      const Root = defineComponent({
        render: () => {
          if (hostKind === 'config') {
            return h(ConfigProvider, { document: false }, keyboard)
          }
          if (hostKind === 'nested') {
            return h(Modal, { open: true, title: 'Outer' }, keyboard)
          }
          return keyboard()
        }
      })
      const createApp = () => {
        const app = createSSRApp(Root)
        const warnings: string[] = []
        app.config.warnHandler = (message) => warnings.push(message)
        return { app, warnings }
      }

      let html = ''
      try {
        // Real SSR has no document; stub it so portal targets stay server-side null.
        vi.stubGlobal('document', undefined)
        const ssrApp = createApp()
        html = await renderToString(ssrApp.app)
        expect(ssrApp.warnings).toEqual([])
      } finally {
        vi.unstubAllGlobals()
      }

      const container = document.createElement('div')
      container.innerHTML = html
      document.body.append(container)
      const selector = '[data-tiger-number-keyboard][role="dialog"]'
      const serverDialog = container.querySelector(selector)
      expect(serverDialog).not.toBeNull()

      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { app, warnings } = createApp()
      app.mount(container)
      try {
        await nextTick()
        await new Promise((resolve) => setTimeout(resolve, 0))
        expect(warnings).toEqual([])
        expect(consoleError).not.toHaveBeenCalled()

        const dialog = document.querySelector(selector)
        expect(dialog).not.toBeNull()
        expect(document.querySelectorAll(selector)).toHaveLength(1)
        const wrapper = dialog?.closest('[data-tiger-overlay-layer]')
        if (hostKind === 'none') {
          expect(wrapper?.parentElement).toBe(document.body)
        } else if (hostKind === 'config') {
          expect(wrapper?.parentElement?.hasAttribute('data-tiger-config-root')).toBe(true)
        } else {
          expect(wrapper?.parentElement?.hasAttribute('data-tiger-overlay-host')).toBe(true)
        }
        expect(document.querySelectorAll('input[name="pin"]')).toHaveLength(1)
        expect(document.querySelector('input[name="pin"]')).toHaveValue('9')
        await waitFor(() => {
          expect(dialog?.contains(document.activeElement)).toBe(true)
        })
      } finally {
        consoleError.mockRestore()
        app.unmount()
        container.remove()
      }
    }
  })

  it('teleports directly on client mount and reuses the server dialog through hydration handoff', async () => {
    const Root = defineComponent({
      render: () => h(NumberKeyboard, { name: 'pin', defaultValue: '9', defaultOpen: true })
    })
    const selector = '[data-tiger-number-keyboard][role="dialog"]'

    const clientContainer = document.createElement('div')
    document.body.append(clientContainer)
    const clientApp = createClientApp(Root)
    clientApp.mount(clientContainer)
    try {
      expect(clientContainer.querySelector(selector)).toBeNull()
      expect(document.body.querySelectorAll(selector)).toHaveLength(1)
    } finally {
      clientApp.unmount()
      clientContainer.remove()
    }

    let html = ''
    try {
      vi.stubGlobal('document', undefined)
      html = await renderToString(createSSRApp(Root))
    } finally {
      vi.unstubAllGlobals()
    }

    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const serverDialog = container.querySelector(selector)
    expect(serverDialog).not.toBeNull()

    const app = createSSRApp(Root)
    app.mount(container)
    try {
      expect(container.querySelector(selector)).toBe(serverDialog)
      expect(document.querySelectorAll(selector)).toHaveLength(1)
      expect(document.querySelector('input[name="pin"]')).toHaveValue('9')

      await nextTick()
      await nextTick()
      const wrapper = document.querySelector('[data-tiger-overlay-layer]')
      expect(wrapper?.parentElement).toBe(document.body)
      expect(document.querySelectorAll(selector)).toHaveLength(1)
      expect(container.querySelector(selector)).toBeNull()
    } finally {
      app.unmount()
      container.remove()
    }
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

  it('releases the Escape entry and keydown listener on open unmount without intercepting later Escape', async () => {
    const depths = new Map<Document, number>()
    const netBubbleKeydowns = new Map<Document, number>()
    const realRegister = core.registerEscapeDismiss
    const registerSpy = vi
      .spyOn(core, 'registerEscapeDismiss')
      .mockImplementation((doc, onEscape, getLayer) => {
        const release = realRegister(doc, onEscape, getLayer)
        depths.set(doc, (depths.get(doc) ?? 0) + 1)
        return () => {
          depths.set(doc, Math.max(0, (depths.get(doc) ?? 0) - 1))
          release()
        }
      })

    const realAdd = Document.prototype.addEventListener
    const realRemove = Document.prototype.removeEventListener
    const addSpy = vi.spyOn(Document.prototype, 'addEventListener').mockImplementation(function (
      this: Document,
      type,
      listener,
      options
    ) {
      const capture = typeof options === 'boolean' ? options : Boolean(options?.capture)
      if (type === 'keydown' && !capture) {
        netBubbleKeydowns.set(this, (netBubbleKeydowns.get(this) ?? 0) + 1)
      }
      return realAdd.call(this, type, listener, options)
    } as never)
    const removeSpy = vi
      .spyOn(Document.prototype, 'removeEventListener')
      .mockImplementation(function (this: Document, type, listener, options) {
        const capture = typeof options === 'boolean' ? options : Boolean(options?.capture)
        if (type === 'keydown' && !capture) {
          netBubbleKeydowns.set(this, Math.max(0, (netBubbleKeydowns.get(this) ?? 0) - 1))
        }
        return realRemove.call(this, type, listener, options)
      } as never)

    const pressEsc = () => {
      const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
      document.dispatchEvent(event)
      return event.defaultPrevented
    }

    try {
      const baseDepth = depths.get(document) ?? 0
      const baseListeners = netBubbleKeydowns.get(document) ?? 0

      const open = render(NumberKeyboard, { props: { defaultOpen: true } })
      await nextTick()
      await nextTick()
      expect(screen.getByRole('dialog')).toBeInTheDocument()
      expect(depths.get(document) ?? 0).toBe(baseDepth + 1)
      open.unmount()

      expect(depths.get(document) ?? 0).toBe(baseDepth)
      expect(netBubbleKeydowns.get(document) ?? 0).toBe(baseListeners)
      expect(pressEsc()).toBe(false)

      // A later FloatButtonGroup still owns Escape cleanly once opened.
      const groupOpen = ref(false)
      const group = render(
        defineComponent({
          setup: () => () =>
            h(FloatButtonGroup, {
              open: groupOpen.value,
              'onUpdate:open': (value: boolean) => (groupOpen.value = value)
            })
        })
      )
      groupOpen.value = true
      await nextTick()
      const trigger = document.querySelector('[aria-expanded]') as HTMLElement
      expect(trigger).toHaveAttribute('aria-expanded', 'true')
      await fireEvent.keyDown(document, { key: 'Escape' })
      expect(trigger).toHaveAttribute('aria-expanded', 'false')
      group.unmount()
      expect(depths.get(document) ?? 0).toBe(baseDepth)
      expect(netBubbleKeydowns.get(document) ?? 0).toBe(baseListeners)
    } finally {
      registerSpy.mockRestore()
      addSpy.mockRestore()
      removeSpy.mockRestore()
    }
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
