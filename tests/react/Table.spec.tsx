/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi } from 'vitest'
import { act, render, screen, fireEvent } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { Table } from '@expcat/tigercat-react/Table'
import { Dropdown, DropdownMenu, DropdownItem } from '@expcat/tigercat-react/Dropdown'
import type { TableColumn } from '@expcat/tigercat-core'

const tableEntrySpy = vi.hoisted(() => ({ count: 0 }))
vi.mock('@expcat/tigercat-core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@expcat/tigercat-core')>()
  return {
    ...actual,
    getTableColumnRenderEntries: (
      ...args: Parameters<typeof actual.getTableColumnRenderEntries>
    ) => {
      tableEntrySpy.count += 1
      return actual.getTableColumnRenderEntries(...args)
    }
  }
})
import { expectNoA11yViolationsIsolated } from '../utils/react'
import { MockResizeObserver } from '../utils/mock-observers'

const columns: TableColumn[] = [
  { key: 'name', title: 'Name' },
  { key: 'age', title: 'Age' },
  { key: 'email', title: 'Email' }
]

const dataSource = [
  { id: 1, name: 'John Doe', age: 28, email: 'john@example.com' },
  { id: 2, name: 'Jane Smith', age: 32, email: 'jane@example.com' },
  { id: 3, name: 'Bob Johnson', age: 45, email: 'bob@example.com' }
]

const tableHeaderBgClass = 'bg-[var(--tiger-table-header-bg,var(--tiger-surface-muted))]'
const tableStripeBgClass = 'bg-[var(--tiger-table-stripe-bg)]/50'
const tableFixedStripeBgClass =
  'bg-[color-mix(in_srgb,var(--tiger-table-stripe-bg,var(--tiger-surface-muted))_50%,var(--tiger-table-bg,var(--tiger-surface)))]'

function stubCardViewport(isCard: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: isCard && query.includes('max-width'),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
    onchange: null
  })) as typeof window.matchMedia
}

describe('Table', () => {
  describe('Rendering', () => {
    it('should render column headers', () => {
      const { getByText } = render(<Table columns={columns} dataSource={dataSource} />)

      expect(getByText('Name')).toBeInTheDocument()
      expect(getByText('Age')).toBeInTheDocument()
      expect(getByText('Email')).toBeInTheDocument()
    })

    it('should render data rows', () => {
      const { getByText } = render(<Table columns={columns} dataSource={dataSource} />)

      expect(getByText('John Doe')).toBeInTheDocument()
      expect(getByText('Jane Smith')).toBeInTheDocument()
      expect(getByText('Bob Johnson')).toBeInTheDocument()
    })

    it('should render empty state when no data', () => {
      const { getByText } = render(<Table columns={columns} dataSource={[]} />)

      expect(getByText('No data')).toBeInTheDocument()
    })

    it('should render custom empty text', () => {
      const { getByText } = render(
        <Table columns={columns} dataSource={[]} emptyText="No records found" />
      )

      expect(getByText('No records found')).toBeInTheDocument()
    })

    it('should apply custom className', () => {
      const { container } = render(
        <Table columns={columns} dataSource={dataSource} className="custom-table" />
      )

      expect(container.querySelector('.custom-table')).toBeInTheDocument()
    })

    it('observes geometry only for fixed, lockable, or virtual tables', () => {
      MockResizeObserver.reset()
      vi.stubGlobal('ResizeObserver', MockResizeObserver)

      const { rerender } = render(
        <Table columns={columns} dataSource={dataSource} pagination={false} />
      )
      expect(MockResizeObserver.instances).toHaveLength(0)

      rerender(
        <Table columns={columns} dataSource={dataSource} columnLockable pagination={false} />
      )
      expect(MockResizeObserver.instances).toHaveLength(2)

      vi.unstubAllGlobals()
    })

    it('renders mobile card markup when responsiveMode is card', () => {
      stubCardViewport(true)
      const { container, getAllByText } = render(
        <Table
          columns={columns}
          dataSource={[dataSource[0]]}
          responsiveMode="card"
          pagination={false}
        />
      )

      const cardList = container.querySelector('[data-tiger-table-mobile="card"]')
      expect(cardList).toBeInTheDocument()
      expect(container.querySelector('[data-tiger-table-layout="card"]')).toBeInTheDocument()
      expect(container.querySelector('table')).not.toBeInTheDocument()
      expect(getAllByText('Name')).toHaveLength(1)
    })

    it('keeps a single accessible table tree on the desktop card breakpoint', () => {
      stubCardViewport(false)
      const { container, getAllByText } = render(
        <Table columns={columns} dataSource={dataSource} responsiveMode="card" pagination={false} />
      )

      expect(container.querySelector('table')).toBeInTheDocument()
      expect(container.querySelector('[data-tiger-table-mobile="card"]')).not.toBeInTheDocument()
      expect(getAllByText('Name')).toHaveLength(1)
    })

    it('hides hideInCard columns in card mode while keeping them in the table', () => {
      stubCardViewport(true)
      const cardColumns: TableColumn[] = [
        { key: 'name', title: 'Name' },
        { key: 'age', title: 'Age', hideInCard: true }
      ]
      const { container } = render(
        <Table
          columns={cardColumns}
          dataSource={dataSource}
          responsiveMode="card"
          pagination={false}
        />
      )

      const cardList = container.querySelector('[data-tiger-table-mobile="card"]')!
      expect(cardList.textContent).not.toContain('Age')
      expect(cardList.textContent).toContain('Name')
    })

    it('orders card body columns by cardPriority', () => {
      stubCardViewport(true)
      const cardColumns: TableColumn[] = [
        { key: 'name', title: 'Name', cardPriority: 2 },
        { key: 'age', title: 'Age', cardPriority: 1 }
      ]
      const { container } = render(
        <Table
          columns={cardColumns}
          dataSource={[dataSource[0]]}
          responsiveMode="card"
          pagination={false}
        />
      )

      const labels = Array.from(
        container.querySelectorAll('[data-tiger-table-mobile="card"] .uppercase')
      ).map((node) => node.textContent)
      expect(labels).toEqual(['Age', 'Name'])
    })

    it('renders a cardTitle column as the card heading instead of a row', () => {
      stubCardViewport(true)
      const cardColumns: TableColumn[] = [
        { key: 'name', title: 'Name', cardTitle: true },
        { key: 'age', title: 'Age' }
      ]
      const { container } = render(
        <Table
          columns={cardColumns}
          dataSource={[dataSource[0]]}
          responsiveMode="card"
          pagination={false}
        />
      )

      const card = container.querySelector('[data-tiger-table-mobile="card"] > div')!
      const heading = card.querySelector('.font-semibold')
      expect(heading?.textContent).toBe('John Doe')
      // The title column must not also appear as a label/value row.
      const labels = Array.from(card.querySelectorAll('.uppercase')).map((n) => n.textContent)
      expect(labels).toEqual(['Age'])
    })

    it('respects a configurable cardBreakpoint', () => {
      stubCardViewport(true)
      const { container } = render(
        <Table
          columns={columns}
          dataSource={dataSource}
          responsiveMode="card"
          cardBreakpoint="md"
          pagination={false}
        />
      )

      expect(container.querySelector('[data-tiger-table-layout="card"]')).toBeInTheDocument()
      expect(container.querySelector('[data-tiger-table-mobile="card"]')).toBeInTheDocument()
      expect(container.querySelector('table')).not.toBeInTheDocument()
    })

    it('renders configured card fields in a responsive grid layout', () => {
      stubCardViewport(true)
      const cardColumns: TableColumn[] = [
        { key: 'name', title: 'Name', cardTitle: true },
        { key: 'email', title: 'Email', cardGrid: { colSpan: 6, labelPosition: 'top' } },
        { key: 'age', title: 'Age', cardGrid: { colSpan: 4, hideLabel: true } }
      ]
      const { container } = render(
        <Table
          columns={cardColumns}
          dataSource={[dataSource[0]]}
          responsiveMode="card"
          pagination={false}
        />
      )

      const grid = container.querySelector('[data-tiger-table-mobile="card"] .grid-cols-12')!
      const [emailField, ageField] = Array.from(grid.children) as HTMLElement[]

      expect(grid).toHaveClass('grid', 'grid-cols-12')
      expect(emailField).toHaveClass('col-span-12', 'sm:col-span-6')
      expect(emailField.querySelector('.mb-1')).toHaveTextContent('Email')
      expect(ageField).toHaveClass('col-span-12', 'sm:col-span-4')
      expect(ageField).toHaveTextContent('28')
      expect(ageField).not.toHaveTextContent('Age')
    })

    it('uses cardLayout ahead of column-level cardGrid options', () => {
      stubCardViewport(true)
      const cardColumns: TableColumn[] = [
        { key: 'name', title: 'Name', cardTitle: true },
        {
          key: 'email',
          title: 'Email',
          cardGrid: {
            colSpan: 6,
            labelPosition: 'top',
            labelClassName: 'column-label',
            valueClassName: 'column-value'
          }
        }
      ]
      const { container } = render(
        <Table
          columns={cardColumns}
          dataSource={[dataSource[0]]}
          responsiveMode="card"
          pagination={false}
          cardLayout={[
            {
              key: 'email',
              colSpan: 3,
              rowSpan: 2,
              labelPosition: 'top',
              divider: true,
              labelClassName: 'layout-label',
              valueClassName: 'layout-value'
            }
          ]}
        />
      )

      const emailField = container.querySelector(
        '[data-tiger-table-mobile="card"] .grid-cols-12 > div'
      )!
      expect(emailField).toHaveClass(
        'col-span-12',
        'sm:col-span-3',
        'row-span-2',
        'border-t',
        'pt-3'
      )
      expect(emailField).toHaveTextContent('john@example.com')
      expect(emailField.querySelector('.layout-label')).toHaveTextContent('Email')
      expect(emailField.querySelector('.layout-value')).toHaveTextContent('john@example.com')
      expect(emailField.querySelector('.column-label')).not.toBeInTheDocument()
    })

    it('supports inline selection controls and configurable card padding', () => {
      stubCardViewport(true)
      const { container, getByLabelText } = render(
        <Table
          columns={[
            { key: 'name', title: 'Name', cardTitle: true },
            { key: 'age', title: 'Age' }
          ]}
          dataSource={[dataSource[0]]}
          responsiveMode="card"
          pagination={false}
          rowSelection={{ type: 'checkbox' }}
          cardSelectionPosition="title-inline"
          cardPadding={false}
          labels={{ selectRowAriaLabel: 'Pick row {row}' }}
        />
      )

      const card = container.querySelector('[data-tiger-table-mobile="card"] > div:nth-child(2)')!
      const title = card.querySelector('.font-semibold')!
      expect(card).not.toHaveClass('p-3')
      expect(title).toHaveClass('flex', 'items-center')
      expect(title).toContainElement(getByLabelText('Pick row 1'))
    })

    it('uses custom card padding classes', () => {
      stubCardViewport(true)
      const { container } = render(
        <Table
          columns={columns}
          dataSource={[dataSource[0]]}
          responsiveMode="card"
          pagination={false}
          cardPadding="p-4"
        />
      )

      const card = container.querySelector('[data-tiger-table-mobile="card"] > div')!
      expect(card).toHaveClass('p-4')
      expect(card).not.toHaveClass('p-3')
    })

    it('uses table labels and themed selection controls in card mode', async () => {
      stubCardViewport(true)
      const onSelectionChange = vi.fn()
      const { getByText, getByLabelText, container } = render(
        <Table
          columns={columns}
          dataSource={[dataSource[0]]}
          responsiveMode="card"
          pagination={false}
          rowSelection={{ type: 'checkbox' }}
          expandable={{ expandedRowRender: () => <div>Expanded details</div> }}
          labels={{
            expandText: 'More',
            collapseText: 'Less',
            selectAllText: 'All rows',
            selectRowAriaLabel: 'Pick row {row}'
          }}
          onSelectionChange={onSelectionChange}
        />
      )

      expect(getByText('All rows')).toBeInTheDocument()
      expect(getByText('More')).toBeInTheDocument()
      expect(getByLabelText('Pick row 1')).toBeInTheDocument()
      expect(
        container.querySelector('[data-tiger-table-mobile="card"] input[type="checkbox"]')
      ).toBeTruthy()

      await fireEvent.click(getByText('All rows'))
      expect(onSelectionChange).toHaveBeenCalledWith([1])

      await fireEvent.click(getByText('More'))
      expect(getByText('Less')).toBeInTheDocument()
    })

    it('keeps page labels and source identities when a sorted virtual page switches to cards', () => {
      const rows = Array.from({ length: 60 }, (_, i) => ({ id: `k${i}`, rank: i }))
      const props = {
        columns: [{ key: 'rank', title: 'Rank', sortable: true }],
        dataSource: rows,
        pagination: { current: 2, pageSize: 30 },
        sort: { key: 'rank', direction: 'desc' as const },
        responsiveMode: 'card' as const,
        virtualHeight: 120,
        virtualItemHeight: 40,
        cardItemHeight: 40,
        renderCard: vi.fn(() => null),
        rowSelection: { type: 'radio' as const, selectedRowKeys: [] },
        onSelectionChange: vi.fn(),
        onRowClick: vi.fn(),
        onExpandChange: vi.fn()
      }
      const { getByRole, getAllByRole, getByText, rerender } = render(
        <Table {...props} virtual cardViewport={false} />
      )
      fireEvent.scroll(getByRole('table').parentElement!, { target: { scrollTop: 400 } })
      const label = { name: 'Select row 9' }
      expect(getByRole('radio', label).closest('tr')).toHaveTextContent('21')

      const cards = (keys: string[]) => (
        <Table
          {...props}
          cardViewport
          rowSelection={{ ...props.rowSelection, selectedRowKeys: keys }}
          expandable={{
            expandedRowKeys: keys,
            expandedRowRender: (row, index) => `Details ${row.id} at ${index}`
          }}
        />
      )
      rerender(cards([]))
      fireEvent.click(getByText('21'))
      expect(props.onRowClick).toHaveBeenCalledWith(rows[21], 21)
      fireEvent.click(getByRole('radio', label))
      expect(props.onSelectionChange).toHaveBeenCalledWith(['k21'])
      fireEvent.click(getAllByRole('button', { name: 'Expand' })[0])
      expect(props.onExpandChange).toHaveBeenCalledWith(['k21'], rows[21], true)
      expect(getByRole('radio', label)).not.toBeChecked()

      rerender(cards(['k21']))
      expect(getByRole('radio', label)).toBeChecked()
      expect(getByText('Details k21 at 21')).toBeInTheDocument()
      expect(props.renderCard).toHaveBeenCalledWith(
        expect.objectContaining({ record: rows[21], index: 21, selected: true, expanded: true })
      )
    })

    it('reaches the end of a card window on scroll and falls back when unscrollable', async () => {
      const rows = Array.from({ length: 30 }, (_, index) => ({ id: index, name: `row-${index}` }))
      const cardColumns: TableColumn[] = [{ key: 'name', title: 'Name', cardTitle: true }]
      const props = {
        columns: cardColumns,
        dataSource: rows,
        rowKey: 'id',
        pagination: false as const,
        responsiveMode: 'card' as const,
        cardViewport: true,
        cardItemHeight: 40,
        virtualHeight: 120
      }
      const { container, queryByText, rerender } = render(<Table {...props} />)
      const cardList = container.querySelector('[data-tiger-table-mobile="card"]')!
      const initialWindow = cardList.getAttribute('data-tiger-card-window')
      expect(initialWindow).toBeTruthy()
      expect(initialWindow).not.toBe('0-30')
      expect(queryByText('row-0')).toBeInTheDocument()
      expect(queryByText('row-29')).not.toBeInTheDocument()

      const scrollport = cardList.querySelector<HTMLElement>('[data-tiger-card-scrollport]')
      const target = scrollport ?? cardList
      target.scrollTop = 100000
      fireEvent.scroll(target)
      expect(queryByText('row-29')).toBeInTheDocument()
      expect(scrollport).toBeTruthy()
      Object.defineProperty(scrollport!, 'clientHeight', { value: 120, configurable: true })
      scrollport!.scrollTop = 100000
      fireEvent.scroll(scrollport!)

      expect(queryByText('row-29')).toBeInTheDocument()
      const endWindow = cardList.getAttribute('data-tiger-card-window')!
      expect(endWindow).not.toBe(initialWindow)
      expect(Number(endWindow.split('-')[1])).toBe(30)

      rerender(<Table {...props} virtualHeight={0} />)
      expect(cardList.getAttribute('data-tiger-card-window')).toBeNull()
      expect(cardList.querySelector('[data-tiger-card-scrollport]')).toBeNull()
      expect(queryByText('row-29')).toBeInTheDocument()
    })

    it('restores card scrollTop clamped between commits without blocking real scrolls', () => {
      const rows = Array.from({ length: 30 }, (_, index) => ({ id: index, name: 'row-' + index }))
      const props = {
        columns: [{ key: 'name', title: 'Name', cardTitle: true }] as TableColumn[],
        dataSource: rows,
        rowKey: 'id',
        pagination: false as const,
        responsiveMode: 'card' as const,
        cardViewport: true,
        cardItemHeight: 40,
        virtualHeight: 120
      }
      const { container, queryByText, rerender } = render(<Table {...props} />)
      const cardList = container.querySelector('[data-tiger-table-mobile="card"]')!
      const scrollport = cardList.querySelector<HTMLElement>('[data-tiger-card-scrollport]')!
      Object.defineProperty(scrollport, 'clientHeight', { value: 120, configurable: true })
      Object.defineProperty(scrollport, 'scrollHeight', { value: 1968, configurable: true })

      const targetTop = 1968 - 120
      scrollport.scrollTop = targetTop
      fireEvent.scroll(scrollport)
      expect(cardList.getAttribute('data-tiger-card-window')?.split('-')[1]).toBe('30')

      act(() => {
        scrollport.scrollTop = 1704 - 120
      })
      rerender(<Table {...props} />)
      expect(scrollport.scrollTop).toBe(targetTop)
      expect(cardList.getAttribute('data-tiger-card-window')?.split('-')[1]).toBe('30')
      expect(queryByText('row-29')).toBeInTheDocument()

      scrollport.scrollTop = 660
      fireEvent.scroll(scrollport)
      expect(scrollport.scrollTop).toBe(660)
      expect(cardList.getAttribute('data-tiger-card-window')).not.toBe('26-30')
    })

    it('exposes a focusable labeled card scrollport without rowSelection or row clicks', async () => {
      const rows = Array.from({ length: 30 }, (_, index) => ({ id: index, name: `row-${index}` }))
      const cardColumns: TableColumn[] = [{ key: 'name', title: 'Name', cardTitle: true }]
      const props = {
        columns: cardColumns,
        dataSource: rows,
        rowKey: 'id',
        pagination: false as const,
        responsiveMode: 'card' as const,
        cardViewport: true,
        cardItemHeight: 40,
        virtualHeight: 120
      }
      const { container, queryByText, rerender } = render(<Table {...props} />)
      const cardList = container.querySelector('[data-tiger-table-mobile="card"]')!
      const scrollport = cardList.querySelector<HTMLElement>('[data-tiger-card-scrollport]')!
      expect(scrollport).toBeTruthy()
      expect(scrollport.getAttribute('tabindex')).toBe('0')
      expect(scrollport.getAttribute('role')).toBe('region')
      expect(scrollport.getAttribute('aria-label')).toBe('Data table')
      expect(queryByText('row-29')).not.toBeInTheDocument()
      Object.defineProperty(scrollport, 'clientHeight', { value: 120, configurable: true })
      Object.defineProperty(scrollport, 'scrollHeight', { value: 1968, configurable: true })

      const axeOptions = {
        runOnly: { type: 'tag' as const, values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }
      }
      await expectNoA11yViolationsIsolated(container, axeOptions)

      scrollport.scrollTop = 100000
      fireEvent.scroll(scrollport)
      expect(queryByText('row-29')).toBeInTheDocument()
      expect(scrollport.getAttribute('tabindex')).toBe('0')
      expect(scrollport.getAttribute('role')).toBe('region')
      expect(scrollport.getAttribute('aria-label')).toBe('Data table')
      await expectNoA11yViolationsIsolated(container, axeOptions)

      rerender(<Table {...props} ariaLabel="Custom cards" />)
      expect(scrollport.getAttribute('aria-label')).toBe('Custom cards')
    })

    it('renders Empty and custom cards in card mode', () => {
      stubCardViewport(true)
      const empty = render(
        <Table
          columns={columns}
          dataSource={[]}
          responsiveMode="card"
          pagination={false}
          labels={{ emptyText: 'Nothing here' }}
        />
      )
      expect(empty.getAllByText('Nothing here')).toHaveLength(1)
      empty.unmount()

      const { getByTestId } = render(
        <Table
          columns={columns}
          dataSource={[dataSource[0]]}
          responsiveMode="card"
          pagination={false}
          cardClassName="custom-card"
          renderCard={({ record }) => <div data-testid="custom-card">{record.name}</div>}
        />
      )
      expect(getByTestId('custom-card')).toHaveTextContent('John Doe')
      expect(getByTestId('custom-card').closest('.custom-card')).toBeInTheDocument()
    })

    it('exposes a card-mode sort selector', async () => {
      stubCardViewport(true)
      const onSortChange = vi.fn()
      const sortableColumns: TableColumn[] = [
        { key: 'name', title: 'Name', sortable: true },
        { key: 'age', title: 'Age', sortable: true }
      ]
      const { container, getByText } = render(
        <Table
          columns={sortableColumns}
          dataSource={dataSource}
          responsiveMode="card"
          pagination={false}
          onSortChange={onSortChange}
        />
      )

      const sortTrigger = container.querySelector(
        '[data-tiger-table-mobile="card"] [role="combobox"]'
      )!
      expect(sortTrigger).toHaveAttribute('aria-label', 'Sort')
      expect(sortTrigger).toHaveTextContent('Clear sort')
      await fireEvent.click(sortTrigger)
      await fireEvent.click(getByText('Sort by Age ↓'))

      expect(onSortChange).toHaveBeenCalledWith({ key: 'age', direction: 'desc' })
    })
  })

  describe('Props', () => {
    it('should show border when bordered is true', () => {
      const { container } = render(<Table columns={columns} dataSource={dataSource} bordered />)

      const wrappers = container.querySelectorAll('div')
      const borderWrapper = Array.from(wrappers).find((div) => div.classList.contains('border'))
      expect(borderWrapper).toBeTruthy()
    })
    it('should disable pagination when pagination is false', () => {
      const { container } = render(
        <Table columns={columns} dataSource={dataSource} pagination={false} />
      )

      const pagination = container.querySelector('.flex.items-center.justify-between')
      expect(pagination).not.toBeInTheDocument()
    })

    it('marks large non-virtual data sets with a virtual recommendation', () => {
      const largeData = Array.from({ length: 4 }, (_, index) => ({
        id: index,
        name: `User ${index}`,
        age: index,
        email: `user${index}@example.com`
      }))

      const { container } = render(
        <Table
          columns={columns}
          dataSource={largeData}
          pagination={false}
          autoVirtual={false}
          virtualThreshold={4}
        />
      )

      expect(container.querySelector('[data-tiger-virtual-recommended="true"]')).toHaveAttribute(
        'data-tiger-virtual-threshold',
        '4'
      )
    })

    it('does not auto-enable virtual mode unless autoVirtual is set', () => {
      const largeData = Array.from({ length: 4 }, (_, index) => ({
        id: index,
        name: `User ${index}`,
        age: index,
        email: `user${index}@example.com`
      }))

      const { container } = render(
        <Table columns={columns} dataSource={largeData} pagination={false} virtualThreshold={4} />
      )

      expect(container.querySelector('[data-tiger-virtual="enabled"]')).not.toBeInTheDocument()
      expect(container.querySelector('[data-tiger-virtual-recommended="true"]')).toBeInTheDocument()
    })

    it('auto-enables virtual mode when autoVirtual is true', () => {
      const largeData = Array.from({ length: 4 }, (_, index) => ({
        id: index,
        name: `User ${index}`,
        age: index,
        email: `user${index}@example.com`
      }))

      const { container } = render(
        <Table
          columns={columns}
          dataSource={largeData}
          pagination={false}
          autoVirtual
          virtualThreshold={4}
          virtualHeight={100}
        />
      )

      expect(container.querySelector('[data-tiger-virtual="enabled"]')).toBeInTheDocument()
    })

    it('keeps virtual overflow on an inner scroller around the table, not export or Pagination', () => {
      const rows = Array.from({ length: 15 }, (_, index) => ({
        id: index,
        name: `User ${index}`,
        age: index,
        email: `user${index}@example.com`
      }))

      const { container, getByText } = render(
        <Table columns={columns} dataSource={rows} virtual virtualHeight={320} exportable />
      )

      const wrapper = container.querySelector('[data-tiger-virtual="enabled"]') as HTMLElement
      expect(wrapper).toBeTruthy()
      expect(wrapper.style.overflow).not.toMatch(/^(auto|scroll)$/)
      expect(wrapper.style.height).not.toBe('320px')
      expect(wrapper.className.split(/\s+/)).not.toContain('overflow-y-auto')
      expect(wrapper.className.split(/\s+/)).not.toContain('overflow-auto')

      const table = wrapper.querySelector('table')
      expect(table).toBeTruthy()
      const scroller = table!.parentElement as HTMLElement
      expect(scroller).not.toBe(wrapper)
      expect(scroller.style.height).toBe('320px')
      expect(scroller.style.overflow).toBe('auto')
      expect(scroller.contains(table)).toBe(true)

      const exportButton = getByText('Export CSV')
      expect(wrapper.contains(exportButton)).toBe(true)
      expect(scroller.contains(exportButton)).toBe(false)

      const pagination = wrapper.querySelector('nav')
      expect(pagination).toBeTruthy()
      expect(wrapper.contains(pagination)).toBe(true)
      expect(scroller.contains(pagination)).toBe(false)
    })

    it('exposes a focusable labeled region on the virtual scrollport only', async () => {
      const rows = Array.from({ length: 60 }, (_, index) => ({
        id: index + 1,
        name: `User ${index}`,
        age: index,
        email: `user${index}@example.com`
      }))
      const baseProps = { columns, dataSource: rows, pagination: false as const }
      const { container, rerender } = render(
        <Table {...baseProps} virtual virtualHeight={200} size="sm" />
      )
      const wrapper = container.querySelector('[data-tiger-virtual="enabled"]') as HTMLElement
      const scrollport = wrapper.querySelector('table')!.parentElement as HTMLElement
      expect(scrollport).not.toBe(wrapper)
      expect(scrollport.tabIndex).toBe(0)
      expect(scrollport.getAttribute('role')).toBe('region')
      expect(scrollport.getAttribute('aria-label')).toBe('Data table')
      expect(scrollport.contains(wrapper.querySelector('table'))).toBe(true)

      const axeOptions = {
        runOnly: { type: 'tag' as const, values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }
      }
      await expectNoA11yViolationsIsolated(container, axeOptions)
      scrollport.scrollTop = 800
      fireEvent.scroll(scrollport)
      expect(scrollport.tabIndex).toBe(0)
      await expectNoA11yViolationsIsolated(container, axeOptions)

      rerender(<Table {...baseProps} />)
      const plainWrapper = container.querySelector('table')!.parentElement as HTMLElement
      expect(plainWrapper.getAttribute('role')).toBeNull()
      expect(plainWrapper.getAttribute('tabindex')).toBeNull()
      expect(plainWrapper.getAttribute('aria-label')).toBeNull()
    })

    it('pads the virtual window with borderless spacer rows', () => {
      const rows = Array.from({ length: 40 }, (_, index) => ({
        id: index,
        name: `User ${index}`,
        age: index,
        email: `user${index}@example.com`
      }))
      const { container } = render(
        <Table
          columns={columns}
          dataSource={rows}
          pagination={false}
          virtual
          virtualHeight={120}
          virtualItemHeight={40}
        />
      )

      const spacer = container.querySelector('[data-tiger-table-virtual-spacer] td') as HTMLElement
      expect(spacer).toBeTruthy()
      expect(Number.parseFloat(spacer.style.height)).toBeGreaterThan(0)
    })
  })

  describe('Fixed Columns', () => {
    it('keeps striped background on fixed body cells', () => {
      const fixedColumns: TableColumn[] = [
        { key: 'name', title: 'Name', width: 140, fixed: 'start' },
        { key: 'age', title: 'Age', width: 120 },
        { key: 'email', title: 'Email', width: 220 }
      ]

      const { getByText } = render(
        <Table columns={fixedColumns} dataSource={dataSource} striped pagination={false} />
      )

      expect(getByText('John Doe').closest('td')).toHaveClass(tableFixedStripeBgClass)
    })

    it('supports fixedClassName and fixedHeaderClassName overrides', () => {
      const fixedColumns: TableColumn[] = [
        {
          key: 'name',
          title: 'Name',
          width: 140,
          fixed: 'start',
          fixedHeaderClassName: 'custom-fixed-header',
          fixedClassName: ({ selected, view, fixed }) =>
            selected ? `${view}-${fixed}-selected` : 'custom-fixed-cell'
        },
        { key: 'age', title: 'Age', width: 120 }
      ]

      const { getByText } = render(
        <Table
          columns={fixedColumns}
          dataSource={dataSource}
          pagination={false}
          rowSelection={{ selectedRowKeys: [1], type: 'checkbox' }}
        />
      )

      expect(getByText('Name').closest('th')).toHaveClass('custom-fixed-header')
      expect(getByText('John Doe').closest('td')).toHaveClass('table-start-selected')
    })
  })

  describe('Hidden Columns', () => {
    it('hides columns listed in defaultHiddenColumnKeys (uncontrolled)', () => {
      const { queryByText, getByText } = render(
        <Table columns={columns} dataSource={dataSource} defaultHiddenColumnKeys={['email']} />
      )

      expect(getByText('Name')).toBeInTheDocument()
      expect(queryByText('Email')).not.toBeInTheDocument()
      expect(queryByText('john@example.com')).not.toBeInTheDocument()
    })

    it('hides columns via the controlled hiddenColumnKeys prop and reacts to updates', () => {
      const { queryByText, getByText, rerender } = render(
        <Table columns={columns} dataSource={dataSource} hiddenColumnKeys={['age']} />
      )

      expect(queryByText('Age')).not.toBeInTheDocument()
      expect(getByText('Name')).toBeInTheDocument()

      rerender(<Table columns={columns} dataSource={dataSource} hiddenColumnKeys={[]} />)
      expect(getByText('Age')).toBeInTheDocument()
    })

    it('recalculates fixed column offsets based on visible columns only', () => {
      const fixedColumns: TableColumn[] = [
        { key: 'name', title: 'Name', width: 140, fixed: 'start' },
        { key: 'age', title: 'Age', width: 120, fixed: 'start' },
        { key: 'email', title: 'Email', width: 220 }
      ]

      const { getByText } = render(
        <Table
          columns={fixedColumns}
          dataSource={dataSource}
          pagination={false}
          hiddenColumnKeys={['name']}
        />
      )

      const ageHeader = getByText('Age').closest('th')
      expect(ageHeader!).toHaveStyle('position: sticky')
      expect(ageHeader!).toHaveStyle({ insetInlineStart: '0px' })
    })

    it('renders portaled dropdown menus from fixed action columns into document.body', async () => {
      const fixedColumns: TableColumn[] = [
        { key: 'name', title: 'Name', width: 140 },
        {
          key: 'actions',
          title: 'Actions',
          width: 140,
          fixed: 'end',
          render: () => (
            <Dropdown trigger="click" showArrow={false}>
              <button>Open menu</button>
              <DropdownMenu>
                <DropdownItem>Edit</DropdownItem>
              </DropdownMenu>
            </Dropdown>
          )
        }
      ]

      const { getAllByText } = render(
        <Table columns={fixedColumns} dataSource={dataSource} pagination={false} />
      )

      await fireEvent.click(getAllByText('Open menu')[0])
      const menuWrapper = document.querySelector('[data-tiger-dropdown-menu]:not([hidden])')
      expect(menuWrapper).not.toBeNull()
      expect(menuWrapper!.closest('[data-tiger-overlay-layer]')?.parentElement).toBe(document.body)
    })
  })

  describe('Column Lock Button', () => {
    it('should toggle fixed state when clicking the header lock button', async () => {
      const lockableColumns: TableColumn[] = [
        { key: 'name', title: 'Name', width: 140 },
        { key: 'age', title: 'Age', width: 120 },
        { key: 'email', title: 'Email', width: 220 }
      ]

      const { container, getByLabelText, getByText } = render(
        <Table
          columns={lockableColumns}
          dataSource={dataSource}
          pagination={false}
          columnLockable
        />
      )

      await fireEvent.click(getByLabelText('Lock column Email'))

      const emailHeaderLocked = getByText('Email').closest('th')!
      expect(emailHeaderLocked).toHaveStyle('position: sticky')
      expect(emailHeaderLocked).toHaveStyle({ insetInlineStart: '0px' })
      expect(emailHeaderLocked).toHaveClass(tableHeaderBgClass)
      expect(
        Array.from(container.querySelectorAll('thead th')).map((th) => th.textContent?.trim())
      ).toEqual(['Email', 'Name', 'Age'])

      await fireEvent.click(getByLabelText('Unlock column Email'))

      const emailHeaderUnlocked = getByText('Email').closest('th')!
      expect(emailHeaderUnlocked).not.toHaveStyle('position: sticky')
    })

    it('applies and releases controlled widths across fixed cells and sticky offsets', () => {
      const props = {
        columns: [
          { key: 'name', title: 'Name', width: 80, fixed: 'start' as const },
          { key: 'age', title: 'Age', width: 80, fixed: 'start' as const }
        ],
        dataSource,
        pagination: false as const,
        columnLockable: true,
        tableLayout: 'fixed' as const
      }
      const { container, rerender } = render(<Table {...props} columnWidths={{ name: 200 }} />)
      function checkWidth(px: number) {
        for (const selector of ['col', 'th', 'td']) {
          expect(container.querySelector(selector)).toHaveStyle({ width: px + 'px' })
        }
        expect(container.querySelector('th:nth-child(2)')).toHaveStyle({
          insetInlineStart: px + 'px'
        })
        expect(container.querySelector('table')).toHaveStyle({ minWidth: px + 80 + 'px' })
      }

      checkWidth(200)
      rerender(<Table {...props} columnWidths={{ name: 60 }} />)
      checkWidth(60)
      rerender(<Table {...props} />)
      checkWidth(80)
    })

    it('pins column widths via a colgroup that is stable across lock toggles', async () => {
      const lockableColumns: TableColumn[] = [
        { key: 'name', title: 'Name', width: 140 },
        { key: 'age', title: 'Age', width: 120 },
        { key: 'email', title: 'Email', width: 220 }
      ]

      const { container, getByLabelText } = render(
        <Table
          columns={lockableColumns}
          dataSource={dataSource}
          pagination={false}
          columnLockable
        />
      )

      const colsBefore = Array.from(container.querySelectorAll('table > colgroup col'))
      expect(colsBefore).toHaveLength(3)
      const widthsBefore = colsBefore.map((col) => (col as HTMLElement).style.width)
      expect(widthsBefore).toEqual(['140px', '120px', '220px'])

      await fireEvent.click(getByLabelText('Lock column Email'))

      const widthsAfter = Array.from(container.querySelectorAll('table > colgroup col')).map(
        (col) => (col as HTMLElement).style.width
      )
      expect(widthsAfter).toEqual(['220px', '140px', '120px'])
      expect(widthsAfter.sort()).toEqual(widthsBefore.sort())
    })

    it('moves a newly locked middle column into the compact left fixed area', async () => {
      const lockableColumns: TableColumn[] = [
        { key: 'name', title: 'Name', width: 200, fixed: 'start' },
        { key: 'email', title: 'Email', width: 400 },
        { key: 'age', title: 'Age', width: 200 },
        { key: 'role', title: 'Role', width: 240 }
      ]

      const { container, getByLabelText, getByText } = render(
        <Table
          columns={lockableColumns}
          dataSource={dataSource}
          pagination={false}
          columnLockable
        />
      )

      await fireEvent.click(getByLabelText('Lock column Age'))

      expect(
        Array.from(container.querySelectorAll('thead th')).map((th) => th.textContent?.trim())
      ).toEqual(['Name', 'Age', 'Email', 'Role'])

      const ageHeaderLocked = getByText('Age').closest('th')!
      const emailHeader = getByText('Email').closest('th')!
      expect(ageHeaderLocked).toHaveStyle('position: sticky')
      expect(ageHeaderLocked).toHaveStyle({ insetInlineStart: '200px' })
      expect(emailHeader).not.toHaveStyle('position: sticky')
    })

    it('does not render a colgroup for a plain table without fixed or lockable columns', () => {
      const { container } = render(
        <Table columns={columns} dataSource={dataSource} pagination={false} />
      )

      expect(container.querySelector('table > colgroup')).toBeNull()
    })
  })

  describe('Sorting', () => {
    it('renders a real sort button on sortable headers for keyboard access', () => {
      const sortableColumns: TableColumn[] = [
        { key: 'name', title: 'Name', sortable: true },
        { key: 'age', title: 'Age' }
      ]

      const { getByText } = render(<Table columns={sortableColumns} dataSource={dataSource} />)

      const nameHeaderCell = getByText('Name').closest('th')!
      const sortButton = nameHeaderCell.querySelector<HTMLButtonElement>(
        'button[type="button"][data-tiger-table-sort]'
      )
      expect(sortButton).not.toBeNull()
      expect(sortButton).not.toBeDisabled()
      expect(sortButton).not.toHaveAttribute('tabindex', '-1')
      expect(nameHeaderCell).toHaveAttribute('aria-sort', 'none')
      expect(nameHeaderCell).toHaveAttribute('data-tiger-table-column-key', 'name')

      const ageHeaderCell = getByText('Age').closest('th')!
      expect(ageHeaderCell.querySelector('[data-tiger-table-sort]')).toBeNull()
    })

    it('should call onSortChange when clicking sortable column', async () => {
      const sortableColumns: TableColumn[] = [
        { key: 'name', title: 'Name', sortable: true },
        { key: 'age', title: 'Age' }
      ]

      const onSortChange = vi.fn()

      const { getByText } = render(
        <Table columns={sortableColumns} dataSource={dataSource} onSortChange={onSortChange} />
      )

      const nameHeader = getByText('Name')
      await fireEvent.click(nameHeader.closest('th')!.querySelector('[data-tiger-table-sort]')!)

      expect(onSortChange).toHaveBeenCalledWith({
        key: 'name',
        direction: 'asc'
      })
    })

    it('should toggle sort direction on multiple clicks', async () => {
      const sortableColumns: TableColumn[] = [{ key: 'name', title: 'Name', sortable: true }]

      const onSortChange = vi.fn()

      const { getByText } = render(
        <Table columns={sortableColumns} dataSource={dataSource} onSortChange={onSortChange} />
      )

      const nameHeader = getByText('Name').closest('th')!
      const sortButton = nameHeader.querySelector('[data-tiger-table-sort]')!

      expect(nameHeader).toHaveAttribute('aria-sort', 'none')

      // First click - asc
      await fireEvent.click(sortButton)
      expect(onSortChange).toHaveBeenCalledWith({
        key: 'name',
        direction: 'asc'
      })
      expect(nameHeader).toHaveAttribute('aria-sort', 'ascending')

      // Second click - desc
      await fireEvent.click(sortButton)
      expect(onSortChange).toHaveBeenCalledWith({
        key: 'name',
        direction: 'desc'
      })
      expect(nameHeader).toHaveAttribute('aria-sort', 'descending')

      // Third click - null (clear sort)
      await fireEvent.click(sortButton)
      expect(onSortChange).toHaveBeenCalledWith({
        key: null,
        direction: null
      })
      expect(nameHeader).toHaveAttribute('aria-sort', 'none')
    })

    it('sorts and filters by dataKey when it differs from key', async () => {
      const splitColumns: TableColumn[] = [
        { key: 'nameCol', title: 'Name', dataKey: 'name', sortable: true },
        { key: 'ageCol', title: 'Age', dataKey: 'age', filter: { type: 'text' } }
      ]

      const { container, getByText } = render(
        <Table columns={splitColumns} dataSource={dataSource} pagination={false} />
      )

      const nameHeaderCell = getByText('Name').closest('th')!
      const sortButton = nameHeaderCell.querySelector('[data-tiger-table-sort]')!
      await fireEvent.click(sortButton)

      const firstCell = container.querySelector('tbody tr td')
      expect(firstCell).toHaveTextContent('Bob Johnson')

      const filterInput = container.querySelector('thead input[type="text"]') as HTMLInputElement
      await fireEvent.change(filterInput, { target: { value: '32' } })
      await act(async () => {
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
      })

      const rows = container.querySelectorAll('tbody tr')
      expect(rows).toHaveLength(1)
      expect(rows[0]).toHaveTextContent('Jane Smith')
    })
  })

  describe('Filtering', () => {
    it('should render filter input for columns with filter config', () => {
      const filterColumns: TableColumn[] = [
        {
          key: 'name',
          title: 'Name',
          filter: { type: 'text', placeholder: 'Search...' }
        },
        { key: 'age', title: 'Age' }
      ]

      const { container } = render(<Table columns={filterColumns} dataSource={dataSource} />)

      const filterInput = container.querySelector('input[type="text"]')
      expect(filterInput).toBeInTheDocument()
      expect(filterInput).toHaveAttribute('placeholder', 'Search...')
    })

    it('should render filter select for select type filter', () => {
      const filterColumns: TableColumn[] = [
        {
          key: 'status',
          title: 'Status',
          filter: {
            type: 'select',
            options: [
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' }
            ]
          }
        }
      ]

      const { container } = render(
        <Table
          columns={filterColumns}
          dataSource={[
            { id: 1, status: 'active' },
            { id: 2, status: 'inactive' }
          ]}
        />
      )

      const filterSelect = container.querySelector('select')
      expect(filterSelect).toBeInTheDocument()
    })

    it('binds controlled filters and names the filter control', () => {
      const filterColumns: TableColumn[] = [
        { key: 'name', title: 'Name', filter: { type: 'text' } }
      ]
      const { container, getByLabelText } = render(
        <Table
          columns={filterColumns}
          dataSource={dataSource}
          filters={{ name: 'Jane' }}
          pagination={false}
        />
      )

      const filterInput = getByLabelText('Filter Name') as HTMLInputElement
      expect(filterInput).toHaveValue('Jane')
      expect(container.querySelector('thead [data-tiger-table-filter]')).toBeInTheDocument()
    })

    it('sorts when the header cell is clicked', async () => {
      const onSortChange = vi.fn()
      const sortableColumns: TableColumn[] = [{ key: 'name', title: 'Name', sortable: true }]
      const { getByText } = render(
        <Table
          columns={sortableColumns}
          dataSource={dataSource}
          pagination={false}
          onSortChange={onSortChange}
        />
      )

      await fireEvent.click(getByText('Name').closest('th')!)
      expect(onSortChange).toHaveBeenCalledWith({ key: 'name', direction: 'asc' })
    })
  })

  describe('Pagination', () => {
    it('should call onPageChange when clicking next button', async () => {
      const onPageChange = vi.fn()

      // Create enough data to have multiple pages
      const largeDataSource = Array.from({ length: 15 }, (_, i) => ({
        id: i + 1,
        name: `Person ${i + 1}`,
        age: 20 + i,
        email: `person${i + 1}@example.com`
      }))

      const { getByRole, getByText, queryByText } = render(
        <Table columns={columns} dataSource={largeDataSource} onPageChange={onPageChange} />
      )

      expect(getByText('Person 1')).toBeInTheDocument()
      expect(queryByText('Person 11')).not.toBeInTheDocument()

      const nextButton = getByRole('button', { name: 'Next page' })
      await fireEvent.click(nextButton)

      expect(onPageChange).toHaveBeenCalledWith({
        current: 2,
        pageSize: 10
      })
      expect(getByText('Person 11')).toBeInTheDocument()
      expect(queryByText('Person 1')).not.toBeInTheDocument()
    })

    it('forwards pagination.ellipsisJump to focus the jumper input and jump on Enter', async () => {
      const user = userEvent.setup()
      const onPageChange = vi.fn()
      const rows = Array.from({ length: 200 }, (_, i) => ({
        id: i + 1,
        name: 'Row ' + (i + 1),
        age: 20,
        email: 'row' + (i + 1) + '@example.com'
      }))

      render(
        <Table
          columns={columns}
          dataSource={rows}
          pagination={{ pageSize: 10, ellipsisJump: true }}
          onPageChange={onPageChange}
        />
      )

      const buttons = screen.getAllByRole('button', { name: 'Go to page' })
      const inputs = Array.from(
        screen.getByRole('navigation').querySelectorAll('input[aria-label="Go to page"]')
      )
      expect(buttons.length).toBeGreaterThan(0)

      await user.click(buttons[0])
      expect(inputs[0]).toHaveFocus()
      expect(onPageChange).not.toHaveBeenCalled()
      expect(screen.getByRole('button', { name: 'Page 1' })).toHaveAttribute('aria-current', 'page')

      await user.type(inputs[0], '15')
      expect(onPageChange).not.toHaveBeenCalled()
      await user.keyboard('{Enter}')
      expect(onPageChange).toHaveBeenCalledWith({ current: 15, pageSize: 10 })
      expect(screen.getByRole('button', { name: 'Page 15' })).toHaveAttribute(
        'aria-current',
        'page'
      )
      expect(screen.getByText('Row 141')).toBeInTheDocument()
    })

    it('keeps plain ellipsis when pagination.ellipsisJump is false or omitted', async () => {
      const user = userEvent.setup()
      const onPageChange = vi.fn()
      const rows = Array.from({ length: 200 }, (_, i) => ({
        id: i + 1,
        name: 'Row ' + (i + 1),
        age: 20,
        email: 'row' + (i + 1) + '@example.com'
      }))

      const { container, rerender } = render(
        <Table
          columns={columns}
          dataSource={rows}
          pagination={{ pageSize: 10, ellipsisJump: false }}
          onPageChange={onPageChange}
        />
      )
      for (let pass = 0; pass < 2; pass++) {
        expect(screen.queryByRole('button', { name: 'Go to page' })).not.toBeInTheDocument()
        const ellipsis = Array.from(
          screen.getByRole('navigation').querySelectorAll('span[aria-hidden="true"]')
        ).find((el) => el.textContent === '...')
        expect(ellipsis?.textContent).toBe('...')
        if (ellipsis) await user.click(ellipsis)
        expect(onPageChange).not.toHaveBeenCalled()
        expect(screen.getByRole('button', { name: 'Page 1' })).toHaveAttribute(
          'aria-current',
          'page'
        )
        rerender(
          <Table
            columns={columns}
            dataSource={rows}
            pagination={{ pageSize: 10 }}
            onPageChange={onPageChange}
          />
        )
      }
    })

    it('should show all rows when default page size is changed via the size select', async () => {
      const largeDataSource = Array.from({ length: 15 }, (_, i) => ({
        id: i + 1,
        name: `Person ${i + 1}`,
        age: 20 + i,
        email: `person${i + 1}@example.com`
      }))

      const { getByLabelText, getByText, queryByText } = render(
        <Table columns={columns} dataSource={largeDataSource} />
      )

      expect(getByText('Person 1')).toBeInTheDocument()
      expect(queryByText('Person 11')).not.toBeInTheDocument()

      await fireEvent.change(getByLabelText('Items per page'), {
        target: { value: '20' }
      })

      expect(getByText('Person 1')).toBeInTheDocument()
      expect(getByText('Person 11')).toBeInTheDocument()
      expect(getByText('Person 15')).toBeInTheDocument()
    })
    it('should respect controlled pagination on rerender', () => {
      const { rerender, getByText, queryByText } = render(
        <Table
          columns={columns}
          dataSource={dataSource}
          pagination={{ current: 1, pageSize: 1, showSizeChanger: false }}
        />
      )

      expect(getByText('John Doe')).toBeInTheDocument()

      rerender(
        <Table
          columns={columns}
          dataSource={dataSource}
          pagination={{ current: 2, pageSize: 1, showSizeChanger: false }}
        />
      )

      expect(queryByText('John Doe')).not.toBeInTheDocument()
      expect(getByText('Jane Smith')).toBeInTheDocument()
    })

    it('should render dataSource as-is and derive page count from total in remote mode', () => {
      // Server-side pagination: dataSource holds only the current page (page 2 of 48 items)
      const pageTwoRows = Array.from({ length: 10 }, (_, i) => ({
        id: i + 11,
        name: `Person ${i + 11}`,
        age: 20 + i,
        email: `person${i + 11}@example.com`
      }))

      const { container, getByText, getByRole, getByLabelText } = render(
        <Table
          columns={columns}
          dataSource={pageTwoRows}
          pagination={{ remote: true, current: 2, pageSize: 10, total: 48 }}
        />
      )

      expect(container.querySelectorAll('tbody tr')).toHaveLength(10)
      expect(getByText('Person 11')).toBeInTheDocument()
      expect(getByText('Person 20')).toBeInTheDocument()
      // More than 3 pages: page-number buttons plus quick jumper
      expect(getByRole('button', { name: 'Page 2' })).toHaveAttribute('aria-current', 'page')
      expect(getByRole('button', { name: 'Page 5' })).toBeInTheDocument()
      expect(getByLabelText('Go to')).toBeInTheDocument()
      expect(getByText('Total 48 items')).toBeInTheDocument()
    })
  })

  describe('Row Selection', () => {
    it('should render checkbox column when rowSelection is provided', () => {
      const { container } = render(
        <Table
          columns={columns}
          dataSource={dataSource}
          rowSelection={{
            selectedRowKeys: []
          }}
        />
      )

      const checkboxes = container.querySelectorAll('input[type="checkbox"]')
      // Should have one checkbox in header + one for each row
      expect(checkboxes.length).toBe(dataSource.length + 1)
    })

    it('should call onSelectionChange when selecting row', async () => {
      const onSelectionChange = vi.fn()

      const { container } = render(
        <Table
          columns={columns}
          dataSource={dataSource}
          rowSelection={{
            selectedRowKeys: []
          }}
          onSelectionChange={onSelectionChange}
        />
      )

      const checkboxes = container.querySelectorAll('input[type="checkbox"]')
      const firstRowCheckbox = checkboxes[1] // Skip header checkbox

      await fireEvent.click(firstRowCheckbox)

      expect(onSelectionChange).toHaveBeenCalled()
    })

    it('should support radio selection', () => {
      const { container } = render(
        <Table
          columns={columns}
          dataSource={dataSource}
          rowSelection={{
            selectedRowKeys: [],
            type: 'radio'
          }}
        />
      )

      const radios = container.querySelectorAll('input[type="radio"]')
      expect(radios.length).toBe(dataSource.length)
      expect(container.querySelectorAll('thead th')).toHaveLength(columns.length + 1)
      expect(container.querySelectorAll('tbody tr:first-child td')).toHaveLength(columns.length + 1)
      expect(radios[0]).toHaveAttribute('name')
      expect(radios[0]).toHaveAttribute('aria-label')
    })

    it('keeps radio, expand, and summary chrome in the same order', () => {
      const { container } = render(
        <Table
          columns={columns}
          dataSource={dataSource}
          pagination={false}
          rowSelection={{ type: 'radio' }}
          expandable={{ expandedRowRender: () => <div>more</div> }}
          summaryRow={{ show: true, data: { name: 'Total', age: '', email: '' } }}
        />
      )

      expect(container.querySelectorAll('thead tr:first-child > *')).toHaveLength(
        columns.length + 2
      )
      expect(container.querySelectorAll('tbody tr:first-child > *')).toHaveLength(
        columns.length + 2
      )
      expect(container.querySelectorAll('tfoot tr:first-child > *')).toHaveLength(
        columns.length + 2
      )
    })

    it('should respect controlled selectedRowKeys on rerender', () => {
      const { container, rerender } = render(
        <Table
          columns={columns}
          dataSource={dataSource}
          pagination={false}
          rowSelection={{
            selectedRowKeys: []
          }}
        />
      )

      const firstRowCheckbox = container.querySelectorAll('input[type="checkbox"]')[1]
      expect(firstRowCheckbox).not.toBeChecked()

      rerender(
        <Table
          columns={columns}
          dataSource={dataSource}
          pagination={false}
          rowSelection={{
            selectedRowKeys: [1]
          }}
        />
      )

      const firstRowCheckboxAfter = container.querySelectorAll('input[type="checkbox"]')[1]
      expect(firstRowCheckboxAfter).toBeChecked()
    })
  })

  describe('Loading State', () => {
    it('should show loading overlay when loading is true', () => {
      const { container } = render(<Table columns={columns} dataSource={dataSource} loading />)

      const loadingSpinner = container.querySelector('.animate-spin')
      expect(loadingSpinner).toBeInTheDocument()
    })
  })

  describe('Custom Rendering', () => {
    it('should render custom cell content', () => {
      const customColumns: TableColumn[] = [
        {
          key: 'name',
          title: 'Name',
          render: (record) => <strong>{record.name}</strong>
        }
      ]

      const { container } = render(<Table columns={customColumns} dataSource={dataSource} />)

      const strongElements = container.querySelectorAll('strong')
      expect(strongElements.length).toBe(dataSource.length)
    })

    it('should render custom header content', () => {
      const customColumns: TableColumn[] = [
        {
          key: 'name',
          title: 'Name',
          renderHeader: () => <span className="custom-header">Custom Name</span>
        }
      ]

      const { container } = render(<Table columns={customColumns} dataSource={dataSource} />)

      const customHeader = container.querySelector('.custom-header')
      expect(customHeader).toBeInTheDocument()
      expect(customHeader).toHaveTextContent('Custom Name')
    })
  })

  describe('Accessibility', () => {
    it('should have no a11y violations', async () => {
      const { container } = render(
        <Table columns={columns} dataSource={dataSource} pagination={false} />
      )

      await act(async () => {
        await Promise.resolve()
      })

      await expectNoA11yViolationsIsolated(container)
    })

    it('should have proper table structure', () => {
      const { container } = render(
        <Table columns={columns} dataSource={dataSource} pagination={false} />
      )

      expect(container.querySelector('table')).toBeInTheDocument()
      expect(container.querySelector('thead')).toBeInTheDocument()
      expect(container.querySelector('tbody')).toBeInTheDocument()
      expect(container.querySelectorAll('th').length).toBe(columns.length)
    })
  })

  describe('Events', () => {
    it('calls onRowClick with each source index for repeated object references', async () => {
      const onRowClick = vi.fn()
      const record = { name: 'Alice', age: 29 }

      const { container } = render(
        <Table
          columns={columns}
          dataSource={[record, record]}
          pagination={false}
          onRowClick={onRowClick}
        />
      )

      const tableRows = container.querySelectorAll('tbody tr')
      await fireEvent.click(tableRows[0])
      await fireEvent.click(tableRows[1])

      expect(onRowClick).toHaveBeenNthCalledWith(1, record, 0)
      expect(onRowClick).toHaveBeenNthCalledWith(2, record, 1)
    })

    it('makes rows keyboard-activable when onRowClick is provided (C21)', async () => {
      const onRowClick = vi.fn()
      const { container } = render(
        <Table columns={columns} dataSource={dataSource} onRowClick={onRowClick} />
      )
      const firstRow = container.querySelector('tbody tr')! as HTMLElement
      expect(firstRow).toHaveAttribute('tabindex', '0')
      fireEvent.keyDown(firstRow, { key: 'Enter' })
      expect(onRowClick).toHaveBeenCalledWith(dataSource[0], 0)
      fireEvent.keyDown(firstRow, { key: ' ' })
      expect(onRowClick).toHaveBeenCalledTimes(2)
    })

    it('exposes aria-selected on rows and leaves non-interactive rows unfocusable (C21)', () => {
      const { container, rerender } = render(
        <Table
          columns={columns}
          dataSource={dataSource}
          rowKey="id"
          rowSelection={{ type: 'checkbox', selectedRowKeys: [1] }}
        />
      )
      const rows = container.querySelectorAll('tbody tr')
      expect(rows[0]).toHaveAttribute('aria-selected', 'true')
      expect(rows[1]).toHaveAttribute('aria-selected', 'false')
      expect(rows[0]).not.toHaveAttribute('tabindex')

      rerender(<Table columns={columns} dataSource={dataSource} />)
      const plainRow = container.querySelector('tbody tr')!
      expect(plainRow).toHaveAttribute('tabindex', '0')
      expect(plainRow).not.toHaveAttribute('aria-selected')
    })

    it('should call onChange with combined state', async () => {
      const onChange = vi.fn()

      const sortableColumns: TableColumn[] = [{ key: 'name', title: 'Name', sortable: true }]

      const { getByText } = render(
        <Table columns={sortableColumns} dataSource={dataSource} onChange={onChange} />
      )

      const nameHeader = getByText('Name')
      await fireEvent.click(nameHeader.closest('th')!.querySelector('[data-tiger-table-sort]')!)

      expect(onChange).toHaveBeenCalledWith(
        expect.objectContaining({
          sort: expect.objectContaining({
            key: 'name',
            direction: 'asc'
          })
        })
      )
    })

    it('does not mount a header menu for empty sorts and still multi-sorts from headers', async () => {
      const sortableColumns: TableColumn[] = [
        { key: 'name', title: 'Name', sortable: true },
        { key: 'age', title: 'Age', sortable: true }
      ]
      const rows = [
        { id: 1, name: 'b', age: 1 },
        { id: 2, name: 'a', age: 2 },
        { id: 3, name: 'a', age: 1 }
      ]
      const { container } = render(
        <Table
          columns={sortableColumns}
          dataSource={rows}
          rowKey="id"
          pagination={false}
          sorts={[]}
        />
      )
      expect(container.querySelector('[data-tiger-header-menu]')).toBeNull()
      const sortButtons = container.querySelectorAll('[data-tiger-table-sort]')
      await fireEvent.click(sortButtons[0]!)
      await fireEvent.click(sortButtons[1]!)
      const body = [...container.querySelectorAll('tbody tr')].map((row) =>
        [...row.querySelectorAll('td')].map((cell) => (cell.textContent ?? '').trim()).join('|')
      )
      expect(body).toEqual(['a|1', 'a|2', 'b|1'])
    })

    it('moves grid focus and tabindex across virtual row and column windows', () => {
      const wide: TableColumn[] = Array.from({ length: 8 }, (_, index) => ({
        key: `c${index}`,
        title: `C${index}`,
        width: 100
      }))
      const rows = Array.from({ length: 8 }, (_, index) => ({
        id: index,
        ...Object.fromEntries(wide.map((column) => [column.key, `${column.key}-${index}`]))
      }))
      const { container } = render(
        <Table
          columns={wide}
          dataSource={rows}
          pagination={false}
          grid
          virtual
          virtualHeight={80}
          virtualItemHeight={40}
          virtualizeColumns
          columnWidths={{ c0: 130, c1: 90, c7: 150 }}
          width={200}
          overscan={0}
        />
      )
      const table = container.querySelector('table')!
      const scroller = table.parentElement!
      expect(container.querySelector('colgroup col:last-child')).toHaveStyle('width: 650px')
      const start = container.querySelector<HTMLElement>('[data-tiger-grid-cell="0-0"]')!
      start.focus()
      fireEvent.keyDown(start, { key: 'ArrowRight' })
      const edge = container.querySelector<HTMLElement>('[data-tiger-grid-cell="0-1"]')!
      expect(edge).toHaveFocus()
      expect(edge).toHaveAttribute('tabindex', '0')
      expect(container.querySelector('[data-tiger-grid-cell="0-2"]')).toBeNull()

      fireEvent.keyDown(edge, { key: 'ArrowRight' })
      const nextColumn = container.querySelector<HTMLElement>('[data-tiger-grid-cell="0-2"]')!
      expect(nextColumn).toHaveTextContent('c2-0')
      expect(nextColumn).toHaveFocus()
      expect(nextColumn).toHaveAttribute('tabindex', '0')
      expect(scroller.scrollLeft).toBe(220)

      fireEvent.keyDown(nextColumn, { key: 'ArrowDown' })
      const lastRow = container.querySelector<HTMLElement>('[data-tiger-grid-cell="1-2"]')!
      expect(lastRow).toHaveFocus()
      expect(container.querySelector('[data-tiger-grid-cell="2-2"]')).toBeNull()
      fireEvent.keyDown(lastRow, { key: 'ArrowDown' })
      const nextRow = container.querySelector<HTMLElement>('[data-tiger-grid-cell="2-2"]')!
      expect(nextRow).toHaveTextContent('c2-2')
      expect(nextRow).toHaveFocus()
      expect(nextRow).toHaveAttribute('tabindex', '0')
      expect(lastRow).toHaveAttribute('tabindex', '-1')
      expect(table.querySelectorAll('td[tabindex="0"]')).toHaveLength(1)
      expect(scroller.scrollTop).toBeGreaterThan(0)
    })

    it('moves grid focus or the active descendant to the next cell on ArrowRight', () => {
      const { container } = render(
        <Table
          columns={[
            { key: 'name', title: 'Name' },
            { key: 'age', title: 'Age' }
          ]}
          dataSource={[
            { id: 1, name: 'Ada', age: 1 },
            { id: 2, name: 'Bea', age: 2 }
          ]}
          rowKey="id"
          pagination={false}
          grid
        />
      )
      const table = container.querySelector('table')!
      const cells = container.querySelector('tbody tr')!.querySelectorAll('td')
      const start = cells[0] as HTMLElement
      start.focus()
      fireEvent.keyDown(start, { key: 'ArrowRight' })
      const activeId = table.getAttribute('aria-activedescendant')
      const active = activeId
        ? container.querySelector('#' + CSS.escape(activeId))
        : document.activeElement
      expect(active).toBe(cells[1])
    })
  })

  describe('Expandable Rows', () => {
    const expandableConfig = {
      expandedRowRender: (record: Record<string, unknown>) => (
        <div className="expanded-content">Details for {record.name as string}</div>
      )
    }
    it('should expand row on clicking expand button', async () => {
      const { getAllByRole, getByText } = render(
        <Table columns={columns} dataSource={dataSource} expandable={expandableConfig} />
      )

      const expandButtons = getAllByRole('button', { name: /expand row/i })
      await fireEvent.click(expandButtons[0])

      expect(getByText('Details for John Doe')).toBeInTheDocument()
    })
    it('should support controlled expandedRowKeys', () => {
      const { getByText, queryByText } = render(
        <Table
          columns={columns}
          dataSource={dataSource}
          expandable={{
            ...expandableConfig,
            expandedRowKeys: [2]
          }}
        />
      )

      expect(queryByText('Details for John Doe')).not.toBeInTheDocument()
      expect(getByText('Details for Jane Smith')).toBeInTheDocument()
    })

    it('should call onExpandChange callback', async () => {
      const onExpandChange = vi.fn()

      const { getAllByRole } = render(
        <Table
          columns={columns}
          dataSource={dataSource}
          expandable={expandableConfig}
          onExpandChange={onExpandChange}
        />
      )

      const expandButtons = getAllByRole('button', { name: /expand row/i })
      await fireEvent.click(expandButtons[0])

      expect(onExpandChange).toHaveBeenCalledWith(
        [1],
        expect.objectContaining({ id: 1, name: 'John Doe' }),
        true
      )
    })

    it('should respect rowExpandable function', () => {
      const { getAllByRole } = render(
        <Table
          columns={columns}
          dataSource={dataSource}
          expandable={{
            ...expandableConfig,
            rowExpandable: (record) => (record.age as number) !== 32
          }}
        />
      )

      // Only 2 out of 3 rows should have expand buttons (Jane age=32 excluded)
      const expandButtons = getAllByRole('button', { name: /expand row/i })
      expect(expandButtons.length).toBe(2)
    })

    it('should expand row by clicking entire row when expandRowByClick is true', async () => {
      const { getByText } = render(
        <Table
          columns={columns}
          dataSource={dataSource}
          expandable={{
            ...expandableConfig,
            expandRowByClick: true
          }}
        />
      )

      // Click the row (via a cell)
      await fireEvent.click(getByText('John Doe'))

      expect(getByText('Details for John Doe')).toBeInTheDocument()
    })

    it('should reuse cached row keys when expanding by row click', async () => {
      const rowKey = vi.fn((record: Record<string, unknown>) => record.id as number)

      const { getByText } = render(
        <Table
          columns={columns}
          dataSource={dataSource}
          rowKey={rowKey}
          pagination={false}
          expandable={{
            ...expandableConfig,
            expandRowByClick: true
          }}
        />
      )

      expect(rowKey).toHaveBeenCalledTimes(dataSource.length)

      await fireEvent.click(getByText('John Doe'))

      expect(getByText('Details for John Doe')).toBeInTheDocument()
      expect(rowKey).toHaveBeenCalledTimes(dataSource.length)
    })
    it('should set aria-expanded attribute on expand button', async () => {
      const { getAllByRole } = render(
        <Table columns={columns} dataSource={dataSource} expandable={expandableConfig} />
      )

      const expandButtons = getAllByRole('button', { name: /expand row/i })
      expect(expandButtons[0].getAttribute('aria-expanded')).toBe('false')

      await fireEvent.click(expandButtons[0])

      const collapseButton = getAllByRole('button', { name: /collapse row/i })[0]
      expect(collapseButton.getAttribute('aria-expanded')).toBe('true')
    })
  })

  // --- v0.6.0 Table upgrade tests ---

  describe('v0.6.0 - Advanced Filtering', () => {
    it('should filter data with advanced rules', () => {
      const { queryByText } = render(
        <Table
          columns={columns}
          dataSource={dataSource}
          filterMode="advanced"
          advancedFilterRules={[
            { column: 'name', operator: 'equals', value: 'John Doe' },
            { column: 'name', operator: 'equals', value: '', logic: 'or' }
          ]}
          pagination={false}
        />
      )

      expect(queryByText('John Doe')).toBeInTheDocument()
      expect(queryByText('Jane Smith')).not.toBeInTheDocument()
      expect(queryByText('Bob Johnson')).not.toBeInTheDocument()
    })
  })

  describe('v0.6.0 - Editable Cells', () => {
    it('should enter edit mode on double-click', () => {
      const { container, getByText } = render(
        <Table columns={columns} dataSource={dataSource} editable={true} pagination={false} />
      )

      const cell = getByText('John Doe')
      fireEvent.doubleClick(cell.closest('td')!)

      const input = container.querySelector('input[class]')
      expect(input).toBeInTheDocument()
      expect((input as HTMLInputElement).value).toBe('John Doe')
    })
  })

  describe('v0.6.0 - Summary Row', () => {
    it('should render summary row when summaryRow.show is true', () => {
      const { container } = render(
        <Table
          columns={columns}
          dataSource={dataSource}
          summaryRow={{ show: true, data: { name: 'Total', age: '105', email: '-' } }}
          pagination={false}
        />
      )

      const tfoot = container.querySelector('tfoot')
      expect(tfoot).toBeInTheDocument()
      expect(tfoot!.textContent).toContain('Total')
    })
  })

  describe('v0.6.0 - Row Grouping', () => {
    const groupData = [
      { id: 1, name: 'Alice', age: 25, email: 'a@test.com', dept: 'Engineering' },
      { id: 2, name: 'Bob', age: 30, email: 'b@test.com', dept: 'Design' },
      { id: 3, name: 'Charlie', age: 35, email: 'c@test.com', dept: 'Engineering' }
    ]

    const groupColumns: TableColumn[] = [
      { key: 'name', title: 'Name' },
      { key: 'dept', title: 'Dept' }
    ]

    it('should render group headers when groupBy is set', () => {
      const { container } = render(
        <Table columns={groupColumns} dataSource={groupData} groupBy="dept" pagination={false} />
      )

      const tbody = container.querySelector('tbody')
      expect(tbody).toBeInTheDocument()
      expect(tbody!.textContent).toContain('Engineering')
      expect(tbody!.textContent).toContain('Design')
    })
  })

  describe('v0.6.0 - Export', () => {
    it('reads each plain CSV cell once when exporting all rows', () => {
      const onExport = vi.fn()
      let reads = 0
      const rows = [1, 2].map((id) => ({
        id,
        get name() {
          return `=${++reads}`
        }
      }))
      const { getByText } = render(
        <Table
          columns={[{ key: 'name', title: 'Name' }]}
          dataSource={rows}
          pagination={{ pageSize: 1 }}
          exportable
          onExport={onExport}
        />
      )

      reads = 0
      fireEvent.click(getByText('Export CSV'))
      expect(reads).toBe(2)
      expect(onExport).toHaveBeenCalledExactlyOnceWith("\uFEFFName\r\n'=1\r\n'=2")
    })

    it('exports formatted and raw columns for selected rows across pages', () => {
      const onExport = vi.fn()
      const skipped = vi.fn(() => 'skip')
      const { getByText } = render(
        <Table
          columns={[
            {
              key: 'label',
              dataKey: 'name',
              title: 'Label',
              cellFormatter: (value, row) => `=${row.id}:${value}`
            },
            { key: 'name', title: 'Name' },
            { key: 'age', title: 'Age', cellFormatter: skipped },
            { key: 'action', title: 'Action', render: () => 'edit', cellFormatter: skipped }
          ]}
          hiddenColumnKeys={['age']}
          dataSource={dataSource}
          exportable
          exportScope="selected"
          rowSelection={{ selectedRowKeys: [1, 3, 99] }}
          pagination={{ pageSize: 1 }}
          onExport={onExport}
        />
      )

      fireEvent.click(getByText('Export CSV'))
      expect(onExport).toHaveBeenCalledExactlyOnceWith(
        "\uFEFFLabel,Name\r\n'=1:John Doe,John Doe\r\n'=3:Bob Johnson,Bob Johnson"
      )
      expect(skipped).not.toHaveBeenCalled()
    })
  })

  describe('v0.6.0 - Column Draggable', () => {
    it('should set draggable attribute on headers when columnDraggable is true', () => {
      const { container } = render(
        <Table
          columns={columns}
          dataSource={dataSource}
          columnDraggable={true}
          pagination={false}
        />
      )

      const headers = container.querySelectorAll('thead th')
      headers.forEach((th) => {
        expect(th.getAttribute('draggable')).toBe('true')
      })
    })
  })

  describe('v0.6.0 - Row Draggable', () => {
    it('should emit reordered rows when dropping a row', () => {
      const onRowOrderChange = vi.fn()
      const { container } = render(
        <Table
          columns={columns}
          dataSource={dataSource}
          rowDraggable={true}
          pagination={false}
          onRowOrderChange={onRowOrderChange}
        />
      )

      const handle = container.querySelector('tbody tr button[draggable="true"]')!
      expect(handle).toBeTruthy()
      const rows = container.querySelectorAll('tbody tr')

      fireEvent.dragStart(handle)
      fireEvent.dragOver(rows[2])
      fireEvent.drop(rows[2])

      expect(onRowOrderChange).toHaveBeenCalledWith([dataSource[1], dataSource[2], dataSource[0]])
    })
  })
})

describe('R11 regressions', () => {
  it('commits the typed number on Enter and blur, not the pre-edit value (F10)', () => {
    const onCellChange = vi.fn()
    const editColumns: TableColumn[] = [{ key: 'qty', title: 'Qty', edit: 'number' }]
    const { container, getByText } = render(
      <Table
        columns={editColumns}
        dataSource={[{ id: 1, qty: 10 }]}
        rowKey="id"
        pagination={false}
        onCellChange={onCellChange}
      />
    )

    fireEvent.doubleClick(getByText('10').closest('td')!)
    const input = container.querySelector('input')!
    fireEvent.change(input, { target: { value: '25' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onCellChange).toHaveBeenCalledTimes(1)
    expect(onCellChange.mock.calls[0][2]).toBe(25)
    expect((onCellChange.mock.calls[0][3] as Array<{ qty: number }>)[0].qty).toBe(25)

    fireEvent.doubleClick(getByText('10').closest('td')!)
    const inputAgain = container.querySelector('input')!
    fireEvent.change(inputAgain, { target: { value: '30' } })
    fireEvent.blur(inputAgain)
    expect(onCellChange).toHaveBeenCalledTimes(2)
    expect(onCellChange.mock.calls[1][2]).toBe(30)
  })
})

describe('O192 body column entries reuse', () => {
  it('builds column entries once per body render without column window and keeps first indexOf positions', () => {
    const colA: TableColumn = { key: 'a', title: 'A' }
    const cols = Array.from({ length: 19 }, (_, i) => colA)
    cols[2] = { key: 'c', title: 'C' }
    cols[18] = colA
    const rows = Array.from({ length: 30 }, (_, i) => ({ id: i, a: `a${i}`, c: `c${i}` }))

    tableEntrySpy.count = 0
    const { container } = render(
      <Table
        columns={cols}
        dataSource={rows}
        rowKey="id"
        pagination={false}
        virtualizeColumns={false}
        grid
      />
    )

    // Header renders once and body renders once (summary is off).
    expect(tableEntrySpy.count).toBe(2)
    const bodyRows = container.querySelectorAll('tbody tr[data-tiger-table-row-index]')
    expect(bodyRows).toHaveLength(30)
    expect(bodyRows[0].querySelector('td')?.getAttribute('data-tiger-grid-cell')).toBe('0-0')
    expect(cols.indexOf(colA)).toBe(0)
    expect(bodyRows[0].lastElementChild?.getAttribute('data-tiger-grid-cell')).toBe('0-0')
    expect(bodyRows[29].children[2]?.getAttribute('data-tiger-grid-cell')).toBe('29-2')
    expect(container.querySelector('colgroup')).toBeNull()
  })
})

describe('D049 lazy table tree in card mode', () => {
  const d049Rows = Array.from({ length: 40 }, (_, i) => ({
    id: 'r' + i,
    a: 'A' + i,
    b: i,
    c: 'C' + i,
    d: i + 1
  }))
  const d049Keys = ['a', 'b', 'c', 'd']

  function makeD049Counters() {
    const cellCalls = [0, 0, 0, 0]
    const headerCalls = [0, 0]
    const summaryReads = { count: 0 }
    const summaryData: Record<string, unknown> = {}
    d049Keys.forEach((key, i) => {
      Object.defineProperty(summaryData, key, {
        enumerable: true,
        get() {
          summaryReads.count++
          return i
        }
      })
    })
    const cols: TableColumn[] = d049Keys.map((key, i) => ({
      key,
      title: 'H' + key,
      cardTitle: i === 0,
      render: (record) => {
        cellCalls[i]++
        return String(record[key])
      },
      renderHeader:
        i < 2
          ? () => {
              headerCalls[i]++
              return 'RH' + key
            }
          : undefined
    }))
    return { cols, cellCalls, headerCalls, summaryReads, summaryData }
  }

  it('skips hidden table renderers in card mode and preserves them in visible table mode', () => {
    const cardCounters = makeD049Counters()
    const { container, rerender } = render(
      <Table
        columns={cardCounters.cols}
        dataSource={d049Rows}
        rowKey="id"
        responsiveMode="card"
        cardViewport
        cardItemHeight={40}
        virtualHeight={120}
        pagination={false}
        rowSelection={{ type: 'checkbox' }}
        cardSelectionPosition="title-inline"
        summaryRow={{ show: true, data: cardCounters.summaryData }}
      />
    )

    expect(container.querySelector('table')).toBeNull()
    const windowAttr = container
      .querySelector('[data-tiger-table-mobile="card"]')!
      .getAttribute('data-tiger-card-window')!
    const [start, end] = windowAttr.split('-').map(Number)
    const mountedCards = end - start
    expect(container.querySelectorAll('[data-tiger-card-item]')).toHaveLength(mountedCards)
    expect(cardCounters.cellCalls).toEqual(d049Keys.map(() => mountedCards))
    expect(cardCounters.headerCalls).toEqual([0, 0])
    expect(cardCounters.summaryReads.count).toBe(0)

    cardCounters.cellCalls.fill(0)
    rerender(
      <Table
        columns={cardCounters.cols}
        dataSource={d049Rows}
        rowKey="id"
        responsiveMode="card"
        cardViewport
        cardFieldGap="gap-6"
        cardItemHeight={40}
        virtualHeight={120}
        pagination={false}
        rowSelection={{ type: 'checkbox' }}
        cardSelectionPosition="title-inline"
        summaryRow={{ show: true, data: cardCounters.summaryData }}
      />
    )
    expect(cardCounters.cellCalls).toEqual(d049Keys.map(() => mountedCards))
    expect(cardCounters.headerCalls).toEqual([0, 0])
    expect(cardCounters.summaryReads.count).toBe(0)

    cardCounters.cellCalls.fill(0)
    rerender(
      <Table
        columns={cardCounters.cols}
        dataSource={d049Rows}
        rowKey="id"
        responsiveMode="card"
        cardViewport={false}
        pagination={false}
        summaryRow={{ show: true, data: cardCounters.summaryData }}
      />
    )
    expect(container.querySelector('table')).toBeInTheDocument()
    expect(container.querySelectorAll('tbody tr')).toHaveLength(d049Rows.length)
    expect(cardCounters.cellCalls).toEqual([40, 40, 40, 40])
    expect(cardCounters.headerCalls).toEqual([1, 1])
    expect(cardCounters.summaryReads.count).toBe(4)
  })

  it('skips hidden table renderers with custom renderCard and during SSR', () => {
    const cardCounters = makeD049Counters()
    const { container } = render(
      <Table
        columns={cardCounters.cols}
        dataSource={d049Rows}
        rowKey="id"
        responsiveMode="card"
        cardViewport
        pagination={false}
        renderCard={({ record }) => <div data-custom-card="">{String(record.a)}</div>}
        summaryRow={{ show: true, data: cardCounters.summaryData }}
      />
    )
    expect(container.querySelectorAll('[data-custom-card]')).toHaveLength(d049Rows.length)
    expect(cardCounters.cellCalls).toEqual([0, 0, 0, 0])
    expect(cardCounters.headerCalls).toEqual([0, 0])
    expect(cardCounters.summaryReads.count).toBe(0)

    for (const cardViewport of [undefined, true, false] as const) {
      const ssrCounters = makeD049Counters()
      const html = renderToString(
        <Table
          columns={ssrCounters.cols}
          dataSource={d049Rows}
          rowKey="id"
          responsiveMode="card"
          cardViewport={cardViewport}
          pagination={false}
          rowSelection={{ type: 'checkbox' }}
          cardSelectionPosition="title-inline"
          summaryRow={{ show: true, data: ssrCounters.summaryData }}
        />
      )
      if (cardViewport === true) {
        expect(html).not.toContain('<table')
        expect(ssrCounters.cellCalls).toEqual(d049Keys.map(() => d049Rows.length))
        expect(ssrCounters.headerCalls).toEqual([0, 0])
        expect(ssrCounters.summaryReads.count).toBe(0)
      } else {
        expect(html).toContain('<table')
        expect(ssrCounters.cellCalls).toEqual([40, 40, 40, 40])
        expect(ssrCounters.headerCalls).toEqual([1, 1])
        expect(ssrCounters.summaryReads.count).toBe(4)
      }
    }
  })
})
