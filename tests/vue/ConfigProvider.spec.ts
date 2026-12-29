/**
 * @vitest-environment happy-dom
 */

import { afterEach, describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/vue'
import { createApp, defineComponent, h, nextTick, ref, Teleport } from 'vue'
import userEvent from '@testing-library/user-event'
import {
  enqueueMessage,
  enqueueNotification,
  getActiveFeedbackScope,
  type TigerLocale
} from '@expcat/tigercat-core'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { ConfigProvider, useTigerConfig } from '@expcat/tigercat-vue/ConfigProvider'
import { confirmModal } from '@expcat/tigercat-vue/Modal'
import { LoadingBar } from '@expcat/tigercat-vue/LoadingBar'
import { expectNoA11yViolationsIsolated, trackThemeStyleWrites } from '../utils'

const LocaleDisplay = defineComponent({
  name: 'LocaleDisplay',
  setup() {
    const config = useTigerConfig()
    return () =>
      h('div', [
        h('span', { 'data-testid': 'ok' }, config.value.locale?.common?.okText ?? 'default'),
        h('span', { 'data-testid': 'loading' }, config.value.localeLoading ? 'loading' : 'ready'),
        h('span', { 'data-testid': 'direction' }, config.value.direction ?? 'none'),
        h('span', { 'data-testid': 'theme' }, config.value.theme ?? 'none'),
        h('span', { 'data-testid': 'load-error' }, config.value.localeLoadError ? 'error' : 'ok'),
        h('span', { 'data-testid': 'data-export' }, config.value.locale?.dataExport ? 'yes' : 'no')
      ])
  }
})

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

  describe('feedback confirm lifecycle', () => {
    it('rejects an inner confirm once when its provider unmounts without settling outer confirms', async () => {
      const showInner = ref(false)
      const innerSettled = vi.fn()
      const outerSettled = vi.fn()
      const Host = defineComponent({
        setup() {
          return () =>
            h(ConfigProvider, { document: false }, () => [
              showInner.value
                ? h(ConfigProvider, { document: false }, () => h('span', 'inner'))
                : null
            ])
        }
      })
      const view = render(Host)
      await nextTick()

      const outer = confirmModal({
        title: 'Outer confirm',
        onOk: () => 'outer-ok'
      })
      void outer.then(outerSettled, outerSettled)
      expect(await screen.findByRole('dialog', { name: 'Outer confirm' })).toBeTruthy()
      showInner.value = true
      await nextTick()

      const inner = confirmModal({ title: 'Inner confirm' })
      void inner.then(innerSettled, innerSettled)
      expect(await screen.findByRole('dialog', { name: 'Inner confirm' })).toBeTruthy()

      showInner.value = false
      await nextTick()

      await expect(inner).rejects.toThrow('cancel')
      expect(innerSettled).toHaveBeenCalledTimes(1)
      expect(screen.queryByRole('dialog', { name: 'Inner confirm' })).toBeNull()
      expect(outerSettled).not.toHaveBeenCalled()

      expect(await screen.findByRole('dialog', { name: 'Outer confirm' })).toBeTruthy()
      await userEvent.click(screen.getByRole('button', { name: 'OK' }))
      await expect(outer).resolves.toBe('outer-ok')
      expect(outerSettled).toHaveBeenCalledTimes(1)

      view.unmount()
    })

    it('rejects a confirm once during delayed onOk and ignores a late onOk resolve after unmount', async () => {
      const showInner = ref(true)
      const settled = vi.fn()
      let resolveOk!: (value: string) => void
      const okPromise = new Promise<string>((resolve) => {
        resolveOk = resolve
      })
      const onOk = vi.fn(() => okPromise)
      const Host = defineComponent({
        setup() {
          return () =>
            h(ConfigProvider, { document: false }, () =>
              showInner.value
                ? h(ConfigProvider, { document: false }, () => h('span', 'inner'))
                : null
            )
        }
      })
      const view = render(Host)
      await nextTick()

      const inner = confirmModal({ title: 'Delayed inner confirm', onOk })
      void inner.then(
        (value) => settled('resolved', value),
        (error: unknown) => settled('rejected', String(error))
      )
      await screen.findByRole('dialog', { name: 'Delayed inner confirm' })
      await userEvent.click(await screen.findByRole('button', { name: 'OK' }))
      await nextTick()
      expect(onOk).toHaveBeenCalledTimes(1)
      expect(settled).not.toHaveBeenCalled()

      showInner.value = false
      await nextTick()
      await expect(inner).rejects.toThrow('cancel')
      expect(settled).toHaveBeenCalledTimes(1)
      expect(settled).toHaveBeenNthCalledWith(1, 'rejected', 'Error: cancel')

      resolveOk('late-ok')
      await okPromise
      await nextTick()
      await Promise.resolve()
      expect(settled).toHaveBeenCalledTimes(1)
      view.unmount()
    })

    it('closes open messages and notifications once when the inner provider unmounts without closing outer toasts', async () => {
      vi.useFakeTimers()
      try {
        const showInner = ref(false)
        const counts = {
          outerMsg: 0,
          innerMsg: 0,
          manualClosed: 0,
          innerSticky: 0,
          outerNotif: 0,
          innerNotif: 0
        }
        const Host = defineComponent({
          setup() {
            return () =>
              h(ConfigProvider, { document: false }, () =>
                showInner.value ? [h(ConfigProvider, { document: false })] : []
              )
          }
        })
        const view = render(Host)
        await nextTick()
        const outerScope = getActiveFeedbackScope()
        showInner.value = true
        await nextTick()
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
        const manualId = innerScope?.messages.add({
          content: 'Manual inner',
          duration: 30000,
          onClose: () => {
            counts.manualClosed += 1
          }
        })?.id
        if (manualId !== undefined) innerScope?.messages.remove(manualId)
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
        await nextTick()

        showInner.value = false
        await nextTick()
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

        vi.advanceTimersByTime(35000)
        await nextTick()
        expect(counts).toEqual(expectedInnerSettled)

        showInner.value = true
        await nextTick()
        const remountedScope = getActiveFeedbackScope()
        expect(remountedScope).not.toBe(innerScope)
        expect(remountedScope?.messages.getSnapshot()).toHaveLength(0)
        view.unmount()
        vi.advanceTimersByTime(35000)
        expect(counts.outerMsg).toBe(1)
        expect(counts.outerNotif).toBe(1)
        expect(counts.innerMsg).toBe(1)
      } finally {
        vi.useRealTimers()
      }
    })

    it('keeps pending toast timers running after an unrelated re-render and settles them once on host unmount', async () => {
      vi.useFakeTimers()
      try {
        const bump = ref(0)
        const onClose = vi.fn()
        const Host = defineComponent({
          setup() {
            return () =>
              h(ConfigProvider, { document: false }, () =>
                h('span', { 'data-testid': 'tick' }, String(bump.value))
              )
          }
        })
        const view = render(Host)
        await nextTick()
        const scope = getActiveFeedbackScope()
        enqueueMessage(scope, { content: 'Timed message', duration: 1000, onClose }, 'info')
        await nextTick()
        expect(screen.getByText('Timed message')).toBeTruthy()

        bump.value += 1
        await nextTick()
        expect(screen.getByTestId('tick').textContent).toBe('1')
        vi.advanceTimersByTime(500)
        await nextTick()
        expect(onClose).not.toHaveBeenCalled()
        expect(screen.getByText('Timed message')).toBeTruthy()

        view.unmount()
        expect(onClose).toHaveBeenCalledTimes(1)
        vi.advanceTimersByTime(2000)
        expect(onClose).toHaveBeenCalledTimes(1)
      } finally {
        vi.useRealTimers()
      }
    })
  })

  describe('sync locale', () => {
    it('provides a static locale to children', () => {
      const locale: Partial<TigerLocale> = {
        common: { okText: '确定' }
      }

      const { getByTestId } = render(
        defineComponent({
          setup() {
            return () => h(ConfigProvider, { locale }, () => h(LocaleDisplay))
          }
        })
      )

      expect(getByTestId('ok').textContent).toBe('确定')
      expect(getByTestId('loading').textContent).toBe('ready')
    })

    it('derives RTL direction from locale metadata and applies document dir', () => {
      const { getByTestId } = render(
        defineComponent({
          setup() {
            return () =>
              h(ConfigProvider, { locale: { locale: 'ar-SA', direction: 'rtl' } }, () =>
                h(LocaleDisplay)
              )
          }
        })
      )

      expect(getByTestId('direction').textContent).toBe('rtl')
      expect(document.documentElement.getAttribute('dir')).toBe('rtl')
      expect(document.documentElement.getAttribute('data-tiger-dir')).toBe('rtl')
    })

    it('merges nested ConfigProvider locales', () => {
      const { getByTestId } = render(
        defineComponent({
          setup() {
            return () =>
              h(ConfigProvider, { locale: { common: { okText: 'Outer' } } }, () =>
                h(ConfigProvider, { locale: { common: { cancelText: 'Inner Cancel' } } }, () =>
                  h(LocaleDisplay)
                )
              )
          }
        })
      )

      expect(getByTestId('ok').textContent).toBe('Outer')
    })

    it('resolves nested overlay locale direction from the overlay language, not the parent', () => {
      const { getByTestId } = render(
        defineComponent({
          setup() {
            return () =>
              h(ConfigProvider, { locale: { locale: 'ar-SA', direction: 'rtl' } }, () =>
                h(
                  ConfigProvider,
                  { locale: { locale: 'en-US', empty: { noResults: 'None' } } },
                  () => h(LocaleDisplay)
                )
              )
          }
        })
      )

      expect(getByTestId('direction').textContent).toBe('ltr')
      expect(document.documentElement.getAttribute('dir')).toBe('rtl')
    })
  })

  describe('async locale', () => {
    it('keeps a synchronous locale selected while an older loader finishes', async () => {
      let finish!: (locale: Partial<TigerLocale>) => void
      const pending = new Promise<Partial<TigerLocale>>((resolve) => {
        finish = resolve
      })
      const { getByTestId, rerender } = render(ConfigProvider, {
        props: { locale: () => pending },
        slots: { default: () => h(LocaleDisplay) }
      })
      expect(getByTestId('loading')).toHaveTextContent('loading')
      await rerender({ locale: { common: { okText: 'Current' } } })
      finish({ common: { okText: 'Stale' } })
      await pending
      await Promise.resolve()
      await nextTick()
      expect(getByTestId('ok')).toHaveTextContent('Current')
      expect(getByTestId('loading')).toHaveTextContent('ready')
    })

    it('resolves a loader function', async () => {
      const loader = () =>
        Promise.resolve({
          common: { okText: 'Loaded' }
        } as Partial<TigerLocale>)

      const { getByTestId } = render(
        defineComponent({
          setup() {
            return () => h(ConfigProvider, { locale: loader }, () => h(LocaleDisplay))
          }
        })
      )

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
        defineComponent({
          setup() {
            return () => h(ConfigProvider, { locale: promise }, () => h(LocaleDisplay))
          }
        })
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
        defineComponent({
          setup() {
            return () => h(ConfigProvider, { locale: loader }, () => h(LocaleDisplay))
          }
        })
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
        defineComponent({
          setup() {
            return () =>
              h(
                ConfigProvider,
                { locale: () => import('@expcat/tigercat-core/locales/ar-SA') },
                () => h(LocaleDisplay)
              )
          }
        })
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
        defineComponent({
          setup() {
            return () => h(ConfigProvider, { locale: loader }, () => h(LocaleDisplay))
          }
        })
      )

      expect(getByTestId('loading').textContent).toBe('loading')

      await waitFor(() => {
        expect(getByTestId('loading').textContent).toBe('ready')
      })

      expect(getByTestId('ok').textContent).toBe('OK')
      expect(getByTestId('load-error').textContent).toBe('error')
    })

    it('keeps the previous locale when a later loader fails', async () => {
      const locale = ref<TigerLocale | (() => Promise<never>)>({ common: { okText: 'Keep' } })
      const { getByTestId } = render(
        defineComponent({
          setup() {
            return () => h(ConfigProvider, { locale: locale.value }, () => h(LocaleDisplay))
          }
        })
      )

      expect(getByTestId('ok').textContent).toBe('Keep')

      locale.value = () => Promise.reject(new Error('network error'))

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
        defineComponent({
          setup() {
            return () =>
              h(ConfigProvider, { locale: () => outerPromise }, () =>
                h(ConfigProvider, { locale: { common: { cancelText: 'Inner' } } }, () =>
                  h(LocaleDisplay)
                )
              )
          }
        })
      )

      expect(getByTestId('loading').textContent).toBe('loading')

      resolveOuter({ common: { okText: 'Outer Done' } })

      await waitFor(() => {
        expect(getByTestId('loading').textContent).toBe('ready')
        expect(getByTestId('ok').textContent).toBe('Outer Done')
      })
    })
  })

  describe('document ownership', () => {
    it('keeps the outer theme on the document while nested providers only change context', async () => {
      const showInner = ref(true)
      const { getByTestId } = render(
        defineComponent({
          setup() {
            return () =>
              h(ConfigProvider, { theme: 'vibrant' }, () =>
                showInner.value
                  ? h(ConfigProvider, { theme: 'minimal' }, () => h(LocaleDisplay))
                  : h(LocaleDisplay)
              )
          }
        })
      )

      expect(getByTestId('theme').textContent).toBe('minimal')
      expect(document.documentElement.getAttribute('data-tiger-theme')).toBe('vibrant')

      showInner.value = false
      await waitFor(() => {
        expect(getByTestId('theme').textContent).toBe('vibrant')
      })
      expect(document.documentElement.getAttribute('data-tiger-theme')).toBe('vibrant')
    })

    it('paints a dark surface for a nested theme that inherits colorScheme', async () => {
      const scheme = ref<'light' | 'dark'>('dark')
      const writes = trackThemeStyleWrites()
      const { getByTestId } = render(
        defineComponent({
          setup() {
            return () =>
              h(ConfigProvider, { theme: 'vibrant', colorScheme: scheme.value }, () =>
                h(ConfigProvider, { theme: 'minimal' }, () =>
                  h('span', { 'data-testid': 'inner' }, 'inner')
                )
              )
          }
        })
      )

      await nextTick()
      const host = getByTestId('inner').closest('[data-tiger-config-root]')
      const documentScopeId = document.documentElement.getAttribute('data-tiger-theme-scope')
      const nestedScopeId = host?.getAttribute('data-tiger-theme-scope')
      expect(writes().sort()).toEqual([documentScopeId, nestedScopeId].sort())
      expect(host).toHaveAttribute('data-tiger-color-scheme', 'dark')
      expect(host?.classList.contains('dark')).toBe(true)
      const css = Array.from(document.querySelectorAll('style[data-tiger-theme-style]'))
        .map((node) => node.textContent ?? '')
        .join('')
      expect(css).toContain('background-color:var(--tiger-surface)')
      expect(css).toContain('color:var(--tiger-text)')
      expect(document.documentElement.getAttribute('data-tiger-color-scheme')).toBe('dark')

      scheme.value = 'light'
      await nextTick()

      expect(writes().sort()).toEqual([documentScopeId, nestedScopeId].sort())
      expect(host).toHaveAttribute('data-tiger-color-scheme', 'light')
      expect(host?.classList.contains('dark')).toBe(false)
      expect(document.documentElement.getAttribute('data-tiger-color-scheme')).toBe('light')
    })

    it('does not repaint a nested explicit theme when only the parent theme, locale or direction change', async () => {
      const outer = ref<{ theme: string; locale: string; dir: 'ltr' | 'rtl' }>({
        theme: 'vibrant',
        locale: 'zh-CN',
        dir: 'ltr'
      })
      const writes = trackThemeStyleWrites()
      const { getByTestId } = render(
        defineComponent({
          setup() {
            return () =>
              h(
                ConfigProvider,
                {
                  theme: outer.value.theme,
                  locale: { locale: outer.value.locale },
                  dir: outer.value.dir
                },
                () =>
                  h(ConfigProvider, { theme: 'minimal' }, () => [
                    h('span', { 'data-testid': 'inner' }, 'inner'),
                    h(LocaleDisplay)
                  ])
              )
          }
        })
      )

      await nextTick()
      const host = getByTestId('inner').closest('[data-tiger-config-root]')
      const nestedScopeId = host?.getAttribute('data-tiger-theme-scope')
      const nestedStyleNode = document.querySelector(
        `style[data-tiger-theme-style="${nestedScopeId}"]`
      )
      writes()

      outer.value = { theme: 'modern', locale: 'zh-CN', dir: 'ltr' }
      await nextTick()

      // Only the document owner repaints for its own theme change.
      expect(writes()).toEqual([document.documentElement.getAttribute('data-tiger-theme-scope')])

      outer.value = { theme: 'modern', locale: 'en-US', dir: 'rtl' }
      await nextTick()

      // The locale context still reaches the nested tree.
      expect(getByTestId('direction').textContent).toBe('rtl')
      expect(getByTestId('ok').textContent).toBe('OK')
      expect(getByTestId('theme').textContent).toBe('minimal')
      expect(writes()).not.toContain(nestedScopeId)
      expect(host).toHaveAttribute('data-tiger-theme-scope', nestedScopeId!)
      expect(document.querySelector(`style[data-tiger-theme-style="${nestedScopeId}"]`)).toBe(
        nestedStyleNode
      )
    })

    it('lets a descendant own the document when the parent opts out', async () => {
      const writes = trackThemeStyleWrites()
      render(
        defineComponent({
          setup() {
            return () =>
              h(ConfigProvider, { document: false, theme: 'default', colorScheme: 'light' }, () =>
                h(ConfigProvider, { theme: 'vibrant', colorScheme: 'dark' }, () =>
                  h('span', 'child')
                )
              )
          }
        })
      )

      await nextTick()
      expect(document.documentElement.getAttribute('data-tiger-theme')).toBe('vibrant')
      expect(document.documentElement.getAttribute('data-tiger-color-scheme')).toBe('dark')
      expect(document.documentElement.classList.contains('dark')).toBe(true)
      const contextOnly = document.body.querySelector('[data-tiger-config-root]')
      expect(contextOnly?.getAttribute('data-tiger-theme-scope')).toBeNull()
      expect(writes()).toEqual([document.documentElement.getAttribute('data-tiger-theme-scope')])
    })

    it('applies and releases the document when the document prop changes', async () => {
      const ownsDocument = ref(false)
      const writes = trackThemeStyleWrites()
      render(
        defineComponent({
          setup() {
            return () =>
              h(ConfigProvider, { document: ownsDocument.value, theme: 'vibrant' }, () =>
                h('span', 'child')
              )
          }
        })
      )

      await nextTick()
      expect(document.documentElement.getAttribute('data-tiger-theme')).toBeNull()

      ownsDocument.value = true
      await waitFor(() => {
        expect(document.documentElement.getAttribute('data-tiger-theme')).toBe('vibrant')
      })
      expect(writes()).toEqual([document.documentElement.getAttribute('data-tiger-theme-scope')])

      ownsDocument.value = false
      await waitFor(() => {
        expect(document.documentElement.getAttribute('data-tiger-theme')).toBeNull()
      })
      expect(writes()).toEqual([])
    })

    it('does not remove an existing html dir when unmounting a locale-only provider', () => {
      document.documentElement.setAttribute('dir', 'rtl')

      const { unmount } = render(
        defineComponent({
          setup() {
            return () =>
              h(ConfigProvider, { locale: { common: { okText: 'OK' } } }, () => h(LocaleDisplay))
          }
        })
      )

      unmount()

      expect(document.documentElement.getAttribute('dir')).toBe('rtl')
    })

    it('writes lang from the locale id and restores it on unmount', () => {
      document.documentElement.setAttribute('lang', 'en')

      const { unmount } = render(
        defineComponent({
          setup() {
            return () => h(ConfigProvider, { locale: { locale: 'zh-CN' } }, () => h('span', '中文'))
          }
        })
      )

      expect(document.documentElement.getAttribute('lang')).toBe('zh-CN')

      unmount()

      expect(document.documentElement.getAttribute('lang')).toBe('en')
    })

    it('does not clear an existing html lang when the provider has no locale id', () => {
      document.documentElement.setAttribute('lang', 'en')

      const { unmount } = render(
        defineComponent({
          setup() {
            return () =>
              h(ConfigProvider, { locale: { common: { okText: 'OK' } } }, () => h(LocaleDisplay))
          }
        })
      )

      expect(document.documentElement.getAttribute('lang')).toBe('en')

      unmount()

      expect(document.documentElement.getAttribute('lang')).toBe('en')
    })

    it('exposes the ConfigProvider locale to imperative APIs during setup', () => {
      const ImperativeLocale = defineComponent({
        setup() {
          const config = useTigerConfig()
          return () =>
            h('span', { 'data-testid': 'global' }, config.value.locale?.common?.okText ?? 'empty')
        }
      })

      const { getByTestId } = render(
        defineComponent({
          setup() {
            return () =>
              h(ConfigProvider, { locale: { common: { okText: '确定' } } }, () =>
                h(ImperativeLocale)
              )
          }
        })
      )

      expect(getByTestId('global').textContent).toBe('确定')
    })

    it('renders a config root with dir and lang for overlay portals', () => {
      const { getByText } = render(
        defineComponent({
          setup() {
            return () =>
              h(ConfigProvider, { dir: 'rtl', locale: { locale: 'ar-SA' } }, () =>
                h('span', 'child')
              )
          }
        })
      )

      const root = getByText('child').closest('[data-tiger-config-root]')
      expect(root).toHaveAttribute('dir', 'rtl')
      expect(root).toHaveAttribute('lang', 'ar-SA')
    })

    it('does not restore over a remaining sibling owner', async () => {
      const writes = trackThemeStyleWrites()
      const first = render(
        defineComponent({
          setup() {
            return () => h(ConfigProvider, { dir: 'rtl' }, () => h('span', 'first'))
          }
        })
      )
      const firstScopeId = document.documentElement.getAttribute('data-tiger-theme-scope')
      const second = render(
        defineComponent({
          setup() {
            return () => h(ConfigProvider, { dir: 'ltr' }, () => h('span', 'second'))
          }
        })
      )
      const secondScopeId = document.documentElement.getAttribute('data-tiger-theme-scope')

      expect(document.documentElement.getAttribute('dir')).toBe('ltr')
      expect(writes()).toEqual([firstScopeId, secondScopeId])

      first.unmount()
      await nextTick()

      expect(document.documentElement.getAttribute('dir')).toBe('ltr')
      expect(writes()).toEqual([])

      second.unmount()
      await nextTick()

      expect(document.documentElement.getAttribute('dir')).toBeNull()
      expect(writes()).toEqual([])
    })
  })

  describe('useTigerConfig', () => {
    it('returns empty config outside of ConfigProvider', () => {
      const { getByTestId } = render(LocaleDisplay)

      expect(getByTestId('ok').textContent).toBe('OK')
      expect(getByTestId('loading').textContent).toBe('ready')
    })
  })
  describe('official locale and theme', () => {
    it('keeps dataExport when wrapping with the zhCN locale object', async () => {
      const { zhCN } = await import('@expcat/tigercat-core/locales/zh-CN')
      const { getByTestId } = render(
        defineComponent({
          setup() {
            return () => h(ConfigProvider, { locale: zhCN }, () => h(LocaleDisplay))
          }
        })
      )

      expect(getByTestId('data-export').textContent).toBe('yes')
    })

    it('applies theme=modern as the F-001 modern switch', () => {
      render(
        defineComponent({
          setup() {
            return () => h(ConfigProvider, { theme: 'modern' }, () => h('span', 'modern'))
          }
        })
      )

      expect(document.documentElement.getAttribute('data-tiger-theme')).toBe('modern')
    })
  })

  describe('Accessibility', () => {
    it('has no accessibility violations on a labelled tree and writes dir plus lang', async () => {
      const { container } = render(
        defineComponent({
          setup() {
            return () =>
              h(ConfigProvider, { locale: { locale: 'zh-CN' }, dir: 'ltr' }, () => h('p', '配置树'))
          }
        })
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

    it('registers on the host document html, writes LoadingBar in its locale and restores on unmount', async () => {
      const iframe = document.createElement('iframe')
      document.body.appendChild(iframe)
      const idoc = iframe.contentDocument!
      idoc.documentElement.setAttribute('lang', 'en')
      const slot = idoc.createElement('div')
      idoc.body.appendChild(slot)
      LoadingBar.start()
      await vi.waitFor(() =>
        expect(document.querySelector('[data-tiger-loading-bar-container]')).toBeTruthy()
      )
      LoadingBar.clear()
      const mainBefore = mainHtmlAttrs()

      const mountTarget = idoc.createElement('div')
      idoc.body.appendChild(mountTarget)
      const app = createApp({
        render: () =>
          h(
            ConfigProvider,
            { locale: zhCN, theme: 'vibrant', colorScheme: 'dark' },
            { default: () => h(Teleport, { to: slot }, [h('span', 'inside')]) }
          )
      })
      app.mount(mountTarget)

      const ihtml = idoc.documentElement
      expect(ihtml.getAttribute('lang')).toBe('zh-CN')
      expect(ihtml.getAttribute('dir')).toBe('ltr')
      expect(ihtml.getAttribute('data-tiger-theme')).toBe('vibrant')
      expect(ihtml.getAttribute('data-tiger-color-scheme')).toBe('dark')
      expect(ihtml.getAttribute('data-tiger-theme-scope')).toBeTruthy()
      expect(ihtml.classList.contains('dark')).toBe(true)

      LoadingBar.start({ container: slot })
      await vi.waitFor(() =>
        expect(idoc.querySelector('[data-tiger-loading-bar-container]')).toBeTruthy()
      )
      const barText =
        idoc.querySelector('[data-tiger-loading-bar-container]')?.getAttribute('aria-label') ??
        idoc.querySelector('[role="status"]')?.textContent
      expect(barText).toBe(zhCN.common?.loadingText)
      expect(barText).toBe('加载中...')
      LoadingBar.clear()

      app.unmount()
      expect(ihtml.getAttribute('lang')).toBe('en')
      expect(ihtml.getAttribute('dir')).toBeNull()
      expect(ihtml.getAttribute('data-tiger-theme')).toBeNull()
      expect(ihtml.getAttribute('data-tiger-theme-scope')).toBeNull()
      expect(ihtml.classList.contains('dark')).toBe(false)
      expect(ihtml[Symbol.for('tigercat.documentOwners')]).toBeUndefined()
      expect(mainHtmlAttrs()).toBe(mainBefore)
      expect(idoc.querySelectorAll('style[data-tiger-theme-style]')).toHaveLength(0)
      document.querySelectorAll('style[data-tiger-theme-style]').forEach((node) => node.remove())
      iframe.remove()
    })

    it('writes only the outermost owner into a Teleport target document html', async () => {
      const iframe = document.createElement('iframe')
      document.body.appendChild(iframe)
      const idoc = iframe.contentDocument!
      idoc.documentElement.setAttribute('lang', 'en')
      const slot = idoc.createElement('div')
      idoc.body.appendChild(slot)
      const mainBefore = mainHtmlAttrs()

      const app = createApp({
        render: () =>
          h(Teleport, { to: slot }, [
            h(ConfigProvider, { locale: zhCN, theme: 'vibrant' }, () => [
              h(ConfigProvider, { theme: 'minimal' }, () => h('span', { id: 'nested-owner' }, 'n')),
              h(ConfigProvider, { document: false }, () => h('span', 'df'))
            ])
          ])
      })
      const mountTarget = document.createElement('div')
      document.body.appendChild(mountTarget)
      app.mount(mountTarget)
      await nextTick()

      expect(idoc.documentElement.getAttribute('lang')).toBe('zh-CN')
      expect(idoc.documentElement.getAttribute('data-tiger-theme')).toBe('vibrant')
      const owners = (
        idoc.documentElement as HTMLElement & {
          [key: symbol]: { owners: unknown[] } | undefined
        }
      )[Symbol.for('tigercat.documentOwners')]
      expect(owners?.owners).toHaveLength(1)
      const nestedHost = idoc.getElementById('nested-owner')?.closest('[data-tiger-config-root]')
      expect(nestedHost?.getAttribute('data-tiger-theme')).toBe('minimal')
      expect(nestedHost?.getAttribute('data-tiger-theme-scope')).toBeTruthy()
      expect(idoc.documentElement.getAttribute('data-tiger-theme')).toBe('vibrant')
      expect(mainHtmlAttrs()).toBe(mainBefore)

      app.unmount()
      expect(idoc.documentElement.getAttribute('lang')).toBe('en')
      expect(idoc.documentElement.getAttribute('data-tiger-theme')).toBeNull()
      expect(idoc.documentElement.getAttribute('data-tiger-theme-scope')).toBeNull()
      expect(mainHtmlAttrs()).toBe(mainBefore)
      expect(idoc.querySelectorAll('style[data-tiger-theme-style]')).toHaveLength(0)
      iframe.remove()
      mountTarget.remove()
    })
  })
})
