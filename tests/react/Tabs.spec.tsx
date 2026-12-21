/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi } from 'vitest'
import { act, render, screen, fireEvent, waitFor, createEvent } from '@testing-library/react'
import React from 'react'
import { renderToString } from 'react-dom/server'
import { ConfigProvider } from '@expcat/tigercat-react/ConfigProvider'
import { TabPane, Tabs } from '@expcat/tigercat-react/Tabs'
import { zhCN } from '../../packages/core/src/utils/i18n/locales/zh-CN'
import { zhTW } from '../../packages/core/src/utils/i18n/locales/zh-TW'
import { expectNoA11yViolations } from '../utils/react'
import { MockResizeObserver } from '../utils/mock-observers'
import EditableTabsDemo from '../../examples/example/react/src/examples/tabs/02/App'

describe('Tabs', () => {
  it('sets the tablist direction from the component locale', () => {
    render(
      <Tabs locale={{ direction: 'rtl' }}>
        <TabPane tabKey="a" label="Overview">
          A
        </TabPane>
      </Tabs>
    )
    expect(screen.getByRole('tablist')).toHaveAttribute('dir', 'rtl')
  })

  it('keeps the next tab selected when the editable demo closes the middle tab', () => {
    render(<EditableTabsDemo />)
    fireEvent.click(screen.getByRole('button', { name: 'Add tab' }))
    fireEvent.click(screen.getByRole('tab', { name: '标签 2' }))
    fireEvent.click(screen.getByRole('button', { name: 'Close 标签 2' }))
    expect(screen.queryByRole('tab', { name: '标签 2' })).not.toBeInTheDocument()
    expect(screen.getByRole('tab', { name: '标签 3' })).toHaveAttribute('aria-selected', 'true')
  })

  it('localizes overflow copy through provider, component locale, and labels', async () => {
    const width = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(100)
    const rect = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue(DOMRect.fromRect({ width: 100, height: 32 }))
    const panes = [
      <TabPane key="a" tabKey="a" label="Overview">
        A
      </TabPane>,
      <TabPane key="b" tabKey="b" label="Details">
        B
      </TabPane>
    ]
    try {
      const { rerender } = render(
        <ConfigProvider locale={zhCN}>
          <Tabs>{panes}</Tabs>
        </ConfigProvider>
      )
      expect(await screen.findByRole('button', { name: '更多', exact: true })).toBeInTheDocument()
      rerender(
        <ConfigProvider locale={zhCN}>
          <Tabs locale={{ tabs: { moreTabs: 'Other tabs' } }}>{panes}</Tabs>
        </ConfigProvider>
      )
      expect(await screen.findByRole('button', { name: 'Other tabs' })).toBeInTheDocument()
      rerender(
        <ConfigProvider locale={zhCN}>
          <Tabs locale={{ tabs: { moreTabs: 'Other tabs' } }} labels={{ moreTabs: 'All pages' }}>
            {panes}
          </Tabs>
        </ConfigProvider>
      )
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
      render(
        <Tabs
          defaultActiveKey="a"
          onTabClick={(key) => events.push(`click:${key}`)}
          onChange={(key) => events.push(`change:${key}`)}>
          <TabPane tabKey="a" label="Alpha" />
          <TabPane tabKey="b" label="Beta" />
          <TabPane tabKey="c" label="Gamma" disabled />
          <TabPane tabKey="d" label="Delta" />
        </Tabs>
      )
      fireEvent.click(await screen.findByRole('button', { name: 'More' }))
      fireEvent.click(screen.getByRole('menuitem', { name: 'Gamma' }))
      expect(events).toEqual([])
      expect(screen.getByRole('tab', { name: 'Alpha' })).toHaveAttribute('tabindex', '0')
      fireEvent.click(screen.getByRole('menuitem', { name: 'Delta' }))
      expect(events).toEqual(['click:d', 'change:d'])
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
    const view = (activeKey: string) => (
      <Tabs activeKey={activeKey}>
        <TabPane tabKey="a" label="Alpha" />
        <TabPane tabKey="b" label="Beta" />
        <TabPane tabKey="c" label="Gamma" />
        <TabPane tabKey="d" label="Delta" />
      </Tabs>
    )
    try {
      const { rerender } = render(view('a'))
      fireEvent.click(await screen.findByRole('button', { name: 'More' }))
      fireEvent.click(screen.getByRole('menuitem', { name: 'Delta' }))
      expect(screen.getByRole('button', { name: 'More' })).toHaveFocus()

      rerender(view('d'))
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
    const view = (activeKey: string) => (
      <Tabs activeKey={activeKey}>
        <TabPane tabKey="a" label="Alpha" />
        <TabPane tabKey="b" label="Beta" />
        <TabPane tabKey="c" label="Gamma" />
        <TabPane tabKey="d" label="Delta" />
      </Tabs>
    )
    try {
      const { rerender } = render(view('a'))
      fireEvent.click(await screen.findByRole('button', { name: 'More' }))
      fireEvent.click(screen.getByRole('menuitem', { name: 'Delta' }))
      screen.getByRole('tab', { name: 'Alpha' }).focus()

      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 20))
        rerender(view('d'))
      })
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
    const Fixture = ({ activeKey }: { activeKey: string }) => (
      <div>
        <button type="button">Outside</button>
        <Tabs activeKey={activeKey}>
          <TabPane tabKey="a" label="Alpha" />
          <TabPane tabKey="b" label="Beta" />
          <TabPane tabKey="c" label="Gamma" />
          <TabPane tabKey="d" label="Delta" />
        </Tabs>
      </div>
    )
    try {
      const { rerender } = render(<Fixture activeKey="a" />)
      fireEvent.click(await screen.findByRole('button', { name: 'More' }))
      fireEvent.click(screen.getByRole('menuitem', { name: 'Delta' }))
      const outside = screen.getByRole('button', { name: 'Outside' })
      outside.focus()

      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 20))
        rerender(<Fixture activeKey="d" />)
      })
      expect(screen.getByRole('tab', { name: 'Delta' })).toHaveAttribute('aria-selected', 'true')
      expect(outside).toHaveFocus()

      const more = screen.getByRole('button', { name: 'More' })
      more.focus()
      portWidth = 300
      await act(async () => {
        MockResizeObserver.instances[0].trigger(300, 32, [screen.getByRole('tablist')])
      })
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
      render(
        <Tabs type="pills">
          <TabPane tabKey="a" label="Alpha" />
          <TabPane tabKey="b" label="Beta" />
          <TabPane tabKey="c" label="Gamma" />
          <TabPane tabKey="d" label="Delta" />
        </Tabs>
      )
      expect(visibleLabels()).toEqual(['Alpha', 'Beta', 'Gamma', 'Delta'])
      expect(MockResizeObserver.instances).toHaveLength(1)
      const observer = MockResizeObserver.instances[0]
      const resize = async (nextWidth: number) => {
        outerWidth = nextWidth
        await act(async () => {
          observer.trigger(nextWidth, 32, [screen.getByRole('tablist')])
        })
        await act(async () => {
          observer.trigger(nextWidth, 32, [screen.getByRole('tablist')])
        })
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
      render(
        <Tabs type="pills">
          <TabPane tabKey="a" label="Alpha" />
          <TabPane tabKey="b" label="Beta" />
          <TabPane tabKey="c" label="Gamma" />
          <TabPane tabKey="d" label="Delta" />
        </Tabs>
      )
      const observer = MockResizeObserver.instances[0]
      const resize = async (nextWidth: number) => {
        outerWidth = nextWidth
        await act(async () => {
          observer.trigger(nextWidth, 32, [screen.getByRole('tablist')])
        })
        await act(async () => {
          observer.trigger(nextWidth, 32, [screen.getByRole('tablist')])
        })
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
      render(
        <Tabs>
          <TabPane tabKey="1" label="Tab 1">
            Content 1
          </TabPane>
          <TabPane tabKey="2" label="Tab 2">
            Content 2
          </TabPane>
        </Tabs>
      )

      expect(screen.getByText('Tab 1')).toBeInTheDocument()
      expect(screen.getByText('Tab 2')).toBeInTheDocument()
      expect(screen.getByText('Content 1')).toBeInTheDocument()
    })

    it('should render with line type by default', () => {
      const { container } = render(
        <Tabs>
          <TabPane tabKey="1" label="Tab 1">
            Content 1
          </TabPane>
        </Tabs>
      )

      const tabNav = container.querySelector('[role="tablist"]')
      expect(tabNav).toBeInTheDocument()
    })

    it('should render with card type', () => {
      render(
        <Tabs type="card">
          <TabPane tabKey="1" label="Tab 1">
            Content 1
          </TabPane>
        </Tabs>
      )

      const tab = screen.getByRole('tab', { name: 'Tab 1' })
      expect(tab).toHaveClass('border', 'rounded-t')
    })

    it('localizes editable tab add and close aria labels from ConfigProvider', () => {
      render(
        <ConfigProvider locale={zhCN}>
          <Tabs type="editable-card" closable>
            <TabPane tabKey="1" label="概览">
              Content 1
            </TabPane>
          </Tabs>
        </ConfigProvider>
      )

      expect(screen.getByRole('button', { name: '新增标签页' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: '关闭概览' })).toBeInTheDocument()
    })

    it('handles icons, ignored non-pane children, and lazy destroyed panes', async () => {
      render(
        <Tabs type="editable-card" closable lazy destroyInactiveTabPane defaultActiveKey="1">
          ignored child
          <TabPane tabKey="1" label="Tab 1" icon={<span data-testid="tab-icon">I</span>}>
            Content 1
          </TabPane>
          <TabPane tabKey="2" label="Tab 2" closable={false}>
            Content 2
          </TabPane>
          <TabPane tabKey="3" label="Tab 3" disabled>
            Content 3
          </TabPane>
        </Tabs>
      )

      expect(screen.getByTestId('tab-icon')).toBeInTheDocument()
      expect(screen.queryByText('ignored child')).not.toBeInTheDocument()
      expect(screen.getByText('Content 1')).toBeInTheDocument()
      expect(screen.queryByText('Content 2')).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Close Tab 2' })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Close Tab 3' })).not.toBeInTheDocument()

      await fireEvent.click(screen.getByRole('tab', { name: 'Tab 2' }))

      expect(screen.queryByText('Content 1')).not.toBeInTheDocument()
      expect(screen.getByText('Content 2')).toBeInTheDocument()
    })
  })

  describe('Props', () => {
    it('should respect activeKey prop', () => {
      render(
        <Tabs activeKey="2">
          <TabPane tabKey="1" label="Tab 1">
            Content 1
          </TabPane>
          <TabPane tabKey="2" label="Tab 2">
            Content 2
          </TabPane>
        </Tabs>
      )

      const tab1 = screen.getByRole('tab', { name: 'Tab 1' })
      const tab2 = screen.getByRole('tab', { name: 'Tab 2' })

      expect(tab1).toHaveAttribute('aria-selected', 'false')
      expect(tab2).toHaveAttribute('aria-selected', 'true')
      expect(screen.getByText('Content 2')).toBeVisible()
    })

    it('keeps a line indicator in the tablist without making it a control', () => {
      const { container } = render(
        <Tabs activeKey="3">
          <TabPane tabKey="1" label="Tab 1">
            Content 1
          </TabPane>
          <TabPane tabKey="2" label="Tab 2">
            Content 2
          </TabPane>
          <TabPane tabKey="3" label="Tab 3">
            Content 3
          </TabPane>
        </Tabs>
      )
      const tablist = screen.getByRole('tablist')
      const indicator = container.querySelector('[data-tiger-tabs-indicator]')
      expect(indicator).toHaveAttribute('aria-hidden', 'true')
      expect(tablist.contains(indicator)).toBe(true)
      expect(screen.getByRole('tab', { name: 'Tab 3', exact: true })).toHaveAttribute(
        'aria-selected',
        'true'
      )
    })

    it('does not treat number and string tab keys as the same tab', () => {
      render(
        <Tabs activeKey="1">
          <TabPane tabKey={1} label="Numeric">
            One
          </TabPane>
          <TabPane tabKey="1" label="Text">
            Two
          </TabPane>
        </Tabs>
      )
      expect(screen.getByRole('tab', { name: 'Numeric', exact: true })).toHaveAttribute(
        'aria-selected',
        'false'
      )
      expect(screen.getByRole('tab', { name: 'Text', exact: true })).toHaveAttribute(
        'aria-selected',
        'true'
      )
    })

    it('keeps same-text number and string keys distinct in overflow', async () => {
      const width = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(150)
      const rect = vi
        .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
        .mockImplementation(function (this: HTMLElement) {
          const inlineSize = this.getAttribute('data-tiger-tab-key') === 's:1' ? 144 : 100
          return DOMRect.fromRect({ width: inlineSize, height: 32 })
        })
      const panes = [
        <TabPane key="number" tabKey={1} label="Number" />,
        <TabPane key="string" tabKey="1" label="String" />,
        <TabPane key="third" tabKey="third: panel" label="Third" />
      ]
      const onChange = vi.fn()

      try {
        const { rerender } = render(
          <Tabs activeKey={1} onChange={onChange}>
            {panes}
          </Tabs>
        )
        await screen.findByRole('button', { name: 'More' })
        expect(screen.getByText('Number').closest('[role="tab"]')).toBeVisible()
        expect(screen.getByText('String').closest('[role="tab"]')).not.toBeVisible()
        fireEvent.click(screen.getByRole('button', { name: 'More' }))
        expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
          'String',
          'Third'
        ])
        fireEvent.click(screen.getByRole('menuitem', { name: 'String' }))
        expect(onChange).toHaveBeenLastCalledWith('1')

        rerender(
          <Tabs activeKey="1" onChange={onChange}>
            {panes}
          </Tabs>
        )
        await waitFor(() =>
          expect(screen.getByText('String').closest('[role="tab"]')).toBeVisible()
        )
        expect(screen.getByText('Number').closest('[role="tab"]')).not.toBeVisible()
        fireEvent.click(screen.getByRole('button', { name: 'More' }))
        expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
          'Number',
          'Third'
        ])
        fireEvent.click(screen.getByRole('menuitem', { name: 'Number' }))
        expect(onChange).toHaveBeenLastCalledWith(1)
      } finally {
        rect.mockRestore()
        width.mockRestore()
      }
    })

    it('defaults to the first enabled tab when the first pane is disabled', () => {
      render(
        <Tabs>
          <TabPane tabKey="1" label="Off" disabled>
            Hidden
          </TabPane>
          <TabPane tabKey="2" label="On">
            Visible
          </TabPane>
        </Tabs>
      )
      expect(screen.getByRole('tab', { name: 'On', exact: true })).toHaveAttribute(
        'aria-selected',
        'true'
      )
      expect(screen.getByRole('tab', { name: 'On', exact: true })).toHaveAttribute('tabindex', '0')
      expect(screen.getByRole('tab', { name: 'Off', exact: true })).toHaveAttribute(
        'tabindex',
        '-1'
      )
    })

    it('should respect defaultActiveKey prop in uncontrolled mode', () => {
      render(
        <Tabs defaultActiveKey="2">
          <TabPane tabKey="1" label="Tab 1">
            Content 1
          </TabPane>
          <TabPane tabKey="2" label="Tab 2">
            Content 2
          </TabPane>
        </Tabs>
      )

      const tab2 = screen.getByRole('tab', { name: 'Tab 2' })
      expect(tab2).toHaveAttribute('aria-selected', 'true')
      expect(screen.getByText('Content 2')).toBeVisible()
    })

    it('should render centered tabs', () => {
      const { container } = render(
        <Tabs centered>
          <TabPane tabKey="1" label="Tab 1">
            Content 1
          </TabPane>
        </Tabs>
      )

      expect(screen.getByRole('tablist')).toHaveClass('justify-center')
    })
  })

  describe('Events', () => {
    it('switches to the next enabled tab on left swipe', () => {
      const onChange = vi.fn()
      render(
        <Tabs defaultActiveKey="1" swipeable onChange={onChange}>
          <TabPane tabKey="1" label="Tab 1">
            Content 1
          </TabPane>
          <TabPane tabKey="2" label="Tab 2" disabled>
            Content 2
          </TabPane>
          <TabPane tabKey="3" label="Tab 3">
            Content 3
          </TabPane>
        </Tabs>
      )

      const content = screen.getByText('Content 1').parentElement as HTMLElement
      fireEvent.touchStart(content, { touches: [{ clientX: 120, clientY: 20 }], timeStamp: 0 })
      fireEvent.touchEnd(content, {
        changedTouches: [{ clientX: 40, clientY: 24 }],
        timeStamp: 100
      })

      expect(onChange).toHaveBeenCalledWith('3')
      expect(screen.getByRole('tab', { name: 'Tab 3' })).toHaveAttribute('aria-selected', 'true')
    })

    it('should call onChange when tab is clicked', async () => {
      const onChange = vi.fn()

      render(
        <Tabs onChange={onChange}>
          <TabPane tabKey="1" label="Tab 1">
            Content 1
          </TabPane>
          <TabPane tabKey="2" label="Tab 2">
            Content 2
          </TabPane>
        </Tabs>
      )

      const tab2 = screen.getByText('Tab 2')
      await fireEvent.click(tab2)

      expect(onChange).toHaveBeenCalledWith('2')
    })

    it('should call onTabClick when tab is clicked', async () => {
      const onTabClick = vi.fn()

      render(
        <Tabs onTabClick={onTabClick}>
          <TabPane tabKey="1" label="Tab 1">
            Content 1
          </TabPane>
          <TabPane tabKey="2" label="Tab 2">
            Content 2
          </TabPane>
        </Tabs>
      )

      const tab2 = screen.getByText('Tab 2')
      await fireEvent.click(tab2)

      expect(onTabClick).toHaveBeenCalledWith('2')
    })

    it('should call onEdit when close button is clicked', async () => {
      const onEdit = vi.fn()

      render(
        <Tabs type="editable-card" closable onEdit={onEdit}>
          <TabPane tabKey="1" label="Tab 1">
            Content 1
          </TabPane>
          <TabPane tabKey="2" label="Tab 2">
            Content 2
          </TabPane>
        </Tabs>
      )

      const closeButton = screen.getByRole('button', { name: 'Close Tab 1' })
      await fireEvent.click(closeButton)

      expect(onEdit).toHaveBeenCalledWith({
        targetKey: '1',
        action: 'remove'
      })
    })

    it('renders the close control as a named button outside the tablist, including during SSR', () => {
      const tabs = (
        <Tabs type="editable-card" closable>
          <TabPane tabKey="1" label="Tab 1">
            Content 1
          </TabPane>
        </Tabs>
      )
      render(tabs)

      const closeButton = screen.getByRole('button', { name: 'Close Tab 1' })
      const tab = screen.getByRole('tab', { name: 'Tab 1', exact: true })
      const tablist = screen.getByRole('tablist')
      expect(closeButton.tagName).toBe('BUTTON')
      expect(closeButton).toHaveAttribute('tabindex', '-1')
      expect(tab.contains(closeButton)).toBe(false)
      expect(closeButton.closest('[role="tablist"]')).toBeNull()
      expect(closeButton.parentElement).toBe(tablist.parentElement)
      closeButton.focus()
      expect(closeButton).toHaveFocus()

      const ssr = document.createElement('div')
      ssr.innerHTML = renderToString(tabs)
      const ssrTab = ssr.querySelector('[role="tab"]')
      const ssrClose = ssr.querySelector('button[aria-label="Close Tab 1"]')
      expect(ssrTab?.contains(ssrClose ?? null)).toBe(false)
      expect(ssrClose?.closest('[role="tablist"]')).toBeNull()
      expect(ssrClose).toHaveAttribute('tabindex', '-1')
    })

    it('does not activate the tab when its close control is clicked (C06-3)', async () => {
      const onChange = vi.fn()

      render(
        <Tabs type="editable-card" closable defaultActiveKey="1" onChange={onChange}>
          <TabPane tabKey="1" label="Tab 1">
            Content 1
          </TabPane>
          <TabPane tabKey="2" label="Tab 2">
            Content 2
          </TabPane>
        </Tabs>
      )

      const closeTab2 = screen.getByRole('button', { name: 'Close Tab 2' })
      await fireEvent.click(closeTab2)

      // Closing tab 2 must not select it.
      expect(onChange).not.toHaveBeenCalledWith('2')
    })

    it('should call onEdit when Delete/Backspace is pressed on a closable tab', async () => {
      const onEdit = vi.fn()

      render(
        <Tabs type="editable-card" closable onEdit={onEdit} defaultActiveKey="1">
          <TabPane tabKey="1" label="Tab 1">
            Content 1
          </TabPane>
          <TabPane tabKey="2" label="Tab 2">
            Content 2
          </TabPane>
        </Tabs>
      )

      const tab1 = screen.getByRole('tab', { name: 'Tab 1' })
      tab1.focus()

      await fireEvent.keyDown(tab1, { key: 'Delete' })
      expect(onEdit).toHaveBeenCalledWith({ targetKey: '1', action: 'remove' })

      await fireEvent.keyDown(tab1, { key: 'Backspace' })
      expect(onEdit).toHaveBeenCalledWith({ targetKey: '1', action: 'remove' })
    })

    it('navigates vertical tabs and parses numeric tab keys from keyboard focus', async () => {
      const onChange = vi.fn()
      render(
        <Tabs tabPosition="left" defaultActiveKey="1" onChange={onChange}>
          <TabPane tabKey="1" label="Tab 1">
            Content 1
          </TabPane>
          <TabPane tabKey={2} label="Tab 2">
            Content 2
          </TabPane>
          <TabPane tabKey="3" label="Tab 3" disabled>
            Content 3
          </TabPane>
        </Tabs>
      )

      const tab1 = screen.getByRole('tab', { name: 'Tab 1' })
      const tab2 = screen.getByRole('tab', { name: 'Tab 2' })
      tab1.focus()

      await fireEvent.keyDown(tab1, { key: 'ArrowDown' })
      expect(document.activeElement).toBe(tab2)
      expect(onChange).toHaveBeenCalledWith(2)

      await fireEvent.keyDown(tab2, { key: 'ArrowUp' })
      expect(document.activeElement).toBe(tab1)

      await fireEvent.keyDown(tab1, { key: 'End' })
      expect(document.activeElement).toBe(tab2)

      await fireEvent.keyDown(tab2, { key: 'Home' })
      expect(document.activeElement).toBe(tab1)
    })

    it('should not call onChange when clicking the active tab', async () => {
      const onChange = vi.fn()

      render(
        <Tabs defaultActiveKey="1" onChange={onChange}>
          <TabPane tabKey="1" label="Tab 1">
            Content 1
          </TabPane>
          <TabPane tabKey="2" label="Tab 2">
            Content 2
          </TabPane>
        </Tabs>
      )

      await fireEvent.click(screen.getByRole('tab', { name: 'Tab 1' }))

      expect(onChange).not.toHaveBeenCalled()
    })

    it('should support keyboard navigation and skip disabled tabs', async () => {
      render(
        <Tabs defaultActiveKey="1">
          <TabPane tabKey="1" label="Tab 1">
            Content 1
          </TabPane>
          <TabPane tabKey="2" label="Tab 2" disabled>
            Content 2
          </TabPane>
          <TabPane tabKey="3" label="Tab 3">
            Content 3
          </TabPane>
        </Tabs>
      )

      const tab1 = screen.getByRole('tab', { name: 'Tab 1' })
      const tab3 = screen.getByRole('tab', { name: 'Tab 3' })

      tab1.focus()
      expect(tab1).toHaveFocus()

      await fireEvent.keyDown(tab1, { key: 'ArrowRight' })
      expect(tab3).toHaveFocus()
      expect(screen.getByText('Content 3')).toBeVisible()
    })

    it('moves focus without selecting when activation is manual', async () => {
      render(
        <Tabs activation="manual" defaultActiveKey="1">
          <TabPane tabKey="1" label="Tab 1">
            Content 1
          </TabPane>
          <TabPane tabKey="2" label="Tab 2">
            Content 2
          </TabPane>
        </Tabs>
      )

      const tab1 = screen.getByRole('tab', { name: 'Tab 1' })
      const tab2 = screen.getByRole('tab', { name: 'Tab 2' })

      tab1.focus()
      await fireEvent.keyDown(tab1, { key: 'ArrowRight' })
      expect(tab2).toHaveFocus()
      expect(tab1).toHaveAttribute('aria-selected', 'true')
      expect(screen.getByText('Content 2').closest('[role="tabpanel"]')).toHaveAttribute(
        'aria-hidden',
        'true'
      )

      await fireEvent.keyDown(tab2, { key: 'Enter' })
      expect(tab2).toHaveAttribute('aria-selected', 'true')
      expect(screen.getByText('Content 2')).toBeVisible()
    })

    it('leaves modified navigation keys to the browser', () => {
      const onChange = vi.fn()
      const onTabClick = vi.fn()
      render(
        <Tabs defaultActiveKey="1" onChange={onChange} onTabClick={onTabClick}>
          <TabPane tabKey="1" label="Tab 1">
            Content 1
          </TabPane>
          <TabPane tabKey="2" label="Tab 2">
            Content 2
          </TabPane>
          <TabPane tabKey="3" label="Tab 3">
            Content 3
          </TabPane>
        </Tabs>
      )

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

    it('should link tabs and panels with aria attributes', () => {
      render(
        <Tabs defaultActiveKey="1">
          <TabPane tabKey="1" label="Tab 1">
            Content 1
          </TabPane>
          <TabPane tabKey="2" label="Tab 2">
            Content 2
          </TabPane>
        </Tabs>
      )

      const tab1 = screen.getByRole('tab', { name: 'Tab 1' })
      const panel1 = screen.getByRole('tabpanel', { name: 'Tab 1' })

      expect(tab1.getAttribute('id')).toBeTruthy()
      expect(panel1.getAttribute('id')).toBeTruthy()

      expect(tab1).toHaveAttribute('aria-controls', panel1.getAttribute('id')!)
      expect(panel1).toHaveAttribute('aria-labelledby', tab1.getAttribute('id')!)
    })

    it('should set aria-orientation to horizontal for top position', () => {
      render(
        <Tabs>
          <TabPane tabKey="1" label="Tab 1">
            Content 1
          </TabPane>
        </Tabs>
      )

      expect(screen.getByRole('tablist')).toHaveAttribute('aria-orientation', 'horizontal')
    })

    it('should set aria-orientation to vertical for left/right position', () => {
      render(
        <Tabs tabPosition="left">
          <TabPane tabKey="1" label="Tab 1">
            Content 1
          </TabPane>
        </Tabs>
      )

      expect(screen.getByRole('tablist')).toHaveAttribute('aria-orientation', 'vertical')
    })

    it('keeps a vertical tab list on the block axis and does not fold every tab into More', () => {
      render(
        <Tabs tabPosition="left">
          <TabPane tabKey="a" label="基础信息" disabled>
            A
          </TabPane>
          <TabPane tabKey="b" label="安全设置">
            B
          </TabPane>
          <TabPane tabKey="c" label="通知">
            C
          </TabPane>
        </Tabs>
      )

      const tablist = screen.getByRole('tablist')
      expect(tablist.className).toContain('overflow-y-auto')
      expect(tablist.className).toContain('overflow-x-clip')
      expect(tablist.className.split(/\s+/)).not.toContain('overflow-auto')
      expect(screen.getByRole('tab', { name: '安全设置' })).not.toHaveAttribute('hidden')
      expect(screen.getByRole('tab', { name: '通知' })).not.toHaveAttribute('hidden')
      expect(screen.queryByRole('button', { name: 'More' })).not.toBeInTheDocument()
    })

    it('clips the cross axis of a horizontal editable tab list', () => {
      const { container } = render(
        <Tabs type="editable-card" closable>
          <TabPane tabKey="1" label="标签 1">
            A
          </TabPane>
          <TabPane tabKey="2" label="标签 2">
            B
          </TabPane>
        </Tabs>
      )

      const tablist = container.querySelector('[role="tablist"]')
      expect(tablist?.className).toContain('overflow-x-auto')
      expect(tablist?.className).toContain('overflow-y-clip')
      expect(tablist?.className.split(/\s+/)).not.toContain('overflow-auto')
    })
  })

  describe('TabPane', () => {
    it('should render tab pane with content', () => {
      render(
        <Tabs>
          <TabPane tabKey="1" label="Tab 1">
            Test Content
          </TabPane>
        </Tabs>
      )

      expect(screen.getByText('Test Content')).toBeInTheDocument()
    })

    it('should render disabled tab pane', () => {
      render(
        <Tabs>
          <TabPane tabKey="1" label="Tab 1" disabled>
            Content 1
          </TabPane>
        </Tabs>
      )

      const tab = screen.getByRole('tab', { name: 'Tab 1' })
      expect(tab).toHaveAttribute('aria-disabled', 'true')
    })

    it('should not switch to disabled tab when clicked', async () => {
      const onChange = vi.fn()

      render(
        <Tabs activeKey="1" onChange={onChange}>
          <TabPane tabKey="1" label="Tab 1">
            Content 1
          </TabPane>
          <TabPane tabKey="2" label="Tab 2" disabled>
            Content 2
          </TabPane>
        </Tabs>
      )

      const tab2 = screen.getByRole('tab', { name: 'Tab 2' })
      await fireEvent.click(tab2)

      expect(onChange).not.toHaveBeenCalled()
    })

    it('should show close button when closable is true', () => {
      render(
        <Tabs type="editable-card" closable>
          <TabPane tabKey="1" label="Tab 1">
            Content 1
          </TabPane>
        </Tabs>
      )

      const tab = screen.getByRole('tab', { name: 'Tab 1' })
      const closeButton = tab.querySelector('svg')
      expect(closeButton).toBeInTheDocument()
    })

    it('should destroy inactive pane when destroyInactiveTabPane is true', () => {
      const { rerender } = render(
        <Tabs activeKey="1" destroyInactiveTabPane>
          <TabPane tabKey="1" label="Tab 1">
            Content 1
          </TabPane>
          <TabPane tabKey="2" label="Tab 2">
            Content 2
          </TabPane>
        </Tabs>
      )

      // Content 2 should not be in the document
      expect(screen.queryByText('Content 2')).not.toBeInTheDocument()

      // Switch to tab 2
      rerender(
        <Tabs activeKey="2" destroyInactiveTabPane>
          <TabPane tabKey="1" label="Tab 1">
            Content 1
          </TabPane>
          <TabPane tabKey="2" label="Tab 2">
            Content 2
          </TabPane>
        </Tabs>
      )

      // Now Content 2 should be visible and Content 1 destroyed
      expect(screen.getByText('Content 2')).toBeInTheDocument()
      expect(screen.queryByText('Content 1')).not.toBeInTheDocument()
    })

    it('should render tab with icon', () => {
      const icon = <span data-testid="test-icon">Icon</span>

      render(
        <Tabs>
          <TabPane tabKey="1" label="Tab 1" icon={icon}>
            Content 1
          </TabPane>
        </Tabs>
      )

      expect(screen.getByTestId('test-icon')).toBeInTheDocument()
    })

    it('should override closable prop per tab', () => {
      render(
        <Tabs type="editable-card" closable>
          <TabPane tabKey="1" label="Tab 1" closable={false}>
            Content 1
          </TabPane>
          <TabPane tabKey="2" label="Tab 2">
            Content 2
          </TabPane>
        </Tabs>
      )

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
      const { container } = render(
        <Tabs>
          <TabPane tabKey="1" label="Tab 1">
            Content 1
          </TabPane>
          <TabPane tabKey="2" label="Tab 2">
            Content 2
          </TabPane>
        </Tabs>
      )

      const tablist = container.querySelector('[role="tablist"]')
      expect(tablist).toBeInTheDocument()

      const tabs = screen.getAllByRole('tab')
      expect(tabs).toHaveLength(2)

      const tabpanels = screen.getAllByRole('tabpanel', { hidden: true })
      expect(tabpanels).toHaveLength(2)
    })

    it('puts one named close button outside a closable tab without a duplicate control', () => {
      render(
        <Tabs type="editable-card" closable activeKey="1">
          <TabPane tabKey="1" label="Tab 1">
            Content 1
          </TabPane>
        </Tabs>
      )
      const tab = screen.getByRole('tab', { name: 'Tab 1' })
      const close = screen.getByRole('button', { name: 'Close Tab 1' })
      expect(tab.contains(close)).toBe(false)
      expect(close).toHaveClass('sr-only')
      expect(document.querySelectorAll('.sr-only')).toHaveLength(1)
    })

    it('should have proper aria-selected attributes', () => {
      render(
        <Tabs activeKey="1">
          <TabPane tabKey="1" label="Tab 1">
            Content 1
          </TabPane>
          <TabPane tabKey="2" label="Tab 2">
            Content 2
          </TabPane>
        </Tabs>
      )

      const tab1 = screen.getByRole('tab', { name: 'Tab 1' })
      const tab2 = screen.getByRole('tab', { name: 'Tab 2' })

      expect(tab1).toHaveAttribute('aria-selected', 'true')
      expect(tab2).toHaveAttribute('aria-selected', 'false')
    })

    it('does not mount an unvisited tab panel', () => {
      render(
        <Tabs activeKey="1" lazy>
          <TabPane tabKey="1" label="Tab 1">
            Content 1
          </TabPane>
          <TabPane tabKey="2" label="Tab 2">
            Content 2
          </TabPane>
        </Tabs>
      )

      const panels = screen.getAllByRole('tabpanel')
      expect(panels).toHaveLength(1)
      expect(panels[0]).not.toHaveAttribute('aria-hidden', 'true')
      expect(screen.queryByText('Content 2')).not.toBeInTheDocument()
    })

    it('mounts unvisited panels when lazy is omitted', () => {
      render(
        <Tabs activeKey="1">
          <TabPane tabKey="1" label="Tab 1">
            Content 1
          </TabPane>
          <TabPane tabKey="2" label="Tab 2">
            Content 2
          </TabPane>
        </Tabs>
      )

      const panels = screen.getAllByRole('tabpanel', { hidden: true })
      expect(panels).toHaveLength(2)
      expect(screen.getByText('Content 2', { hidden: true })).toBeInTheDocument()
    })

    it('should have proper aria-disabled attributes', () => {
      render(
        <Tabs>
          <TabPane tabKey="1" label="Tab 1">
            Content 1
          </TabPane>
          <TabPane tabKey="2" label="Tab 2" disabled>
            Content 2
          </TabPane>
        </Tabs>
      )

      const tab1 = screen.getByRole('tab', { name: 'Tab 1' })
      const tab2 = screen.getByRole('tab', { name: 'Tab 2' })

      expect(tab1).not.toHaveAttribute('aria-disabled')
      expect(tab2).toHaveAttribute('aria-disabled', 'true')
    })

    it('keeps the add button outside the tablist and names tabs without the close suffix', async () => {
      const { container } = render(
        <ConfigProvider locale={zhCN}>
          <Tabs type="editable-card" closable>
            <TabPane tabKey="1" label="概览">
              Content 1
            </TabPane>
            <TabPane tabKey="2" label="详情" disabled>
              Content 2
            </TabPane>
          </Tabs>
        </ConfigProvider>
      )

      const tablist = screen.getByRole('tablist')
      expect(screen.getByRole('tab', { name: '概览', exact: true })).toBeInTheDocument()
      const close = screen.getByRole('button', { name: '关闭概览' })
      expect(close).toHaveAttribute('tabindex', '-1')
      close.focus()
      expect(close).toHaveFocus()
      expect(screen.queryByRole('button', { name: '关闭详情' })).not.toBeInTheDocument()
      const add = screen.getByRole('button', { name: '新增标签页' })
      expect(add.closest('[role="tablist"]')).toBeNull()
      expect(tablist.contains(add)).toBe(false)
      await expectNoA11yViolations(container)
    })

    it('localizes the tablist from an official zhTW locale object', () => {
      render(
        <ConfigProvider locale={zhTW}>
          <Tabs type="editable-card" closable>
            <TabPane tabKey="1" label="概覽">
              Content
            </TabPane>
          </Tabs>
        </ConfigProvider>
      )
      expect(screen.getByRole('tablist', { name: '標籤頁' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: '新增分頁' })).toBeInTheDocument()
    })
  })

  describe('Controlled vs Uncontrolled', () => {
    it('should work in controlled mode', async () => {
      const onChange = vi.fn()
      const { rerender } = render(
        <Tabs activeKey="1" onChange={onChange}>
          <TabPane tabKey="1" label="Tab 1">
            Content 1
          </TabPane>
          <TabPane tabKey="2" label="Tab 2">
            Content 2
          </TabPane>
        </Tabs>
      )

      const tab2 = screen.getByText('Tab 2')
      await fireEvent.click(tab2)

      expect(onChange).toHaveBeenCalledWith('2')

      // Content should still show tab 1 since we didn't update activeKey
      expect(screen.getByText('Content 1')).toBeVisible()

      // Update activeKey prop
      rerender(
        <Tabs activeKey="2" onChange={onChange}>
          <TabPane tabKey="1" label="Tab 1">
            Content 1
          </TabPane>
          <TabPane tabKey="2" label="Tab 2">
            Content 2
          </TabPane>
        </Tabs>
      )

      // Now content 2 should be visible
      expect(screen.getByText('Content 2')).toBeVisible()
    })

    it('should work in uncontrolled mode', async () => {
      render(
        <Tabs defaultActiveKey="1">
          <TabPane tabKey="1" label="Tab 1">
            Content 1
          </TabPane>
          <TabPane tabKey="2" label="Tab 2">
            Content 2
          </TabPane>
        </Tabs>
      )

      expect(screen.getByText('Content 1')).toBeVisible()

      const tab2 = screen.getByText('Tab 2')
      await fireEvent.click(tab2)

      // Content should switch automatically
      expect(screen.getByText('Content 2')).toBeVisible()
    })

    it('should update roving tabIndex after an uncontrolled click (C06-2)', async () => {
      render(
        <Tabs defaultActiveKey="1">
          <TabPane tabKey="1" label="Tab 1">
            Content 1
          </TabPane>
          <TabPane tabKey="2" label="Tab 2">
            Content 2
          </TabPane>
        </Tabs>
      )

      const tab1 = screen.getByRole('tab', { name: 'Tab 1' })
      const tab2 = screen.getByRole('tab', { name: 'Tab 2' })

      expect(tab1).toHaveAttribute('tabindex', '0')
      expect(tab2).toHaveAttribute('tabindex', '-1')

      await fireEvent.click(tab2)

      // The newly active tab becomes the single tab-stop; the old one leaves it.
      expect(tab2).toHaveAttribute('tabindex', '0')
      expect(tab1).toHaveAttribute('tabindex', '-1')
    })
  })

  describe('Pills variant', () => {
    it('should render pills type with pill styling and highlight the active tab', () => {
      render(
        <Tabs type="pills" defaultActiveKey="1">
          <TabPane tabKey="1" label="Active">
            Content 1
          </TabPane>
          <TabPane tabKey="2" label="Inactive">
            Content 2
          </TabPane>
        </Tabs>
      )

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
    it('does not render inactive tab pane content when lazy is true', () => {
      render(
        <Tabs defaultActiveKey="1" lazy>
          <TabPane tabKey="1" label="Tab 1">
            Content 1
          </TabPane>
          <TabPane tabKey="2" label="Tab 2">
            Content 2
          </TabPane>
        </Tabs>
      )

      expect(screen.getByText('Content 1')).toBeTruthy()
      expect(screen.queryByText('Content 2')).toBeFalsy()
    })

    it('renders tab pane content after activation and keeps it mounted', async () => {
      render(
        <Tabs defaultActiveKey="1" lazy>
          <TabPane tabKey="1" label="Tab 1">
            Content 1
          </TabPane>
          <TabPane tabKey="2" label="Tab 2">
            Content 2
          </TabPane>
        </Tabs>
      )

      expect(screen.queryByText('Content 2')).toBeFalsy()

      await fireEvent.click(screen.getByRole('tab', { name: 'Tab 2' }))

      expect(screen.getByText('Content 2')).toBeTruthy()

      await fireEvent.click(screen.getByRole('tab', { name: 'Tab 1' }))

      // Tab 2 content still mounted
      expect(screen.getByText('Content 2')).toBeTruthy()
    })
  })

  it('keeps numeric 1 and string "1" distinct and focuses the next tab', async () => {
    const errors: string[] = []
    const spy = vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
      errors.push(args.map((arg) => String(arg)).join(' '))
    })
    try {
      render(
        <Tabs type="editable-card" closable defaultActiveKey={1}>
          <TabPane tabKey={1} label="Number">
            Number body
          </TabPane>
          <TabPane tabKey="1" label="String">
            String body
          </TabPane>
        </Tabs>
      )

      expect(errors).toEqual([])
      const numberTab = screen.getByRole('tab', { name: 'Number' })
      const stringTab = screen.getByRole('tab', { name: 'String' })
      expect(numberTab.id).not.toBe(stringTab.id)
      expect(numberTab.getAttribute('aria-controls')).not.toBe(
        stringTab.getAttribute('aria-controls')
      )

      numberTab.focus()
      await fireEvent.keyDown(numberTab, { key: 'Delete' })
      expect(stringTab).toHaveFocus()
    } finally {
      spy.mockRestore()
    }
  })
})
