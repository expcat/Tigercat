/**
 * @vitest-environment happy-dom
 */

import { afterEach, describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor, act, fireEvent, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createPortal, flushSync } from 'react-dom'
import {
  activateFeedbackScope,
  enqueueMessage,
  enqueueNotification,
  getActiveFeedbackScope,
  createIconRegistry,
  resetDevWarnCache,
  type IconRegistry,
  type TigerLocale
} from '@expcat/tigercat-core'
import React from 'react'
import { ConfigProvider, useTigerConfig } from '@expcat/tigercat-react/ConfigProvider'
import { confirmModal, destroyAllModals } from '@expcat/tigercat-react/Modal'
import { LoadingBar } from '@expcat/tigercat-react/LoadingBar'
import { expectNoA11yViolationsIsolated, trackThemeStyleWrites } from '../utils/react'

function LocaleDisplay() {
  const config = useTigerConfig()
  return (
    <div>
      <span data-testid="ok">{config.locale?.common?.okText ?? 'default'}</span>
      <span data-testid="loading">{config.localeLoading ? 'loading' : 'ready'}</span>
      <span data-testid="direction">{config.direction ?? 'none'}</span>
      <span data-testid="theme">{config.theme ?? 'none'}</span>
      <span data-testid="load-error">{config.localeLoadError ? 'error' : 'ok'}</span>
      <span data-testid="data-export">{config.locale?.dataExport ? 'yes' : 'no'}</span>
    </div>
  )
}

function resetDocument(): void {
  document.documentElement.removeAttribute('dir')
  document.documentElement.removeAttribute('data-tiger-dir')
  document.documentElement.removeAttribute('lang')
  document.documentElement.removeAttribute('data-tiger-theme')
  document.documentElement.removeAttribute('data-tiger-color-scheme')
  document.documentElement.removeAttribute('data-tiger-theme-scope')
  document.documentElement.classList.remove('dark')
  document.querySelectorAll('style[data-tiger-theme-style]').forEach((node) => node.remove())
}

describe('ConfigProvider', () => {
  afterEach(() => {
    resetDocument()
  })

  describe('feedback scope lifecycle', () => {
    it('does not retain an uncommitted Suspense feedback scope or queue its notifications', () => {
      const pending = new Promise<never>(() => {})
      function Suspend(): never {
        throw pending
      }

      const { container, getByText, unmount } = render(
        <React.Suspense fallback={<span>Waiting</span>}>
          <ConfigProvider theme="minimal" locale={{ locale: 'ar-SA', direction: 'rtl' }}>
            <span>Uncommitted</span>
          </ConfigProvider>
          <Suspend />
        </React.Suspense>
      )

      expect(getByText('Waiting')).toBeInTheDocument()
      expect(container.querySelector('[data-tiger-feedback-host]')).toBeNull()
      const suspendedScope = getActiveFeedbackScope()
      unmount()

      try {
        enqueueNotification(getActiveFeedbackScope(), { title: 'No renderer', duration: 0 }, 'info')
        expect(suspendedScope?.notifications.getSnapshot() ?? []).toHaveLength(0)
        expect(suspendedScope).toBeNull()
        expect(getActiveFeedbackScope()).toBeNull()
        expect(document.documentElement.getAttribute('data-tiger-theme')).toBeNull()
        expect(document.documentElement.getAttribute('dir')).toBeNull()
        expect(document.documentElement.getAttribute('lang')).toBeNull()
      } finally {
        if (suspendedScope) activateFeedbackScope(document, suspendedScope)()
      }
    })

    it('renders notifications sent by a child effect on its first committed mount', () => {
      function NotifyOnMount() {
        React.useEffect(() => {
          enqueueNotification(getActiveFeedbackScope(), { title: 'Mounted', duration: 0 }, 'info')
        }, [])
        return null
      }

      const { getByText, unmount } = render(
        <ConfigProvider>
          <NotifyOnMount />
        </ConfigProvider>
      )

      expect(getByText('Mounted')).toBeInTheDocument()
      unmount()
      expect(getActiveFeedbackScope()).toBeNull()
    })

    it('activates nested scopes before child layout effects on first mount and across Strict Mode replay', async () => {
      const depths: (number | null)[] = []
      const settled = vi.fn()
      let request!: Promise<unknown>
      function ConfirmInLayout() {
        React.useLayoutEffect(() => {
          depths.push(getActiveFeedbackScope()?.depth ?? null)
          enqueueNotification(
            getActiveFeedbackScope(),
            { title: 'Layout notice', duration: 0 },
            'info'
          )
          request = confirmModal({ title: 'Layout confirm' })
          void request.then(settled, settled)
        }, [])
        return null
      }

      const view = render(
        <ConfigProvider document={false}>
          <ConfigProvider document={false}>
            <ConfirmInLayout />
          </ConfigProvider>
        </ConfigProvider>
      )
      await act(async () => {
        await Promise.resolve()
        await Promise.resolve()
      })
      expect(depths).toEqual([2])
      expect(settled).not.toHaveBeenCalled()
      expect(screen.getAllByRole('dialog', { name: 'Layout confirm' })).toHaveLength(1)
      expect(screen.getByText('Layout notice')).toBeInTheDocument()

      await act(async () => {
        view.unmount()
        await Promise.resolve()
      })
      await expect(request).rejects.toThrow('cancel')
      expect(settled).toHaveBeenCalledTimes(1)
      expect(getActiveFeedbackScope()).toBeNull()

      const strictDepths: (number | null)[] = []
      const strictSettled = vi.fn()
      const strictRequests: Promise<unknown>[] = []
      function StrictConfirmInLayout() {
        React.useLayoutEffect(() => {
          strictDepths.push(getActiveFeedbackScope()?.depth ?? null)
          const next = confirmModal({ title: 'Strict layout confirm' })
          strictRequests.push(next)
          void next.then(strictSettled, strictSettled)
        }, [])
        return null
      }
      const strictView = render(
        <React.StrictMode>
          <ConfigProvider document={false}>
            <ConfigProvider document={false}>
              <StrictConfirmInLayout />
            </ConfigProvider>
          </ConfigProvider>
        </React.StrictMode>
      )
      await act(async () => {
        await Promise.resolve()
        await Promise.resolve()
      })
      expect(strictDepths).toEqual([2, 2])
      expect(strictSettled).not.toHaveBeenCalled()
      expect(screen.getAllByRole('dialog', { name: 'Strict layout confirm' })).toHaveLength(2)

      await act(async () => {
        strictView.unmount()
        await Promise.resolve()
      })
      expect(strictSettled).toHaveBeenCalledTimes(2)
      expect(getActiveFeedbackScope()).toBeNull()
      await Promise.all(strictRequests.map((next) => expect(next).rejects.toThrow('cancel')))
    })

    it('still warns and rejects with host when layout effects call feedback without a provider', async () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
      resetDevWarnCache()
      const depths: (number | null)[] = []
      let request!: Promise<unknown>
      function OrphanChild() {
        React.useLayoutEffect(() => {
          depths.push(getActiveFeedbackScope()?.depth ?? null)
          enqueueMessage(getActiveFeedbackScope(), { content: 'Orphan toast', duration: 0 }, 'info')
          enqueueNotification(
            getActiveFeedbackScope(),
            { title: 'Orphan notice', duration: 0 },
            'info'
          )
          request = confirmModal({ title: 'Orphan confirm' })
        }, [])
        return null
      }

      try {
        const view = render(<OrphanChild />)
        await expect(request).rejects.toThrow('host')
        expect(depths).toEqual([null])
        const warnings = warnSpy.mock.calls.map((args) => String(args[0]))
        expect(
          warnings.some((w) => w.includes('Message updates the queue rendered by ConfigProvider'))
        ).toBe(true)
        expect(
          warnings.some((w) =>
            w.includes('notification updates the queue rendered by ConfigProvider')
          )
        ).toBe(true)
        expect(
          warnings.some((w) => w.includes('confirmModal renders on the ConfigProvider modal host'))
        ).toBe(true)
        view.unmount()
        expect(getActiveFeedbackScope()).toBeNull()
      } finally {
        warnSpy.mockRestore()
        resetDevWarnCache()
      }
    })

    it('keeps one stack entry per provider and restores outer scope on inner unmount', async () => {
      const stackKey = Symbol.for('tigercat.feedbackScopes')
      const stackLength = () =>
        ((document.documentElement as HTMLElement & Record<symbol, unknown[]>)[stackKey] ?? [])
          .length
      const outerSettled = vi.fn()
      const innerSettled = vi.fn()
      const innerHookDepths: (number | null)[] = []
      let innerRequest!: Promise<unknown>

      function OpenOuterInLayout() {
        React.useLayoutEffect(() => {
          void confirmModal({ title: 'Outer layout confirm' }).then(outerSettled, outerSettled)
        }, [])
        return null
      }
      function OpenInnerInLayout() {
        React.useLayoutEffect(() => {
          innerHookDepths.push(getActiveFeedbackScope()?.depth ?? null)
          innerRequest = confirmModal({ title: 'Inner layout confirm' })
          void innerRequest.then(innerSettled, innerSettled)
        }, [])
        return null
      }

      const view = render(
        <ConfigProvider document={false}>
          <div>
            <OpenOuterInLayout />
          </div>
        </ConfigProvider>
      )
      expect(stackLength()).toBe(1)
      view.rerender(
        <ConfigProvider document={false}>
          <div>
            <OpenOuterInLayout />
            <ConfigProvider document={false}>
              <OpenInnerInLayout />
            </ConfigProvider>
          </div>
        </ConfigProvider>
      )
      await act(async () => {
        await Promise.resolve()
        await Promise.resolve()
      })
      expect(innerHookDepths).toEqual([2])
      expect(stackLength()).toBe(2)
      expect(getActiveFeedbackScope()?.depth).toBe(2)
      expect(screen.getByRole('dialog', { name: 'Outer layout confirm' })).toBeInTheDocument()
      expect(screen.getByRole('dialog', { name: 'Inner layout confirm' })).toBeInTheDocument()
      expect(outerSettled).not.toHaveBeenCalled()
      expect(innerSettled).not.toHaveBeenCalled()

      view.rerender(
        <ConfigProvider document={false}>
          <div>
            <OpenOuterInLayout />
          </div>
        </ConfigProvider>
      )
      await act(async () => {
        await Promise.resolve()
        await Promise.resolve()
      })
      await expect(innerRequest).rejects.toThrow('cancel')
      expect(innerSettled).toHaveBeenCalledTimes(1)
      expect(outerSettled).not.toHaveBeenCalled()
      expect(stackLength()).toBe(1)
      expect(getActiveFeedbackScope()?.depth).toBe(1)

      await act(async () => {
        view.unmount()
        await Promise.resolve()
      })
      expect(stackLength()).toBe(0)
      expect(Object.prototype.hasOwnProperty.call(document.documentElement, stackKey)).toBe(false)
      expect(getActiveFeedbackScope()).toBeNull()
      expect(outerSettled).toHaveBeenCalledTimes(1)
    })

    it('rejects an inner confirm once when its provider unmounts without settling outer confirms', async () => {
      const innerSettled = vi.fn()
      const outerSettled = vi.fn()
      let inner!: Promise<unknown>
      function OpenOuter() {
        React.useEffect(() => {
          void confirmModal({ title: 'Outer confirm', onOk: () => 'outer-ok' }).then(
            (value) => outerSettled(value),
            (error) => outerSettled(error)
          )
        }, [])
        return null
      }
      function OpenInner() {
        React.useEffect(() => {
          inner = confirmModal({ title: 'Inner confirm' })
          void inner.then(
            (value) => innerSettled(value),
            (error) => innerSettled(error)
          )
        }, [])
        return <span>inner</span>
      }

      const view = render(
        <ConfigProvider document={false}>
          <OpenOuter />
        </ConfigProvider>
      )
      view.rerender(
        <ConfigProvider document={false}>
          <ConfigProvider document={false}>
            <OpenInner />
          </ConfigProvider>
        </ConfigProvider>
      )
      await screen.findByRole('dialog', { name: 'Inner confirm' })

      view.rerender(<ConfigProvider document={false} />)
      await expect(inner).rejects.toThrow('cancel')
      expect(innerSettled).toHaveBeenCalledTimes(1)
      expect(outerSettled).not.toHaveBeenCalled()

      await userEvent.click(await screen.findByRole('button', { name: 'OK' }))
      expect(outerSettled).toHaveBeenCalledWith('outer-ok')
      expect(outerSettled).toHaveBeenCalledTimes(1)
      view.unmount()
    })

    it('rejects a confirm once during delayed onOk and ignores a late onOk resolve after unmount', async () => {
      let showInner = true
      const settled = vi.fn()
      let resolveOk!: (value: string) => void
      const okPromise = new Promise<string>((resolve) => {
        resolveOk = resolve
      })
      const onOk = vi.fn(() => okPromise)
      let inner!: Promise<unknown>
      function InnerTree() {
        React.useEffect(() => {
          inner = confirmModal({ title: 'Delayed inner confirm', onOk })
          void inner.then(
            (value) => settled('resolved', value),
            (error: unknown) => settled('rejected', String(error))
          )
        }, [])
        return <span>inner-delayed</span>
      }

      const view = render(
        <ConfigProvider document={false}>
          {showInner ? (
            <ConfigProvider document={false}>
              <InnerTree />
            </ConfigProvider>
          ) : null}
        </ConfigProvider>
      )
      await screen.findByRole('dialog', { name: 'Delayed inner confirm' })
      await userEvent.click(await screen.findByRole('button', { name: 'OK' }))
      expect(onOk).toHaveBeenCalledTimes(1)
      expect(settled).not.toHaveBeenCalled()

      showInner = false
      view.rerender(
        <ConfigProvider document={false}>
          {showInner ? (
            <ConfigProvider document={false}>
              <InnerTree />
            </ConfigProvider>
          ) : null}
        </ConfigProvider>
      )
      await expect(inner).rejects.toThrow('cancel')
      expect(settled).toHaveBeenCalledTimes(1)
      expect(settled).toHaveBeenNthCalledWith(1, 'rejected', 'Error: cancel')

      await act(async () => {
        resolveOk('late-ok')
        await okPromise
        await Promise.resolve()
      })
      expect(settled).toHaveBeenCalledTimes(1)
      view.unmount()
    })

    it('resolves an accepted synchronous onOk with its return value when the host unmounts in the same tick', async () => {
      const settled = vi.fn()
      let showInner = true
      const onOk = vi.fn(() => 'accepted-value')
      let inner!: Promise<unknown>

      function Outer() {
        return (
          <ConfigProvider document={false}>
            {showInner ? (
              <ConfigProvider document={false}>
                <span>inner-fast</span>
              </ConfigProvider>
            ) : null}
          </ConfigProvider>
        )
      }

      const view = render(<Outer />)
      act(() => {
        inner = confirmModal({ title: 'Fast inner confirm', onOk })
        void inner.then(
          (value) => settled('resolved', value),
          (error: unknown) => settled('rejected', String(error))
        )
      })
      const dialog = await screen.findByRole('dialog', { name: 'Fast inner confirm' })
      fireEvent.click(within(dialog).getByRole('button', { name: 'OK' }))
      showInner = false
      flushSync(() => {
        view.rerender(<Outer />)
      })

      await act(async () => {
        for (let index = 0; index < 12; index++) await Promise.resolve()
      })
      expect(onOk).toHaveBeenCalledTimes(1)
      expect(settled).toHaveBeenCalledTimes(1)
      expect(settled).toHaveBeenCalledWith('resolved', 'accepted-value')
      expect(document.querySelectorAll('[data-tiger-modal-root]')).toHaveLength(0)
      view.unmount()
    })

    it('settles an accepted same-tick unmount only once and still rejects prevented OK with cancel', async () => {
      const unhandled: unknown[] = []
      const onUnhandled = (event: PromiseRejectionEvent) => {
        unhandled.push(event.reason)
        event.preventDefault()
      }
      window.addEventListener('unhandledrejection', onUnhandled)
      try {
        // 1. Accepted synchronous OK settles once with its return value; a later
        // destroyAllModals on the outer scope cannot settle it again.
        const acceptedSettled = vi.fn()
        let showInner = true
        let accepted!: Promise<unknown>

        function AcceptedTree() {
          return (
            <ConfigProvider document={false}>
              {showInner ? (
                <ConfigProvider document={false}>
                  <span>inner-once</span>
                </ConfigProvider>
              ) : null}
            </ConfigProvider>
          )
        }

        const acceptedView = render(<AcceptedTree />)
        act(() => {
          accepted = confirmModal({ title: 'Once inner confirm', onOk: () => 'once-value' })
          void accepted.then(
            (value) => acceptedSettled('resolved', value),
            (error: unknown) => acceptedSettled('rejected', String(error))
          )
        })
        const onceDialog = await screen.findByRole('dialog', { name: 'Once inner confirm' })
        fireEvent.click(within(onceDialog).getByRole('button', { name: 'OK' }))
        showInner = false
        flushSync(() => {
          acceptedView.rerender(<AcceptedTree />)
        })

        await act(async () => {
          for (let index = 0; index < 12; index++) await Promise.resolve()
          destroyAllModals()
          for (let index = 0; index < 4; index++) await Promise.resolve()
        })
        expect(acceptedSettled).toHaveBeenCalledTimes(1)
        expect(acceptedSettled).toHaveBeenCalledWith('resolved', 'once-value')
        expect(document.querySelectorAll('[data-tiger-modal-root]')).toHaveLength(0)
        acceptedView.unmount()

        // 2. A prevented OK followed by same-tick unmount is not accepted and
        // still rejects with Error: cancel exactly once.
        const preventedSettled = vi.fn()
        let showGuard = true
        let prevented!: Promise<unknown>

        function GuardTree() {
          return (
            <ConfigProvider document={false}>
              {showGuard ? (
                <ConfigProvider document={false}>
                  <span>inner-prevent</span>
                </ConfigProvider>
              ) : null}
            </ConfigProvider>
          )
        }

        const guardView = render(<GuardTree />)
        act(() => {
          prevented = confirmModal({
            title: 'Prevent inner confirm',
            onOk: (event) => {
              event.preventDefault()
              return 'prevented-value'
            }
          })
          void prevented.then(
            (value) => preventedSettled('resolved', value),
            (error: unknown) => preventedSettled('rejected', String(error))
          )
        })
        const preventDialog = await screen.findByRole('dialog', { name: 'Prevent inner confirm' })
        fireEvent.click(within(preventDialog).getByRole('button', { name: 'OK' }))
        showGuard = false
        flushSync(() => {
          guardView.rerender(<GuardTree />)
        })

        await act(async () => {
          for (let index = 0; index < 12; index++) await Promise.resolve()
        })
        expect(preventedSettled).toHaveBeenCalledTimes(1)
        expect(preventedSettled).toHaveBeenCalledWith('rejected', 'Error: cancel')
        expect(document.querySelectorAll('[data-tiger-modal-root]')).toHaveLength(0)
        guardView.unmount()

        await new Promise((resolve) => setTimeout(resolve, 20))
        expect(unhandled).toEqual([])
      } finally {
        window.removeEventListener('unhandledrejection', onUnhandled)
      }
    })

    it('keeps pending confirms across Strict Mode replay and depth changes until real unmount', async () => {
      const { FeedbackDepthContext } =
        await import('../../packages/react/src/components/FeedbackHost')
      const strictSettled = vi.fn()
      function ConfirmOnMount() {
        React.useEffect(() => {
          void confirmModal({ title: 'Strict confirm' }).then(
            (value) => strictSettled('resolved', value),
            (error: unknown) => strictSettled('rejected', String(error))
          )
        }, [])
        return null
      }

      const strictView = render(
        <React.StrictMode>
          <ConfigProvider document={false}>
            <ConfirmOnMount />
          </ConfigProvider>
        </React.StrictMode>
      )
      expect(await screen.findAllByRole('dialog', { name: 'Strict confirm' })).toHaveLength(2)
      await act(async () => {
        await Promise.resolve()
        await Promise.resolve()
      })
      expect(screen.getAllByRole('dialog', { name: 'Strict confirm' })).toHaveLength(2)
      expect(strictSettled).not.toHaveBeenCalled()

      await act(async () => {
        strictView.unmount()
      })
      expect(strictSettled).toHaveBeenCalledTimes(2)
      expect(strictSettled).toHaveBeenNthCalledWith(1, 'rejected', 'Error: cancel')
      expect(strictSettled).toHaveBeenNthCalledWith(2, 'rejected', 'Error: cancel')

      const depthSettled = vi.fn()
      let changeDepth: ((value: number) => void) | undefined
      function DepthHost({ initial }: { initial: number }) {
        const [depth, setDepth] = React.useState(initial)
        changeDepth = setDepth
        return (
          <FeedbackDepthContext.Provider value={depth}>
            <ConfigProvider document={false} />
          </FeedbackDepthContext.Provider>
        )
      }
      const depthView = render(<DepthHost initial={0} />)
      const depthPromise = confirmModal({ title: 'Depth confirm' })
      void depthPromise.then(
        (value) => depthSettled('resolved', value),
        (error: unknown) => depthSettled('rejected', String(error))
      )
      expect(await screen.findByRole('dialog', { name: 'Depth confirm' })).toBeTruthy()

      act(() => changeDepth?.(4))
      await act(async () => {
        await Promise.resolve()
        await Promise.resolve()
      })
      expect(depthSettled).not.toHaveBeenCalled()
      expect(screen.getByRole('dialog', { name: 'Depth confirm' })).toBeTruthy()

      depthView.unmount()
      await expect(depthPromise).rejects.toThrow('cancel')
      expect(depthSettled).toHaveBeenCalledTimes(1)
    })

    it('closes inner messages and notifications once when its provider unmounts without closing outer toasts', async () => {
      vi.useFakeTimers()
      try {
        const counts = {
          outerMsg: 0,
          innerMsg: 0,
          manualClosed: 0,
          innerSticky: 0,
          outerNotif: 0,
          innerNotif: 0
        }
        const draw = (showInner: boolean) => (
          <ConfigProvider document={false}>
            {showInner ? <ConfigProvider document={false} /> : null}
          </ConfigProvider>
        )
        const view = render(draw(false))
        const outerScope = getActiveFeedbackScope()
        act(() => {
          view.rerender(draw(true))
        })
        const innerScope = getActiveFeedbackScope()
        expect(innerScope?.depth).toBe(2)

        enqueueMessage(
          outerScope,
          {
            content: 'Outer message',
            duration: 60000,
            onClose: () => {
              counts.outerMsg += 1
            }
          },
          'info'
        )
        enqueueNotification(
          outerScope,
          {
            title: 'Outer notification',
            duration: 60000,
            onClose: () => {
              counts.outerNotif += 1
            }
          },
          'info'
        )
        enqueueMessage(
          innerScope,
          {
            content: 'Inner message',
            duration: 30000,
            onClose: () => {
              counts.innerMsg += 1
            }
          },
          'info'
        )
        const manualItem = innerScope?.messages.add({
          content: 'Manual inner',
          duration: 30000,
          onClose: () => {
            counts.manualClosed += 1
          }
        })
        if (manualItem) innerScope?.messages.remove(manualItem.id)
        expect(counts.manualClosed).toBe(1)
        enqueueMessage(
          innerScope,
          {
            content: 'Inner sticky',
            duration: 0,
            onClose: () => {
              counts.innerSticky += 1
            }
          },
          'info'
        )
        enqueueNotification(
          innerScope,
          {
            title: 'Inner notification',
            duration: 0,
            onClose: () => {
              counts.innerNotif += 1
            }
          },
          'info'
        )
        await act(async () => {
          await Promise.resolve()
        })
        expect(screen.getByText('Inner message')).toBeTruthy()

        await act(async () => {
          view.rerender(draw(false))
          await Promise.resolve()
        })
        const expectedInnerSettled = {
          outerMsg: 0,
          innerMsg: 1,
          manualClosed: 1,
          innerSticky: 1,
          outerNotif: 0,
          innerNotif: 1
        }
        expect(counts).toEqual(expectedInnerSettled)
        expect(screen.getByText('Outer message')).toBeTruthy()
        expect(innerScope?.messages.getSnapshot()).toHaveLength(0)
        expect(innerScope?.notifications.getSnapshot()).toHaveLength(0)

        await act(async () => {
          vi.advanceTimersByTime(35000)
          await Promise.resolve()
        })
        expect(counts).toEqual(expectedInnerSettled)

        await act(async () => {
          view.rerender(draw(true))
        })
        const remountedScope = getActiveFeedbackScope()
        expect(remountedScope).not.toBe(innerScope)
        expect(remountedScope?.messages.getSnapshot()).toHaveLength(0)
        act(() => {
          view.unmount()
        })
        vi.advanceTimersByTime(35000)
        expect(counts).toEqual({
          outerMsg: 1,
          innerMsg: 1,
          manualClosed: 1,
          innerSticky: 1,
          outerNotif: 1,
          innerNotif: 1
        })
      } finally {
        vi.useRealTimers()
      }
    })

    it('keeps toasts across Strict Mode replay and depth changes and closes them once on real unmount', async () => {
      vi.useFakeTimers()
      try {
        const { FeedbackDepthContext } =
          await import('../../packages/react/src/components/FeedbackHost')
        const onClose = vi.fn()
        let changeDepth: ((value: number) => void) | undefined
        function DepthHost({ initial }: { initial: number }) {
          const [depth, setDepth] = React.useState(initial)
          changeDepth = setDepth
          return (
            <FeedbackDepthContext.Provider value={depth}>
              <ConfigProvider document={false} />
            </FeedbackDepthContext.Provider>
          )
        }
        const strictView = render(
          <React.StrictMode>
            <DepthHost initial={1} />
          </React.StrictMode>
        )
        const scope = getActiveFeedbackScope()
        act(() => {
          enqueueMessage(scope, { content: 'Strict toast', duration: 30000, onClose }, 'info')
        })
        expect(screen.getByText('Strict toast')).toBeTruthy()

        await act(async () => {
          await Promise.resolve()
          await Promise.resolve()
        })
        expect(onClose).not.toHaveBeenCalled()

        act(() => {
          changeDepth?.(5)
        })
        await act(async () => {
          await Promise.resolve()
          await Promise.resolve()
        })
        expect(onClose).not.toHaveBeenCalled()
        expect(screen.getByText('Strict toast')).toBeTruthy()

        act(() => {
          strictView.unmount()
        })
        await act(async () => {
          await Promise.resolve()
          await Promise.resolve()
        })
        expect(onClose).toHaveBeenCalledTimes(1)
        expect(scope?.messages.getSnapshot()).toHaveLength(0)
        vi.advanceTimersByTime(35000)
        expect(onClose).toHaveBeenCalledTimes(1)
      } finally {
        vi.useRealTimers()
      }
    })
  })

  describe('icon registry lifecycle', () => {
    it.each(['normal', 'strict', 'strict-caller-owned'] as const)(
      'keeps the committed registry across theme changes (%s)',
      (mode) => {
        const provided = mode === 'strict-caller-owned' ? createIconRegistry() : undefined
        let currentRegistry: IconRegistry | undefined
        function RegistryDisplay() {
          currentRegistry = useTigerConfig().iconRegistry
          return null
        }
        const tree = (theme: string) => {
          const provider = (
            <ConfigProvider theme={theme} iconRegistry={provided}>
              <RegistryDisplay />
            </ConfigProvider>
          )
          return mode === 'normal' ? provider : <React.StrictMode>{provider}</React.StrictMode>
        }
        const { rerender, unmount } = render(tree('default'))
        const registry = currentRegistry!
        const custom = { viewBox: '0 0 24 24', paths: ['M4 4h16v16H4z'], mode: 'stroke' as const }
        registry.register('c001-custom', custom)

        rerender(tree('minimal'))

        expect(currentRegistry).toBe(registry)
        expect(currentRegistry?.get('c001-custom')).toBe(custom)

        unmount()
        expect(registry.customNames()).toEqual(provided ? ['c001-custom'] : [])
        provided?.dispose()
      }
    )
  })

  describe('sync locale', () => {
    it('provides a static locale to children', () => {
      const locale: Partial<TigerLocale> = {
        common: { okText: '确定' }
      }

      const { getByTestId } = render(
        <ConfigProvider locale={locale}>
          <LocaleDisplay />
        </ConfigProvider>
      )

      expect(getByTestId('ok').textContent).toBe('确定')
      expect(getByTestId('loading').textContent).toBe('ready')
    })

    it('derives RTL direction from locale metadata and applies document dir', () => {
      const { getByTestId } = render(
        <ConfigProvider locale={{ locale: 'ar-SA', direction: 'rtl' }}>
          <LocaleDisplay />
        </ConfigProvider>
      )

      expect(getByTestId('direction').textContent).toBe('rtl')
      expect(document.documentElement.getAttribute('dir')).toBe('rtl')
      expect(document.documentElement.getAttribute('data-tiger-dir')).toBe('rtl')
    })

    it('merges nested ConfigProvider locales', () => {
      const { getByTestId } = render(
        <ConfigProvider locale={{ common: { okText: 'Outer' } }}>
          <ConfigProvider locale={{ common: { cancelText: 'Inner Cancel' } }}>
            <LocaleDisplay />
          </ConfigProvider>
        </ConfigProvider>
      )

      // Inner overrides are shallow-merged per section, but okText comes from outer
      expect(getByTestId('ok').textContent).toBe('Outer')
    })

    it('resolves nested overlay locale direction from the overlay language, not the parent', () => {
      const { getByTestId } = render(
        <ConfigProvider locale={{ locale: 'ar-SA', direction: 'rtl' }}>
          <ConfigProvider locale={{ locale: 'en-US', empty: { noResults: 'None' } }}>
            <LocaleDisplay />
          </ConfigProvider>
        </ConfigProvider>
      )

      expect(getByTestId('direction').textContent).toBe('ltr')
      expect(document.documentElement.getAttribute('dir')).toBe('rtl')
    })
  })

  describe('async locale', () => {
    it('resolves a loader function', async () => {
      const loader = () =>
        Promise.resolve({
          common: { okText: 'Loaded' }
        } as Partial<TigerLocale>)

      const { getByTestId } = render(
        <ConfigProvider locale={loader}>
          <LocaleDisplay />
        </ConfigProvider>
      )

      // Initially loading
      expect(getByTestId('loading').textContent).toBe('loading')

      await waitFor(() => {
        expect(getByTestId('ok').textContent).toBe('Loaded')
        expect(getByTestId('loading').textContent).toBe('ready')
      })
    })

    it('resolves a Promise locale', async () => {
      const promise = Promise.resolve({
        common: { okText: 'Promised' }
      } as Partial<TigerLocale>)

      const { getByTestId } = render(
        <ConfigProvider locale={promise}>
          <LocaleDisplay />
        </ConfigProvider>
      )

      await waitFor(() => {
        expect(getByTestId('ok').textContent).toBe('Promised')
        expect(getByTestId('loading').textContent).toBe('ready')
      })
    })

    it('resolves a module-shaped loader (default export)', async () => {
      const loader = () =>
        Promise.resolve({
          default: { common: { okText: 'Module' } } as Partial<TigerLocale>
        })

      const { getByTestId } = render(
        <ConfigProvider locale={loader}>
          <LocaleDisplay />
        </ConfigProvider>
      )

      await waitFor(() => {
        expect(getByTestId('ok').textContent).toBe('Module')
      })
    })

    it('resolves a locale subpath module without a default export', async () => {
      const { arSA } = await import('@expcat/tigercat-core/locales/ar-SA')
      const moduleNamespace = await import('@expcat/tigercat-core/locales/ar-SA')
      expect('default' in moduleNamespace).toBe(false)

      const { getByTestId } = render(
        <ConfigProvider locale={() => import('@expcat/tigercat-core/locales/ar-SA')}>
          <LocaleDisplay />
        </ConfigProvider>
      )

      await waitFor(() => {
        expect(getByTestId('loading').textContent).toBe('ready')
        expect(getByTestId('ok').textContent).toBe(arSA.common?.okText)
      })
      expect(getByTestId('direction').textContent).toBe('rtl')
      expect(getByTestId('load-error').textContent).toBe('ok')
    })

    it('falls back gracefully when loader rejects', async () => {
      const loader = () => Promise.reject(new Error('network error'))

      const { getByTestId } = render(
        <ConfigProvider locale={loader}>
          <LocaleDisplay />
        </ConfigProvider>
      )

      expect(getByTestId('loading').textContent).toBe('loading')

      await waitFor(() => {
        expect(getByTestId('loading').textContent).toBe('ready')
      })

      expect(getByTestId('ok').textContent).toBe('OK')
      expect(getByTestId('load-error').textContent).toBe('error')
    })

    it('keeps the previous locale when a later loader fails', async () => {
      const { getByTestId, rerender } = render(
        <ConfigProvider locale={{ common: { okText: 'Keep' } }}>
          <LocaleDisplay />
        </ConfigProvider>
      )

      expect(getByTestId('ok').textContent).toBe('Keep')

      rerender(
        <ConfigProvider locale={() => Promise.reject(new Error('network error'))}>
          <LocaleDisplay />
        </ConfigProvider>
      )

      await waitFor(() => {
        expect(getByTestId('loading').textContent).toBe('ready')
        expect(getByTestId('load-error').textContent).toBe('error')
      })

      expect(getByTestId('ok').textContent).toBe('Keep')
    })

    it('propagates localeLoading through nested providers', async () => {
      let resolveOuter!: (v: Partial<TigerLocale>) => void
      const outerPromise = new Promise<Partial<TigerLocale>>((r) => {
        resolveOuter = r
      })

      const { getByTestId } = render(
        <ConfigProvider locale={() => outerPromise}>
          <ConfigProvider locale={{ common: { cancelText: 'Inner' } }}>
            <LocaleDisplay />
          </ConfigProvider>
        </ConfigProvider>
      )

      expect(getByTestId('loading').textContent).toBe('loading')

      await act(async () => {
        resolveOuter({ common: { okText: 'Outer Done' } })
      })

      await waitFor(() => {
        expect(getByTestId('loading').textContent).toBe('ready')
        expect(getByTestId('ok').textContent).toBe('Outer Done')
      })
    })
  })

  describe('document ownership', () => {
    it('keeps the outer theme on the document while nested providers only change context', () => {
      function NestedTheme({ showInner }: { showInner: boolean }) {
        return (
          <ConfigProvider theme="vibrant">
            {showInner ? (
              <ConfigProvider theme="minimal">
                <LocaleDisplay />
              </ConfigProvider>
            ) : (
              <LocaleDisplay />
            )}
          </ConfigProvider>
        )
      }

      const { getByTestId, rerender } = render(<NestedTheme showInner />)

      expect(getByTestId('theme').textContent).toBe('minimal')
      expect(document.documentElement.getAttribute('data-tiger-theme')).toBe('vibrant')

      rerender(<NestedTheme showInner={false} />)

      expect(getByTestId('theme').textContent).toBe('vibrant')
      expect(document.documentElement.getAttribute('data-tiger-theme')).toBe('vibrant')
    })

    it('paints a dark surface for a nested theme that inherits colorScheme', () => {
      const tree = (scheme: 'light' | 'dark') => (
        <ConfigProvider theme="vibrant" colorScheme={scheme}>
          <ConfigProvider theme="minimal">
            <span data-testid="inner">inner</span>
          </ConfigProvider>
        </ConfigProvider>
      )
      const writes = trackThemeStyleWrites()
      const { getByTestId, rerender } = render(tree('dark'))

      const host = getByTestId('inner').closest('[data-tiger-config-root]')
      const documentScopeId = document.documentElement.getAttribute('data-tiger-theme-scope')
      const nestedScopeId = host?.getAttribute('data-tiger-theme-scope')
      const nestedStyleNode = document.querySelector(
        `style[data-tiger-theme-style="${nestedScopeId}"]`
      )
      expect(writes().sort()).toEqual([documentScopeId, nestedScopeId].sort())
      expect(host).toHaveAttribute('data-tiger-color-scheme', 'dark')
      expect(host?.classList.contains('dark')).toBe(true)
      const css = Array.from(document.querySelectorAll('style[data-tiger-theme-style]'))
        .map((node) => node.textContent ?? '')
        .join('')
      expect(css).toContain('background-color:var(--tiger-surface)')
      expect(css).toContain('color:var(--tiger-text)')
      expect(document.documentElement.getAttribute('data-tiger-color-scheme')).toBe('dark')

      rerender(tree('light'))

      // A legitimate update on the same host keeps the nested scope, its id and
      // its style node.
      expect(writes().sort()).toEqual([documentScopeId, nestedScopeId].sort())
      expect(host).toHaveAttribute('data-tiger-theme-scope', nestedScopeId!)
      expect(document.querySelector(`style[data-tiger-theme-style="${nestedScopeId}"]`)).toBe(
        nestedStyleNode
      )
      expect(host).toHaveAttribute('data-tiger-color-scheme', 'light')
      expect(host?.classList.contains('dark')).toBe(false)
      expect(document.documentElement.getAttribute('data-tiger-color-scheme')).toBe('light')
    })

    it('lets a descendant own the document when the parent opts out', () => {
      const writes = trackThemeStyleWrites()
      render(
        <ConfigProvider document={false} theme="default" colorScheme="light">
          <ConfigProvider theme="vibrant" colorScheme="dark">
            <span>child</span>
          </ConfigProvider>
        </ConfigProvider>
      )

      expect(document.documentElement.getAttribute('data-tiger-theme')).toBe('vibrant')
      expect(document.documentElement.getAttribute('data-tiger-color-scheme')).toBe('dark')
      expect(document.documentElement.classList.contains('dark')).toBe(true)
      const contextOnly = document.body.querySelector('[data-tiger-config-root]')
      expect(contextOnly?.getAttribute('data-tiger-theme-scope')).toBeNull()
      expect(writes()).toEqual([document.documentElement.getAttribute('data-tiger-theme-scope')])
    })

    it('applies and releases the document when the document prop changes', () => {
      const writes = trackThemeStyleWrites()
      const { rerender } = render(
        <ConfigProvider document={false} theme="vibrant">
          <span>child</span>
        </ConfigProvider>
      )
      expect(document.documentElement.getAttribute('data-tiger-theme')).toBeNull()
      expect(writes()).toEqual([])

      rerender(
        <ConfigProvider document={true} theme="vibrant">
          <span>child</span>
        </ConfigProvider>
      )
      expect(document.documentElement.getAttribute('data-tiger-theme')).toBe('vibrant')
      expect(writes()).toEqual([document.documentElement.getAttribute('data-tiger-theme-scope')])

      rerender(
        <ConfigProvider document={false} theme="vibrant">
          <span>child</span>
        </ConfigProvider>
      )
      expect(document.documentElement.getAttribute('data-tiger-theme')).toBeNull()
      expect(writes()).toEqual([])
    })

    it('does not remove an existing html dir when unmounting a locale-only provider', () => {
      document.documentElement.setAttribute('dir', 'rtl')

      const { unmount } = render(
        <ConfigProvider locale={{ common: { okText: 'OK' } }}>
          <LocaleDisplay />
        </ConfigProvider>
      )

      unmount()

      expect(document.documentElement.getAttribute('dir')).toBe('rtl')
    })

    it('writes lang from the locale id and restores it on unmount', () => {
      document.documentElement.setAttribute('lang', 'en')

      const { unmount } = render(
        <ConfigProvider locale={{ locale: 'zh-CN' }}>
          <span>中文</span>
        </ConfigProvider>
      )

      expect(document.documentElement.getAttribute('lang')).toBe('zh-CN')

      unmount()

      expect(document.documentElement.getAttribute('lang')).toBe('en')
    })

    it('does not clear an existing html lang when the provider has no locale id', () => {
      document.documentElement.setAttribute('lang', 'en')

      const { unmount } = render(
        <ConfigProvider locale={{ common: { okText: 'OK' } }}>
          <LocaleDisplay />
        </ConfigProvider>
      )

      expect(document.documentElement.getAttribute('lang')).toBe('en')

      unmount()

      expect(document.documentElement.getAttribute('lang')).toBe('en')
    })

    it('exposes the ConfigProvider locale to imperative APIs during the first render', () => {
      function ImperativeLocale() {
        const config = useTigerConfig()
        return <span data-testid="global">{config.locale?.common?.okText ?? 'empty'}</span>
      }

      const { getByTestId } = render(
        <ConfigProvider locale={{ common: { okText: '确定' } }}>
          <ImperativeLocale />
        </ConfigProvider>
      )

      expect(getByTestId('global').textContent).toBe('确定')
    })

    it('renders a config root with dir and lang for overlay portals', () => {
      const { getByText } = render(
        <ConfigProvider dir="rtl" locale={{ locale: 'ar-SA' }}>
          <span>child</span>
        </ConfigProvider>
      )

      const root = getByText('child').closest('[data-tiger-config-root]')
      expect(root).toHaveAttribute('dir', 'rtl')
      expect(root).toHaveAttribute('lang', 'ar-SA')
    })

    it('does not restore over a remaining sibling owner', () => {
      const writes = trackThemeStyleWrites()
      const first = render(
        <ConfigProvider dir="rtl">
          <span>first</span>
        </ConfigProvider>
      )
      const firstScopeId = document.documentElement.getAttribute('data-tiger-theme-scope')
      const second = render(
        <ConfigProvider dir="ltr">
          <span>second</span>
        </ConfigProvider>
      )
      const secondScopeId = document.documentElement.getAttribute('data-tiger-theme-scope')

      expect(document.documentElement.getAttribute('dir')).toBe('ltr')
      expect(writes()).toEqual([firstScopeId, secondScopeId])

      first.unmount()

      expect(document.documentElement.getAttribute('dir')).toBe('ltr')
      expect(writes()).toEqual([])

      second.unmount()

      expect(document.documentElement.getAttribute('dir')).toBeNull()
      expect(writes()).toEqual([])
    })
  })

  describe('useTigerConfig', () => {
    it('uses the English locale when no ConfigProvider is mounted', () => {
      const { getByTestId } = render(<LocaleDisplay />)

      expect(getByTestId('ok').textContent).toBe('OK')
      expect(getByTestId('loading').textContent).toBe('ready')
    })
  })
  describe('official locale and theme', () => {
    it('keeps dataExport when wrapping with the zhCN locale object', async () => {
      const { zhCN } = await import('@expcat/tigercat-core/locales/zh-CN')
      const { getByTestId } = render(
        <ConfigProvider locale={zhCN}>
          <LocaleDisplay />
        </ConfigProvider>
      )

      expect(getByTestId('data-export').textContent).toBe('yes')
    })

    it('applies theme=modern as the F-001 modern switch', () => {
      render(
        <ConfigProvider theme="modern">
          <span>modern</span>
        </ConfigProvider>
      )

      expect(document.documentElement.getAttribute('data-tiger-theme')).toBe('modern')
    })
  })

  describe('Accessibility', () => {
    it('has no accessibility violations on a labelled tree and writes dir plus lang', async () => {
      const { container } = render(
        <ConfigProvider locale={{ locale: 'zh-CN' }} dir="ltr">
          <p>配置树</p>
        </ConfigProvider>
      )

      await expectNoA11yViolationsIsolated(container)
      expect(document.documentElement.getAttribute('dir')).toBe('ltr')
      expect(document.documentElement.getAttribute('lang')).toBe('zh-CN')
    })
  })

  describe('Document owner placement', () => {
    const mainHtmlAttrs = () =>
      document.documentElement.outerHTML.slice(
        0,
        document.documentElement.outerHTML.indexOf('<head>')
      )

    it('registers on the iframe html under StrictMode, writes LoadingBar in its locale and restores on unmount', async () => {
      const { zhCN } = await import('@expcat/tigercat-core/locales/zh-CN')
      const iframe = document.createElement('iframe')
      document.body.appendChild(iframe)
      const idoc = iframe.contentDocument!
      idoc.documentElement.setAttribute('lang', 'en')
      const slot = idoc.createElement('div')
      idoc.body.appendChild(slot)
      const mainBefore = mainHtmlAttrs()
      const flush = async () => {
        await act(async () => {
          await Promise.resolve()
          await Promise.resolve()
        })
      }

      const view = render(
        <React.StrictMode>
          {createPortal(
            <ConfigProvider locale={zhCN} theme="vibrant" colorScheme="dark">
              <span>inside</span>
            </ConfigProvider>,
            slot
          )}
        </React.StrictMode>
      )

      const ihtml = idoc.documentElement
      expect(ihtml.getAttribute('lang')).toBe('zh-CN')
      expect(ihtml.getAttribute('dir')).toBe('ltr')
      expect(ihtml.getAttribute('data-tiger-theme')).toBe('vibrant')
      expect(ihtml.getAttribute('data-tiger-color-scheme')).toBe('dark')
      expect(ihtml.getAttribute('data-tiger-theme-scope')).toBeTruthy()
      expect(ihtml.classList.contains('dark')).toBe(true)
      const owners = (ihtml as HTMLElement & { [key: symbol]: { owners: unknown[] } | undefined })[
        Symbol.for('tigercat.documentOwners')
      ]
      expect(owners?.owners).toHaveLength(1)

      act(() => {
        LoadingBar.start({ container: slot })
      })
      await act(async () => {
        await vi.waitFor(() =>
          expect(idoc.querySelector('[data-tiger-loading-bar-container]')).toBeTruthy()
        )
      })
      await flush()
      const barContainer = idoc.querySelector('[data-tiger-loading-bar-container]')
      const barText =
        barContainer?.getAttribute('aria-label') ??
        idoc.querySelector('[role="status"]')?.textContent
      expect(barText).toBe('加载中...')
      act(() => {
        LoadingBar.clear()
      })
      await flush()

      view.unmount()
      expect(ihtml.getAttribute('lang')).toBe('en')
      expect(ihtml.getAttribute('dir')).toBeNull()
      expect(ihtml.getAttribute('data-tiger-theme')).toBeNull()
      expect(ihtml.getAttribute('data-tiger-theme-scope')).toBeNull()
      expect(ihtml.classList.contains('dark')).toBe(false)
      expect(
        (ihtml as unknown as Record<symbol, unknown>)[Symbol.for('tigercat.documentOwners')]
      ).toBeUndefined()
      expect(idoc.querySelectorAll('style[data-tiger-theme-style]')).toHaveLength(0)
      expect(mainHtmlAttrs()).toBe(mainBefore)
      iframe.remove()
    })

    it('leaves iframe html untouched for document={false} and for nested providers, and clears hidden owners', async () => {
      const { zhCN } = await import('@expcat/tigercat-core/locales/zh-CN')
      const iframe = document.createElement('iframe')
      document.body.appendChild(iframe)
      const idoc = iframe.contentDocument!
      idoc.documentElement.setAttribute('lang', 'en')
      const slot = idoc.createElement('div')
      idoc.body.appendChild(slot)
      const mainBefore = mainHtmlAttrs()
      const ownerCount = () =>
        (
          idoc.documentElement as HTMLElement & {
            [key: symbol]: { owners: unknown[] } | undefined
          }
        )[Symbol.for('tigercat.documentOwners')]?.owners.length ?? 0

      const noDoc = render(
        createPortal(
          <ConfigProvider document={false} locale={zhCN} theme="vibrant">
            <span>context only</span>
          </ConfigProvider>,
          slot
        )
      )
      expect(idoc.documentElement.getAttribute('lang')).toBe('en')
      expect(idoc.documentElement.getAttribute('data-tiger-theme')).toBeNull()
      expect(ownerCount()).toBe(0)
      noDoc.unmount()

      let showFallback!: (value: boolean) => void
      const pending = new Promise<never>(() => {})
      function MaybeSuspend({ suspend }: { suspend: boolean }): React.ReactElement {
        if (suspend) throw pending
        return <span>suspended content</span>
      }
      function Harness() {
        const [suspend, setSuspend] = React.useState(false)
        showFallback = setSuspend
        return createPortal(
          <>
            <ConfigProvider locale={zhCN} theme="vibrant">
              <ConfigProvider theme="minimal">
                <span data-testid="nested-owner">nested</span>
              </ConfigProvider>
            </ConfigProvider>
            <React.Activity mode={suspend ? 'hidden' : 'visible'}>
              <ConfigProvider locale={{ locale: 'ja-JP' }} theme="modern">
                <MaybeSuspend suspend={suspend} />
              </ConfigProvider>
            </React.Activity>
          </>,
          slot
        )
      }
      const view = render(<Harness />)
      expect(ownerCount()).toBe(2)
      expect(idoc.documentElement.getAttribute('lang')).toBe('ja-JP')
      expect(idoc.documentElement.getAttribute('data-tiger-theme')).toBe('modern')
      const nestedSpan = idoc.querySelector('[data-testid="nested-owner"]')
      const nestedHost = nestedSpan?.closest('[data-tiger-config-root]')
      expect(nestedHost?.getAttribute('data-tiger-theme')).toBe('minimal')
      expect(nestedHost?.getAttribute('data-tiger-theme-scope')).toBeTruthy()

      act(() => {
        showFallback(true)
      })
      expect(ownerCount()).toBe(1)
      expect(idoc.documentElement.getAttribute('lang')).toBe('zh-CN')
      expect(idoc.documentElement.getAttribute('data-tiger-theme')).toBe('vibrant')
      expect(idoc.documentElement.getAttribute('lang')).toBe('zh-CN')
      expect(idoc.documentElement.getAttribute('data-tiger-theme')).toBe('vibrant')
      expect(ownerCount()).toBe(1)
      view.unmount()

      expect(ownerCount()).toBe(0)
      expect(idoc.documentElement.getAttribute('lang')).toBe('en')
      expect(idoc.documentElement.getAttribute('data-tiger-theme')).toBeNull()
      expect(idoc.documentElement.getAttribute('data-tiger-theme-scope')).toBeNull()
      expect(mainHtmlAttrs()).toBe(mainBefore)
      iframe.remove()
    })
  })
})
