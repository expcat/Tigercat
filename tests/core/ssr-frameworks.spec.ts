import { describe, expect, it, vi } from 'vitest'
import { act, createElement, type ReactNode } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString as renderReactToString } from 'react-dom/server'
import { createSSRApp, h, nextTick, type App } from 'vue'
import { renderToString as renderVueToString } from '@vue/server-renderer'
import { waitFor } from '@testing-library/dom'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { resetDrawerLayers, resetOverlayZ } from '@expcat/tigercat-core'
import { resolveAnchoredOverlayTarget } from '@expcat/tigercat-core'
import { ActivityFeed as ReactActivityFeed } from '@expcat/tigercat-react/ActivityFeed'
import { BarChart as ReactBarChart } from '@expcat/tigercat-react/BarChart'
import { Button as ReactButton } from '@expcat/tigercat-react/Button'
import { Calendar as ReactCalendar } from '@expcat/tigercat-react/Calendar'
import { ConfigProvider as ReactConfigProvider } from '@expcat/tigercat-react/ConfigProvider'
import { DatePicker as ReactDatePicker } from '@expcat/tigercat-react/DatePicker'
import { ActivityFeed as VueActivityFeed } from '@expcat/tigercat-vue/ActivityFeed'
import { BarChart as VueBarChart } from '@expcat/tigercat-vue/BarChart'
import { Button as VueButton } from '@expcat/tigercat-vue/Button'
import { Calendar as VueCalendar } from '@expcat/tigercat-vue/Calendar'
import { ConfigProvider as VueConfigProvider } from '@expcat/tigercat-vue/ConfigProvider'
import { DatePicker as VueDatePicker } from '@expcat/tigercat-vue/DatePicker'
import { Modal as VueModal } from '@expcat/tigercat-vue/Modal'
import { Drawer as VueDrawer } from '@expcat/tigercat-vue/Drawer'
import { Tour as VueTour } from '@expcat/tigercat-vue/Tour'

const selectedDate = '2024-01-15'
const reactChartData = [
  { x: 'React SSR', y: 22 },
  { x: 'Hydration', y: 28 },
  { x: 'Next', y: 19 }
]
const vueChartData = [
  { x: 'Vue SSR', y: 18 },
  { x: 'Hydration', y: 24 },
  { x: 'Nuxt', y: 16 }
]

const activityIso = '2024-05-02T20:00:00.000Z'
const activityZoneDay = (timeZone: string): string => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date(activityIso))
  const pick = (type: string) => parts.find((part) => part.type === type)?.value ?? ''
  return `${pick('year')}-${pick('month')}-${pick('day')}`
}
const createActivityVueApp = (timeZone?: string) =>
  createSSRApp({
    render: () =>
      h(VueActivityFeed, {
        groupByDate: true,
        timeZone,
        items: [{ id: 1, title: 'Evening', time: activityIso }]
      })
  })

function stringifyLog(value: unknown): string {
  if (typeof value === 'string') return value
  if (value instanceof Error) return value.message
  return String(value)
}

function isHydrationMismatch(value: unknown): boolean {
  const text = stringifyLog(value)
  return /hydrat/i.test(text) && /mismatch|did not match|failed|text content/i.test(text)
}

function expectSmokeHtml(html: string, title: string): void {
  expect(html).toContain('保存')
  expect(html).toContain(selectedDate)
  expect(html).toContain('tiger-bar-grad-')
  expect(html).toContain('url(#')
  expect(html).toContain(title)
}

function createReactSmokeTree(): ReactNode {
  return createElement(
    ReactConfigProvider,
    { locale: zhCN, colorScheme: 'light' },
    createElement(ReactButton, { variant: 'primary' }, '保存'),
    createElement(ReactDatePicker, {
      value: selectedDate,
      format: 'yyyy-MM-dd',
      onChange: () => undefined
    }),
    createElement(ReactBarChart, {
      data: reactChartData,
      width: 420,
      height: 240,
      title: 'Next SSR chart',
      desc: 'Bar chart rendered through Next.js SSR',
      gradient: true
    })
  )
}

function createVueSmokeApp(): App {
  return createSSRApp({
    render() {
      return h(VueConfigProvider, { locale: zhCN, colorScheme: 'light' }, () => [
        h(VueButton, { variant: 'primary' }, () => '保存'),
        h(VueDatePicker, {
          modelValue: selectedDate,
          format: 'yyyy-MM-dd',
          'onUpdate:modelValue': () => undefined
        }),
        h(VueBarChart, {
          data: vueChartData,
          width: 420,
          height: 240,
          title: 'Nuxt SSR chart',
          desc: 'Bar chart rendered through Nuxt SSR',
          gradient: true
        })
      ])
    }
  })
}

function createOpenOverlayApp(): App {
  return createSSRApp({
    // The last Modal sits outside the provider. Its layer has no outlet, so
    // the server renders it in place.
    render: () => [
      h(VueConfigProvider, null, () => [
        h('div', { id: 'tour-target' }, 'Target'),
        h(VueModal, { open: true, title: 'M' }, () => [h('p', 'Body')]),
        h(VueDrawer, { open: true, title: 'D' }, () => [h('button', 'D')]),
        h(VueTour, {
          open: true,
          steps: [{ title: 'S', content: 'Go', target: '#tour-target' }]
        })
      ]),
      h(VueModal, { open: true, title: 'N' }, () => h('p', 'No provider'))
    ]
  })
}

describe('SSR framework smoke coverage', () => {
  it('renders the Next example tree to stable HTML', () => {
    const first = renderReactToString(createReactSmokeTree())
    const second = renderReactToString(createReactSmokeTree())

    expect(first).toBe(second)
    expectSmokeHtml(first, 'Next SSR chart')
  })

  it('hydrates the Next example tree without mismatch', async () => {
    const html = renderReactToString(createReactSmokeTree())
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)

    const recoverable: unknown[] = []
    const consoleErrors: unknown[] = []
    const spy = vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
      consoleErrors.push(...args)
    })

    const root = await act(async () =>
      hydrateRoot(container, createReactSmokeTree(), {
        onRecoverableError(error) {
          recoverable.push(error)
        }
      })
    )

    spy.mockRestore()
    const mismatches = [...recoverable, ...consoleErrors].filter(isHydrationMismatch)
    expect(mismatches).toEqual([])
    expectSmokeHtml(container.innerHTML, 'Next SSR chart')
    await act(async () => {
      root.unmount()
    })
    container.remove()
  })

  it('renders the Nuxt example tree to stable HTML', async () => {
    const first = await renderVueToString(createVueSmokeApp())
    const second = await renderVueToString(createVueSmokeApp())

    expect(first).toBe(second)
    expectSmokeHtml(first, 'Nuxt SSR chart')
  })

  it('hydrates the Nuxt example tree without mismatch', async () => {
    const html = await renderVueToString(createVueSmokeApp())
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)

    const warnings: string[] = []
    const app = createVueSmokeApp()
    app.config.warnHandler = (message) => {
      warnings.push(message)
    }
    app.config.errorHandler = (error) => {
      warnings.push(stringifyLog(error))
    }

    app.mount(container)
    expect(warnings.filter(isHydrationMismatch)).toEqual([])
    expectSmokeHtml(container.innerHTML, 'Nuxt SSR chart')
    app.unmount()
    container.remove()
  })

  it('hydrates the selected Calendar month before marking today on the client', async () => {
    const reactContainer = document.createElement('div')
    const vueContainer = document.createElement('div')
    document.body.append(reactContainer, vueContainer)

    const reactTree = createElement(ReactCalendar, { value: selectedDate })
    const createVueCalendar = () =>
      createSSRApp({ render: () => h(VueCalendar, { modelValue: selectedDate }) })
    const vueApp = createVueCalendar()
    const hydrationErrors: unknown[] = []
    vueApp.config.warnHandler = (message) => hydrationErrors.push(message)
    const spy = vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
      hydrationErrors.push(...args)
    })

    let reactRoot: ReturnType<typeof hydrateRoot> | undefined
    let vueMounted = false
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      vi.setSystemTime(new Date(2023, 11, 31))
      reactContainer.innerHTML = renderReactToString(reactTree)
      vueContainer.innerHTML = await renderVueToString(createVueCalendar())
      const containers = [reactContainer, vueContainer]
      const serverGrids = containers.map((container) => container.querySelector('[role="grid"]'))
      for (const grid of serverGrids) {
        expect(grid?.querySelectorAll('button[data-date]')).toHaveLength(42)
        expect(grid?.querySelector('[aria-selected="true"]')).toHaveAttribute(
          'data-date',
          selectedDate
        )
        expect(grid?.querySelector('[aria-current="date"]')).toBeNull()
      }

      vi.setSystemTime(new Date(2024, 0, 17))
      await act(async () => {
        reactRoot = hydrateRoot(reactContainer, reactTree, {
          onRecoverableError: (error) => hydrationErrors.push(error)
        })
      })
      vueApp.mount(vueContainer)
      vueMounted = true
      await nextTick()

      for (const [index, container] of containers.entries()) {
        expect(container.querySelector('[role="grid"]')).toBe(serverGrids[index])
        expect(container.querySelector('[aria-current="date"]')).toHaveAttribute(
          'data-date',
          '2024-01-17'
        )
      }
      expect(hydrationErrors).toEqual([])
    } finally {
      if (reactRoot) await act(async () => reactRoot?.unmount())
      if (vueMounted) vueApp.unmount()
      vi.useRealTimers()
      spy.mockRestore()
      reactContainer.remove()
      vueContainer.remove()
    }
  })

  it('hydrates open Modal, Drawer and Tour without mismatch', async () => {
    resetOverlayZ()
    resetDrawerLayers()
    // A server render has no browser globals. With them the Drawer would
    // register its layer while rendering, and the markup would differ from
    // what a real server sends.
    vi.stubGlobal('window', undefined)
    vi.stubGlobal('document', undefined)
    let html: string
    try {
      html = await renderVueToString(createOpenOverlayApp())
    } finally {
      vi.unstubAllGlobals()
    }

    // The server centers the unmeasured Tour popover in its 1024x768 fallback;
    // the client has to position it in a viewport of another size.
    Object.defineProperty(window, 'innerWidth', { value: 1280, configurable: true })
    Object.defineProperty(window, 'innerHeight', { value: 720, configurable: true })
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)

    const warnings: string[] = []
    const app = createOpenOverlayApp()
    app.config.warnHandler = (message) => {
      warnings.push(message)
    }
    app.config.errorHandler = (error) => {
      warnings.push(stringifyLog(error))
    }

    try {
      app.mount(container)
      expect(warnings.filter(isHydrationMismatch)).toEqual([])

      // Layers register after the hydration render, and the outlet renders
      // their update on a later microtask. The first layer keeps the fallback
      // z-index; the Drawer stacked on the Modal then gets a higher one and
      // the mask the server could not know.
      await waitFor(() => {
        const drawerRoot = container.querySelector('[data-tiger-drawer-root]') as HTMLElement
        expect(drawerRoot.style.zIndex).toBe('1101')
      })
      expect(container.querySelector('[data-tiger-drawer-mask]')).toBeInTheDocument()

      // The layer the server rendered in place hydrated there, then moved into
      // its target once the Modal mounted.
      const anchor = Array.from(container.children).find(
        (element) => element.tagName === 'SPAN' && element.hasAttribute('hidden')
      ) as HTMLElement
      const looseLayer = Array.from(document.querySelectorAll('[data-tiger-modal-root]')).find(
        (root) => root.textContent?.includes('No provider')
      ) as HTMLElement
      expect(looseLayer.parentElement).toBe(resolveAnchoredOverlayTarget(anchor))
    } finally {
      app.unmount()
      container.remove()
    }
  })

  it('hydrates ActivityFeed date groups with host-independent first-render buckets', async () => {
    const utcDay = activityZoneDay('UTC')
    const browserDay = activityZoneDay(Intl.DateTimeFormat().resolvedOptions().timeZone)
    const reactTree = createElement(ReactActivityFeed, {
      groupByDate: true,
      items: [{ id: 1, title: 'Evening', time: activityIso }]
    })
    const reactContainer = document.createElement('div')
    reactContainer.innerHTML = renderReactToString(reactTree)
    const vueContainer = document.createElement('div')
    vueContainer.innerHTML = await renderVueToString(createActivityVueApp())
    document.body.append(reactContainer, vueContainer)
    for (const container of [reactContainer, vueContainer]) {
      expect(
        container.querySelector('[data-activity-date]')?.getAttribute('data-activity-date')
      ).toBe(utcDay)
    }

    const hydrationErrors: unknown[] = []
    const vueApp = createActivityVueApp()
    vueApp.config.warnHandler = (message) => hydrationErrors.push(message)
    const spy = vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
      hydrationErrors.push(...args)
    })
    let reactRoot: ReturnType<typeof hydrateRoot> | undefined
    let vueMounted = false
    try {
      reactRoot = await act(async () =>
        hydrateRoot(reactContainer, reactTree, {
          onRecoverableError: (error) => hydrationErrors.push(error)
        })
      )
      vueApp.mount(vueContainer)
      vueMounted = true
      await nextTick()
      expect(hydrationErrors.filter(isHydrationMismatch)).toEqual([])
      await waitFor(() => {
        for (const container of [reactContainer, vueContainer]) {
          expect(
            container.querySelector('[data-activity-date]')?.getAttribute('data-activity-date')
          ).toBe(browserDay)
        }
      })
    } finally {
      if (reactRoot) await act(async () => reactRoot?.unmount())
      if (vueMounted) vueApp.unmount()
      spy.mockRestore()
      reactContainer.remove()
      vueContainer.remove()
    }
  })

  it('keeps ActivityFeed date groups on deterministic UTC buckets for an invalid zone', async () => {
    const utcDay = activityZoneDay('UTC')
    const reactTree = createElement(ReactActivityFeed, {
      groupByDate: true,
      timeZone: 'Mars/Olympus',
      items: [{ id: 1, title: 'Evening', time: activityIso }]
    })
    const reactContainer = document.createElement('div')
    reactContainer.innerHTML = renderReactToString(reactTree)
    const vueContainer = document.createElement('div')
    vueContainer.innerHTML = await renderVueToString(createActivityVueApp('Mars/Olympus'))
    document.body.append(reactContainer, vueContainer)
    for (const container of [reactContainer, vueContainer]) {
      expect(
        container.querySelector('[data-activity-date]')?.getAttribute('data-activity-date')
      ).toBe(utcDay)
    }

    const hydrationErrors: unknown[] = []
    const vueApp = createActivityVueApp('Mars/Olympus')
    vueApp.config.warnHandler = (message) => hydrationErrors.push(message)
    const spy = vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
      hydrationErrors.push(...args)
    })
    let reactRoot: ReturnType<typeof hydrateRoot> | undefined
    let vueMounted = false
    try {
      reactRoot = await act(async () =>
        hydrateRoot(reactContainer, reactTree, {
          onRecoverableError: (error) => hydrationErrors.push(error)
        })
      )
      vueApp.mount(vueContainer)
      vueMounted = true
      await nextTick()
      expect(hydrationErrors.filter(isHydrationMismatch)).toEqual([])
      await waitFor(() => {
        for (const container of [reactContainer, vueContainer]) {
          expect(
            container.querySelector('[data-activity-date]')?.getAttribute('data-activity-date')
          ).toBe(utcDay)
        }
      })
    } finally {
      if (reactRoot) await act(async () => reactRoot?.unmount())
      if (vueMounted) vueApp.unmount()
      spy.mockRestore()
      reactContainer.remove()
      vueContainer.remove()
    }
  })
})
