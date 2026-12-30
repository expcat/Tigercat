/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor, createEvent } from '@testing-library/vue'
import { defineComponent, h, nextTick, ref } from 'vue'
import { TabPane, Tabs } from '@expcat/tigercat-vue/Tabs'
import { ConfigProvider } from '@expcat/tigercat-vue/ConfigProvider'
import { zhCN } from '../../packages/core/src/utils/i18n/locales/zh-CN'
import { zhTW } from '../../packages/core/src/utils/i18n/locales/zh-TW'
import { expectNoA11yViolations } from '../utils'
import EditableTabsDemo from '../../examples/example/vue3/src/examples/tabs/02/App.vue'
import { MockResizeObserver } from '../utils/mock-observers'

describe('Tabs', () => {
  it('keeps the next tab selected when the editable demo closes the middle tab', async () => {
    render(EditableTabsDemo)
    await fireEvent.click(screen.getByRole('button', { name: 'Add tab' }))
    await fireEvent.click(screen.getByRole('tab', { name: '标签 2' }))
    await fireEvent.click(screen.getByRole('button', { name: 'Close 标签 2' }))
    expect(screen.queryByRole('tab', { name: '标签 2' })).not.toBeInTheDocument()
    expect(screen.getByRole('tab', { name: '标签 3' })).toHaveAttribute('aria-selected', 'true')
  })

  it('localizes overflow copy through provider, component locale, and labels', async () => {
    const width = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(100)
    const rect = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue(DOMRect.fromRect({ width: 100, height: 32 }))
    const App = defineComponent({
      setup: () => () =>
        h(ConfigProvider, { locale: zhCN }, () =>
          h(
            Tabs,
            {
              locale: componentLocale.value,
              labels: componentLabels.value
            },
            () => [
              h(TabPane, { tabKey: 'a', label: 'Overview' }, () => 'A'),
              h(TabPane, { tabKey: 'b', label: 'Details' }, () => 'B')
            ]
          )
        )
    })
    const componentLocale = ref<{ tabs: { moreTabs: string } }>()
    const componentLabels = ref<{ moreTabs: string }>()
    try {
      render(App)
      expect(await screen.findByRole('button', { name: '更多', exact: true })).toBeInTheDocument()
      componentLocale.value = { tabs: { moreTabs: 'Other tabs' } }
      expect(await screen.findByRole('button', { name: 'Other tabs' })).toBeInTheDocument()
      componentLabels.value = { moreTabs: 'All pages' }
      expect(await screen.findByRole('button', { name: 'All pages' })).toBeInTheDocument()
    } finally {
      rect.mockRestore()
      width.mockRestore()
    }
  })

  it('only emits selection events for enabled overflow items, in order', async () => {
    const width = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(200)
    const rect = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue(DOMRect.fromRect({ width: 100, height: 32 }))
    try {
      const events: string[] = []
      render(Tabs, {
        props: {
          defaultActiveKey: 'a',
          'onTab-click': (key: string | number) => events.push(`click:${key}`),
          'onUpdate:activeKey': (key: string | number) => events.push(`update:${key}`),
          onChange: (key: string | number) => events.push(`change:${key}`)
        },
        slots: {
          default: () => [
            h(TabPane, { tabKey: 'a', label: 'Alpha' }),
            h(TabPane, { tabKey: 'b', label: 'Beta' }),
            h(TabPane, { tabKey: 'c', label: 'Gamma', disabled: true }),
            h(TabPane, { tabKey: 'd', label: 'Delta' })
          ]
        }
      })
      await fireEvent.click(await screen.findByRole('button', { name: 'More' }))
      await fireEvent.click(screen.getByRole('menuitem', { name: 'Gamma' }))
      expect(events).toEqual([])
      expect(screen.getByRole('tab', { name: 'Alpha' })).toHaveAttribute('tabindex', '0')
      await fireEvent.click(screen.getByRole('menuitem', { name: 'Delta' }))
      expect(events).toEqual(['click:d', 'update:d', 'change:d'])
      expect(screen.getByRole('tab', { name: 'Delta' })).toHaveFocus()
    } finally {
      rect.mockRestore()
      width.mockRestore()
    }
  })

  it('focuses a controlled overflow tab only after the parent accepts it', async () => {
    const width = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(200)
    const rect = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue(DOMRect.fromRect({ width: 100, height: 32 }))
    const slots = {
      default: () => [
        h(TabPane, { tabKey: 'a', label: 'Alpha' }),
        h(TabPane, { tabKey: 'b', label: 'Beta' }),
        h(TabPane, { tabKey: 'c', label: 'Gamma' }),
        h(TabPane, { tabKey: 'd', label: 'Delta' })
      ]
    }
    try {
      const { rerender } = render(Tabs, { props: { activeKey: 'a' }, slots })
      await fireEvent.click(await screen.findByRole('button', { name: 'More' }))
      await fireEvent.click(screen.getByRole('menuitem', { name: 'Delta' }))
      expect(screen.getByRole('button', { name: 'More' })).toHaveFocus()

      await rerender({ activeKey: 'd' })
      expect(screen.getByRole('tab', { name: 'Delta' })).toHaveFocus()
    } finally {
      rect.mockRestore()
      width.mockRestore()
    }
  })

  it('focuses an accepted overflow tab when focus stays within navigation', async () => {
    const width = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(200)
    const rect = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue(DOMRect.fromRect({ width: 100, height: 32 }))
    const slots = {
      default: () => [
        h(TabPane, { tabKey: 'a', label: 'Alpha' }),
        h(TabPane, { tabKey: 'b', label: 'Beta' }),
        h(TabPane, { tabKey: 'c', label: 'Gamma' }),
        h(TabPane, { tabKey: 'd', label: 'Delta' })
      ]
    }
    try {
      const { rerender } = render(Tabs, { props: { activeKey: 'a' }, slots })
      await fireEvent.click(await screen.findByRole('button', { name: 'More' }))
      await fireEvent.click(screen.getByRole('menuitem', { name: 'Delta' }))
      screen.getByRole('tab', { name: 'Alpha' }).focus()

      await new Promise((resolve) => setTimeout(resolve, 20))
      await rerender({ activeKey: 'd' })
      expect(screen.getByRole('tab', { name: 'Delta' })).toHaveFocus()
    } finally {
      rect.mockRestore()
      width.mockRestore()
    }
  })

  it('keeps external focus when a controlled overflow selection is accepted', async () => {
    MockResizeObserver.reset()
    vi.stubGlobal('ResizeObserver', MockResizeObserver)
    let portWidth = 200
    const width = vi
      .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
      .mockImplementation(() => portWidth)
    const rect = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue(DOMRect.fromRect({ width: 100, height: 32 }))
    const Fixture = defineComponent({
      props: { activeKey: { type: String, required: true } },
      setup: (props) => () =>
        h('div', [
          h('button', { type: 'button' }, 'Outside'),
          h(Tabs, { activeKey: props.activeKey }, () => [
            h(TabPane, { tabKey: 'a', label: 'Alpha' }),
            h(TabPane, { tabKey: 'b', label: 'Beta' }),
            h(TabPane, { tabKey: 'c', label: 'Gamma' }),
            h(TabPane, { tabKey: 'd', label: 'Delta' })
          ])
        ])
    })
    try {
      const { rerender } = render(Fixture, { props: { activeKey: 'a' } })
      await fireEvent.click(await screen.findByRole('button', { name: 'More' }))
      await fireEvent.click(screen.getByRole('menuitem', { name: 'Delta' }))
      const outside = screen.getByRole('button', { name: 'Outside' })
      outside.focus()

      await new Promise((resolve) => setTimeout(resolve, 20))
      await rerender({ activeKey: 'd' })
      expect(screen.getByRole('tab', { name: 'Delta' })).toHaveAttribute('aria-selected', 'true')
      expect(outside).toHaveFocus()

      const more = screen.getByRole('button', { name: 'More' })
      more.focus()
      portWidth = 300
      MockResizeObserver.instances[0].trigger(300, 32, [screen.getByRole('tablist')])
      await nextTick()
      await nextTick()
      expect(screen.getByRole('tab', { name: 'Beta' })).toBeVisible()
      expect(more).toHaveFocus()
    } finally {
      rect.mockRestore()
      width.mockRestore()
      vi.unstubAllGlobals()
      MockResizeObserver.reset()
    }
  })

  it('restores overflow from the More-free capacity without resize hysteresis', async () => {
    MockResizeObserver.reset()
    vi.stubGlobal('ResizeObserver', MockResizeObserver)
    let outerWidth = 405
    const width = vi
      .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
      .mockImplementation(function (this: HTMLElement) {
        if (this.getAttribute('role') !== 'tablist') return outerWidth
        return outerWidth - (this.nextElementSibling ? 40 : 0)
      })
    const rect = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: HTMLElement) {
        const inlineSize = this.getAttribute('role') === 'tab' ? 100 : 40
        return DOMRect.fromRect({ width: inlineSize, height: 32 })
      })
    const visibleLabels = () => screen.getAllByRole('tab').map((tab) => tab.textContent)

    try {
      render(Tabs, {
        props: { type: 'pills' },
        slots: {
          default: () => [
            h(TabPane, { tabKey: 'a', label: 'Alpha' }),
            h(TabPane, { tabKey: 'b', label: 'Beta' }),
            h(TabPane, { tabKey: 'c', label: 'Gamma' }),
            h(TabPane, { tabKey: 'd', label: 'Delta' })
          ]
        }
      })
      expect(visibleLabels()).toEqual(['Alpha', 'Beta', 'Gamma', 'Delta'])
      expect(MockResizeObserver.instances).toHaveLength(1)
      const observer = MockResizeObserver.instances[0]
      const resize = async (nextWidth: number) => {
        outerWidth = nextWidth
        observer.trigger(nextWidth, 32, [screen.getByRole('tablist')])
        await nextTick()
        observer.trigger(nextWidth, 32, [screen.getByRole('tablist')])
        await nextTick()
      }

      await resize(270)
      expect(visibleLabels()).toEqual(['Alpha', 'Beta'])
      await resize(330)
      expect(visibleLabels()).toEqual(['Alpha', 'Beta'])
      await resize(405)
      expect(visibleLabels()).toEqual(['Alpha', 'Beta', 'Gamma', 'Delta'])
      expect(screen.queryByRole('button', { name: 'More' })).not.toBeInTheDocument()

      await resize(330)
      expect(visibleLabels()).toEqual(['Alpha', 'Beta'])
      expect(screen.getByRole('button', { name: 'More' })).toBeInTheDocument()
    } finally {
      rect.mockRestore()
      width.mockRestore()
      vi.unstubAllGlobals()
      MockResizeObserver.reset()
    }
  })

  it('finds More by marker with a non-adjacent zero-size sibling', async () => {
    MockResizeObserver.reset()
    vi.stubGlobal('ResizeObserver', MockResizeObserver)
    let outerWidth = 405
    const width = vi
      .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
      .mockImplementation(function (this: HTMLElement) {
        if (this.getAttribute('role') !== 'tablist') return outerWidth
        const more = this.parentElement?.querySelector('.tiger-dropdown-container')
        return outerWidth - (more ? 40 : 0)
      })
    const rect = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: HTMLElement) {
        const inlineSize = this.getAttribute('role') === 'tab' ? 100 : 40
        return DOMRect.fromRect({ width: inlineSize, height: 32 })
      })
    const visibleLabels = () => screen.getAllByRole('tab').map((tab) => tab.textContent)

    try {
      render(Tabs, {
        props: { type: 'pills' },
        slots: {
          default: () => [
            h(TabPane, { tabKey: 'a', label: 'Alpha' }),
            h(TabPane, { tabKey: 'b', label: 'Beta' }),
            h(TabPane, { tabKey: 'c', label: 'Gamma' }),
            h(TabPane, { tabKey: 'd', label: 'Delta' })
          ]
        }
      })
      const observer = MockResizeObserver.instances[0]
      const resize = async (nextWidth: number) => {
        outerWidth = nextWidth
        observer.trigger(nextWidth, 32, [screen.getByRole('tablist')])
        await nextTick()
        observer.trigger(nextWidth, 32, [screen.getByRole('tablist')])
        await nextTick()
      }

      await resize(270)
      expect(visibleLabels()).toEqual(['Alpha', 'Beta'])
      expect(screen.getByRole('button', { name: 'More' })).toHaveAttribute('data-tiger-tabs-more')
      const spacer = document.createElement('span')
      spacer.style.cssText = 'position:absolute;width:0;height:0'
      screen.getByRole('tablist').after(spacer)

      await resize(405)
      expect(visibleLabels()).toEqual(['Alpha', 'Beta', 'Gamma', 'Delta'])
      expect(screen.queryByRole('button', { name: 'More' })).not.toBeInTheDocument()
    } finally {
      rect.mockRestore()
      width.mockRestore()
      vi.unstubAllGlobals()
      MockResizeObserver.reset()
    }
  })

  describe('Rendering', () => {
    it('should render with default props', () => {
      render(Tabs, {
        props: { defaultActiveKey: '1' },
        slots: {
          default: () => [
            h(TabPane, { tabKey: '1', label: 'Tab 1' }, () => 'Content 1'),
            h(TabPane, { tabKey: '2', label: 'Tab 2' }, () => 'Content 2')
          ]
        }
      })

      expect(screen.getByText('Tab 1')).toBeInTheDocument()
      expect(screen.getByText('Tab 2')).toBeInTheDocument()
      expect(screen.getByText('Content 1')).toBeInTheDocument()
    })

    it('should render with line type by default', () => {
      const { container } = render(Tabs, {
        slots: {
          default: () => [h(TabPane, { tabKey: '1', label: 'Tab 1' }, () => 'Content 1')]
        }
      })

      const tabNav = container.querySelector('[role="tablist"]')
      expect(tabNav).toBeInTheDocument()
    })

    it('should render with card type', () => {
      render(Tabs, {
        props: { type: 'card' },
        slots: {
          default: () => [h(TabPane, { tabKey: '1', label: 'Tab 1' }, () => 'Content 1')]
        }
      })

      const tab = screen.getByRole('tab', { name: 'Tab 1' })
      expect(tab).toHaveClass('border', 'rounded-t')
    })

    it('should render dynamic v-for children (Fragment flattening)', async () => {
      const Wrapper = defineComponent({
        setup() {
          const tabs = ref([
            { key: '1', label: 'A' },
            { key: '2', label: 'B' },
            { key: '3', label: 'C' }
          ])
          const activeKey = ref('1')
          const handleEdit = ({
            targetKey,
            action
          }: {
            targetKey?: string | number
            action: 'add' | 'remove'
          }) => {
            if (action === 'add') {
              const k = `${tabs.value.length + 1}`
              tabs.value.push({ key: k, label: `New ${k}` })
              activeKey.value = k
            } else if (action === 'remove' && targetKey != null) {
              tabs.value = tabs.value.filter((t) => t.key !== String(targetKey))
            }
          }
          return () =>
            h(
              Tabs,
              {
                activeKey: activeKey.value,
                'onUpdate:activeKey': (k: string | number) => {
                  activeKey.value = k
                },
                type: 'editable-card',
                closable: true,
                onEdit: handleEdit
              },
              {
                default: () =>
                  tabs.value.map((tab) =>
                    h(
                      TabPane,
                      { tabKey: tab.key, label: tab.label, key: tab.key },
                      () => `Content ${tab.key}`
                    )
                  )
              }
            )
        }
      })

      render(Wrapper)

      // All 3 initial tabs should be visible
      expect(screen.getByRole('tab', { name: 'A' })).toBeInTheDocument()
      expect(screen.getByRole('tab', { name: 'B' })).toBeInTheDocument()
      expect(screen.getByRole('tab', { name: 'C' })).toBeInTheDocument()

      // Click add button should create a new tab
      await fireEvent.click(screen.getByRole('button', { name: 'Add tab' }))
      expect(screen.getByRole('tab', { name: 'New 4' })).toBeInTheDocument()
    })

    it('skips stable overflow measurements and keeps observed tab nodes in sync', async () => {
      MockResizeObserver.reset()
      vi.stubGlobal('ResizeObserver', MockResizeObserver)
      const width = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1000)
      const rect = vi
        .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
        .mockReturnValue(DOMRect.fromRect({ width: 100, height: 32 }))
      const items = ref([
        { key: 'a', label: 'Alpha' },
        { key: 'b', label: 'Beta' }
      ])
      const rootClass = ref('probe-even')
      const Wrapper = defineComponent({
        setup: () => () =>
          h(Tabs, { className: rootClass.value, type: 'pills' }, () =>
            items.value.map((item) =>
              h(TabPane, { key: item.key, tabKey: item.key, label: item.label })
            )
          )
      })

      try {
        render(Wrapper)
        await waitFor(() => expect(MockResizeObserver.instances).toHaveLength(1))
        const observer = MockResizeObserver.instances[0]
        rect.mockClear()

        rootClass.value = 'probe-odd'
        await nextTick()
        expect(rect).not.toHaveBeenCalled()

        items.value = [...items.value, { key: 'c', label: 'Gamma' }]
        await nextTick()
        const gamma = screen.getByRole('tab', { name: 'Gamma' })
        expect(observer.observe).toHaveBeenCalledWith(gamma)
        expect(rect).toHaveBeenCalledTimes(3)

        const beta = screen.getByRole('tab', { name: 'Beta' })
        rect.mockClear()
        items.value = items.value.filter((item) => item.key !== 'b')
        await nextTick()
        expect(observer.unobserve).toHaveBeenCalledWith(beta)
        expect(rect).toHaveBeenCalledTimes(2)

        rect.mockClear()
        items.value = [items.value[1], items.value[0]]
        await nextTick()
        expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['Gamma', 'Alpha'])
        expect(rect).toHaveBeenCalledTimes(2)

        rect.mockClear()
        observer.trigger(1000, 32, [screen.getByRole('tablist')])
        await nextTick()
        expect(rect).toHaveBeenCalledTimes(2)
      } finally {
        rect.mockRestore()
        width.mockRestore()
        vi.unstubAllGlobals()
        MockResizeObserver.reset()
      }
    })

    it('measures initially and after updates without ResizeObserver', async () => {
      let listWidth = 100
      vi.stubGlobal('ResizeObserver', undefined)
      const width = vi
        .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
        .mockImplementation(() => listWidth)
      const rect = vi
        .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
        .mockReturnValue(DOMRect.fromRect({ width: 100, height: 32 }))

      try {
        const { rerender } = render(Tabs, {
          props: { className: 'probe-before', type: 'pills' },
          slots: {
            default: () => [
              h(TabPane, { tabKey: 'a', label: 'Alpha' }),
              h(TabPane, { tabKey: 'b', label: 'Beta' })
            ]
          }
        })
        expect(await screen.findByRole('button', { name: 'More' })).toBeInTheDocument()

        rect.mockClear()
        listWidth = 1000
        await rerender({ className: 'probe-after', type: 'pills' })
        await waitFor(() =>
          expect(screen.queryByRole('button', { name: 'More' })).not.toBeInTheDocument()
        )
        expect(rect).toHaveBeenCalled()
      } finally {
        rect.mockRestore()
        width.mockRestore()
        vi.unstubAllGlobals()
      }
    })
  })

  describe('Props', () => {
    it('should respect activeKey prop', () => {
      render(Tabs, {
        props: { activeKey: '2' },
        slots: {
          default: () => [
            h(TabPane, { tabKey: '1', label: 'Tab 1' }, () => 'Content 1'),
            h(TabPane, { tabKey: '2', label: 'Tab 2' }, () => 'Content 2')
          ]
        }
      })

      const tab1 = screen.getByRole('tab', { name: 'Tab 1' })
      const tab2 = screen.getByRole('tab', { name: 'Tab 2' })

      expect(tab1).toHaveAttribute('aria-selected', 'false')
      expect(tab2).toHaveAttribute('aria-selected', 'true')
      expect(screen.getByText('Content 2')).toBeVisible()
    })

    it('keeps a line indicator in the tablist without making it a control', () => {
      const { container } = render(Tabs, {
        props: { activeKey: '3' },
        slots: {
          default: () => [
            h(TabPane, { tabKey: '1', label: 'Tab 1' }, () => 'Content 1'),
            h(TabPane, { tabKey: '2', label: 'Tab 2' }, () => 'Content 2'),
            h(TabPane, { tabKey: '3', label: 'Tab 3' }, () => 'Content 3')
          ]
        }
      })
      const tablist = screen.getByRole('tablist')
      const indicator = container.querySelector('[data-tiger-tabs-indicator]')
      expect(indicator).toHaveAttribute('aria-hidden', 'true')
      expect(tablist.contains(indicator)).toBe(true)
      expect(screen.getByRole('tab', { name: 'Tab 3', exact: true })).toHaveAttribute(
        'aria-selected',
        'true'
      )
    })

    it('keeps number and string tab keys distinct', () => {
      const slots = {
        default: () => [
          h(TabPane, { tabKey: 1, label: 'Numeric' }, () => 'One'),
          h(TabPane, { tabKey: '2', label: 'Text' }, () => 'Two')
        ]
      }
      const first = render(Tabs, { props: { activeKey: '1' }, slots })
      expect(screen.getByRole('tab', { name: 'Numeric', exact: true })).toHaveAttribute(
        'aria-selected',
        'false'
      )
      first.unmount()
      render(Tabs, { props: { activeKey: 1 }, slots })
      expect(screen.getByRole('tab', { name: 'Numeric', exact: true })).toHaveAttribute(
        'aria-selected',
        'true'
      )
    })

    it('keeps typed overflow identities and preserves keyed panes when reordered', async () => {
      let clientWidth = 150
      const width = vi
        .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
        .mockImplementation(() => clientWidth)
      const rect = vi
        .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
        .mockImplementation(function (this: HTMLElement) {
          const inlineSize = this.getAttribute('data-tiger-tab-key') === 's:1' ? 144 : 100
          return DOMRect.fromRect({ width: inlineSize, height: 32 })
        })
      const originalItems = [
        { key: 1 as string | number, label: 'Number' },
        { key: '1' as string | number, label: 'String' },
        { key: 'third: panel' as string | number, label: 'Third' }
      ]
      const items = ref([...originalItems])
      const activeKey = ref<string | number>(1)
      const onChange = vi.fn()
      const App = defineComponent({
        setup: () => () =>
          h(Tabs, { activeKey: activeKey.value, onChange }, () =>
            items.value.map((item) =>
              h(TabPane, { key: item.key, tabKey: item.key, label: item.label }, () =>
                h('input', { 'data-testid': `input-${item.label}` })
              )
            )
          )
      })

      try {
        const first = render(App)
        await screen.findByRole('button', { name: 'More' })
        expect(screen.getByText('Number').closest('[role="tab"]')).toBeVisible()
        expect(screen.getByText('String').closest('[role="tab"]')).not.toBeVisible()
        await fireEvent.click(screen.getByRole('button', { name: 'More' }))
        expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
          'String',
          'Third'
        ])
        await fireEvent.click(screen.getByRole('menuitem', { name: 'String' }))
        expect(onChange).toHaveBeenLastCalledWith('1')

        activeKey.value = '1'
        await nextTick()
        await waitFor(() =>
          expect(screen.getByText('String').closest('[role="tab"]')).toBeVisible()
        )
        expect(screen.getByText('Number').closest('[role="tab"]')).not.toBeVisible()
        await fireEvent.click(screen.getByRole('button', { name: 'More' }))
        expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
          'Number',
          'Third'
        ])
        await fireEvent.click(screen.getByRole('menuitem', { name: 'Number' }))
        expect(onChange).toHaveBeenLastCalledWith(1)
        first.unmount()

        clientWidth = 600
        activeKey.value = 1
        items.value = [...originalItems]
        render(App)
        const input = screen.getByTestId('input-Number')
        const panel = input.closest('[role="tabpanel"]')
        ;(input as HTMLInputElement).value = 'typed-value'
        input.focus()
        items.value = [originalItems[1], originalItems[2], originalItems[0]]
        await nextTick()
        expect(screen.getByTestId('input-Number').closest('[role="tabpanel"]')).toBe(panel)
        expect(screen.getByTestId('input-Number')).toBe(input)
        expect(screen.getByTestId('input-Number')).toHaveValue('typed-value')
        expect(input).toHaveFocus()
      } finally {
        rect.mockRestore()
        width.mockRestore()
      }
    })

    it('defaults to the first enabled tab when the first pane is disabled', () => {
      render(Tabs, {
        slots: {
          default: () => [
            h(TabPane, { tabKey: '1', label: 'Off', disabled: true }, () => 'Hidden'),
            h(TabPane, { tabKey: '2', label: 'On' }, () => 'Visible')
          ]
        }
      })
      expect(screen.getByRole('tab', { name: 'On', exact: true })).toHaveAttribute(
        'aria-selected',
        'true'
      )
      expect(screen.getByRole('tab', { name: 'On', exact: true })).toHaveAttribute('tabindex', '0')
    })

    it('should respect defaultActiveKey prop in uncontrolled mode', () => {
      render(Tabs, {
        props: { defaultActiveKey: '2' },
        slots: {
          default: () => [
            h(TabPane, { tabKey: '1', label: 'Tab 1' }, () => 'Content 1'),
            h(TabPane, { tabKey: '2', label: 'Tab 2' }, () => 'Content 2')
          ]
        }
      })

      const tab2 = screen.getByRole('tab', { name: 'Tab 2' })
      expect(tab2).toHaveAttribute('aria-selected', 'true')
      expect(screen.getByText('Content 2')).toBeVisible()
    })

    it('should render centered tabs', () => {
      render(Tabs, {
        props: { centered: true },
        slots: {
          default: () => [h(TabPane, { tabKey: '1', label: 'Tab 1' }, () => 'Content 1')]
        }
      })

      expect(screen.getByRole('tablist')).toHaveClass('justify-center')
    })
  })

  describe('Events', () => {
    it('switches to the next enabled tab on left swipe', async () => {
      const onChange = vi.fn()

      render(Tabs, {
        props: { defaultActiveKey: '1', swipeable: true, onChange },
        slots: {
          default: () => [
            h(TabPane, { tabKey: '1', label: 'Tab 1' }, () => 'Content 1'),
            h(TabPane, { tabKey: '2', label: 'Tab 2', disabled: true }, () => 'Content 2'),
            h(TabPane, { tabKey: '3', label: 'Tab 3' }, () => 'Content 3')
          ]
        }
      })

      const content = screen.getByText('Content 1').parentElement as HTMLElement
      await fireEvent.touchStart(content, {
        touches: [{ clientX: 120, clientY: 20 }],
        timeStamp: 0
      })
      await fireEvent.touchEnd(content, {
        changedTouches: [{ clientX: 40, clientY: 24 }],
        timeStamp: 100
      })

      expect(onChange).toHaveBeenCalledWith('3')
      expect(screen.getByRole('tab', { name: 'Tab 3' })).toHaveAttribute('aria-selected', 'true')
    })

    it('should emit update:activeKey when tab is clicked', async () => {
      const onUpdateActiveKey = vi.fn()

      render(Tabs, {
        props: {
          'onUpdate:activeKey': onUpdateActiveKey
        },
        slots: {
          default: () => [
            h(TabPane, { tabKey: '1', label: 'Tab 1' }, () => 'Content 1'),
            h(TabPane, { tabKey: '2', label: 'Tab 2' }, () => 'Content 2')
          ]
        }
      })

      const tab2 = screen.getByRole('tab', { name: 'Tab 2' })
      await fireEvent.click(tab2)

      expect(onUpdateActiveKey).toHaveBeenCalledWith('2')
    })

    it('should emit change when tab is clicked', async () => {
      const onChange = vi.fn()

      render(Tabs, {
        props: {
          onChange
        },
        slots: {
          default: () => [
            h(TabPane, { tabKey: '1', label: 'Tab 1' }, () => 'Content 1'),
            h(TabPane, { tabKey: '2', label: 'Tab 2' }, () => 'Content 2')
          ]
        }
      })

      const tab2 = screen.getByRole('tab', { name: 'Tab 2' })
      await fireEvent.click(tab2)

      expect(onChange).toHaveBeenCalledWith('2')
    })

    it('should emit tab-click when tab is clicked', async () => {
      const onTabClick = vi.fn()

      render(Tabs, {
        props: {
          'onTab-click': onTabClick
        },
        slots: {
          default: () => [
            h(TabPane, { tabKey: '1', label: 'Tab 1' }, () => 'Content 1'),
            h(TabPane, { tabKey: '2', label: 'Tab 2' }, () => 'Content 2')
          ]
        }
      })

      const tab2 = screen.getByRole('tab', { name: 'Tab 2' })
      await fireEvent.click(tab2)

      expect(onTabClick).toHaveBeenCalledWith('2')
    })

    it('should emit edit event when close button is clicked', async () => {
      const onEdit = vi.fn()

      render(Tabs, {
        props: {
          type: 'editable-card',
          closable: true,
          onEdit
        },
        slots: {
          default: () => [
            h(TabPane, { tabKey: '1', label: 'Tab 1' }, () => 'Content 1'),
            h(TabPane, { tabKey: '2', label: 'Tab 2' }, () => 'Content 2')
          ]
        }
      })

      const closeButton = screen.getByRole('button', { name: 'Close Tab 1' })
      await fireEvent.click(closeButton)

      expect(onEdit).toHaveBeenCalledWith({ targetKey: '1', action: 'remove' })
    })

    it('renders the close control as a real button outside the tab', () => {
      render(Tabs, {
        props: { type: 'editable-card', closable: true },
        slots: {
          default: () => [h(TabPane, { tabKey: '1', label: 'Tab 1' }, () => 'Content 1')]
        }
      })

      const closeButton = screen.getByRole('button', { name: 'Close Tab 1' })
      const tab = screen.getByRole('tab', { name: 'Tab 1', exact: true })
      expect(closeButton.tagName).toBe('BUTTON')
      expect(tab.tagName).toBe('BUTTON')
      expect(closeButton).toHaveAttribute('tabindex', '-1')
      expect(tab.contains(closeButton)).toBe(false)
      expect(closeButton.closest('[role="tablist"]')).toBeNull()
    })

    it('does not select the tab when its close control is clicked (C06-3)', async () => {
      const onChange = vi.fn()

      render(Tabs, {
        props: { type: 'editable-card', closable: true, defaultActiveKey: '1', onChange },
        slots: {
          default: () => [
            h(TabPane, { tabKey: '1', label: 'Tab 1' }, () => 'Content 1'),
            h(TabPane, { tabKey: '2', label: 'Tab 2' }, () => 'Content 2')
          ]
        }
      })

      const closeTab2 = screen.getByRole('button', { name: 'Close Tab 2' })
      await fireEvent.click(closeTab2)

      expect(onChange).not.toHaveBeenCalledWith('2')
    })

    it.each(['Delete', 'Backspace'])(
      'should emit edit remove when %s is pressed on a closable tab',
      async (key) => {
        const onEdit = vi.fn()

        render(Tabs, {
          props: {
            type: 'editable-card',
            closable: true,
            defaultActiveKey: '1',
            onEdit
          },
          slots: {
            default: () => [
              h(TabPane, { tabKey: '1', label: 'Tab 1' }, () => 'Content 1'),
              h(TabPane, { tabKey: '2', label: 'Tab 2' }, () => 'Content 2')
            ]
          }
        })

        const tab1 = screen.getByRole('tab', { name: 'Tab 1' })
        tab1.focus()

        await fireEvent.keyDown(tab1, { key })
        expect(onEdit).toHaveBeenCalledExactlyOnceWith({ targetKey: '1', action: 'remove' })
      }
    )

    it('proposes and focuses the next tab when the active tab is deleted', async () => {
      const onUpdateActiveKey = vi.fn()
      const onChange = vi.fn()
      const onEdit = vi.fn()

      render(Tabs, {
        props: {
          type: 'editable-card',
          closable: true,
          defaultActiveKey: 'a',
          'onUpdate:activeKey': onUpdateActiveKey,
          onChange,
          onEdit
        },
        slots: {
          default: () => [
            h(TabPane, { tabKey: 'a', label: 'Alpha' }, () => 'Content A'),
            h(TabPane, { tabKey: 'b', label: 'Beta' }, () => 'Content B')
          ]
        }
      })

      const alpha = screen.getByRole('tab', { name: 'Alpha' })
      alpha.focus()
      await fireEvent.keyDown(alpha, { key: 'Delete' })

      expect(onUpdateActiveKey).toHaveBeenCalledWith('b')
      expect(onChange).toHaveBeenCalledWith('b')
      expect(onEdit).toHaveBeenCalledWith({ targetKey: 'a', action: 'remove' })
      expect(onUpdateActiveKey.mock.invocationCallOrder[0]).toBeLessThan(
        onEdit.mock.invocationCallOrder[0]
      )
      expect(screen.getByRole('tab', { name: 'Beta' })).toHaveAttribute('aria-selected', 'true')
      await waitFor(() => {
        expect(screen.getByRole('tab', { name: 'Beta' })).toHaveFocus()
      })
    })

    it('should emit edit add when add button is clicked', async () => {
      const onEdit = vi.fn()

      render(Tabs, {
        props: {
          type: 'editable-card',
          onEdit
        },
        slots: {
          default: () => [h(TabPane, { tabKey: '1', label: 'Tab 1' }, () => 'Content 1')]
        }
      })

      const addButton = screen.getByRole('button', { name: 'Add tab' })
      await fireEvent.click(addButton)

      expect(onEdit).toHaveBeenCalledWith({
        targetKey: undefined,
        action: 'add'
      })
    })

    it('should not emit change when clicking the active tab', async () => {
      const onChange = vi.fn()

      render(Tabs, {
        props: {
          defaultActiveKey: '1',
          onChange
        },
        slots: {
          default: () => [
            h(TabPane, { tabKey: '1', label: 'Tab 1' }, () => 'Content 1'),
            h(TabPane, { tabKey: '2', label: 'Tab 2' }, () => 'Content 2')
          ]
        }
      })

      await fireEvent.click(screen.getByRole('tab', { name: 'Tab 1' }))
      expect(onChange).not.toHaveBeenCalled()
    })

    it('should support keyboard navigation and skip disabled tabs', async () => {
      render(Tabs, {
        props: {
          defaultActiveKey: '1'
        },
        slots: {
          default: () => [
            h(TabPane, { tabKey: '1', label: 'Tab 1' }, () => 'Content 1'),
            h(TabPane, { tabKey: '2', label: 'Tab 2', disabled: true }, () => 'Content 2'),
            h(TabPane, { tabKey: '3', label: 'Tab 3' }, () => 'Content 3')
          ]
        }
      })

      const tab1 = screen.getByRole('tab', { name: 'Tab 1' })
      const tab3 = screen.getByRole('tab', { name: 'Tab 3' })

      tab1.focus()
      expect(tab1).toHaveFocus()

      await fireEvent.keyDown(tab1, { key: 'ArrowRight' })
      expect(tab3).toHaveFocus()
      expect(screen.getByText('Content 3')).toBeVisible()
    })

    it('navigates vertical tabs with arrows, Home, and End in manual mode', async () => {
      const onChange = vi.fn()
      render(Tabs, {
        props: { tabPosition: 'left', activation: 'manual', defaultActiveKey: '1', onChange },
        slots: {
          default: () => [
            h(TabPane, { tabKey: '1', label: 'Alpha' }, () => 'A'),
            h(TabPane, { tabKey: '2', label: 'Beta', disabled: true }, () => 'B'),
            h(TabPane, { tabKey: '3', label: 'Gamma' }, () => 'C')
          ]
        }
      })
      const alpha = screen.getByRole('tab', { name: 'Alpha' })
      const gamma = screen.getByRole('tab', { name: 'Gamma' })
      alpha.focus()
      await fireEvent.keyDown(alpha, { key: 'ArrowDown' })
      expect(gamma).toHaveFocus()
      expect(alpha).toHaveAttribute('aria-selected', 'true')
      await fireEvent.keyDown(gamma, { key: 'ArrowUp' })
      expect(alpha).toHaveFocus()
      await fireEvent.keyDown(alpha, { key: 'End' })
      expect(gamma).toHaveFocus()
      await fireEvent.keyDown(gamma, { key: 'Home' })
      expect(alpha).toHaveFocus()
      expect(onChange).not.toHaveBeenCalled()
      await fireEvent.keyDown(alpha, { key: 'End' })
      await fireEvent.keyDown(gamma, { key: 'Enter' })
      expect(gamma).toHaveAttribute('aria-selected', 'true')
      expect(onChange).toHaveBeenCalledExactlyOnceWith('3')
    })

    it('leaves modified navigation keys to the browser', () => {
      const onChange = vi.fn()
      const onTabClick = vi.fn()
      render(Tabs, {
        props: { defaultActiveKey: '1', onChange, onTabClick },
        slots: {
          default: () => [
            h(TabPane, { tabKey: '1', label: 'Tab 1' }, () => 'Content 1'),
            h(TabPane, { tabKey: '2', label: 'Tab 2' }, () => 'Content 2'),
            h(TabPane, { tabKey: '3', label: 'Tab 3' }, () => 'Content 3')
          ]
        }
      })

      const tab1 = screen.getByRole('tab', { name: 'Tab 1' })
      tab1.focus()
      for (const init of [
        { key: 'End', ctrlKey: true },
        { key: 'ArrowLeft', altKey: true },
        { key: 'ArrowRight', metaKey: true }
      ]) {
        const event = createEvent.keyDown(tab1, init)
        fireEvent(tab1, event)
        expect(event.defaultPrevented).toBe(false)
      }
      expect(onChange).not.toHaveBeenCalled()
      expect(onTabClick).not.toHaveBeenCalled()
      expect(tab1).toHaveFocus()
      expect(tab1).toHaveAttribute('aria-selected', 'true')
    })

    it('moves focus without selecting when activation is manual', async () => {
      const onChange = vi.fn()
      render(Tabs, {
        props: { activation: 'manual', defaultActiveKey: '1', onChange },
        slots: {
          default: () => [
            h(TabPane, { tabKey: '1', label: 'Tab 1' }, () => 'Content 1'),
            h(TabPane, { tabKey: '2', label: 'Tab 2' }, () => 'Content 2')
          ]
        }
      })

      const tab1 = screen.getByRole('tab', { name: 'Tab 1' })
      const tab2 = screen.getByRole('tab', { name: 'Tab 2' })

      tab1.focus()
      await fireEvent.keyDown(tab1, { key: 'ArrowRight', ctrlKey: true })
      expect(tab1).toHaveFocus()

      await fireEvent.keyDown(tab1, { key: 'ArrowRight' })
      expect(tab2).toHaveFocus()
      expect(tab1).toHaveAttribute('aria-selected', 'true')
      expect(screen.getByText('Content 2').closest('[role="tabpanel"]')).toHaveAttribute(
        'aria-hidden',
        'true'
      )
      expect(onChange).not.toHaveBeenCalled()

      await fireEvent.keyDown(tab2, { key: 'Enter' })
      expect(tab2).toHaveAttribute('aria-selected', 'true')
      expect(onChange).toHaveBeenCalledWith('2')
    })

    it('should link tabs and panels with aria attributes', () => {
      render(Tabs, {
        props: {
          defaultActiveKey: '1'
        },
        slots: {
          default: () => [
            h(TabPane, { tabKey: '1', label: 'Tab 1' }, () => 'Content 1'),
            h(TabPane, { tabKey: '2', label: 'Tab 2' }, () => 'Content 2')
          ]
        }
      })

      const tab1 = screen.getByRole('tab', { name: 'Tab 1' })
      const panel1 = screen.getByRole('tabpanel', { name: 'Tab 1' })

      expect(tab1.getAttribute('id')).toBeTruthy()
      expect(panel1.getAttribute('id')).toBeTruthy()
      expect(tab1).toHaveAttribute('aria-controls', panel1.getAttribute('id')!)
      expect(panel1).toHaveAttribute('aria-labelledby', tab1.getAttribute('id')!)
    })

    it('should set aria-orientation based on tabPosition', () => {
      render(Tabs, {
        props: {
          tabPosition: 'left'
        },
        slots: {
          default: () => [h(TabPane, { tabKey: '1', label: 'Tab 1' }, () => 'C1')]
        }
      })

      expect(screen.getByRole('tablist')).toHaveAttribute('aria-orientation', 'vertical')
    })

    it('keeps a vertical tab list on the block axis and does not fold every tab into More', () => {
      render(Tabs, {
        props: { tabPosition: 'left' },
        slots: {
          default: () => [
            h(TabPane, { tabKey: 'a', label: '基础信息', disabled: true }, () => 'A'),
            h(TabPane, { tabKey: 'b', label: '安全设置' }, () => 'B'),
            h(TabPane, { tabKey: 'c', label: '通知' }, () => 'C')
          ]
        }
      })

      const tablist = screen.getByRole('tablist')
      expect(tablist.className).toContain('overflow-y-auto')
      expect(tablist.className).toContain('overflow-x-clip')
      expect(tablist.className.split(/\s+/)).not.toContain('overflow-auto')
      expect(screen.getByRole('tab', { name: '安全设置' })).not.toHaveAttribute('hidden')
      expect(screen.getByRole('tab', { name: '通知' })).not.toHaveAttribute('hidden')
      expect(screen.queryByRole('button', { name: 'More' })).not.toBeInTheDocument()
    })

    it('clips the cross axis of a horizontal editable tab list', () => {
      const { container } = render(Tabs, {
        props: { type: 'editable-card', closable: true },
        slots: {
          default: () => [
            h(TabPane, { tabKey: '1', label: '标签 1' }, () => 'A'),
            h(TabPane, { tabKey: '2', label: '标签 2' }, () => 'B')
          ]
        }
      })

      const tablist = container.querySelector('[role="tablist"]')
      expect(tablist?.className).toContain('overflow-x-auto')
      expect(tablist?.className).toContain('overflow-y-clip')
      expect(tablist?.className.split(/\s+/)).not.toContain('overflow-auto')
    })

    it('should set aria-orientation to horizontal for top/bottom', () => {
      render(Tabs, {
        slots: {
          default: () => [h(TabPane, { tabKey: '1', label: 'Tab 1' }, () => 'C1')]
        }
      })

      expect(screen.getByRole('tablist')).toHaveAttribute('aria-orientation', 'horizontal')
    })
  })

  describe('TabPane', () => {
    it('uses the label slot for the visible title and accessible name', () => {
      render(Tabs, {
        slots: {
          default: () => [
            h(
              TabPane,
              { tabKey: 'overview', label: '概览' },
              {
                label: () => '自定义',
                default: () => '面板'
              }
            )
          ]
        }
      })

      const tab = screen.getByRole('tab', { name: '自定义', exact: true })
      expect(tab).toHaveAccessibleName('自定义')
      expect(tab).toHaveTextContent('自定义')
      expect(tab).not.toHaveTextContent('概览')
    })

    it('should render tab pane with content', () => {
      render(Tabs, {
        slots: {
          default: () => [h(TabPane, { tabKey: '1', label: 'Tab 1' }, () => 'Test Content')]
        }
      })

      expect(screen.getByText('Test Content')).toBeInTheDocument()
    })

    it('should render disabled tab pane', () => {
      render(Tabs, {
        slots: {
          default: () => [
            h(TabPane, { tabKey: '1', label: 'Tab 1', disabled: true }, () => 'Content 1')
          ]
        }
      })

      const tab = screen.getByRole('tab', { name: 'Tab 1' })
      expect(tab).toHaveAttribute('aria-disabled', 'true')
    })

    it('should not switch to disabled tab when clicked', async () => {
      const onChange = vi.fn()

      render(Tabs, {
        props: {
          activeKey: '1',
          onChange
        },
        slots: {
          default: () => [
            h(TabPane, { tabKey: '1', label: 'Tab 1' }, () => 'Content 1'),
            h(TabPane, { tabKey: '2', label: 'Tab 2', disabled: true }, () => 'Content 2')
          ]
        }
      })

      const tab2 = screen.getByRole('tab', { name: 'Tab 2' })
      await fireEvent.click(tab2)

      expect(onChange).not.toHaveBeenCalled()
    })

    it('should show close button when closable is true', () => {
      render(Tabs, {
        props: {
          type: 'editable-card',
          closable: true
        },
        slots: {
          default: () => [h(TabPane, { tabKey: '1', label: 'Tab 1' }, () => 'Content 1')]
        }
      })

      const tab = screen.getByRole('tab', { name: 'Tab 1' })
      const closeButton = tab?.querySelector('svg')
      expect(closeButton).toBeInTheDocument()
    })

    it('should destroy inactive pane when destroyInactiveTabPane is true', async () => {
      const { rerender } = render(Tabs, {
        props: {
          activeKey: '1',
          destroyInactiveTabPane: true
        },
        slots: {
          default: () => [
            h(TabPane, { tabKey: '1', label: 'Tab 1' }, () => 'Content 1'),
            h(TabPane, { tabKey: '2', label: 'Tab 2' }, () => 'Content 2')
          ]
        }
      })

      // Content 2 should not be in the document
      expect(screen.queryByText('Content 2')).not.toBeInTheDocument()

      // Switch to tab 2
      await rerender({
        activeKey: '2',
        destroyInactiveTabPane: true
      })

      // Now Content 2 should be visible and Content 1 destroyed
      expect(screen.getByText('Content 2')).toBeInTheDocument()
      expect(screen.queryByText('Content 1')).not.toBeInTheDocument()
    })

    it('should render tab with icon', () => {
      render(Tabs, {
        slots: {
          default: () => [
            h(
              TabPane,
              {
                tabKey: '1',
                label: 'Tab 1',
                icon: h('span', { 'data-testid': 'test-icon' }, 'Icon')
              },
              () => 'Content 1'
            )
          ]
        }
      })

      expect(screen.getByTestId('test-icon')).toBeInTheDocument()
    })

    it('should override closable prop per tab', () => {
      render(Tabs, {
        props: {
          type: 'editable-card',
          closable: true
        },
        slots: {
          default: () => [
            h(TabPane, { tabKey: '1', label: 'Tab 1', closable: false }, () => 'Content 1'),
            h(TabPane, { tabKey: '2', label: 'Tab 2' }, () => 'Content 2')
          ]
        }
      })

      const tabs = screen.getAllByRole('tab')

      // First tab should not have close button
      const tab1CloseButtons = tabs[0].querySelectorAll('svg')
      expect(tab1CloseButtons.length).toBe(0)

      // Second tab should have close button
      const tab2CloseButtons = tabs[1].querySelectorAll('svg')
      expect(tab2CloseButtons.length).toBeGreaterThan(0)
    })
  })

  describe('Accessibility', () => {
    it('should have proper ARIA roles', () => {
      const { container } = render(Tabs, {
        slots: {
          default: () => [
            h(TabPane, { tabKey: '1', label: 'Tab 1' }, () => 'Content 1'),
            h(TabPane, { tabKey: '2', label: 'Tab 2' }, () => 'Content 2')
          ]
        }
      })

      const tablist = container.querySelector('[role="tablist"]')
      expect(tablist).toBeInTheDocument()

      const tabs = screen.getAllByRole('tab')
      expect(tabs).toHaveLength(2)

      const tabpanels = screen.getAllByRole('tabpanel', { hidden: true })
      expect(tabpanels).toHaveLength(2)
    })

    it('should have proper aria-selected attributes', () => {
      render(Tabs, {
        props: { activeKey: '1' },
        slots: {
          default: () => [
            h(TabPane, { tabKey: '1', label: 'Tab 1' }, () => 'Content 1'),
            h(TabPane, { tabKey: '2', label: 'Tab 2' }, () => 'Content 2')
          ]
        }
      })

      const tab1 = screen.getByRole('tab', { name: 'Tab 1' })
      const tab2 = screen.getByRole('tab', { name: 'Tab 2' })

      expect(tab1).toHaveAttribute('aria-selected', 'true')
      expect(tab2).toHaveAttribute('aria-selected', 'false')
    })

    it('should have proper aria-hidden attributes for tab panels', () => {
      render(Tabs, {
        props: { activeKey: '1' },
        slots: {
          default: () => [
            h(TabPane, { tabKey: '1', label: 'Tab 1' }, () => 'Content 1'),
            h(TabPane, { tabKey: '2', label: 'Tab 2' }, () => 'Content 2')
          ]
        }
      })

      const panels = screen.getAllByRole('tabpanel', { hidden: true })
      expect(panels[0]).toHaveAttribute('aria-hidden', 'false')
      expect(panels[1]).toHaveAttribute('aria-hidden', 'true')
    })

    it('should have proper aria-disabled attributes', () => {
      render(Tabs, {
        slots: {
          default: () => [
            h(TabPane, { tabKey: '1', label: 'Tab 1' }, () => 'Content 1'),
            h(TabPane, { tabKey: '2', label: 'Tab 2', disabled: true }, () => 'Content 2')
          ]
        }
      })

      const tab1 = screen.getByRole('tab', { name: 'Tab 1' })
      const tab2 = screen.getByRole('tab', { name: 'Tab 2' })

      expect(tab1).not.toHaveAttribute('aria-disabled')
      expect(tab2).toHaveAttribute('aria-disabled', 'true')
    })

    it('keeps the add button outside the tablist and names tabs without the close suffix', async () => {
      const { container } = render({
        render: () =>
          h(ConfigProvider, { locale: zhCN }, () =>
            h(Tabs, { type: 'editable-card', closable: true }, () => [
              h(TabPane, { tabKey: '1', label: '概览' }, () => 'Content 1'),
              h(TabPane, { tabKey: '2', label: '详情', disabled: true }, () => 'Content 2')
            ])
          )
      })

      const tablist = screen.getByRole('tablist')
      expect(screen.getByRole('tab', { name: '概览', exact: true })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: '关闭概览' })).toBeInTheDocument()
      const add = screen.getByRole('button', { name: '新增标签页' })
      expect(add.closest('[role="tablist"]')).toBeNull()
      expect(tablist.contains(add)).toBe(false)
      await expectNoA11yViolations(container)
    })

    it('localizes the tablist from an official zhTW locale object', () => {
      render({
        render: () =>
          h(ConfigProvider, { locale: zhTW }, () =>
            h(Tabs, { type: 'editable-card', closable: true }, () => [
              h(TabPane, { tabKey: '1', label: '概覽' }, () => 'Content')
            ])
          )
      })
      expect(screen.getByRole('tablist', { name: '標籤頁' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: '新增分頁' })).toBeInTheDocument()
    })
  })

  describe('Pills variant', () => {
    it('should render pills type with pill styling and highlight the active tab', () => {
      render(Tabs, {
        props: { type: 'pills', defaultActiveKey: '1' },
        slots: {
          default: () => [
            h(TabPane, { tabKey: '1', label: 'Active' }, () => 'Content 1'),
            h(TabPane, { tabKey: '2', label: 'Inactive' }, () => 'Content 2')
          ]
        }
      })

      const active = screen.getByRole('tab', { name: 'Active' })
      expect(active).toHaveClass('rounded-full')
      expect(active.className).toContain('bg-[var(--tiger-primary')
      expect(active.className).not.toContain('bg-transparent')
      expect(active.className).not.toContain('text-[var(--tiger-text-secondary)]')
      const inactive = screen.getByRole('tab', { name: 'Inactive' })
      expect(inactive.className).toContain('bg-transparent')
      expect(inactive.className).not.toContain('bg-[var(--tiger-primary)]')
    })
  })

  // v0.6.0 — lazy rendering
  describe('Lazy rendering (v0.6.0)', () => {
    it('renders tab pane content after activation and keeps it mounted', async () => {
      render(Tabs, {
        props: { defaultActiveKey: '1', lazy: true },
        slots: {
          default: () => [
            h(TabPane, { tabKey: '1', label: 'Tab 1' }, () => 'Content 1'),
            h(TabPane, { tabKey: '2', label: 'Tab 2' }, () => 'Content 2')
          ]
        }
      })

      expect(screen.getByText('Content 1')).toBeTruthy()
      // Tab 2 content not yet rendered
      expect(screen.queryByText('Content 2')).toBeFalsy()

      // Click Tab 2
      await fireEvent.click(screen.getByRole('tab', { name: 'Tab 2' }))

      // Tab 2 content now rendered
      expect(screen.getByText('Content 2')).toBeTruthy()

      // Click Tab 1 again
      await fireEvent.click(screen.getByRole('tab', { name: 'Tab 1' }))

      // Tab 2 content still mounted (lazy keeps it)
      expect(screen.getByText('Content 2')).toBeTruthy()
    })
  })

  it('keeps numeric 1 and string "1" distinct and focuses the next tab', async () => {
    render(Tabs, {
      props: {
        type: 'editable-card',
        closable: true,
        defaultActiveKey: 1
      },
      slots: {
        default: () => [
          h(TabPane, { tabKey: 1, label: 'Number' }, () => 'Number body'),
          h(TabPane, { tabKey: '1', label: 'String' }, () => 'String body')
        ]
      }
    })

    const numberTab = screen.getByRole('tab', { name: 'Number' })
    const stringTab = screen.getByRole('tab', { name: 'String' })
    expect(numberTab.id).not.toBe(stringTab.id)
    expect(numberTab.getAttribute('aria-controls')).not.toBe(
      stringTab.getAttribute('aria-controls')
    )

    numberTab.focus()
    await fireEvent.keyDown(numberTab, { key: 'Delete' })
    await waitFor(() => {
      expect(stringTab).toHaveFocus()
    })
  })
})
