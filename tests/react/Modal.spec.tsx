/**
 * @vitest-environment happy-dom
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { Modal, confirmModal, destroyAllModals } from '@expcat/tigercat-react/Modal'
import { ConfigProvider } from '@expcat/tigercat-react/ConfigProvider'
import { Popover } from '@expcat/tigercat-react/Popover'
import { Select } from '@expcat/tigercat-react/Select'
import * as TigercatCore from '@expcat/tigercat-core'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { zhTW } from '@expcat/tigercat-core/locales/zh-TW'
import { expectNoA11yViolations, expectNoA11yViolationsIsolated } from '../utils/react'
import { installFrameScheduler } from '../utils/frame-scheduler'
import { OverlayOutletProvider } from '../../packages/react/src/utils/overlay-outlet'

describe('Modal', () => {
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(20, 20, 240, 32)
    )
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  describe('Rendering', () => {
    it('should not render when open is false', () => {
      const { container } = render(<Modal open={false} title="Test Modal" />)

      expect(container.querySelector('[role="dialog"]')).not.toBeInTheDocument()
    })

    it('should render when open is true', async () => {
      render(<Modal open={true} title="Test Modal" />)

      await waitFor(() => {
        expect(document.querySelector('[role="dialog"]')).toBeInTheDocument()
      })
    })

    it('should render with title', async () => {
      render(<Modal open={true} title="Modal Title" />)

      await waitFor(() => {
        expect(screen.getByText('Modal Title')).toBeInTheDocument()
      })
    })

    it('should render children content', async () => {
      render(
        <Modal open={true}>
          <div>Modal Content</div>
        </Modal>
      )

      await waitFor(() => {
        expect(screen.getByText('Modal Content')).toBeInTheDocument()
      })
    })

    it('should render custom titleContent', async () => {
      render(<Modal open={true} titleContent={<strong>Custom Title</strong>} />)

      await waitFor(() => {
        expect(screen.getByText('Custom Title')).toBeInTheDocument()
      })
    })

    it('should render footer content when provided', async () => {
      render(<Modal open={true} footer={<button type="button">Custom Footer</button>} />)

      await waitFor(() => {
        expect(screen.getByText('Custom Footer')).toBeInTheDocument()
      })
    })
  })

  describe('Props', () => {
    it('should show close button by default', async () => {
      render(<Modal open={true} title="Test Modal" />)
      expect(await screen.findByRole('button', { name: 'Close' })).toBeInTheDocument()
    })

    it('uses official locale objects for close and default footer', async () => {
      const { rerender } = render(
        <ConfigProvider locale={zhCN}>
          <Modal open title="Test Modal" showDefaultFooter />
        </ConfigProvider>
      )
      expect(screen.getByRole('button', { name: '关闭' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: '确定' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: '取消' })).toBeInTheDocument()

      rerender(
        <ConfigProvider locale={zhTW}>
          <Modal open title="Test Modal" showDefaultFooter />
        </ConfigProvider>
      )
      expect(screen.getByRole('button', { name: '關閉' })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: '关闭' })).not.toBeInTheDocument()
    })

    it('names a dialog without a title', async () => {
      render(
        <Modal open>
          <p>Body</p>
        </Modal>
      )
      expect(screen.getByRole('dialog', { name: 'Dialog' })).toBeInTheDocument()
    })

    it('should allow overriding close aria-label via locale', async () => {
      render(
        <Modal
          open={true}
          title="Test Modal"
          locale={{ modal: { closeAriaLabel: 'Close (i18n)' } }}
        />
      )
      expect(await screen.findByRole('button', { name: 'Close (i18n)' })).toBeInTheDocument()
    })

    it('should allow overriding close aria-label via labels', async () => {
      render(<Modal open={true} title="Test Modal" labels={{ closeAriaLabel: 'Dismiss dialog' }} />)
      expect(await screen.findByRole('button', { name: 'Dismiss dialog' })).toBeInTheDocument()
    })

    it('should render default footer when showDefaultFooter is true', async () => {
      render(<Modal open={true} title="Test Modal" showDefaultFooter={true} />)
      expect(await screen.findByRole('button', { name: 'Cancel' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'OK' })).toBeInTheDocument()
    })

    it('should allow overriding ok/cancel via locale when using default footer', async () => {
      render(
        <Modal
          open={true}
          title="Test Modal"
          showDefaultFooter={true}
          locale={{ common: { okText: 'OK (i18n)', cancelText: 'Cancel (i18n)' } }}
        />
      )

      await waitFor(() => {
        expect(screen.getByText('OK (i18n)')).toBeInTheDocument()
        expect(screen.getByText('Cancel (i18n)')).toBeInTheDocument()
      })
    })

    it('should hide close button when closable is false', async () => {
      render(<Modal open={true} title="Test Modal" closable={false} />)
      expect(await screen.findByRole('dialog')).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument()
    })

    it('should show mask by default', async () => {
      render(<Modal open={true} title="Test Modal" />)

      await waitFor(() => {
        const mask = document.querySelector('[data-tiger-modal-mask]')
        expect(mask).toBeInTheDocument()
      })
    })

    it('should hide mask when mask is false', async () => {
      render(<Modal open={true} title="Test Modal" mask={false} />)

      await waitFor(() => {
        const dialog = document.querySelector('[role="dialog"]')
        expect(dialog).toBeInTheDocument()
      })

      const mask = document.querySelector('[data-tiger-modal-mask]')
      expect(mask).not.toBeInTheDocument()
    })

    it('should apply custom className', async () => {
      render(<Modal open={true} title="Test Modal" className="custom-modal-class" />)

      await waitFor(() => {
        const dialog = document.querySelector('.custom-modal-class')
        expect(dialog).toBeInTheDocument()
      })
    })

    it('should apply custom zIndex', async () => {
      render(<Modal open={true} title="Test Modal" zIndex={2000} />)
      await waitFor(() => {
        const wrapper = document.querySelector('[data-tiger-modal-root]')
        expect(wrapper).toHaveStyle({ zIndex: '2000' })
      })
    })

    it('renders a scrollable body when mobileSheet is true', async () => {
      render(
        <Modal open={true} title="Mobile Sheet" mobileSheet={true}>
          <p>Long sheet</p>
        </Modal>
      )
      const body = await screen.findByText('Long sheet')
      expect(body.closest('[data-tiger-modal-body]')).toBeInTheDocument()
    })
  })

  describe('Events', () => {
    it('should call onCancel when close button is clicked', async () => {
      const user = userEvent.setup()
      const onCancel = vi.fn()

      render(<Modal open={true} title="Test Modal" onCancel={onCancel} />)
      await user.click(await screen.findByRole('button', { name: 'Close' }))

      expect(onCancel).toHaveBeenCalled()
    })

    it('should call onOpenChange and onCancel when mobile sheet is swiped down', async () => {
      const onOpenChange = vi.fn()
      const onCancel = vi.fn()

      render(
        <Modal
          open={true}
          title="Swipe Sheet"
          mobileSheet={true}
          onOpenChange={onOpenChange}
          onCancel={onCancel}
        />
      )

      const dialog = document.querySelector('[role="dialog"]') as HTMLElement
      fireEvent.touchStart(dialog, { touches: [{ clientX: 120, clientY: 240 }] })
      fireEvent.touchMove(dialog, { touches: [{ clientX: 124, clientY: 160 }] })
      fireEvent.touchEnd(dialog, { changedTouches: [{ clientX: 124, clientY: 160 }] })
      expect(onOpenChange).not.toHaveBeenCalled()
      expect(onCancel).not.toHaveBeenCalled()

      fireEvent.touchStart(dialog, { touches: [{ clientX: 120, clientY: 160 }] })
      fireEvent.touchMove(dialog, { touches: [{ clientX: 124, clientY: 240 }] })
      fireEvent.touchEnd(dialog, { changedTouches: [{ clientX: 124, clientY: 240 }] })

      expect(onOpenChange).toHaveBeenCalledWith(false)
      expect(onCancel).toHaveBeenCalled()
    })

    it('does not close a mobile sheet when the body can still scroll', async () => {
      const onOpenChange = vi.fn()
      render(
        <Modal open={true} title="Swipe Sheet" mobileSheet={true} onOpenChange={onOpenChange}>
          <div style={{ height: 800 }}>Long</div>
        </Modal>
      )

      const body = document.querySelector('[data-tiger-modal-body]') as HTMLElement
      Object.defineProperty(body, 'scrollTop', { value: 80, configurable: true })
      Object.defineProperty(body, 'clientHeight', { value: 120, configurable: true })
      Object.defineProperty(body, 'scrollHeight', { value: 800, configurable: true })

      fireEvent.touchStart(body, { touches: [{ clientX: 120, clientY: 160 }] })
      fireEvent.touchMove(body, { touches: [{ clientX: 124, clientY: 240 }] })
      fireEvent.touchEnd(body, { changedTouches: [{ clientX: 124, clientY: 240 }] })

      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('does not start a drag from the close button', async () => {
      render(
        <Modal open={true} title="Drag me" draggable>
          Body
        </Modal>
      )
      const dialog = document.querySelector('[role="dialog"]') as HTMLElement
      const closeButton = screen.getByRole('button', { name: 'Close' })
      fireEvent.pointerDown(closeButton, { button: 0, clientX: 40, clientY: 20, pointerId: 1 })
      fireEvent.pointerMove(document, { clientX: 200, clientY: 80, pointerId: 1 })
      expect(dialog.style.transform || '').not.toContain('translate(')
    })

    it('should call onOk when OK button in default footer is clicked', async () => {
      const user = userEvent.setup()
      const onOk = vi.fn()

      render(<Modal open={true} title="Test Modal" showDefaultFooter={true} onOk={onOk} />)

      await user.click(await screen.findByRole('button', { name: 'OK' }))

      expect(onOk).toHaveBeenCalled()
    })

    it('should call onCancel when ESC is pressed', async () => {
      const onCancel = vi.fn()

      render(<Modal open={true} title="Test Modal" onCancel={onCancel} />)

      await waitFor(() => {
        expect(document.querySelector('[role="dialog"]')).toBeInTheDocument()
      })

      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
      expect(onCancel).toHaveBeenCalled()
    })

    it('should call onCancel when mask is clicked (maskClosable=true)', async () => {
      const user = userEvent.setup()
      const onCancel = vi.fn()

      render(<Modal open={true} title="Test Modal" maskClosable={true} onCancel={onCancel} />)

      const mask = await waitFor(() => {
        const node = document.querySelector('[data-tiger-modal-mask]')
        expect(node).toBeInTheDocument()
        return node as HTMLElement
      })

      await user.click(mask)
      expect(onCancel).toHaveBeenCalled()
    })

    it('should not call onCancel when mask is clicked (maskClosable=false)', async () => {
      const user = userEvent.setup()
      const onCancel = vi.fn()

      render(<Modal open={true} title="Test Modal" maskClosable={false} onCancel={onCancel} />)

      const mask = await waitFor(() => {
        const node = document.querySelector('[data-tiger-modal-mask]')
        expect(node).toBeInTheDocument()
        return node as HTMLElement
      })

      await user.click(mask)
      expect(onCancel).not.toHaveBeenCalled()
    })

    it('does not close when mask is hidden and the empty frame is clicked', async () => {
      const onOpenChange = vi.fn()
      render(
        <Modal open={true} title="Test Modal" mask={false} onOpenChange={onOpenChange}>
          <p>Body</p>
        </Modal>
      )

      await screen.findByRole('dialog')
      expect(document.querySelector('[data-tiger-modal-mask]')).not.toBeInTheDocument()
      fireEvent.click(document.querySelector('[data-tiger-modal-root]')!)
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('does not close on Escape when keyboard is false', async () => {
      const onOpenChange = vi.fn()
      render(<Modal open={true} title="Test Modal" keyboard={false} onOpenChange={onOpenChange} />)
      await screen.findByRole('dialog')
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('should call onClose for user close actions', async () => {
      const user = userEvent.setup()
      const onClose = vi.fn()

      render(<Modal open={true} title="Test Modal" onClose={onClose} />)

      await user.click(await screen.findByRole('button', { name: 'Close' }))
      expect(onClose).toHaveBeenCalled()
    })

    it('should not call onClose for external open prop changes', async () => {
      const onClose = vi.fn()

      const { rerender } = render(<Modal open={true} title="Test Modal" onClose={onClose} />)

      rerender(<Modal open={false} title="Test Modal" onClose={onClose} />)

      expect(onClose).not.toHaveBeenCalled()
    })

    it('should call onAfterClose after external close lifecycle completes', async () => {
      vi.useFakeTimers()
      try {
        const onAfterClose = vi.fn()
        const { rerender } = render(
          <Modal open={true} title="Test Modal" onAfterClose={onAfterClose} />
        )

        rerender(<Modal open={false} title="Test Modal" onAfterClose={onAfterClose} />)
        await act(() => vi.runOnlyPendingTimersAsync())

        expect(onAfterClose).toHaveBeenCalled()
      } finally {
        vi.useRealTimers()
      }
    })

    it('should restore focus to trigger after close', async () => {
      const trigger = document.createElement('button')
      trigger.textContent = 'Open modal'
      document.body.appendChild(trigger)
      trigger.focus()

      const { rerender } = render(<Modal open={true} title="Test Modal" />)

      await waitFor(() => {
        const dialog = document.querySelector('[role="dialog"]')
        expect(dialog).toBeInTheDocument()
        expect(dialog?.contains(document.activeElement)).toBe(true)
      })

      rerender(<Modal open={false} title="Test Modal" />)

      await waitFor(() => expect(trigger).toHaveFocus())
      trigger.remove()
    })

    it('should restore focus when the open instance is unmounted', async () => {
      const trigger = document.createElement('button')
      trigger.textContent = 'Open modal'
      document.body.appendChild(trigger)
      trigger.focus()

      const { unmount } = render(<Modal open={true} title="Test Modal" />)

      await waitFor(() => {
        expect(document.querySelector('[role="dialog"]')?.contains(document.activeElement)).toBe(
          true
        )
      })

      unmount()
      await waitFor(() => expect(trigger).toHaveFocus())
      trigger.remove()
    })

    it('focuses initialFocus after the first outlet mount and on reopen', async () => {
      const frames = installFrameScheduler()
      const user = userEvent.setup()

      function Harness() {
        const [open, setOpen] = React.useState(false)
        return (
          <OverlayOutletProvider>
            <button type="button" onClick={() => setOpen(true)}>
              Open modal
            </button>
            <Modal
              open={open}
              onOpenChange={setOpen}
              title="Focus Modal"
              initialFocus="#modal-event-title">
              <input id="modal-event-title" aria-label="Event title" />
            </Modal>
          </OverlayOutletProvider>
        )
      }

      render(<Harness />)
      const trigger = screen.getByRole('button', { name: 'Open modal' })
      await user.click(trigger)
      const input = await screen.findByRole('textbox', { name: 'Event title' })
      act(() => frames.flush())
      expect(input).toHaveFocus()

      await user.keyboard('{Escape}')
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      await waitFor(() => expect(trigger).toHaveFocus())

      await user.click(trigger)
      const reopenedInput = await screen.findByRole('textbox', { name: 'Event title' })
      act(() => frames.flush())
      expect(reopenedInput).toHaveFocus()
    })

    it('should not call onOpenChange for external open prop changes', async () => {
      const onOpenChange = vi.fn()

      const { rerender } = render(
        <Modal open={true} title="Test Modal" onOpenChange={onOpenChange} />
      )

      expect(onOpenChange).not.toHaveBeenCalled()

      rerender(<Modal open={false} title="Test Modal" onOpenChange={onOpenChange} />)

      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('passes the Modal-created Core event to imperative onOk and settles from it', async () => {
      const createEvent = TigercatCore.createDismissActionEvent
      const createdEvents: TigercatCore.DismissActionEvent[] = []
      using _spy = vi.spyOn(TigercatCore, 'createDismissActionEvent').mockImplementation(() => {
        const event = createEvent()
        createdEvents.push(event)
        return event
      })

      render(<ConfigProvider />)
      const reference = createEvent()
      let received: TigercatCore.DismissActionEvent | undefined
      let mode: 'sync' | 'async' | 'accept' = 'sync'
      let finishAsync!: () => void
      let pending!: Promise<unknown>
      await act(async () => {
        pending = confirmModal({
          title: 'Imperative event',
          onOk: (event) => {
            received = event
            if (mode === 'sync') {
              event.preventDefault()
              return undefined
            }
            if (mode === 'async') {
              return new Promise<string>((resolve) => {
                finishAsync = () => {
                  event.preventDefault()
                  resolve('ignored async')
                }
              })
            }
            return Promise.resolve('accepted')
          }
        })
      })
      const settled = vi.fn()
      void pending.then(settled, settled)
      const okButton = screen.getByRole('button', { name: 'OK' })

      await userEvent.click(okButton)
      expect(received).toBe(createdEvents[0])
      expect(received).not.toBe(reference)
      expect(received?.defaultPrevented).toBe(true)
      for (const key of Object.getOwnPropertyNames(reference)) {
        const describe = (target: object) => {
          const descriptor = Object.getOwnPropertyDescriptor(target, key)!
          return {
            enumerable: descriptor.enumerable,
            configurable: descriptor.configurable,
            hasGet: typeof descriptor.get === 'function',
            hasSet: descriptor.set !== undefined,
            writable: descriptor.writable,
            valueType: typeof descriptor.value
          }
        }
        expect(describe(received!)).toEqual(describe(reference))
      }
      expect(screen.getByRole('dialog', { name: 'Imperative event' })).toBeInTheDocument()
      expect(settled).not.toHaveBeenCalled()

      mode = 'async'
      await userEvent.click(okButton)
      expect(received).toBe(createdEvents[1])
      expect(received?.defaultPrevented).toBe(false)
      await act(async () => finishAsync())
      expect(received?.defaultPrevented).toBe(true)
      expect(screen.getByRole('dialog', { name: 'Imperative event' })).toBeInTheDocument()
      expect(settled).not.toHaveBeenCalled()

      mode = 'accept'
      await userEvent.click(okButton)
      await waitFor(() =>
        expect(screen.queryByRole('dialog', { name: 'Imperative event' })).not.toBeInTheDocument()
      )
      await expect(pending).resolves.toBe('accepted')
      destroyAllModals()
    })
  })

  describe('States', () => {
    it('should handle centered prop', async () => {
      render(<Modal open={true} title="Test Modal" centered={true} />)

      await waitFor(() => {
        const containerEl = document.querySelector('.items-center')
        expect(containerEl).toBeInTheDocument()
      })
    })

    it('should handle non-centered prop', async () => {
      render(<Modal open={true} title="Test Modal" centered={false} />)

      await waitFor(() => {
        const containerEl = document.querySelector('.items-start')
        expect(containerEl).toBeInTheDocument()
      })
    })

    it('should destroy content when destroyOnClose is true and modal is closed', async () => {
      const { rerender } = render(
        <Modal open={true} destroyOnClose={true}>
          <div data-testid="modal-content">Content</div>
        </Modal>
      )

      await waitFor(() => {
        expect(screen.getByTestId('modal-content')).toBeInTheDocument()
      })

      rerender(
        <Modal open={false} destroyOnClose={true}>
          <div data-testid="modal-content">Content</div>
        </Modal>
      )

      await waitFor(() => {
        expect(screen.queryByTestId('modal-content')).not.toBeInTheDocument()
      })
    })

    it('should keep content mounted (hidden) when destroyOnClose is false', async () => {
      const { rerender } = render(
        <Modal open={true} destroyOnClose={false}>
          <div data-testid="modal-content">Content</div>
        </Modal>
      )

      await waitFor(() => {
        expect(screen.getByTestId('modal-content')).toBeInTheDocument()
      })

      rerender(
        <Modal open={false} destroyOnClose={false}>
          <div data-testid="modal-content">Content</div>
        </Modal>
      )

      await waitFor(() => {
        const root = document.querySelector('[data-tiger-modal-root]')
        expect(root).toHaveAttribute('hidden')
        expect(screen.getByTestId('modal-content')).toBeInTheDocument()
      })
    })
  })

  describe('Accessibility', () => {
    it('should have proper ARIA attributes', async () => {
      render(<Modal open={true} title="Test Modal" />)

      await waitFor(() => {
        const dialog = document.querySelector('[role="dialog"]')
        expect(dialog).toBeInTheDocument()
        expect(dialog).toHaveAttribute('aria-modal', 'true')

        const labelledby = dialog?.getAttribute('aria-labelledby')
        expect(labelledby).toBeTruthy()
        expect(document.getElementById(labelledby!)).toBeInTheDocument()
      })
    })

    it('should have close button with aria-label', async () => {
      render(<Modal open={true} title="Test Modal" />)
      expect(await screen.findByRole('button', { name: 'Close' })).toBeInTheDocument()
    })

    it('should have mask with aria-hidden', async () => {
      render(<Modal open={true} title="Test Modal" />)

      await waitFor(() => {
        const mask = document.querySelector('[data-tiger-modal-mask]')
        expect(mask).toBeInTheDocument()
        expect(mask).toHaveAttribute('aria-hidden', 'true')
      })
    })

    it('should pass basic accessibility checks', async () => {
      render(<Modal open={true} title="Accessible Modal" />)
      expect(await screen.findByRole('dialog')).toBeInTheDocument()
      await expectNoA11yViolationsIsolated(document.body)
    })

    it('passes axe for untitled, unclosable, and empty dialogs', async () => {
      const { rerender } = render(
        <Modal open>
          <p>Body</p>
        </Modal>
      )
      expect(await screen.findByRole('dialog', { name: 'Dialog' })).toBeInTheDocument()
      await expectNoA11yViolations(screen.getByRole('dialog'))

      rerender(<Modal open title="No close" closable={false} />)
      expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument()
      await expectNoA11yViolations(screen.getByRole('dialog'))

      rerender(<Modal open />)
      await expectNoA11yViolations(screen.getByRole('dialog'))
    })
  })

  describe('Focus Trap', () => {
    it('should trap Tab after opening from closed', async () => {
      const user = userEvent.setup()

      function Harness() {
        const [open, setOpen] = React.useState(false)
        return (
          <>
            <button type="button" onClick={() => setOpen(true)}>
              Open
            </button>
            <Modal open={open} onOpenChange={setOpen} title="Focus Trap Test" showDefaultFooter>
              <input data-testid="modal-input" />
            </Modal>
          </>
        )
      }

      render(<Harness />)
      await user.click(screen.getByRole('button', { name: 'Open' }))

      const dialog = await screen.findByRole('dialog')
      const focusableElements = dialog.querySelectorAll(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      )
      const firstFocusable = focusableElements[0] as HTMLElement
      const lastFocusable = focusableElements[focusableElements.length - 1] as HTMLElement

      await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true))
      lastFocusable.focus()
      await user.tab()
      expect(firstFocusable).toHaveFocus()
    })

    it('should trap focus within modal on Tab key', async () => {
      const user = userEvent.setup()
      render(
        <Modal open={true} title="Focus Trap Test" showDefaultFooter={true}>
          <input data-testid="modal-input" />
        </Modal>
      )

      await waitFor(() => {
        expect(document.querySelector('[role="dialog"]')).toBeInTheDocument()
      })

      const dialog = document.querySelector('[role="dialog"]')!
      const focusableElements = dialog.querySelectorAll(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      )
      expect(focusableElements.length).toBeGreaterThan(0)

      const firstFocusable = focusableElements[0] as HTMLElement
      const _lastFocusable = focusableElements[focusableElements.length - 1] as HTMLElement

      firstFocusable.focus()
      expect(document.activeElement).toBe(firstFocusable)

      // Tab through all elements
      for (let i = 1; i < focusableElements.length; i++) {
        await user.tab()
      }

      // After last element, Tab should wrap to first
      await user.tab()
      expect(document.activeElement).toBe(firstFocusable)
    })

    it('should trap focus on Shift+Tab from first element', async () => {
      const user = userEvent.setup()
      render(
        <Modal open={true} title="Focus Trap Test" showDefaultFooter={true}>
          <input data-testid="modal-input" />
        </Modal>
      )

      await waitFor(() => {
        expect(document.querySelector('[role="dialog"]')).toBeInTheDocument()
      })

      const dialog = document.querySelector('[role="dialog"]')!
      const focusableElements = dialog.querySelectorAll(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      )
      expect(focusableElements.length).toBeGreaterThan(0)

      const firstFocusable = focusableElements[0] as HTMLElement
      const lastFocusable = focusableElements[focusableElements.length - 1] as HTMLElement

      firstFocusable.focus()
      expect(document.activeElement).toBe(firstFocusable)

      // Shift+Tab from first should go to last
      await user.tab({ shift: true })
      expect(document.activeElement).toBe(lastFocusable)
    })
  })

  describe('width prop', () => {
    it('should apply custom width style when width is a string', () => {
      render(
        <Modal open={true} width="600px">
          content
        </Modal>
      )
      const dialog = document.querySelector('[role="dialog"]') as HTMLElement
      expect(dialog.style.width).toBe('600px')
    })

    it('should apply custom width as pixels when width is a number', () => {
      render(
        <Modal open={true} width={800}>
          content
        </Modal>
      )
      const dialog = document.querySelector('[role="dialog"]') as HTMLElement
      expect(dialog.style.width).toBe('800px')
    })
  })

  describe('anchored overlay layer', () => {
    it('owns a layer host and mounts nested anchored overlays into it', async () => {
      render(
        <Modal open={true} title="Layer host">
          <Select options={[{ label: 'Option', value: 'option' }]} />
        </Modal>
      )

      const dialog = await screen.findByRole('dialog')
      const hostId = dialog.getAttribute('aria-owns')
      const host = hostId ? document.getElementById(hostId) : null
      expect(host).toHaveAttribute('data-tiger-overlay-host')

      fireEvent.click(dialog.querySelector('[role="combobox"]')!)
      const listbox = await screen.findByRole('listbox')

      const selectLayer = listbox.closest('[data-tiger-overlay-layer]')
      expect(selectLayer?.parentElement).toBe(host)
      expect(selectLayer?.querySelector(':scope > [data-tiger-overlay-host]')).toBeInTheDocument()
      expect(host?.closest('[data-tiger-overlay-layer]')).toBeInTheDocument()
    })

    it('closes a nested modal before the outer modal on Escape', async () => {
      const onOuter = vi.fn()
      const onInner = vi.fn()
      render(
        <Modal open title="Outer" onOpenChange={onOuter}>
          <Modal open title="Inner" onOpenChange={onInner}>
            Nested
          </Modal>
        </Modal>
      )
      const inner = await screen.findByRole('dialog', { name: 'Inner' })
      const outer = screen.getByRole('dialog', { name: 'Outer' })
      expect(inner.closest('[inert]')).toBeNull()
      await waitFor(() => {
        expect(inner.closest('[data-tiger-overlay-host]')?.id).toBe(outer.getAttribute('aria-owns'))
      })
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }))
      expect(onInner).toHaveBeenCalledWith(false)
      expect(onOuter).not.toHaveBeenCalled()
    })

    it('keeps Escape on a nested modal with keyboard false and leaves the outer modal open', async () => {
      const user = userEvent.setup()
      const onOuter = vi.fn()
      const onInner = vi.fn()
      render(
        <Modal open title="Outer" onOpenChange={onOuter}>
          <Modal open title="Inner" keyboard={false} onOpenChange={onInner}>
            <button type="button">Nested action</button>
          </Modal>
        </Modal>
      )
      const inner = await screen.findByRole('dialog', { name: 'Inner' })
      const outer = screen.getByRole('dialog', { name: 'Outer' })
      const trigger = screen.getByRole('button', { name: 'Nested action' })
      trigger.focus()
      await waitFor(() => {
        expect(inner.closest('[data-tiger-overlay-host]')?.id).toBe(outer.getAttribute('aria-owns'))
      })

      await user.keyboard('{Escape}')

      expect(onInner).not.toHaveBeenCalled()
      expect(onOuter).not.toHaveBeenCalled()
      expect(inner).toBeVisible()
      expect(outer).toBeVisible()
      expect(trigger).toHaveFocus()
    })

    it('closes a default-open nested overlay before the modal on Escape', async () => {
      const user = userEvent.setup()
      const onOpenChange = vi.fn()
      render(
        <Modal open={true} title="Parent modal" onOpenChange={onOpenChange}>
          <Popover defaultOpen content="Nested popover">
            <button>Nested trigger</button>
          </Popover>
        </Modal>
      )

      expect(await screen.findByText('Nested popover')).toBeVisible()
      await user.keyboard('{Escape}')

      await waitFor(() => expect(screen.queryByText('Nested popover')).toBeNull())
      expect(screen.getByRole('dialog', { name: 'Parent modal' })).toBeVisible()
      expect(onOpenChange).not.toHaveBeenCalled()
    })
  })
})
