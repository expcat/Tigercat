/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import { renderToString } from '@vue/server-renderer'
import { nextTick, h } from 'vue'
import { Table } from '@expcat/tigercat-vue/Table'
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
import { renderWithProps, expectNoA11yViolationsIsolated } from '../utils'

const columns = [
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

async function renderSettled(
  props: Record<string, unknown>,
  options?: Parameters<typeof renderWithProps>[2]
) {
  const rendered = renderWithProps(Table, props, options)
  await nextTick()
  return rendered
}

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
    it('omits empty style attributes on the wrapper, table, header and body cells during SSR', async () => {
      const html = await renderToString(h(Table, { columns, dataSource }))
      expect(html).toContain('<table')
      expect(html).toContain('<th')
      expect(html).toContain('<td')
      expect(html).not.toContain('style=""')

      const withEmptyAttr = await renderToString(
        h(Table, { columns, dataSource, style: {}, 'data-table-test': 'kept' })
      )
      expect(withEmptyAttr).toContain('data-table-test="kept"')
      expect(withEmptyAttr).not.toContain('style=""')
    })

    it('should render column headers', async () => {
      const { getByText } = await renderSettled({
        columns,
        dataSource
      })

      expect(getByText('Name')).toBeInTheDocument()
      expect(getByText('Age')).toBeInTheDocument()
      expect(getByText('Email')).toBeInTheDocument()
    })

    it('should render data rows', async () => {
      const { getByText } = await renderSettled({
        columns,
        dataSource
      })

      expect(getByText('John Doe')).toBeInTheDocument()
      expect(getByText('Jane Smith')).toBeInTheDocument()
      expect(getByText('Bob Johnson')).toBeInTheDocument()
    })

    it('should render empty state when no data', async () => {
      const { getByText } = await renderSettled({
        columns,
        dataSource: []
      })

      expect(getByText('No data')).toBeInTheDocument()
    })

    it('should render custom empty text', async () => {
      const { getByText } = await renderSettled({
        columns,
        dataSource: [],
        emptyText: 'No records found'
      })

      expect(getByText('No records found')).toBeInTheDocument()
    })

    it('renders mobile card markup when responsiveMode is card', async () => {
      stubCardViewport(true)
      const { container, getAllByText } = await renderSettled({
        columns,
        dataSource: [dataSource[0]],
        responsiveMode: 'card',
        pagination: false
      })

      const cardList = container.querySelector('[data-tiger-table-mobile="card"]')
      expect(cardList).toBeInTheDocument()
      expect(container.querySelector('[data-tiger-table-layout="card"]')).toBeInTheDocument()
      expect(container.querySelector('table')).not.toBeInTheDocument()
      expect(getAllByText('Name')).toHaveLength(1)
    })

    it('keeps a single accessible table tree on the desktop card breakpoint', async () => {
      stubCardViewport(false)
      const { container, getAllByText } = await renderSettled({
        columns,
        dataSource,
        responsiveMode: 'card',
        pagination: false
      })

      expect(container.querySelector('table')).toBeInTheDocument()
      expect(container.querySelector('[data-tiger-table-mobile="card"]')).not.toBeInTheDocument()
      expect(getAllByText('Name')).toHaveLength(1)
    })

    it('hides hideInCard columns in card mode while keeping them in the table', async () => {
      stubCardViewport(true)
      const { container } = await renderSettled({
        columns: [
          { key: 'name', title: 'Name' },
          { key: 'age', title: 'Age', hideInCard: true }
        ],
        dataSource,
        responsiveMode: 'card',
        pagination: false
      })

      const cardList = container.querySelector('[data-tiger-table-mobile="card"]')!
      expect(cardList.textContent).not.toContain('Age')
      expect(cardList.textContent).toContain('Name')
    })

    it('orders card body columns by cardPriority', async () => {
      stubCardViewport(true)
      const { container } = await renderSettled({
        columns: [
          { key: 'name', title: 'Name', cardPriority: 2 },
          { key: 'age', title: 'Age', cardPriority: 1 }
        ],
        dataSource: [dataSource[0]],
        responsiveMode: 'card',
        pagination: false
      })

      const labels = Array.from(
        container.querySelectorAll('[data-tiger-table-mobile="card"] .uppercase')
      ).map((node) => node.textContent)
      expect(labels).toEqual(['Age', 'Name'])
    })

    it('renders a cardTitle column as the card heading instead of a row', async () => {
      stubCardViewport(true)
      const { container } = await renderSettled({
        columns: [
          { key: 'name', title: 'Name', cardTitle: true },
          { key: 'age', title: 'Age' }
        ],
        dataSource: [dataSource[0]],
        responsiveMode: 'card',
        pagination: false
      })

      const card = container.querySelector('[data-tiger-table-mobile="card"] > div')!
      expect(card.querySelector('.font-semibold')?.textContent).toBe('John Doe')
      const labels = Array.from(card.querySelectorAll('.uppercase')).map((n) => n.textContent)
      expect(labels).toEqual(['Age'])
    })

    it('reaches the end of a card window on scroll and falls back when unscrollable', async () => {
      const rows = Array.from({ length: 30 }, (_, index) => ({ id: index, name: `row-${index}` }))
      const props = {
        columns: [{ key: 'name', title: 'Name', cardTitle: true }],
        dataSource: rows,
        rowKey: 'id',
        pagination: false as const,
        responsiveMode: 'card' as const,
        cardViewport: true,
        cardItemHeight: 40,
        virtualHeight: 120
      }
      const { container } = await renderSettled(props)
      const cardList = container.querySelector('[data-tiger-table-mobile="card"]')!
      const initialWindow = cardList.getAttribute('data-tiger-card-window')
      expect(initialWindow).toBeTruthy()
      expect(initialWindow).not.toBe('0-30')
      expect(container.textContent).toContain('row-0')
      expect(container.textContent).not.toContain('row-29')

      const scrollport = cardList.querySelector<HTMLElement>('[data-tiger-card-scrollport]')
      const target = scrollport ?? cardList
      target.scrollTop = 100000
      await fireEvent.scroll(target)
      await nextTick()
      expect(container.textContent).toContain('row-29')
      expect(scrollport).toBeTruthy()
      Object.defineProperty(scrollport!, 'clientHeight', { value: 120, configurable: true })
      scrollport!.scrollTop = 100000
      await fireEvent.scroll(scrollport!)
      await nextTick()

      expect(container.textContent).toContain('row-29')
      const endWindow = cardList.getAttribute('data-tiger-card-window')!
      expect(endWindow).not.toBe(initialWindow)
      expect(Number(endWindow.split('-')[1])).toBe(30)

      const fallback = await renderSettled({ ...props, virtualHeight: 0 })
      const fallbackList = fallback.container.querySelector('[data-tiger-table-mobile="card"]')!
      expect(fallbackList.getAttribute('data-tiger-card-window')).toBeNull()
      expect(fallbackList.querySelector('[data-tiger-card-scrollport]')).toBeNull()
      expect(fallback.container.textContent).toContain('row-29')
    })

    it('restores card scrollTop when patch clamps it and keeps late native scroll in sync', async () => {
      const rows = Array.from({ length: 30 }, (_, index) => ({ id: index, name: 'row-' + index }))
      const { container } = await renderSettled({
        columns: [{ key: 'name', title: 'Name', cardTitle: true }],
        dataSource: rows,
        rowKey: 'id',
        pagination: false as const,
        responsiveMode: 'card' as const,
        cardViewport: true,
        cardItemHeight: 40,
        virtualHeight: 120
      })
      const cardList = container.querySelector('[data-tiger-table-mobile="card"]')!
      const scrollport = cardList.querySelector<HTMLElement>('[data-tiger-card-scrollport]')!
      Object.defineProperty(scrollport, 'clientHeight', { value: 120, configurable: true })
      Object.defineProperty(scrollport, 'scrollHeight', { value: 1968, configurable: true })

      const targetTop = 1968 - 120
      const clampedTop = 1704 - 120
      scrollport.scrollTop = targetTop
      scrollport.dispatchEvent(new Event('scroll'))
      scrollport.scrollTop = clampedTop
      await nextTick()
      await nextTick()

      expect(scrollport.scrollTop).toBe(targetTop)
      expect(cardList.getAttribute('data-tiger-card-window')?.split('-')[1]).toBe('30')
      expect(container.textContent).toContain('row-29')

      await fireEvent.scroll(scrollport)
      await nextTick()
      expect(scrollport.scrollTop).toBe(targetTop)
      expect(cardList.getAttribute('data-tiger-card-window')?.split('-')[1]).toBe('30')
      expect(container.textContent).toContain('row-29')

      scrollport.scrollTop = 660
      await fireEvent.scroll(scrollport)
      await nextTick()
      expect(scrollport.scrollTop).toBe(660)
      expect(cardList.getAttribute('data-tiger-card-window')).not.toBe('26-30')
    })

    it('exposes a focusable labeled card scrollport without rowSelection or row clicks', async () => {
      const rows = Array.from({ length: 30 }, (_, index) => ({ id: index, name: `row-${index}` }))
      const props = {
        columns: [{ key: 'name', title: 'Name', cardTitle: true }],
        dataSource: rows,
        rowKey: 'id',
        pagination: false as const,
        responsiveMode: 'card' as const,
        cardViewport: true,
        cardItemHeight: 40,
        virtualHeight: 120
      }
      const { container, rerender } = await renderSettled(props)
      const cardList = container.querySelector('[data-tiger-table-mobile="card"]')!
      const scrollport = cardList.querySelector<HTMLElement>('[data-tiger-card-scrollport]')!
      expect(scrollport).toBeTruthy()
      expect(scrollport.getAttribute('tabindex')).toBe('0')
      expect(scrollport.getAttribute('role')).toBe('region')
      expect(scrollport.getAttribute('aria-label')).toBe('Data table')
      expect(container.textContent).not.toContain('row-29')
      Object.defineProperty(scrollport, 'clientHeight', { value: 120, configurable: true })
      Object.defineProperty(scrollport, 'scrollHeight', { value: 1968, configurable: true })

      const axeOptions = {
        runOnly: { type: 'tag' as const, values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }
      }
      await expectNoA11yViolationsIsolated(container, axeOptions)

      scrollport.scrollTop = 100000
      await fireEvent.scroll(scrollport)
      await nextTick()
      expect(container.textContent).toContain('row-29')
      expect(scrollport.getAttribute('tabindex')).toBe('0')
      expect(scrollport.getAttribute('role')).toBe('region')
      expect(scrollport.getAttribute('aria-label')).toBe('Data table')
      await expectNoA11yViolationsIsolated(container, axeOptions)

      await rerender({ ...props, ariaLabel: 'Custom cards' })
      await nextTick()
      expect(scrollport.getAttribute('aria-label')).toBe('Custom cards')
    })

    it('respects a configurable cardBreakpoint', async () => {
      stubCardViewport(true)
      const { container } = await renderSettled({
        columns,
        dataSource,
        responsiveMode: 'card',
        cardBreakpoint: 'md',
        pagination: false
      })

      expect(container.querySelector('[data-tiger-table-layout="card"]')).toBeInTheDocument()
      expect(container.querySelector('[data-tiger-table-mobile="card"]')).toBeInTheDocument()
      expect(container.querySelector('table')).not.toBeInTheDocument()
    })

    it('uses the default card field gap, overridable via cardFieldGap', async () => {
      stubCardViewport(true)
      const cardColumns: TableColumn[] = [
        { key: 'name', title: 'Name', cardTitle: true },
        { key: 'email', title: 'Email', cardGrid: { colSpan: 6 } }
      ]

      const def = await renderSettled({
        columns: cardColumns,
        dataSource: [dataSource[0]],
        responsiveMode: 'card',
        pagination: false
      })
      expect(
        def.container.querySelector('[data-tiger-table-mobile="card"] .grid-cols-12')
      ).toHaveClass('gap-3')

      const custom = await renderSettled({
        columns: cardColumns,
        dataSource: [dataSource[0]],
        responsiveMode: 'card',
        cardFieldGap: 'gap-1',
        pagination: false
      })
      const grid = custom.container.querySelector('[data-tiger-table-mobile="card"] .grid-cols-12')!
      expect(grid).toHaveClass('gap-1')
      expect(grid).not.toHaveClass('gap-3')
    })

    it('renders configured card fields in a responsive grid layout', async () => {
      stubCardViewport(true)
      const cardColumns: TableColumn[] = [
        { key: 'name', title: 'Name', cardTitle: true },
        { key: 'email', title: 'Email', cardGrid: { colSpan: 6, labelPosition: 'top' } },
        { key: 'age', title: 'Age', cardGrid: { colSpan: 4, hideLabel: true } }
      ]
      const { container } = await renderSettled({
        columns: cardColumns,
        dataSource: [dataSource[0]],
        responsiveMode: 'card',
        pagination: false
      })

      const grid = container.querySelector('[data-tiger-table-mobile="card"] .grid-cols-12')!
      const [emailField, ageField] = Array.from(grid.children) as HTMLElement[]

      expect(grid).toHaveClass('grid', 'grid-cols-12')
      expect(emailField).toHaveClass('col-span-12', 'sm:col-span-6')
      expect(emailField.querySelector('.mb-1')).toHaveTextContent('Email')
      expect(ageField).toHaveClass('col-span-12', 'sm:col-span-4')
      expect(ageField).toHaveTextContent('28')
      expect(ageField).not.toHaveTextContent('Age')
    })

    it('uses cardLayout ahead of column-level cardGrid options', async () => {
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
      const { container } = await renderSettled({
        columns: cardColumns,
        dataSource: [dataSource[0]],
        responsiveMode: 'card',
        pagination: false,
        cardLayout: [
          {
            key: 'email',
            colSpan: 3,
            rowSpan: 2,
            labelPosition: 'top',
            divider: true,
            labelClassName: 'layout-label',
            valueClassName: 'layout-value'
          }
        ]
      })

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

    it('supports inline selection controls and configurable card padding', async () => {
      stubCardViewport(true)
      const { container, getByLabelText } = await renderSettled({
        columns: [
          { key: 'name', title: 'Name', cardTitle: true },
          { key: 'age', title: 'Age' }
        ],
        dataSource: [dataSource[0]],
        responsiveMode: 'card',
        pagination: false,
        rowSelection: { type: 'checkbox' },
        cardSelectionPosition: 'title-inline',
        cardPadding: false,
        labels: { selectRowAriaLabel: 'Pick row {row}' }
      })

      const card = container.querySelector('[data-tiger-table-mobile="card"] > div:nth-child(2)')!
      const title = card.querySelector('.font-semibold')!
      expect(card).not.toHaveClass('p-3')
      expect(title).toHaveClass('flex', 'items-center')
      expect(title).toContainElement(getByLabelText('Pick row 1'))
    })

    it('uses custom card padding classes', async () => {
      stubCardViewport(true)
      const { container } = await renderSettled({
        columns,
        dataSource: [dataSource[0]],
        responsiveMode: 'card',
        pagination: false,
        cardPadding: 'p-4'
      })

      const card = container.querySelector('[data-tiger-table-mobile="card"] > div')!
      expect(card).toHaveClass('p-4')
      expect(card).not.toHaveClass('p-3')
    })

    it('uses table labels and themed selection controls in card mode', async () => {
      stubCardViewport(true)
      const onSelectionChange = vi.fn()
      const { getByText, getByLabelText, container } = await renderSettled({
        columns,
        dataSource: [dataSource[0]],
        responsiveMode: 'card',
        pagination: false,
        rowSelection: { type: 'checkbox' },
        expandable: { expandedRowRender: () => h('div', 'Expanded details') },
        labels: {
          expandText: 'More',
          collapseText: 'Less',
          selectAllText: 'All rows',
          selectRowAriaLabel: 'Pick row {row}'
        },
        onSelectionChange
      })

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

    it('renders Empty and custom card slot in card mode', async () => {
      stubCardViewport(true)
      const empty = await renderSettled({
        columns,
        dataSource: [],
        responsiveMode: 'card',
        pagination: false,
        labels: { emptyText: 'Nothing here' }
      })
      expect(empty.getAllByText('Nothing here')).toHaveLength(1)
      empty.unmount()

      const { getByTestId } = render(Table, {
        props: {
          columns,
          dataSource: [dataSource[0]],
          responsiveMode: 'card',
          pagination: false,
          cardClassName: 'custom-card'
        },
        slots: {
          card: ({ record }: { record: Record<string, unknown> }) =>
            h('div', { 'data-testid': 'custom-card' }, String(record.name))
        }
      })
      await nextTick()

      expect(getByTestId('custom-card')).toHaveTextContent('John Doe')
      expect(getByTestId('custom-card').closest('.custom-card')).toBeInTheDocument()
    })

    it('exposes a card-mode sort selector', async () => {
      stubCardViewport(true)
      const onSortChange = vi.fn()
      const sortableColumns = [
        { key: 'name', title: 'Name', sortable: true },
        { key: 'age', title: 'Age', sortable: true }
      ]
      const { container, getByText } = await renderSettled({
        columns: sortableColumns,
        dataSource,
        responsiveMode: 'card',
        pagination: false,
        onSortChange
      })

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

  describe('Props', async () => {
    it('should show border when bordered is true', async () => {
      const { container } = await renderSettled({
        columns,
        dataSource,
        bordered: true
      })

      // Border is on the wrapper div inside the main container
      const wrappers = container.querySelectorAll('div')
      const borderWrapper = Array.from(wrappers).find((div) => div.classList.contains('border'))
      expect(borderWrapper).toBeTruthy()
    })
    it('should disable pagination when pagination is false', async () => {
      const { container } = await renderSettled({
        columns,
        dataSource,
        pagination: false
      })

      const pagination = container.querySelector('.flex.items-center.justify-between')
      expect(pagination).not.toBeInTheDocument()
    })

    it('marks large non-virtual data sets with a virtual recommendation', async () => {
      const largeData = Array.from({ length: 4 }, (_, index) => ({
        id: index,
        name: `User ${index}`,
        age: index,
        email: `user${index}@example.com`
      }))

      const { container } = await renderSettled({
        columns,
        dataSource: largeData,
        pagination: false,
        autoVirtual: false,
        virtualThreshold: 4
      })

      expect(container.querySelector('[data-tiger-virtual-recommended="true"]')).toHaveAttribute(
        'data-tiger-virtual-threshold',
        '4'
      )
    })

    it('does not auto-enable virtual mode unless autoVirtual is set', async () => {
      const largeData = Array.from({ length: 4 }, (_, index) => ({
        id: index,
        name: `User ${index}`,
        age: index,
        email: `user${index}@example.com`
      }))

      const { container } = await renderSettled({
        columns,
        dataSource: largeData,
        pagination: false,
        virtualThreshold: 4
      })

      expect(container.querySelector('[data-tiger-virtual="enabled"]')).toBeNull()
      expect(container.querySelector('[data-tiger-virtual-recommended="true"]')).toBeTruthy()
    })

    it('auto-enables virtual mode when autoVirtual is true', async () => {
      const largeData = Array.from({ length: 4 }, (_, index) => ({
        id: index,
        name: `User ${index}`,
        age: index,
        email: `user${index}@example.com`
      }))

      const { container } = await renderSettled({
        columns,
        dataSource: largeData,
        pagination: false,
        autoVirtual: true,
        virtualThreshold: 4,
        virtualHeight: 100
      })

      expect(container.querySelector('[data-tiger-virtual="enabled"]')).toBeTruthy()
    })

    it('keeps virtual overflow on an inner scroller around the table, not export or Pagination', async () => {
      const rows = Array.from({ length: 15 }, (_, index) => ({
        id: index,
        name: `User ${index}`,
        age: index,
        email: `user${index}@example.com`
      }))

      const { container, getByText } = await renderSettled({
        columns,
        dataSource: rows,
        virtual: true,
        virtualHeight: 320,
        exportable: true
      })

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
      const { container, rerender } = await renderSettled({
        ...baseProps,
        virtual: true,
        virtualHeight: 200,
        size: 'sm'
      })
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
      await fireEvent.scroll(scrollport)
      expect(scrollport.tabIndex).toBe(0)
      await expectNoA11yViolationsIsolated(container, axeOptions)

      await rerender({ ...baseProps, virtual: false })
      const plainWrapper = container.querySelector('table')!.parentElement as HTMLElement
      expect(plainWrapper.getAttribute('role')).toBeNull()
      expect(plainWrapper.getAttribute('tabindex')).toBeNull()
      expect(plainWrapper.getAttribute('aria-label')).toBeNull()
    })

    it('pads the virtual window with borderless spacer rows', async () => {
      const rows = Array.from({ length: 40 }, (_, index) => ({
        id: index,
        name: `User ${index}`,
        age: index,
        email: `user${index}@example.com`
      }))
      const { container } = await renderSettled({
        columns,
        dataSource: rows,
        pagination: false,
        virtual: true,
        virtualHeight: 120,
        virtualItemHeight: 40
      })

      const spacer = container.querySelector('[data-tiger-table-virtual-spacer] td') as HTMLElement
      expect(spacer).toBeTruthy()
      expect(Number.parseFloat(spacer.style.height)).toBeGreaterThan(0)
    })
  })

  describe('Sorting', () => {
    it('renders a real sort button on sortable headers for keyboard access', async () => {
      const sortableColumns = [
        { key: 'name', title: 'Name', sortable: true },
        { key: 'age', title: 'Age' }
      ]

      const { getByText } = await renderSettled({
        columns: sortableColumns,
        dataSource
      })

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

    it('should emit sort-change event when clicking sortable column', async () => {
      const sortableColumns = [
        { key: 'name', title: 'Name', sortable: true },
        { key: 'age', title: 'Age' }
      ]

      const onSortChange = vi.fn()

      const { getByText } = render(Table, {
        props: {
          columns: sortableColumns,
          dataSource
        },
        attrs: {
          onSortChange
        }
      })

      const nameHeader = getByText('Name')
      const nameHeaderCell = nameHeader.closest('th')!
      const sortButton = nameHeaderCell.querySelector('[data-tiger-table-sort]')!
      expect(nameHeaderCell).toHaveAttribute('aria-sort', 'none')

      await fireEvent.click(sortButton)
      await nextTick()

      expect(onSortChange).toHaveBeenCalledWith({
        key: 'name',
        direction: 'asc'
      })

      expect(nameHeaderCell).toHaveAttribute('aria-sort', 'ascending')
    })

    it('emits page-change once when sorting resets an uncontrolled second page', async () => {
      const { getByText, queryByText, emitted } = await renderSettled({
        columns: [{ key: 'name', title: 'Name', sortable: true }],
        dataSource,
        pagination: { defaultCurrent: 2, defaultPageSize: 1, showSizeChanger: false }
      })

      expect(getByText('Jane Smith')).toBeInTheDocument()

      const sortButton = getByText('Name').closest('th')!.querySelector('[data-tiger-table-sort]')!
      await fireEvent.click(sortButton)

      expect(getByText('Bob Johnson')).toBeInTheDocument()
      expect(queryByText('Jane Smith')).not.toBeInTheDocument()
      expect(emitted()['change']).toEqual([
        [
          expect.objectContaining({
            sort: { key: 'name', direction: 'asc' },
            pagination: { current: 1, pageSize: 1 }
          })
        ]
      ])
      expect(emitted()['page-change']).toEqual([[{ current: 1, pageSize: 1 }]])
    })

    it('should toggle sort direction on multiple clicks', async () => {
      const sortableColumns = [{ key: 'name', title: 'Name', sortable: true }]

      const onSortChange = vi.fn()

      const { getByText } = render(Table, {
        props: {
          columns: sortableColumns,
          dataSource
        },
        attrs: {
          onSortChange
        }
      })

      const nameHeaderCell = getByText('Name').closest('th')!
      const sortButton = nameHeaderCell.querySelector('[data-tiger-table-sort]')!

      expect(nameHeaderCell).toHaveAttribute('aria-sort', 'none')

      // First click - asc
      await fireEvent.click(sortButton)
      await nextTick()
      expect(onSortChange).toHaveBeenCalledWith({
        key: 'name',
        direction: 'asc'
      })
      expect(nameHeaderCell).toHaveAttribute('aria-sort', 'ascending')

      // Second click - desc
      await fireEvent.click(sortButton)
      await nextTick()
      expect(onSortChange).toHaveBeenCalledWith({
        key: 'name',
        direction: 'desc'
      })
      expect(nameHeaderCell).toHaveAttribute('aria-sort', 'descending')

      // Third click - null (clear sort)
      await fireEvent.click(sortButton)
      await nextTick()
      expect(onSortChange).toHaveBeenCalledWith({
        key: null,
        direction: null
      })
      expect(nameHeaderCell).toHaveAttribute('aria-sort', 'none')
    })

    it('sorts and filters by dataKey when it differs from key', async () => {
      const splitColumns: TableColumn[] = [
        { key: 'nameCol', title: 'Name', dataKey: 'name', sortable: true },
        { key: 'ageCol', title: 'Age', dataKey: 'age', filter: { type: 'text' } }
      ]

      const { container, getByText } = await renderSettled({
        columns: splitColumns,
        dataSource,
        pagination: false
      })

      const nameHeaderCell = getByText('Name').closest('th')!
      const sortButton = nameHeaderCell.querySelector('[data-tiger-table-sort]')!
      await fireEvent.click(sortButton)
      await nextTick()

      const firstCell = container.querySelector('tbody tr td')
      expect(firstCell).toHaveTextContent('Bob Johnson')

      const filterInput = container.querySelector('thead input[type="text"]') as HTMLInputElement
      await fireEvent.input(filterInput, { target: { value: '32' } })
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
      await nextTick()

      const rows = container.querySelectorAll('tbody tr')
      expect(rows).toHaveLength(1)
      expect(rows[0]).toHaveTextContent('Jane Smith')
    })
  })

  describe('Filtering', async () => {
    it('should render filter input for columns with filter config', async () => {
      const filterColumns = [
        {
          key: 'name',
          title: 'Name',
          filter: { type: 'text', placeholder: 'Search...' }
        },
        { key: 'age', title: 'Age' }
      ]

      const { container } = await renderSettled({
        columns: filterColumns,
        dataSource
      })

      const filterInput = container.querySelector('input[type="text"]')
      expect(filterInput).toBeInTheDocument()
      expect(filterInput).toHaveAttribute('placeholder', 'Search...')
    })

    it('should render filter select for select type filter', async () => {
      const filterColumns = [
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

      const { container } = await renderSettled({
        columns: filterColumns,
        dataSource: [
          { id: 1, status: 'active' },
          { id: 2, status: 'inactive' }
        ]
      })

      const filterSelect = container.querySelector('select')
      expect(filterSelect).toBeInTheDocument()
    })

    it('binds controlled filters and names the filter control', async () => {
      const { getByLabelText, container } = await renderSettled({
        columns: [{ key: 'name', title: 'Name', filter: { type: 'text' } }],
        dataSource,
        filters: { name: 'Jane' },
        pagination: false
      })

      expect(getByLabelText('Filter Name')).toHaveValue('Jane')
      expect(container.querySelector('thead [data-tiger-table-filter]')).toBeInTheDocument()
    })

    it('sorts when the header cell is clicked', async () => {
      const onSortChange = vi.fn()
      const { getByText } = await renderSettled({
        columns: [{ key: 'name', title: 'Name', sortable: true }],
        dataSource,
        pagination: false,
        onSortChange
      })

      await fireEvent.click(getByText('Name').closest('th')!)
      expect(onSortChange).toHaveBeenCalledWith({ key: 'name', direction: 'asc' })
    })
  })

  describe('Pagination', async () => {
    it('should emit page-change event when clicking next button', async () => {
      const onPageChange = vi.fn()

      // Create enough data to have multiple pages
      const largeDataSource = Array.from({ length: 15 }, (_, i) => ({
        id: i + 1,
        name: `Person ${i + 1}`,
        age: 20 + i,
        email: `person${i + 1}@example.com`
      }))

      const { getByRole, getByText, queryByText } = render(Table, {
        props: {
          columns,
          dataSource: largeDataSource
        },
        attrs: {
          onPageChange
        }
      })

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

      render(Table, {
        props: {
          columns,
          dataSource: rows,
          pagination: { pageSize: 10, ellipsisJump: true },
          onPageChange
        }
      })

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
      expect(screen.getByText('Row 141')).toBeTruthy()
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

      const { container, rerender } = render(Table, {
        props: {
          columns,
          dataSource: rows,
          pagination: { pageSize: 10, ellipsisJump: false },
          onPageChange
        }
      })
      for (let pass = 0; pass < 2; pass++) {
        expect(screen.queryByRole('button', { name: 'Go to page' })).toBeNull()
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
        await rerender({
          columns,
          dataSource: rows,
          pagination: { pageSize: 10 },
          onPageChange
        })
      }
    })

    it('should show all rows when default page size is changed via the size select', async () => {
      const largeDataSource = Array.from({ length: 15 }, (_, i) => ({
        id: i + 1,
        name: `Person ${i + 1}`,
        age: 20 + i,
        email: `person${i + 1}@example.com`
      }))

      const { getByLabelText, getByText, queryByText } = render(Table, {
        props: {
          columns,
          dataSource: largeDataSource
        }
      })

      expect(getByText('Person 1')).toBeInTheDocument()
      expect(queryByText('Person 11')).not.toBeInTheDocument()

      await fireEvent.update(getByLabelText('Items per page'), '20')

      expect(getByText('Person 1')).toBeInTheDocument()
      expect(getByText('Person 11')).toBeInTheDocument()
      expect(getByText('Person 15')).toBeInTheDocument()
    })
    it('should respect controlled pagination on rerender', async () => {
      const { rerender, getByText, queryByText } = render(Table, {
        props: {
          columns,
          dataSource,
          pagination: { current: 1, pageSize: 1, showSizeChanger: false }
        }
      })

      expect(getByText('John Doe')).toBeInTheDocument()

      await rerender({
        columns,
        dataSource,
        pagination: { current: 2, pageSize: 1, showSizeChanger: false }
      })

      expect(queryByText('John Doe')).not.toBeInTheDocument()
      expect(getByText('Jane Smith')).toBeInTheDocument()
    })

    it('should render dataSource as-is and derive page count from total in remote mode', async () => {
      // Server-side pagination: dataSource holds only the current page (page 2 of 48 items)
      const pageTwoRows = Array.from({ length: 10 }, (_, i) => ({
        id: i + 11,
        name: `Person ${i + 11}`,
        age: 20 + i,
        email: `person${i + 11}@example.com`
      }))

      const { container, getByText, getByRole, getByLabelText } = await renderSettled({
        columns,
        dataSource: pageTwoRows,
        pagination: { remote: true, current: 2, pageSize: 10, total: 48 }
      })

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

  describe('Fixed Columns', () => {
    it('keeps striped background on fixed body cells', async () => {
      const fixedColumns = [
        { key: 'name', title: 'Name', width: 140, fixed: 'start' },
        { key: 'age', title: 'Age', width: 120 },
        { key: 'email', title: 'Email', width: 220 }
      ]

      const { getByText } = await renderSettled({
        columns: fixedColumns,
        dataSource,
        striped: true,
        pagination: false
      })

      expect(getByText('John Doe').closest('td')).toHaveClass(tableFixedStripeBgClass)
    })

    it('supports fixedClassName and fixedHeaderClassName overrides', async () => {
      const fixedColumns = [
        {
          key: 'name',
          title: 'Name',
          width: 140,
          fixed: 'start',
          fixedHeaderClassName: 'custom-fixed-header',
          fixedClassName: ({
            selected,
            view,
            fixed
          }: {
            selected: boolean
            view: string
            fixed: string
          }) => (selected ? `${view}-${fixed}-selected` : 'custom-fixed-cell')
        },
        { key: 'age', title: 'Age', width: 120 }
      ]

      const { getByText } = await renderSettled({
        columns: fixedColumns,
        dataSource,
        pagination: false,
        rowSelection: {
          selectedRowKeys: [1],
          type: 'checkbox'
        }
      })

      expect(getByText('Name').closest('th')).toHaveClass('custom-fixed-header')
      expect(getByText('John Doe').closest('td')).toHaveClass('table-start-selected')
    })
  })

  describe('Hidden Columns', () => {
    it('hides columns listed in defaultHiddenColumnKeys (uncontrolled)', async () => {
      const { queryByText, getByText } = await renderSettled({
        columns,
        dataSource,
        defaultHiddenColumnKeys: ['email']
      })

      expect(getByText('Name')).toBeInTheDocument()
      expect(queryByText('Email')).not.toBeInTheDocument()
      expect(queryByText('john@example.com')).not.toBeInTheDocument()
    })

    it('hides columns via the controlled hiddenColumnKeys prop and reacts to updates', async () => {
      const { queryByText, getByText, rerender } = await renderSettled({
        columns,
        dataSource,
        hiddenColumnKeys: ['age']
      })

      expect(queryByText('Age')).not.toBeInTheDocument()
      expect(getByText('Name')).toBeInTheDocument()

      await rerender({ hiddenColumnKeys: [] })
      expect(getByText('Age')).toBeInTheDocument()
    })

    it('recalculates fixed column offsets based on visible columns only', async () => {
      const fixedColumns = [
        { key: 'name', title: 'Name', width: 140, fixed: 'start' as const },
        { key: 'age', title: 'Age', width: 120, fixed: 'start' as const },
        { key: 'email', title: 'Email', width: 220 }
      ]

      const { getByText } = await renderSettled({
        columns: fixedColumns,
        dataSource,
        pagination: false,
        hiddenColumnKeys: ['name']
      })

      const ageHeader = getByText('Age').closest('th')!
      expect(ageHeader).toHaveStyle('position: sticky')
      expect(ageHeader).toHaveStyle({ insetInlineStart: '0px' })
    })
  })

  describe('Column Lock Button', () => {
    it('should toggle fixed state when clicking the header lock button', async () => {
      const lockableColumns = [
        { key: 'name', title: 'Name', width: 140 },
        { key: 'age', title: 'Age', width: 120 },
        { key: 'email', title: 'Email', width: 220 }
      ]

      const { container, getByLabelText, getByText } = await renderSettled({
        columns: lockableColumns,
        dataSource,
        pagination: false,
        columnLockable: true
      })

      await fireEvent.click(getByLabelText('Lock column Email'))

      await nextTick()

      const emailHeaderLocked = getByText('Email').closest('th')!
      expect(emailHeaderLocked).toHaveStyle('position: sticky')
      expect(emailHeaderLocked).toHaveStyle({ insetInlineStart: '0px' })
      expect(emailHeaderLocked).toHaveClass(tableHeaderBgClass)
      expect(
        Array.from(container.querySelectorAll('thead th')).map((th) => th.textContent?.trim())
      ).toEqual(['Email', 'Name', 'Age'])

      await fireEvent.click(getByLabelText('Unlock column Email'))

      await nextTick()

      const emailHeaderUnlocked = getByText('Email').closest('th')!
      expect(emailHeaderUnlocked).not.toHaveStyle('position: sticky')
    })

    it('applies and releases controlled widths across fixed cells and sticky offsets', async () => {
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
      const { container, rerender } = render(Table, {
        props: { ...props, columnWidths: { name: 200 } }
      })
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
      await rerender({ columnWidths: { name: 60 } })
      checkWidth(60)
      await rerender({ columnWidths: undefined })
      checkWidth(80)
    })

    it('pins column widths via a colgroup that is stable across lock toggles', async () => {
      const lockableColumns = [
        { key: 'name', title: 'Name', width: 140 },
        { key: 'age', title: 'Age', width: 120 },
        { key: 'email', title: 'Email', width: 220 }
      ]

      const { container, getByLabelText } = await renderSettled({
        columns: lockableColumns,
        dataSource,
        pagination: false,
        columnLockable: true
      })

      const colsBefore = Array.from(container.querySelectorAll('table > colgroup col'))
      expect(colsBefore).toHaveLength(3)
      const widthsBefore = colsBefore.map((col) => (col as HTMLElement).style.width)
      expect(widthsBefore).toEqual(['140px', '120px', '220px'])

      await fireEvent.click(getByLabelText('Lock column Email'))
      await nextTick()

      const widthsAfter = Array.from(container.querySelectorAll('table > colgroup col')).map(
        (col) => (col as HTMLElement).style.width
      )
      expect(widthsAfter).toEqual(['220px', '140px', '120px'])
      expect(widthsAfter.sort()).toEqual(widthsBefore.sort())
    })

    it('moves a newly locked middle column into the compact left fixed area', async () => {
      const lockableColumns = [
        { key: 'name', title: 'Name', width: 200, fixed: 'start' as const },
        { key: 'email', title: 'Email', width: 400 },
        { key: 'age', title: 'Age', width: 200 },
        { key: 'role', title: 'Role', width: 240 }
      ]

      const { container, getByLabelText, getByText } = await renderSettled({
        columns: lockableColumns,
        dataSource,
        pagination: false,
        columnLockable: true
      })

      await fireEvent.click(getByLabelText('Lock column Age'))
      await nextTick()

      expect(
        Array.from(container.querySelectorAll('thead th')).map((th) => th.textContent?.trim())
      ).toEqual(['Name', 'Age', 'Email', 'Role'])

      const ageHeaderLocked = getByText('Age').closest('th')!
      const emailHeader = getByText('Email').closest('th')!
      expect(ageHeaderLocked).toHaveStyle('position: sticky')
      expect(ageHeaderLocked).toHaveStyle({ insetInlineStart: '200px' })
      expect(emailHeader).not.toHaveStyle('position: sticky')
    })

    it('does not render a colgroup for a plain table without fixed or lockable columns', async () => {
      const { container } = await renderSettled({
        columns,
        dataSource,
        pagination: false
      })

      expect(container.querySelector('table > colgroup')).toBeNull()
    })
  })

  describe('Row Selection', () => {
    it('should render checkbox column when rowSelection is provided', async () => {
      const { container } = await renderSettled({
        columns,
        dataSource,
        rowSelection: {
          selectedRowKeys: []
        }
      })

      const checkboxes = container.querySelectorAll('input[type="checkbox"]')
      // Should have one checkbox in header + one for each row
      expect(checkboxes.length).toBe(dataSource.length + 1)
    })

    it('should emit selection-change event when selecting row', async () => {
      const onSelectionChange = vi.fn()

      const { container } = render(Table, {
        props: {
          columns,
          dataSource,
          rowSelection: {
            selectedRowKeys: []
          }
        },
        attrs: {
          onSelectionChange
        }
      })

      const checkboxes = container.querySelectorAll('input[type="checkbox"]')
      const firstRowCheckbox = checkboxes[1] // Skip header checkbox

      await fireEvent.click(firstRowCheckbox)

      expect(onSelectionChange).toHaveBeenCalled()
    })

    it('should respect controlled selectedRowKeys on rerender', async () => {
      const { container, rerender } = render(Table, {
        props: {
          columns,
          dataSource,
          pagination: false,
          rowSelection: {
            selectedRowKeys: []
          }
        }
      })

      const firstRowCheckbox = container.querySelectorAll('input[type="checkbox"]')[1]
      expect(firstRowCheckbox).not.toBeChecked()

      await rerender({
        columns,
        dataSource,
        pagination: false,
        rowSelection: {
          selectedRowKeys: [1]
        }
      })

      const firstRowCheckboxAfter = container.querySelectorAll('input[type="checkbox"]')[1]
      expect(firstRowCheckboxAfter).toBeChecked()
    })

    it('should support radio selection', async () => {
      const { container } = await renderSettled({
        columns,
        dataSource,
        rowSelection: {
          selectedRowKeys: [],
          type: 'radio'
        }
      })

      const radios = container.querySelectorAll('input[type="radio"]')
      expect(radios.length).toBe(dataSource.length)
      expect(container.querySelectorAll('thead th')).toHaveLength(columns.length + 1)
      expect(container.querySelectorAll('tbody tr:first-child td')).toHaveLength(columns.length + 1)
      expect(radios[0]).toHaveAttribute('name')
      expect(radios[0]).toHaveAttribute('aria-label')
    })

    it('keeps radio, expand, and summary chrome in the same order', async () => {
      const { container } = await renderSettled({
        columns,
        dataSource,
        pagination: false,
        rowSelection: { type: 'radio' },
        expandable: { expandedRowRender: () => h('div', 'more') },
        summaryRow: { show: true, data: { name: 'Total', age: '', email: '' } }
      })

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
  })

  describe('Loading State', () => {
    it('should show loading overlay when loading is true', async () => {
      const { container } = await renderSettled({
        columns,
        dataSource,
        loading: true
      })

      const loadingSpinner = container.querySelector('.animate-spin')
      expect(loadingSpinner).toBeInTheDocument()
    })
  })

  describe('Custom Rendering', () => {
    it('should render custom cell content', async () => {
      const customColumns = [
        {
          key: 'name',
          title: 'Name',
          render: (record: Record<string, unknown>) => h('strong', {}, record.name as string)
        }
      ]

      const { container } = await renderSettled({
        columns: customColumns,
        dataSource
      })

      const strongElements = container.querySelectorAll('strong')
      expect(strongElements.length).toBe(dataSource.length)
    })

    it('should render custom header content', async () => {
      const customColumns = [
        {
          key: 'name',
          title: 'Name',
          renderHeader: () => h('span', { class: 'custom-header' }, 'Custom Name')
        }
      ]

      const { container } = await renderSettled({
        columns: customColumns,
        dataSource
      })

      const customHeader = container.querySelector('.custom-header')
      expect(customHeader).toBeInTheDocument()
      expect(customHeader).toHaveTextContent('Custom Name')
    })
  })

  describe('Accessibility', () => {
    it('should have no a11y violations without row selection', async () => {
      const { container } = await renderSettled({
        columns,
        dataSource,
        pagination: false // Disable pagination to avoid selector label issues in test
      })

      await expectNoA11yViolationsIsolated(container)
    })

    it('should have proper table structure', async () => {
      const { container } = await renderSettled({
        columns,
        dataSource,
        pagination: false
      })

      expect(container.querySelector('table')).toBeInTheDocument()
      expect(container.querySelector('thead')).toBeInTheDocument()
      expect(container.querySelector('tbody')).toBeInTheDocument()
      expect(container.querySelectorAll('th').length).toBe(columns.length)
    })
  })

  describe('Events', () => {
    it('emits each source index for repeated object references', async () => {
      const onRowClick = vi.fn()
      const record = { name: 'Alice', age: 29 }

      const { container } = render(Table, {
        props: {
          columns,
          dataSource: [record, record],
          pagination: false
        },
        attrs: {
          onRowClick
        }
      })

      const tableRows = container.querySelectorAll('tbody tr')
      await fireEvent.click(tableRows[0])
      await fireEvent.click(tableRows[1])

      expect(onRowClick).toHaveBeenNthCalledWith(1, record, 0)
      expect(onRowClick).toHaveBeenNthCalledWith(2, record, 1)
    })

    it('makes rows keyboard-activable when a row-click listener is bound (C21)', async () => {
      const onRowClick = vi.fn()
      const { container } = render(Table, {
        props: { columns, dataSource },
        attrs: { onRowClick }
      })
      const firstRow = container.querySelector('tbody tr')! as HTMLElement
      expect(firstRow.getAttribute('tabindex')).toBe('0')
      await fireEvent.keyDown(firstRow, { key: 'Enter' })
      expect(onRowClick).toHaveBeenCalledWith(dataSource[0], 0)
      await fireEvent.keyDown(firstRow, { key: ' ' })
      expect(onRowClick).toHaveBeenCalledTimes(2)
    })

    it('exposes aria-selected on rows and leaves plain rows unfocusable (C21)', async () => {
      const selected = render(Table, {
        props: {
          columns,
          dataSource,
          rowKey: 'id',
          rowSelection: { type: 'checkbox', selectedRowKeys: [1] }
        }
      })
      const rows = selected.container.querySelectorAll('tbody tr')
      expect(rows[0].getAttribute('aria-selected')).toBe('true')
      expect(rows[1].getAttribute('aria-selected')).toBe('false')
      expect(rows[0].getAttribute('tabindex')).toBeNull()

      const plain = render(Table, { props: { columns, dataSource } })
      const plainRow = plain.container.querySelector('tbody tr')!
      expect(plainRow.getAttribute('tabindex')).toBe('0')
      expect(plainRow.getAttribute('aria-selected')).toBeNull()
    })

    it('should emit change event with combined state', async () => {
      const onChange = vi.fn()

      const sortableColumns = [{ key: 'name', title: 'Name', sortable: true }]

      const { getByText } = render(Table, {
        props: {
          columns: sortableColumns,
          dataSource
        },
        attrs: {
          onChange
        }
      })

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
      const sortableColumns = [
        { key: 'name', title: 'Name', sortable: true },
        { key: 'age', title: 'Age', sortable: true }
      ]
      const rows = [
        { id: 1, name: 'b', age: 1 },
        { id: 2, name: 'a', age: 2 },
        { id: 3, name: 'a', age: 1 }
      ]
      const { container } = render(Table, {
        props: {
          columns: sortableColumns,
          dataSource: rows,
          rowKey: 'id',
          pagination: false,
          sorts: []
        }
      })
      expect(container.querySelector('[data-tiger-header-menu]')).toBeNull()
      const sortButtons = container.querySelectorAll('[data-tiger-table-sort]')
      await fireEvent.click(sortButtons[0]!)
      await fireEvent.click(sortButtons[1]!)
      const body = [...container.querySelectorAll('tbody tr')].map((row) =>
        [...row.querySelectorAll('td')].map((cell) => (cell.textContent ?? '').trim()).join('|')
      )
      expect(body).toEqual(['a|1', 'a|2', 'b|1'])
    })

    it('moves grid focus and tabindex across virtual row and column windows', async () => {
      const wide: TableColumn[] = Array.from({ length: 8 }, (_, index) => ({
        key: `c${index}`,
        title: `C${index}`,
        width: 100
      }))
      const rows = Array.from({ length: 8 }, (_, index) => ({
        id: index,
        ...Object.fromEntries(wide.map((column) => [column.key, `${column.key}-${index}`]))
      }))
      const { container } = render(Table, {
        props: {
          columns: wide,
          dataSource: rows,
          pagination: false,
          grid: true,
          virtual: true,
          virtualHeight: 80,
          virtualItemHeight: 40,
          virtualizeColumns: true,
          columnWidths: { c0: 130, c1: 90, c7: 150 },
          width: 200,
          overscan: 0
        }
      })
      const table = container.querySelector('table')!
      const scroller = table.parentElement!
      expect(container.querySelector('colgroup col:last-child')).toHaveStyle('width: 650px')
      const start = container.querySelector<HTMLElement>('[data-tiger-grid-cell="0-0"]')!
      start.focus()
      await fireEvent.keyDown(start, { key: 'ArrowRight' })
      const edge = container.querySelector<HTMLElement>('[data-tiger-grid-cell="0-1"]')!
      expect(edge).toHaveFocus()
      expect(edge).toHaveAttribute('tabindex', '0')
      expect(container.querySelector('[data-tiger-grid-cell="0-2"]')).toBeNull()

      await fireEvent.keyDown(edge, { key: 'ArrowRight' })
      const nextColumn = container.querySelector<HTMLElement>('[data-tiger-grid-cell="0-2"]')!
      expect(nextColumn).toHaveTextContent('c2-0')
      expect(nextColumn).toHaveFocus()
      expect(nextColumn).toHaveAttribute('tabindex', '0')
      expect(scroller.scrollLeft).toBe(220)

      await fireEvent.keyDown(nextColumn, { key: 'ArrowDown' })
      const lastRow = container.querySelector<HTMLElement>('[data-tiger-grid-cell="1-2"]')!
      expect(lastRow).toHaveFocus()
      expect(container.querySelector('[data-tiger-grid-cell="2-2"]')).toBeNull()
      await fireEvent.keyDown(lastRow, { key: 'ArrowDown' })
      const nextRow = container.querySelector<HTMLElement>('[data-tiger-grid-cell="2-2"]')!
      expect(nextRow).toHaveTextContent('c2-2')
      expect(nextRow).toHaveFocus()
      expect(nextRow).toHaveAttribute('tabindex', '0')
      expect(lastRow).toHaveAttribute('tabindex', '-1')
      expect(table.querySelectorAll('td[tabindex="0"]')).toHaveLength(1)
      expect(scroller.scrollTop).toBeGreaterThan(0)
    })

    it('moves grid focus or the active descendant to the next cell on ArrowRight', async () => {
      const { container } = render(Table, {
        props: {
          columns: [
            { key: 'name', title: 'Name' },
            { key: 'age', title: 'Age' }
          ],
          dataSource: [
            { id: 1, name: 'Ada', age: 1 },
            { id: 2, name: 'Bea', age: 2 }
          ],
          rowKey: 'id',
          pagination: false,
          grid: true
        }
      })
      const table = container.querySelector('table')!
      const cells = container.querySelector('tbody tr')!.querySelectorAll('td')
      const start = cells[0] as HTMLElement
      start.focus()
      await fireEvent.keyDown(start, { key: 'ArrowRight' })
      const activeId = table.getAttribute('aria-activedescendant')
      const active = activeId
        ? container.querySelector('#' + CSS.escape(activeId))
        : document.activeElement
      expect(active).toBe(cells[1])
    })
  })

  describe('Expandable Rows', async () => {
    const expandableConfig = {
      expandedRowRender: (record: Record<string, unknown>) =>
        h('div', { class: 'expanded-content' }, `Details for ${record.name}`)
    }
    it('should expand row on clicking expand button', async () => {
      const { getAllByRole, getByText } = await renderSettled({
        columns,
        dataSource,
        expandable: expandableConfig
      })

      const expandButtons = getAllByRole('button', { name: /expand row/i })
      await fireEvent.click(expandButtons[0])
      await nextTick()

      expect(getByText('Details for John Doe')).toBeInTheDocument()
    })
    it('should support controlled expandedRowKeys', async () => {
      const { getByText, queryByText } = render(Table, {
        props: {
          columns,
          dataSource,
          expandable: {
            ...expandableConfig,
            expandedRowKeys: [2]
          }
        }
      })

      await nextTick()
      expect(queryByText('Details for John Doe')).not.toBeInTheDocument()
      expect(getByText('Details for Jane Smith')).toBeInTheDocument()
    })

    it('should emit expand-change event', async () => {
      const onExpandChange = vi.fn()

      const { getAllByRole } = render(Table, {
        props: {
          columns,
          dataSource,
          expandable: expandableConfig
        },
        attrs: {
          onExpandChange
        }
      })

      const expandButtons = getAllByRole('button', { name: /expand row/i })
      await fireEvent.click(expandButtons[0])

      expect(onExpandChange).toHaveBeenCalledWith(
        [1],
        expect.objectContaining({ id: 1, name: 'John Doe' }),
        true
      )
    })

    it('should respect rowExpandable function', async () => {
      const { getAllByRole, container } = await renderSettled({
        columns,
        dataSource,
        expandable: {
          ...expandableConfig,
          rowExpandable: (record: Record<string, unknown>) => record.age !== 32
        }
      })

      // Only 2 out of 3 rows should have expand buttons (Jane age=32 excluded)
      const expandButtons = getAllByRole('button', { name: /expand row/i })
      expect(expandButtons.length).toBe(2)

      // All 3 rows should still have the expand td cell
      const expandTds = container.querySelectorAll('tbody tr td:first-child')
      expect(expandTds.length).toBeGreaterThanOrEqual(3)
    })

    it('should expand row by clicking entire row when expandRowByClick is true', async () => {
      const { getByText } = await renderSettled({
        columns,
        dataSource,
        expandable: {
          ...expandableConfig,
          expandRowByClick: true
        }
      })

      // Click the row (via a cell)
      await fireEvent.click(getByText('John Doe'))
      await nextTick()

      expect(getByText('Details for John Doe')).toBeInTheDocument()
    })

    it('should reuse cached row keys when expanding by row click', async () => {
      const rowKey = vi.fn((record: Record<string, unknown>) => record.id as number)

      const { getByText } = await renderSettled({
        columns,
        dataSource,
        rowKey,
        pagination: false,
        expandable: {
          ...expandableConfig,
          expandRowByClick: true
        }
      })

      expect(rowKey).toHaveBeenCalledTimes(dataSource.length)

      await fireEvent.click(getByText('John Doe'))
      await nextTick()

      expect(getByText('Details for John Doe')).toBeInTheDocument()
      expect(rowKey).toHaveBeenCalledTimes(dataSource.length)
    })
    it('should support expanded-row slot', async () => {
      const { getAllByRole, getByText } = render(Table, {
        props: {
          columns,
          dataSource,
          expandable: {}
        },
        slots: {
          'expanded-row': (props: { record: Record<string, unknown>; index: number }) =>
            h('div', `Slot content for ${props.record.name}`)
        }
      })

      const expandButtons = getAllByRole('button', { name: /expand row/i })
      await fireEvent.click(expandButtons[0])
      await nextTick()

      expect(getByText('Slot content for John Doe')).toBeInTheDocument()
    })

    it('should set aria-expanded attribute on expand button', async () => {
      const { getAllByRole } = await renderSettled({
        columns,
        dataSource,
        expandable: expandableConfig
      })

      const expandButtons = getAllByRole('button', { name: /expand row/i })
      expect(expandButtons[0].getAttribute('aria-expanded')).toBe('false')

      await fireEvent.click(expandButtons[0])
      await nextTick()

      // After expanding, find the collapse button
      const collapseButton = getAllByRole('button', { name: /collapse row/i })[0]
      expect(collapseButton.getAttribute('aria-expanded')).toBe('true')
    })
  })

  // --- v0.6.0 Table upgrade tests ---

  describe('v0.6.0 - Advanced Filtering', async () => {
    it('should filter data with advanced rules', async () => {
      const { queryByText } = await renderSettled({
        columns,
        dataSource,
        filterMode: 'advanced',
        advancedFilterRules: [
          { column: 'name', operator: 'equals', value: 'John Doe' },
          { column: 'name', operator: 'equals', value: '', logic: 'or' }
        ],
        pagination: false
      })

      expect(queryByText('John Doe')).toBeInTheDocument()
      expect(queryByText('Jane Smith')).not.toBeInTheDocument()
      expect(queryByText('Bob Johnson')).not.toBeInTheDocument()
    })
  })

  describe('v0.6.0 - Editable Cells', async () => {
    it('should enter edit mode on double-click', async () => {
      const { container, getByText } = await renderSettled({
        columns,
        dataSource,
        editable: true,
        pagination: false
      })

      const cell = getByText('John Doe')
      await fireEvent.dblClick(cell.closest('td')!)
      await nextTick()

      const input = container.querySelector('input')
      expect(input).toBeInTheDocument()
      expect((input as HTMLInputElement).value).toBe('John Doe')
    })
  })

  describe('v0.6.0 - Summary Row', async () => {
    it('should render summary row when summaryRow.show is true', async () => {
      const { container } = await renderSettled({
        columns,
        dataSource,
        summaryRow: { show: true, data: { name: 'Total', age: '105', email: '-' } },
        pagination: false
      })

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

    const groupColumns = [
      { key: 'name', title: 'Name' },
      { key: 'dept', title: 'Dept' }
    ]

    it('should render group headers when groupBy is set', async () => {
      const { container } = await renderSettled({
        columns: groupColumns,
        dataSource: groupData,
        groupBy: 'dept',
        pagination: false
      })

      const tbody = container.querySelector('tbody')
      expect(tbody).toBeInTheDocument()
      expect(tbody!.textContent).toContain('Engineering')
      expect(tbody!.textContent).toContain('Design')
    })
  })

  describe('v0.6.0 - Export', () => {
    it('reads only the selected plain CSV cell once across pages', async () => {
      const onExport = vi.fn()
      let reads = 0
      const rows = [1, 2].map((id) => ({
        id,
        get name() {
          return `=${id}:${++reads}`
        }
      }))
      const { getByText } = await renderSettled({
        columns: [{ key: 'name', title: 'Name' }],
        dataSource: rows,
        pagination: { pageSize: 1 },
        rowSelection: { selectedRowKeys: [2, 99] },
        exportable: true,
        exportScope: 'selected',
        onExport
      })

      reads = 0
      await fireEvent.click(getByText('Export CSV'))
      expect(reads).toBe(1)
      expect(onExport).toHaveBeenCalledExactlyOnceWith("\uFEFFName\r\n'=2:1")
    })

    const exportRows = [
      { id: 1, name: 'Bob', action: 'edit' },
      { id: 2, name: 'Ada', date: new Date('2020-01-02T00:00:00Z'), meta: { a: 1 } }
    ]
    const ada = 'Hi Ada,2020-01-02T00:00:00.000Z,"{""a"":1}"'

    it.each([
      { scope: 'page', rows: exportRows, csv: `Name,Date,Meta\r\n${ada}` },
      { scope: 'all', rows: exportRows, csv: `Name,Date,Meta,Action\r\nHi Bob,,,edit\r\n${ada},` },
      { scope: 'all', rows: [], csv: 'Name' }
    ])(
      'chooses CSV columns from the original $scope records (case %#)',
      async ({ scope, rows, csv }) => {
        const onExport = vi.fn()
        const formatter = vi.fn((value: unknown) => `Hi ${value}`)
        const { getByText } = await renderSettled({
          columns: [
            { key: 'name', title: 'Name', cellFormatter: formatter },
            { key: 'date', title: 'Date', render: () => 'date' },
            { key: 'meta', title: 'Meta', render: () => 'metadata' },
            { key: 'action', title: 'Action', render: () => 'edit' }
          ],
          dataSource: rows,
          exportable: true,
          exportScope: scope,
          pagination: { current: 2, pageSize: 1 },
          onExport
        })

        await fireEvent.click(getByText('Export CSV'))
        expect(onExport).toHaveBeenCalledExactlyOnceWith(`\uFEFF${csv}`)
        expect(formatter).toHaveBeenCalledTimes(scope === 'page' ? 1 : rows.length)
      }
    )
  })

  describe('v0.6.0 - Column Draggable', () => {
    it('should set draggable attribute on headers when columnDraggable is true', async () => {
      const { container } = await renderSettled({
        columns,
        dataSource,
        columnDraggable: true,
        pagination: false
      })

      const headers = container.querySelectorAll('thead th')
      headers.forEach((th) => {
        expect(th.getAttribute('draggable')).toBe('true')
      })
    })
  })

  describe('v0.6.0 - Row Draggable', () => {
    it('should emit reordered rows when dropping a row', async () => {
      const onRowOrderChange = vi.fn()
      const { container } = render(Table, {
        props: {
          columns,
          dataSource,
          rowDraggable: true,
          pagination: false
        },
        attrs: {
          onRowOrderChange
        }
      })

      const handle = container.querySelector('tbody tr button[draggable="true"]')!
      expect(handle).toBeTruthy()
      const rows = container.querySelectorAll('tbody tr')

      await fireEvent.dragStart(handle)
      await fireEvent.dragOver(rows[2])
      await fireEvent.drop(rows[2])

      expect(onRowOrderChange).toHaveBeenCalledWith([dataSource[1], dataSource[2], dataSource[0]])
    })
  })
})

describe('R11 regressions', () => {
  it('does not select a disabled row on row click (F01)', async () => {
    const onSelectionChange = vi.fn()
    const { container } = render(Table, {
      props: {
        columns,
        dataSource,
        rowSelection: {
          showCheckbox: false,
          getCheckboxProps: (record: Record<string, unknown>) => ({ disabled: record.id === 1 })
        }
      },
      attrs: { onSelectionChange }
    })

    const rows = container.querySelectorAll('tbody tr')
    await fireEvent.click(rows[0])
    expect(onSelectionChange).not.toHaveBeenCalled()

    await fireEvent.click(rows[1])
    expect(onSelectionChange).toHaveBeenCalledTimes(1)
    expect(onSelectionChange.mock.calls[0][0]).toEqual([2])
  })

  it('keeps header, summary and colgroup aligned while the column window scrolls (F08)', async () => {
    const wide: TableColumn[] = Array.from({ length: 10 }, (_, i) => ({
      key: `c${i}`,
      title: `C${i}`,
      width: 120
    }))
    const rows = Array.from({ length: 5 }, (_, i) => {
      const record: Record<string, unknown> = { id: i + 1 }
      wide.forEach((col) => {
        record[col.key] = `${col.key}-${i}`
      })
      return record
    })
    const { container } = render(Table, {
      props: {
        columns: wide,
        dataSource: rows,
        width: 400,
        virtualizeColumns: true,
        pagination: false,
        summaryRow: { show: true, data: { c0: 'S0' } }
      }
    })
    await nextTick()

    const wrapper = container.querySelector(
      '[data-tiger-table-layout="table"]'
    ) as HTMLElement | null
    expect(wrapper).toBeTruthy()

    const headerText = () =>
      Array.from(container.querySelectorAll('thead th:not([aria-hidden])')).map(
        (th) => th.textContent
      )

    expect(headerText()).toContain('C0')
    expect(headerText()).not.toContain('C9')

    wrapper!.scrollLeft = 900
    await fireEvent.scroll(wrapper!)
    await nextTick()

    const headers = headerText()
    expect(headers).not.toContain('C0')
    expect(headers).toContain('C9')
    const headerCells = container.querySelectorAll('thead th')
    expect(container.querySelectorAll('tfoot td').length).toBe(headerCells.length)
    expect(container.querySelectorAll('colgroup col').length).toBe(headerCells.length)
  })

  const editSelectColumns: TableColumn[] = [
    {
      key: 'name',
      title: 'Name',
      edit: 'select',
      editOptions: [
        { label: 'Alpha', value: 'Alpha' },
        { label: 'Beta', value: 'Beta' }
      ]
    }
  ]

  it('commits the picked select value once (F10)', async () => {
    const onCellChange = vi.fn()
    const { getByRole, getByText } = render(Table, {
      props: {
        columns: editSelectColumns,
        dataSource: [{ id: 1, name: 'Alpha' }],
        rowKey: 'id',
        pagination: false
      },
      attrs: { onCellChange }
    })

    await fireEvent.dblClick(getByText('Alpha').closest('td')!)
    await fireEvent.click(getByRole('combobox'))
    await fireEvent.click(getByRole('option', { name: 'Beta' }))
    expect(onCellChange).toHaveBeenCalledTimes(1)
    expect(onCellChange.mock.calls[0][2]).toBe('Beta')
  })

  it('cancels a select cell edit on closed Escape (F10)', async () => {
    const onCellChange = vi.fn()
    const { container, getByRole, getByText } = render(Table, {
      props: {
        columns: editSelectColumns,
        dataSource: [{ id: 1, name: 'Alpha' }],
        rowKey: 'id',
        pagination: false
      },
      attrs: { onCellChange }
    })

    await fireEvent.dblClick(getByText('Alpha').closest('td')!)
    const combobox = getByRole('combobox')
    await fireEvent.keyDown(combobox, { key: 'Escape' })
    expect(onCellChange).not.toHaveBeenCalled()
    expect(container.querySelector('[role="combobox"]')).toBeNull()
  })
})

describe('O192 body column entries reuse', () => {
  it('builds column entries once per body render without column window and keeps first indexOf positions', () => {
    const colA: TableColumn = { key: 'a', title: 'A' }
    const cols = Array.from({ length: 19 }, () => colA)
    cols[2] = { key: 'c', title: 'C' }
    const rows = Array.from({ length: 30 }, (_, i) => ({ id: i, a: `a${i}`, c: `c${i}` }))

    tableEntrySpy.count = 0
    const { container } = render(Table, {
      props: {
        columns: cols,
        dataSource: rows,
        rowKey: 'id',
        pagination: false,
        virtualizeColumns: false,
        grid: true
      }
    })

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

describe('D049 lazy table tree and inline title reuse in card mode', () => {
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
    const slotCalls = [0, 0, 0, 0]
    const renderHeaderCalls = [0, 0, 0, 0]
    const headerSlotCalls = [0, 0]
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
      renderHeader: () => {
        renderHeaderCalls[i]++
        return 'RH' + key
      }
    }))
    const slots: Record<string, (...args: never[]) => unknown> = {}
    d049Keys.forEach((key, i) => {
      slots['cell-' + key] = ((scope: { record: Record<string, unknown> }) => {
        slotCalls[i]++
        return 'S' + String(scope.record[key])
      }) as never
      if (i < 2) {
        slots['header-' + key] = (() => {
          headerSlotCalls[i]++
          return 'HS' + key
        }) as never
      }
    })
    return {
      cols,
      slots,
      cellCalls,
      slotCalls,
      renderHeaderCalls,
      headerSlotCalls,
      summaryReads,
      summaryData
    }
  }

  it('skips hidden table body/header/summary callbacks in card mode and keeps table mode calls unchanged', async () => {
    const c = makeD049Counters()
    const baseProps: Record<string, unknown> = {
      columns: c.cols,
      dataSource: d049Rows,
      rowKey: 'id',
      responsiveMode: 'card',
      cardViewport: true,
      cardItemHeight: 40,
      virtualHeight: 120,
      pagination: false,
      rowSelection: { type: 'checkbox' },
      cardSelectionPosition: 'title-inline',
      summaryRow: { show: true, data: c.summaryData }
    }
    const { container, rerender } = await renderSettled(baseProps, { slots: c.slots })
    const win = container
      .querySelector('[data-tiger-table-mobile="card"]')!
      .getAttribute('data-tiger-card-window')!
    const [start, end] = win.split('-').map(Number)
    const mountedCards = end - start
    expect(container.querySelectorAll('[data-tiger-card-item]')).toHaveLength(mountedCards)

    // Column 0 (title-inline title) used to be evaluated twice per card.
    expect(c.slotCalls).toEqual(d049Keys.map(() => mountedCards))
    expect(c.cellCalls).toEqual([0, 0, 0, 0])
    expect(c.renderHeaderCalls).toEqual([0, 0, 0, 0])
    expect(c.headerSlotCalls).toEqual([0, 0])
    c.summaryReads.count = 0

    c.slotCalls.fill(0)
    await rerender({ ...baseProps, cardFieldGap: 'gap-6' })
    expect(c.slotCalls).toEqual(d049Keys.map(() => mountedCards))
    expect(c.summaryReads.count).toBe(0)
    c.summaryReads.count = 0

    c.slotCalls.fill(0)
    await rerender({
      ...baseProps,
      cardViewport: false,
      cardSelectionPosition: 'controls-row'
    })
    expect(container.querySelector('table')).toBeInTheDocument()
    expect(c.slotCalls).toEqual([40, 40, 40, 40])
    expect(c.renderHeaderCalls).toEqual([0, 0, 1, 1])
    expect(c.headerSlotCalls).toEqual([1, 1])
    expect(c.summaryReads.count).toBe(4)
  })

  it('evaluates title-inline title column once per card without slots and during SSR', async () => {
    const c = makeD049Counters()
    const rows = d049Rows.slice(0, 6)
    const { container } = await renderSettled({
      columns: c.cols,
      dataSource: rows,
      rowKey: 'id',
      responsiveMode: 'card',
      cardViewport: true,
      pagination: false,
      rowSelection: { type: 'checkbox' },
      cardSelectionPosition: 'title-inline',
      summaryRow: { show: true, data: c.summaryData }
    })
    expect(container.querySelectorAll('[data-tiger-card-item]')).toHaveLength(6)
    expect(c.cellCalls).toEqual([6, 6, 6, 6])
    expect(c.renderHeaderCalls).toEqual([0, 0, 0, 0])

    const ssrC = makeD049Counters()
    const ssrHtml = await renderToString(
      h(Table, {
        columns: ssrC.cols,
        dataSource: rows,
        rowKey: 'id',
        responsiveMode: 'card',
        cardViewport: true,
        pagination: false,
        rowSelection: { type: 'checkbox' },
        cardSelectionPosition: 'title-inline',
        summaryRow: { show: true, data: ssrC.summaryData }
      })
    )
    expect(ssrHtml).not.toContain('<table')
    expect(ssrC.cellCalls).toEqual([6, 6, 6, 6])
    expect(ssrC.renderHeaderCalls).toEqual([0, 0, 0, 0])
    expect(ssrC.summaryReads.count).toBe(0)
  })
})

describe('O363 lazy default card fields with custom card', () => {
  const keys = ['name', 'age', 'email', 'role']
  const rows = [
    { id: 1, name: 'Alice', age: 30, email: 'a@x.io', role: 'Admin' },
    { id: 2, name: 'Bob', age: 40, email: 'b@x.io', role: 'User' }
  ]
  const makeSpiedColumns = (renderSpies: ReturnType<typeof vi.fn>[]): TableColumn[] =>
    keys.map((key, i) => ({
      key,
      title: 'Label_' + key,
      cardTitle: i === 0,
      render: (record) => {
        renderSpies[i](record)
        return h('span', { 'data-testid': 'col-' + key }, String(record[key]))
      }
    }))

  it('skips default column render and cell-* slot calls when custom card renders non-null output', async () => {
    stubCardViewport(true)
    const renderSpies = keys.map(() => vi.fn())
    const renderCard = vi.fn(({ record }: { record: Record<string, unknown> }) =>
      h('div', { 'data-testid': 'custom-card-' + record.id }, 'Card:' + record.name)
    )
    const baseProps = {
      columns: makeSpiedColumns(renderSpies),
      dataSource: rows,
      rowKey: 'id',
      responsiveMode: 'card' as const,
      cardViewport: true,
      pagination: false,
      rowSelection: { type: 'checkbox' as const },
      cardSelectionPosition: 'title-inline' as const,
      renderCard
    }
    const renderResult = render(Table, { props: baseProps })
    await nextTick()

    expect(renderResult.container.querySelectorAll('[data-testid^="custom-card-"]')).toHaveLength(2)
    expect(renderResult.getByTestId('custom-card-1')).toHaveTextContent('Card:Alice')
    expect(renderCard).toHaveBeenCalledTimes(2)
    for (const spy of renderSpies) expect(spy).not.toHaveBeenCalled()
    // Custom card branch keeps its existing behavior of not rendering default selection controls.
    expect(
      renderResult.container.querySelectorAll('[data-tiger-card-item] input[type="checkbox"]')
    ).toHaveLength(0)
    expect(renderResult.container.querySelectorAll('input[type="checkbox"]')).toHaveLength(1)
    renderResult.unmount()

    const slotRenderSpies = keys.map(() => vi.fn())
    const cellSpies = keys.map(() => vi.fn())
    const cellSlots: Record<string, (scope: { record: Record<string, unknown> }) => unknown> = {}
    keys.forEach((key, i) => {
      cellSlots['cell-' + key] = (scope) => {
        cellSpies[i](scope.record)
        return h('span', String(scope.record[key]))
      }
    })
    const slotCard = vi.fn(({ record }: { record: Record<string, unknown> }) =>
      h('div', { 'data-testid': 'slot-card-' + record.id }, 'SlotCard:' + record.name)
    )
    const slotRenderCard = vi.fn()
    const slotResult = render(Table, {
      props: {
        ...baseProps,
        columns: makeSpiedColumns(slotRenderSpies),
        renderCard: slotRenderCard
      },
      slots: { ...cellSlots, card: slotCard }
    })
    await nextTick()
    expect(slotResult.getAllByTestId('slot-card-1')).toHaveLength(1)
    expect(slotResult.getByTestId('slot-card-2')).toHaveTextContent('SlotCard:Bob')
    expect(slotCard).toHaveBeenCalledTimes(2)
    expect(slotRenderCard).not.toHaveBeenCalled()
    for (let i = 0; i < keys.length; i++) {
      expect(slotRenderSpies[i]).not.toHaveBeenCalled()
      expect(cellSpies[i]).not.toHaveBeenCalled()
    }
    slotResult.unmount()

    const ssrRenderSpies = keys.map(() => vi.fn())
    const ssrHtml = await renderToString(
      h(Table, {
        ...baseProps,
        columns: makeSpiedColumns(ssrRenderSpies),
        rowSelection: undefined,
        renderCard: ({ record }: { record: Record<string, unknown> }) =>
          h('div', { class: 'ssr-custom-card' }, String(record.name))
      })
    )
    expect(ssrHtml).toContain('ssr-custom-card')
    expect(ssrHtml).not.toContain('<table')
    for (const spy of ssrRenderSpies) expect(spy).not.toHaveBeenCalled()
  })

  it('falls back to default card fields when custom card returns null or undefined and keeps default layout unchanged', async () => {
    stubCardViewport(true)
    const renderSpies = keys.map(() => vi.fn())
    const customCols = makeSpiedColumns(renderSpies)

    for (const result of [null, undefined]) {
      renderSpies.forEach((spy) => spy.mockClear())
      const renderCard = vi.fn(() => result)
      const { container, getAllByTestId, unmount } = render(Table, {
        props: {
          columns: customCols,
          dataSource: rows,
          rowKey: 'id',
          responsiveMode: 'card',
          cardViewport: true,
          pagination: false,
          rowSelection: { type: 'checkbox' },
          cardSelectionPosition: 'title-inline',
          renderCard
        }
      })
      await nextTick()

      expect(renderCard).toHaveBeenCalledTimes(2)
      for (const spy of renderSpies) expect(spy).toHaveBeenCalledTimes(2)
      expect(getAllByTestId('col-name')).toHaveLength(2)
      expect(getAllByTestId('col-role')).toHaveLength(2)
      expect(
        container.querySelectorAll('[data-tiger-card-item] input[type="checkbox"]')
      ).toHaveLength(2)
      unmount()
    }

    renderSpies.forEach((spy) => spy.mockClear())
    const { getAllByTestId, container, unmount } = render(Table, {
      props: {
        columns: customCols,
        dataSource: rows,
        rowKey: 'id',
        responsiveMode: 'card',
        cardViewport: true,
        pagination: false,
        rowSelection: { type: 'checkbox' },
        cardSelectionPosition: 'title-inline'
      }
    })
    await nextTick()
    expect(getAllByTestId('col-name')).toHaveLength(2)
    expect(
      container.querySelectorAll('[data-tiger-card-item] input[type="checkbox"]')
    ).toHaveLength(2)
    for (const spy of renderSpies) expect(spy).toHaveBeenCalledTimes(2)
    unmount()
  })
})
