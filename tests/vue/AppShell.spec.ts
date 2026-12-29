/**
 * @vitest-environment happy-dom
 */

import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/vue'
import { AppShell } from '@expcat/tigercat-vue/AppShell'
import { DataTableWithToolbar } from '@expcat/tigercat-vue/DataTableWithToolbar'
import { WorkflowDetailShell } from '@expcat/tigercat-vue/WorkflowDetailShell'
import { expectNoA11yViolations } from '../utils/a11y-helpers'

describe('W10 composites', () => {
  it('renders one page shell around the existing main', () => {
    const { container } = render(AppShell, {
      props: {
        title: 'Home',
        tabs: [{ key: 'home', title: 'Home' }],
        breadcrumb: [{ title: 'Home' }]
      },
      slots: { default: () => 'Page' }
    })
    expect(container.querySelector('[data-tiger-app-shell]')).toBeTruthy()
    expect(container.querySelectorAll('main')).toHaveLength(1)
    expect(container.querySelector('a.tiger-skip-link')?.getAttribute('href')).toBe('#tiger-main')
    expect(container.textContent).toContain('Home')
  })

  it('shows a query summary when collapsed and keeps object filters out of the row text', async () => {
    const { container, getByText } = render(DataTableWithToolbar, {
      props: {
        columns: [{ key: 'name', title: 'Name' }],
        dataSource: [{ key: '1', name: 'Ada' }],
        query: {
          defaultCollapsed: true,
          fields: [
            { key: 'name', label: 'Name', defaultValue: 'Ada' },
            { key: 'range', label: 'Range', defaultValue: { start: '2024-01-01' } }
          ]
        }
      }
    })
    expect(container.querySelector('[data-tiger-query-summary]')?.textContent).toContain(
      'Name: Ada'
    )
    expect(container.querySelector('[data-tiger-query-summary]')?.textContent).toContain('Range')
    expect(getByText('Ada')).toBeTruthy()
  })

  it('uses the locale title on the detail shell', () => {
    const { container } = render(WorkflowDetailShell)
    expect(container.querySelector('h1')?.textContent).toBe('Approval')
  })

  it('puts the page body in the selected tab panel', () => {
    const { container } = render(AppShell, {
      props: {
        tabs: [
          { key: 'home', title: 'Home' },
          { key: 'list', title: 'List' }
        ]
      },
      slots: { default: () => 'PAGE-BODY' }
    })
    const selected = [...container.querySelectorAll('[role="tabpanel"]')].find(
      (panel) => panel.getAttribute('aria-hidden') !== 'true'
    )
    expect(selected?.textContent).toContain('PAGE-BODY')
    const textHosts = [...container.querySelectorAll('*')].filter((el) =>
      [...el.childNodes].some(
        (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.includes('PAGE-BODY')
      )
    )
    expect(textHosts.length).toBeGreaterThan(0)
    for (const host of textHosts) {
      expect(host.closest('[role="tabpanel"]')).toBe(selected)
    }
  })

  it('keeps breadcrumbExtra and tabsExtra with or without arrays', () => {
    const filled = render(AppShell, {
      props: {
        breadcrumb: [{ title: 'HomeCrumb' }],
        tabs: [{ key: 'home', title: 'Home' }]
      },
      slots: {
        breadcrumbExtra: () => 'CRUMB-EXTRA',
        tabsExtra: () => 'TABS-EXTRA'
      }
    })
    expect(filled.container.textContent).toContain('HomeCrumb')
    expect(filled.container.textContent).toContain('CRUMB-EXTRA')
    expect(filled.container.textContent).toContain('TABS-EXTRA')
    filled.unmount()

    const empty = render(AppShell, {
      props: { breadcrumb: [], tabs: [] },
      slots: {
        breadcrumbExtra: () => 'CRUMB-EXTRA',
        tabsExtra: () => 'TABS-EXTRA'
      }
    })
    expect(empty.container.textContent).toContain('CRUMB-EXTRA')
    expect(empty.container.textContent).toContain('TABS-EXTRA')
  })

  it('updates sidebar and active tab on click when uncontrolled', async () => {
    const { container, emitted } = render(AppShell, {
      props: {
        tabs: [
          { key: 'home', title: 'Home' },
          { key: 'list', title: 'List' }
        ]
      },
      slots: { default: () => 'PAGE-BODY' }
    })
    const panelFor = (tab: HTMLElement) =>
      [...container.querySelectorAll<HTMLElement>('[role="tabpanel"]')].find(
        (panel) => panel.getAttribute('aria-labelledby') === tab.id
      )
    const homeTab = screen.getByRole('tab', { name: 'Home' })
    const listTab = screen.getByRole('tab', { name: 'List' })
    expect(screen.getByRole('button', { name: 'Collapse sidebar' })).toHaveAttribute(
      'aria-expanded',
      'true'
    )
    expect(homeTab).toHaveAttribute('aria-selected', 'true')

    await fireEvent.click(screen.getByRole('button', { name: 'Collapse sidebar' }))
    const expandTrigger = screen.getByRole('button', { name: 'Expand sidebar' })
    expect(emitted()['collapsed-change']).toEqual([[true]])
    expect(expandTrigger).toHaveAttribute('aria-expanded', 'false')
    expect(container.querySelector('aside')).toHaveStyle({ width: '64px' })

    await fireEvent.click(expandTrigger)
    expect(emitted()['collapsed-change']).toEqual([[true], [false]])
    expect(screen.getByRole('button', { name: 'Collapse sidebar' })).toHaveAttribute(
      'aria-expanded',
      'true'
    )
    expect(container.querySelector('aside')).not.toHaveStyle({ width: '64px' })

    await fireEvent.click(listTab)
    expect(emitted()['tab-change']).toEqual([['list']])
    expect(listTab).toHaveAttribute('aria-selected', 'true')
    expect(homeTab).toHaveAttribute('aria-selected', 'false')
    expect(panelFor(listTab)).toHaveAttribute('aria-hidden', 'false')
    expect(panelFor(listTab)).toHaveTextContent('PAGE-BODY')
    expect(panelFor(homeTab)).toHaveAttribute('aria-hidden', 'true')
    expect(panelFor(homeTab)).not.toHaveTextContent('PAGE-BODY')
    await expectNoA11yViolations(container)
  })

  it('keeps controlled sidebar and active tab unchanged until accepted', async () => {
    const tabs = [
      { key: 'home', title: 'Home' },
      { key: 'list', title: 'List' }
    ]
    const { container, emitted, rerender } = render(AppShell, {
      props: {
        collapsed: false,
        activeTab: 'home',
        tabs
      },
      slots: { default: () => 'PAGE-BODY' }
    })
    const panelFor = (tab: HTMLElement) =>
      [...container.querySelectorAll<HTMLElement>('[role="tabpanel"]')].find(
        (panel) => panel.getAttribute('aria-labelledby') === tab.id
      )
    const homeTab = screen.getByRole('tab', { name: 'Home' })
    const listTab = screen.getByRole('tab', { name: 'List' })

    await fireEvent.click(screen.getByRole('button', { name: 'Collapse sidebar' }))
    await fireEvent.click(listTab)
    expect(emitted()['collapsed-change']).toEqual([[true]])
    expect(emitted()['tab-change']).toEqual([['list']])
    expect(screen.getByRole('button', { name: 'Collapse sidebar' })).toHaveAttribute(
      'aria-expanded',
      'true'
    )
    expect(container.querySelector('aside')).not.toHaveStyle({ width: '64px' })
    expect(homeTab).toHaveAttribute('aria-selected', 'true')
    expect(listTab).toHaveAttribute('aria-selected', 'false')
    expect(panelFor(homeTab)).toHaveTextContent('PAGE-BODY')

    await rerender({ collapsed: undefined, activeTab: undefined })
    expect(screen.getByRole('button', { name: 'Collapse sidebar' })).toHaveAttribute(
      'aria-expanded',
      'true'
    )
    expect(homeTab).toHaveAttribute('aria-selected', 'true')

    await rerender({ collapsed: true, activeTab: 'list' })
    expect(screen.getByRole('button', { name: 'Expand sidebar' })).toHaveAttribute(
      'aria-expanded',
      'false'
    )
    expect(listTab).toHaveAttribute('aria-selected', 'true')
    expect(panelFor(listTab)).toHaveTextContent('PAGE-BODY')
  })
})
