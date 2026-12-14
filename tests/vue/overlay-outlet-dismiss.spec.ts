/**
 * @vitest-environment happy-dom
 */
import { defineComponent, h, nextTick, ref, Teleport, type Ref } from 'vue'
import { fireEvent, render, screen, within } from '@testing-library/vue'
import { describe, expect, it } from 'vitest'
import { ConfigProvider } from '@expcat/tigercat-vue/ConfigProvider'
import { ContextMenu, ContextMenuItem, ContextMenuMenu } from '@expcat/tigercat-vue/ContextMenu'
import { Input } from '@expcat/tigercat-vue/Input'
import { Modal } from '@expcat/tigercat-vue/Modal'
import { NumberKeyboard } from '@expcat/tigercat-vue/NumberKeyboard'
import { Spotlight } from '@expcat/tigercat-vue/Spotlight'
import { enUS } from '@expcat/tigercat-core/locales/en-US'
import { getBodyScrollLockCount } from '@expcat/tigercat-core'
import { renderVueOverlayOutlet } from '../../packages/vue/src/utils/overlay-outlet'
import { flushOverlayOutsideDismiss } from '../utils/frame-scheduler'

const confirmName = enUS.common!.okText!

describe('overlay dismiss inside ConfigProvider', () => {
  it('number keyboard stays closed after confirm when focus opens it', async () => {
    const Demo = defineComponent({
      setup() {
        const value = ref('4558')
        const open = ref(false)
        return () =>
          h(ConfigProvider, null, () => [
            h(Input, {
              modelValue: value.value,
              'onUpdate:modelValue': (next: string) => {
                value.value = next
              },
              onFocus: () => {
                open.value = true
              }
            }),
            h(NumberKeyboard, {
              modelValue: value.value,
              open: open.value,
              mode: 'amount',
              'onUpdate:modelValue': (next: string) => {
                value.value = next
              },
              'onUpdate:open': (next: boolean) => {
                open.value = next
              },
              onConfirm: () => {
                open.value = false
              }
            })
          ])
      }
    })
    render(Demo)
    const input = document.querySelector('input') as HTMLInputElement
    input.focus()
    await nextTick()
    expect(screen.queryByRole('dialog')).toBeTruthy()
    await fireEvent.click(screen.getByRole('button', { name: confirmName }))
    await flushOverlayOutsideDismiss()
    expect(screen.queryByRole('dialog')).toBeNull()

    input.focus()
    await nextTick()
    expect(screen.queryByRole('dialog')).toBeTruthy()
    const scrim = document.querySelector('.fixed.inset-0')
    expect(scrim).toBeTruthy()
    await fireEvent.click(scrim!)
    await flushOverlayOutsideDismiss()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('context menu closes on escape inside ConfigProvider', async () => {
    const Demo = defineComponent({
      setup() {
        return () =>
          h(ConfigProvider, null, () =>
            h(ContextMenu, null, () => [
              h('div', 'Surface'),
              h(ContextMenuMenu, null, () => [h(ContextMenuItem, null, () => 'Copy')])
            ])
          )
      }
    })
    render(Demo)
    const trigger = document.querySelector('[data-tiger-context-menu-trigger]') as HTMLElement
    await fireEvent.contextMenu(trigger, { clientX: 20, clientY: 20 })
    await nextTick()
    expect(document.querySelector('[data-tiger-context-menu]')).toBeTruthy()
    await fireEvent.keyDown(document, { key: 'Escape' })
    await flushOverlayOutsideDismiss()
    expect(document.querySelector('[data-tiger-context-menu]')).toBeNull()

    await fireEvent.contextMenu(trigger, { clientX: 24, clientY: 24 })
    await flushOverlayOutsideDismiss()
    expect(document.querySelector('[data-tiger-context-menu]')).toBeTruthy()
    const outside = document.createElement('button')
    outside.type = 'button'
    document.body.appendChild(outside)
    await fireEvent.click(outside)
    outside.remove()
    await flushOverlayOutsideDismiss()
    expect(document.querySelector('[data-tiger-context-menu]')).toBeNull()
  })

  it('spotlight closes on escape and mask inside ConfigProvider', async () => {
    const open = ref(true)
    const Demo = defineComponent({
      setup() {
        return () =>
          h(ConfigProvider, null, () =>
            h(Spotlight, {
              open: open.value,
              items: [{ key: 'a', label: 'Alpha' }],
              'onUpdate:open': (next: boolean) => {
                open.value = next
              }
            })
          )
      }
    })
    render(Demo)
    expect(document.querySelector('[role="dialog"]')).toBeTruthy()
    await fireEvent.keyDown(document.querySelector('input')!, { key: 'Escape' })
    await flushOverlayOutsideDismiss()
    expect(document.querySelector('[role="dialog"]')).toBeNull()

    open.value = true
    await flushOverlayOutsideDismiss()
    const mask = document.querySelector('[data-tiger-spotlight-root] .absolute.inset-0')
    expect(mask).toBeTruthy()
    await fireEvent.click(mask!)
    await flushOverlayOutsideDismiss()
    expect(document.querySelector('[role="dialog"]')).toBeNull()
  })

  it('nested modal confirm does not leave the page inert', async () => {
    const Demo = defineComponent({
      setup() {
        const outerOpen = ref(true)
        const innerOpen = ref(false)
        return () =>
          h(ConfigProvider, null, () =>
            h(
              Modal,
              {
                open: outerOpen.value,
                title: 'Outer',
                'onUpdate:open': (next: boolean) => {
                  outerOpen.value = next
                }
              },
              {
                default: () => [
                  h(
                    'button',
                    {
                      type: 'button',
                      onClick: () => {
                        innerOpen.value = true
                      }
                    },
                    'Continue'
                  ),
                  h(
                    Modal,
                    {
                      open: innerOpen.value,
                      title: 'Inner',
                      showDefaultFooter: true,
                      'onUpdate:open': (next: boolean) => {
                        innerOpen.value = next
                      }
                    },
                    { default: () => 'Nested' }
                  )
                ],
                footer: () =>
                  h(
                    'button',
                    {
                      type: 'button',
                      onClick: () => {
                        outerOpen.value = false
                      }
                    },
                    'Close outer'
                  )
              }
            )
          )
      }
    })
    render(Demo)
    await screen.findByRole('dialog', { name: 'Outer' })
    // One lock per modal instance, not one per hook.
    expect(getBodyScrollLockCount()).toBe(1)
    await fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    const inner = await screen.findByRole('dialog', { name: 'Inner' })
    const outer = screen.getByRole('dialog', { name: 'Outer' })
    expect(inner.closest('[inert]')).toBeNull()
    expect(inner.closest('[data-tiger-overlay-host]')?.id).toBe(outer.getAttribute('aria-owns'))
    expect(getBodyScrollLockCount()).toBe(2)
    await fireEvent.click(screen.getByRole('button', { name: enUS.common!.okText! }))
    await flushOverlayOutsideDismiss()
    expect(screen.queryByRole('dialog', { name: 'Inner' })).toBeNull()
    expect(getBodyScrollLockCount()).toBe(1)
    expect(document.body.style.overflow).toBe('hidden')
    const closeOuter = screen.getByRole('button', { name: 'Close outer' })
    expect(closeOuter.closest('[inert]')).toBeNull()
    await fireEvent.click(closeOuter)
    await flushOverlayOutsideDismiss()
    expect(screen.queryByRole('dialog', { name: 'Outer' })).toBeNull()
    expect(getBodyScrollLockCount()).toBe(0)
    expect(document.body.style.overflow).toBe('')
  })
})

describe('overlay outlet across documents', () => {
  const layersPerDocument = (docs: Document[], selector: string) =>
    docs.map((doc) => doc.querySelectorAll(selector).length)

  it('renders a viewport layer in the document of its target and clears it on unmount', async () => {
    const frame = document.createElement('iframe')
    document.body.append(frame)
    const frameDocument = frame.contentDocument!
    const open = ref(false)
    const Demo = defineComponent({
      setup() {
        return () =>
          h(ConfigProvider, null, () =>
            h(Teleport, { to: frameDocument.body }, [
              h(Modal, { open: open.value, title: 'In frame' }, { default: () => 'Body' })
            ])
          )
      }
    })
    const dialogs = () => [
      screen.queryByRole('dialog', { name: 'In frame' }) !== null,
      within(frameDocument.body).queryByRole('dialog', { name: 'In frame' }) !== null
    ]
    const modalRoots = () => layersPerDocument([document, frameDocument], '[data-tiger-modal-root]')

    try {
      const view = render(Demo)
      open.value = true
      await nextTick()
      await flushOverlayOutsideDismiss()
      expect(dialogs()).toEqual([false, true])
      expect(frameDocument.querySelector('[data-tiger-modal-root]')?.ownerDocument).toBe(
        frameDocument
      )
      expect(document.querySelector('[data-tiger-overlay-root]')?.childElementCount).toBe(0)
      // The explicit lock covers the application document; the scope locks
      // the layer's own document instead of adding a second token there.
      expect(getBodyScrollLockCount(document)).toBe(1)
      expect(getBodyScrollLockCount(frameDocument)).toBe(1)
      expect(document.body.style.overflow).toBe('hidden')
      expect(frameDocument.body.style.overflow).toBe('hidden')

      open.value = false
      await nextTick()
      expect(dialogs()).toEqual([false, false])
      expect(getBodyScrollLockCount(document)).toBe(0)
      expect(getBodyScrollLockCount(frameDocument)).toBe(0)
      expect(document.body.style.overflow).toBe('')
      expect(frameDocument.body.style.overflow).toBe('')

      open.value = true
      await nextTick()
      expect(dialogs()).toEqual([false, true])

      view.unmount()
      expect(modalRoots()).toEqual([0, 0])
    } finally {
      frame.remove()
    }
  })

  it('keeps one copy of a layer whose target changes document while it is open', async () => {
    const frame = document.createElement('iframe')
    document.body.append(frame)
    const frameDocument = frame.contentDocument!
    const target = ref<HTMLElement>(document.body)
    const Demo = defineComponent({
      setup() {
        return () =>
          h(ConfigProvider, null, () =>
            renderVueOverlayOutlet(
              'probe',
              h('div', { 'data-tiger-overlay-layer': '', role: 'dialog' }, 'Panel'),
              target.value
            )
          )
      }
    })
    const dialogs = () => layersPerDocument([document, frameDocument], '[role="dialog"]')

    try {
      const view = render(Demo)
      await nextTick()
      expect(dialogs()).toEqual([1, 0])

      target.value = frameDocument.body
      await nextTick()
      await flushOverlayOutsideDismiss()
      expect(dialogs()).toEqual([0, 1])

      target.value = document.body
      await nextTick()
      await flushOverlayOutsideDismiss()
      expect(dialogs()).toEqual([1, 0])

      view.unmount()
      expect(dialogs()).toEqual([0, 0])
    } finally {
      frame.remove()
    }
  })

  // The Teleport sits inside an element of a page component's template, as in a page
  // that teleports a panel. Toggling it moves the consumer without rendering Modal again.
  const movedConsumer = (open: Ref<boolean>, inFrame: Ref<boolean>, frameDocument: Document) => {
    const Page = defineComponent({
      components: { Modal },
      setup: () => ({ open, inFrame, frameDocument }),
      template: `
        <div>
          <Teleport :to="frameDocument.body" :disabled="!inFrame">
            <Modal :open="open" title="Moved consumer"><div>Body</div></Modal>
          </Teleport>
        </div>
      `
    })
    return defineComponent({
      components: { ConfigProvider, Page },
      template: '<ConfigProvider><Page /></ConfigProvider>'
    })
  }

  it('moves an open viewport layer after its consumer returns to the application document', async () => {
    const frame = document.createElement('iframe')
    document.body.append(frame)
    const frameDocument = frame.contentDocument!
    const open = ref(false)
    const inFrame = ref(true)
    const modalRoots = () => layersPerDocument([document, frameDocument], '[data-tiger-modal-root]')

    try {
      const view = render(movedConsumer(open, inFrame, frameDocument))
      open.value = true
      await nextTick()
      await flushOverlayOutsideDismiss()
      expect(modalRoots()).toEqual([0, 1])

      inFrame.value = false
      await nextTick()
      await flushOverlayOutsideDismiss()
      const roots = [...document.querySelectorAll('[data-tiger-modal-root]')]
      expect(modalRoots()).toEqual([1, 0])
      expect(roots[0].ownerDocument).toBe(document)
      expect(roots[0].closest('[data-tiger-overlay-root]')).not.toBeNull()
      expect(document.querySelector('[data-tiger-overlay-root]')?.childElementCount).toBe(1)
      expect(frameDocument.body.style.overflow).toBe('')
      expect(document.body.style.overflow).toBe('hidden')

      view.unmount()
      expect(modalRoots()).toEqual([0, 0])
      expect(getBodyScrollLockCount()).toBe(0)
    } finally {
      frame.remove()
    }
  })

  it('opens in the document the consumer moved to while the layer was closed', async () => {
    const frame = document.createElement('iframe')
    document.body.append(frame)
    const frameDocument = frame.contentDocument!
    const open = ref(false)
    const inFrame = ref(true)
    const modalRoots = () => layersPerDocument([document, frameDocument], '[data-tiger-modal-root]')

    try {
      const view = render(movedConsumer(open, inFrame, frameDocument))
      // Never opened: the consumer returns to the application document first.
      inFrame.value = false
      await nextTick()
      await flushOverlayOutsideDismiss()
      open.value = true
      await nextTick()
      await flushOverlayOutsideDismiss()
      expect(modalRoots()).toEqual([1, 0])

      // Closed with its hidden copy kept: the consumer moves into the frame.
      open.value = false
      await nextTick()
      inFrame.value = true
      await nextTick()
      await flushOverlayOutsideDismiss()
      open.value = true
      await nextTick()
      await flushOverlayOutsideDismiss()
      expect(modalRoots()).toEqual([0, 1])
      expect(frameDocument.querySelector('[data-tiger-modal-root]')?.hasAttribute('hidden')).toBe(
        false
      )

      view.unmount()
      expect(modalRoots()).toEqual([0, 0])
      expect(getBodyScrollLockCount()).toBe(0)
    } finally {
      frame.remove()
    }
  })
})
