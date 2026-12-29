/**
 * @vitest-environment happy-dom
 */

import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { AppShell } from '@expcat/tigercat-react/AppShell'
import { DataTableWithToolbar } from '@expcat/tigercat-react/DataTableWithToolbar'
import { WorkflowDetailShell } from '@expcat/tigercat-react/WorkflowDetailShell'
import { expectNoA11yViolations } from '../utils/a11y-helpers'

describe('W10 composites', () => {
  it('renders one page shell around the existing main', () => {
    const { container } = render(
      <AppShell
        title="Home"
        tabs={[{ key: 'home', title: 'Home' }]}
        breadcrumb={[{ title: 'Home' }]}>
        Page
      </AppShell>
    )
    expect(container.querySelector('[data-tiger-app-shell]')).toBeTruthy()
    expect(container.querySelectorAll('main')).toHaveLength(1)
    expect(container.querySelector('a.tiger-skip-link')?.getAttribute('href')).toBe('#tiger-main')
  })

  it('shows a collapsed query summary', () => {
    const { container } = render(
      <DataTableWithToolbar
        columns={[{ key: 'name', title: 'Name' }]}
        dataSource={[{ key: '1', name: 'Ada' }]}
        query={{
          defaultCollapsed: true,
          fields: [{ key: 'name', label: 'Name', defaultValue: 'Ada' }]
        }}
      />
    )
    expect(container.querySelector('[data-tiger-query-summary]')?.textContent).toContain(
      'Name: Ada'
    )
  })

  it('uses the locale title on the detail shell', () => {
    const { container } = render(<WorkflowDetailShell />)
    expect(container.querySelector('h1')?.textContent).toBe('Approval')
  })

  it('puts the page body in the selected tab panel', () => {
    const { container } = render(
      <AppShell
        tabs={[
          { key: 'home', title: 'Home' },
          { key: 'list', title: 'List' }
        ]}>
        PAGE-BODY
      </AppShell>
    )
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
    const filled = render(
      <AppShell
        breadcrumb={[{ title: 'HomeCrumb' }]}
        tabs={[{ key: 'home', title: 'Home' }]}
        breadcrumbExtra="CRUMB-EXTRA"
        tabsExtra="TABS-EXTRA"
      />
    )
    expect(filled.container.textContent).toContain('HomeCrumb')
    expect(filled.container.textContent).toContain('CRUMB-EXTRA')
    expect(filled.container.textContent).toContain('TABS-EXTRA')
    filled.unmount()

    const empty = render(
      <AppShell breadcrumb={[]} tabs={[]} breadcrumbExtra="CRUMB-EXTRA" tabsExtra="TABS-EXTRA" />
    )
    expect(empty.container.textContent).toContain('CRUMB-EXTRA')
    expect(empty.container.textContent).toContain('TABS-EXTRA')
  })

  it('updates sidebar and active tab on click when uncontrolled', async () => {
    const onCollapsedChange = vi.fn()
    const onTabChange = vi.fn()
    const { container } = render(
      <AppShell
        tabs={[
          { key: 'home', title: 'Home' },
          { key: 'list', title: 'List' }
        ]}
        onCollapsedChange={onCollapsedChange}
        onTabChange={onTabChange}>
        PAGE-BODY
      </AppShell>
    )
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

    fireEvent.click(screen.getByRole('button', { name: 'Collapse sidebar' }))
    const expandTrigger = screen.getByRole('button', { name: 'Expand sidebar' })
    expect(onCollapsedChange).toHaveBeenLastCalledWith(true)
    expect(expandTrigger).toHaveAttribute('aria-expanded', 'false')
    expect(container.querySelector('aside')).toHaveStyle({ width: '64px' })

    fireEvent.click(expandTrigger)
    expect(onCollapsedChange).toHaveBeenLastCalledWith(false)
    expect(onCollapsedChange).toHaveBeenCalledTimes(2)
    expect(screen.getByRole('button', { name: 'Collapse sidebar' })).toHaveAttribute(
      'aria-expanded',
      'true'
    )
    expect(container.querySelector('aside')).not.toHaveStyle({ width: '64px' })

    fireEvent.click(listTab)
    expect(onTabChange).toHaveBeenCalledTimes(1)
    expect(onTabChange).toHaveBeenCalledWith('list')
    expect(listTab).toHaveAttribute('aria-selected', 'true')
    expect(homeTab).toHaveAttribute('aria-selected', 'false')
    expect(panelFor(listTab)).toHaveAttribute('aria-hidden', 'false')
    expect(panelFor(listTab)).toHaveTextContent('PAGE-BODY')
    expect(panelFor(homeTab)).toHaveAttribute('aria-hidden', 'true')
    expect(panelFor(homeTab)).not.toHaveTextContent('PAGE-BODY')
    await expectNoA11yViolations(container)
  })

  it('keeps controlled sidebar and active tab unchanged until accepted', () => {
    const onCollapsedChange = vi.fn()
    const onTabChange = vi.fn()
    const tabs = [
      { key: 'home', title: 'Home' },
      { key: 'list', title: 'List' }
    ]
    const { container, rerender } = render(
      <AppShell
        collapsed={false}
        activeTab="home"
        tabs={tabs}
        onCollapsedChange={onCollapsedChange}
        onTabChange={onTabChange}>
        PAGE-BODY
      </AppShell>
    )
    const panelFor = (tab: HTMLElement) =>
      [...container.querySelectorAll<HTMLElement>('[role="tabpanel"]')].find(
        (panel) => panel.getAttribute('aria-labelledby') === tab.id
      )
    const homeTab = screen.getByRole('tab', { name: 'Home' })
    const listTab = screen.getByRole('tab', { name: 'List' })

    fireEvent.click(screen.getByRole('button', { name: 'Collapse sidebar' }))
    fireEvent.click(listTab)
    expect(onCollapsedChange).toHaveBeenCalledTimes(1)
    expect(onCollapsedChange).toHaveBeenCalledWith(true)
    expect(onTabChange).toHaveBeenCalledTimes(1)
    expect(onTabChange).toHaveBeenCalledWith('list')
    expect(screen.getByRole('button', { name: 'Collapse sidebar' })).toHaveAttribute(
      'aria-expanded',
      'true'
    )
    expect(container.querySelector('aside')).not.toHaveStyle({ width: '64px' })
    expect(homeTab).toHaveAttribute('aria-selected', 'true')
    expect(listTab).toHaveAttribute('aria-selected', 'false')
    expect(panelFor(homeTab)).toHaveTextContent('PAGE-BODY')

    rerender(
      <AppShell
        collapsed={undefined}
        activeTab={undefined}
        tabs={tabs}
        onCollapsedChange={onCollapsedChange}
        onTabChange={onTabChange}>
        PAGE-BODY
      </AppShell>
    )
    expect(screen.getByRole('button', { name: 'Collapse sidebar' })).toHaveAttribute(
      'aria-expanded',
      'true'
    )
    expect(homeTab).toHaveAttribute('aria-selected', 'true')

    rerender(
      <AppShell
        collapsed={true}
        activeTab="list"
        tabs={tabs}
        onCollapsedChange={onCollapsedChange}
        onTabChange={onTabChange}>
        PAGE-BODY
      </AppShell>
    )
    expect(screen.getByRole('button', { name: 'Expand sidebar' })).toHaveAttribute(
      'aria-expanded',
      'false'
    )
    expect(listTab).toHaveAttribute('aria-selected', 'true')
    expect(panelFor(listTab)).toHaveTextContent('PAGE-BODY')
  })
})
