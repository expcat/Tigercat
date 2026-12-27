/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi } from 'vitest'
import { render, fireEvent, screen, act } from '@testing-library/react'
import React, { useState } from 'react'
import { VirtualTable } from '@expcat/tigercat-react/VirtualTable'
import type { TableColumn } from '@expcat/tigercat-core'
import { expectNoA11yViolations, expectNoA11yViolationsIsolated } from '../utils/react'

const columns: TableColumn[] = [
  { key: 'id', title: 'ID', width: 80 },
  { key: 'name', title: 'Name' }
]

function makeData(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    id: i + 1,
    name: `Row ${i + 1}`
  }))
}

function dataRowsOf(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll('tbody tr')).filter(
    (row) => row.getAttribute('aria-hidden') !== 'true'
  ) as HTMLElement[]
}

describe('VirtualTable (React)', () => {
  it('renders headers and visible rows as a native table', () => {
    const { container } = render(
      <VirtualTable
        dataSource={makeData(10)}
        columns={columns}
        virtualHeight={400}
        virtualItemHeight={40}
        data-testid="vt"
      />
    )
    expect(screen.getByTestId('vt').querySelector('table')).toBeTruthy()
    expect(screen.getByRole('columnheader', { name: 'ID' })).toBeInTheDocument()
    expect(screen.getByText('Row 1')).toBeInTheDocument()
    expect(container.querySelector('table')?.getAttribute('aria-rowcount')).toBe('11')
  })

  it('shows empty and loading text', () => {
    const { rerender } = render(
      <VirtualTable dataSource={[]} columns={columns} emptyText="No records" />
    )
    expect(screen.getByText('No records')).toBeInTheDocument()
    rerender(<VirtualTable dataSource={makeData(2)} columns={columns} loading />)
    expect(screen.getByText('Loading')).toBeInTheDocument()
    expect(screen.getByText('Loading').closest('[aria-busy="true"]')).toBeTruthy()
  })

  it('windows large datasets and pins row height', () => {
    const { container } = render(
      <VirtualTable
        dataSource={makeData(1000)}
        columns={columns}
        virtualItemHeight={40}
        virtualHeight={200}
        overscan={5}
      />
    )
    const rows = dataRowsOf(container)
    expect(rows).toHaveLength(10)
    expect(rows[0].style.minHeight).toBe('40px')
    expect(container.querySelector('[data-tiger-table-virtual-spacer] td')).toBeTruthy()
  })

  it('calls onRowClick from click and keyboard without rowSelection', () => {
    const onRowClick = vi.fn()
    const { container } = render(
      <VirtualTable
        dataSource={makeData(3)}
        columns={columns}
        virtualItemHeight={40}
        virtualHeight={400}
        onRowClick={onRowClick}
      />
    )
    const rows = dataRowsOf(container)
    fireEvent.click(rows[0])
    fireEvent.keyDown(rows[0], { key: 'Enter' })
    fireEvent.keyDown(rows[0], { key: ' ' })
    expect(onRowClick).toHaveBeenCalledTimes(3)
    expect(rows[0]).toHaveAttribute('tabindex', '0')
    expect(rows[1]).toHaveAttribute('tabindex', '-1')
  })

  it('selects by id and ignores cell button clicks', () => {
    const onSelectionChange = vi.fn()
    const cols: TableColumn[] = [
      { key: 'id', title: 'ID' },
      {
        key: 'name',
        title: 'Name',
        render: (row) => <button type="button">Open {String(row.id)}</button>
      }
    ]
    const { container } = render(
      <VirtualTable
        dataSource={makeData(3)}
        columns={cols}
        virtualItemHeight={40}
        virtualHeight={400}
        rowSelection={{ selectedRowKeys: [1] }}
        onSelectionChange={onSelectionChange}
      />
    )
    const rows = dataRowsOf(container)
    expect(rows[0]).toHaveAttribute('aria-selected', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'Open 2' }))
    expect(onSelectionChange).not.toHaveBeenCalled()
    fireEvent.click(rows[1])
    expect(onSelectionChange).toHaveBeenCalledWith([1, 2])
  })

  it('falls back to the dataSource index when the row has no id', () => {
    const onSelectionChange = vi.fn()
    const { container } = render(
      <VirtualTable
        dataSource={[{ name: 'ghost' }]}
        columns={[{ key: 'name', title: 'Name' }]}
        rowSelection={{}}
        onSelectionChange={onSelectionChange}
      />
    )
    fireEvent.click(dataRowsOf(container)[0])
    const selected = onSelectionChange.mock.calls[0][0] as (string | number)[]
    expect(selected).toHaveLength(1)
    expect(selected[0]).not.toBe(0)
    expect(String(selected[0])).toContain('tiger-row')
  })

  it('keeps distinct fallback keys for repeated records in a scrolled card window', () => {
    const repeated = { name: 'Repeated' }
    const rows = Array.from({ length: 30 }, (_, id) =>
      id === 2 || id === 8 || id === 9 ? repeated : { id, name: `Row ${id}` }
    )
    const props = {
      columns: [{ key: 'name', title: 'Name' }],
      dataSource: rows,
      virtualHeight: 120,
      virtualItemHeight: 40,
      rowSelection: { showCheckbox: true },
      onSelectionChange: vi.fn()
    }
    const { getByRole, container, rerender } = render(<VirtualTable {...props} />)
    fireEvent.scroll(getByRole('table').parentElement!, { target: { scrollTop: 400 } })
    const cards = { responsiveMode: 'card', cardViewport: true, cardItemHeight: 40 }
    rerender(<VirtualTable {...props} {...cards} />)
    expect(container.querySelector('[data-tiger-card-window]')).toHaveAttribute(
      'data-tiger-card-window',
      '8-15'
    )
    fireEvent.click(getByRole('checkbox', { name: 'Select row 9' }))
    fireEvent.click(getByRole('checkbox', { name: 'Select row 10' }))
    expect(props.onSelectionChange).toHaveBeenNthCalledWith(1, ['tiger-row:8'])
    expect(props.onSelectionChange).toHaveBeenNthCalledWith(2, ['tiger-row:8', 'tiger-row:9'])
    rerender(<VirtualTable {...props} />)
    expect(getByRole('checkbox', { name: 'Select row 10' })).toBeChecked()
  })

  it('scrollToIndex reveals a distant row', () => {
    const ref = React.createRef<{ scrollToIndex: (index: number) => void }>()
    const { container } = render(
      <VirtualTable
        ref={ref}
        dataSource={makeData(1000)}
        columns={columns}
        virtualItemHeight={40}
        virtualHeight={200}
        overscan={2}
      />
    )
    act(() => {
      ref.current?.scrollToIndex(500)
    })
    expect(container.textContent).toContain('Row 501')
  })

  it('scrollToIndex scrolls again to the same index after returning to the top', () => {
    const ref = React.createRef<{ scrollToIndex: (index: number) => void }>()
    const { container } = render(
      <VirtualTable
        ref={ref}
        dataSource={makeData(30)}
        columns={columns}
        virtualItemHeight={40}
        virtualHeight={200}
      />
    )
    const scroller = container.querySelector('table')?.parentElement as HTMLElement
    act(() => {
      ref.current?.scrollToIndex(20)
    })
    expect(scroller.scrollTop).toBe(800)
    expect(container.textContent).toContain('Row 21')
    fireEvent.scroll(scroller, { target: { scrollTop: 0 } })
    expect(scroller.scrollTop).toBe(0)
    expect(container.textContent).not.toContain('Row 21')
    act(() => {
      ref.current?.scrollToIndex(20)
    })
    expect(scroller.scrollTop).toBe(800)
    expect(container.textContent).toContain('Row 21')
  })

  it('labels the virtual scrollport with ariaLabel or tableAriaLabel after scrolling', async () => {
    const originalGetRect = HTMLElement.prototype.getBoundingClientRect
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement
    ) {
      if (this.matches('tr[data-tiger-table-row-index]')) {
        return { ...originalGetRect.call(this), height: 40, bottom: 40 } as DOMRect
      }
      return originalGetRect.call(this)
    })
    const ref = React.createRef<{ scrollToIndex: (index: number) => void }>()
    const props = {
      dataSource: makeData(100),
      columns,
      virtualItemHeight: 40,
      virtualHeight: 200
    }
    const { container, rerender } = render(<VirtualTable ref={ref} {...props} />)
    const scrollport = container.querySelector('table')!.parentElement as HTMLElement
    expect(scrollport.getAttribute('tabindex')).toBe('0')
    expect(scrollport.getAttribute('role')).toBe('region')
    expect(scrollport.getAttribute('aria-label')).toBe('Data table')

    act(() => {
      ref.current?.scrollToIndex(20)
    })
    expect(scrollport.scrollTop).toBe(800)
    expect(container.textContent).toContain('Row 21')
    await expectNoA11yViolationsIsolated(container, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }
    })

    act(() => {
      rerender(<VirtualTable ref={ref} {...props} ariaLabel="Virtual users" />)
    })
    const updatedScroller = container.querySelector('table')!.parentElement as HTMLElement
    expect(container.querySelector('[data-tiger-virtual="enabled"]')).not.toBeNull()
    expect(updatedScroller.getAttribute('aria-label')).toBe('Virtual users')
    vi.restoreAllMocks()
  })

  it('moves arrow-key focus beyond the rendered virtual window', () => {
    const { container } = render(
      <VirtualTable
        dataSource={makeData(200)}
        columns={columns}
        virtualItemHeight={40}
        virtualHeight={160}
        overscan={0}
      />
    )
    const scroller = container.querySelector('table')?.parentElement as HTMLElement
    const first = dataRowsOf(container)[0]
    expect(first.getAttribute('data-tiger-table-page-index')).toBe('0')
    first.focus()
    for (let step = 1; step <= 9; step += 1) {
      fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'ArrowDown' })
    }
    const focused = document.activeElement as HTMLElement
    expect(focused.getAttribute('data-tiger-table-page-index')).toBe('9')
    expect(focused.textContent).toContain('Row 10')
    expect(scroller.scrollTop).toBeGreaterThan(0)
  })

  it('virtualizes columns with a numeric width', () => {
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
    const { container } = render(
      <VirtualTable
        dataSource={rows}
        columns={wide}
        width={400}
        virtualizeColumns
        virtualItemHeight={40}
        virtualHeight={200}
      />
    )
    const headerCells = container.querySelectorAll('thead th:not([aria-hidden])')
    expect(headerCells).toHaveLength(6)
    expect(container.querySelector('table')?.getAttribute('aria-colcount')).toBe('10')
  })

  it('keeps sticky left/right cells', () => {
    const fixedColumns = [
      { key: 'id', title: 'ID', width: 80, fixed: 'start' as const },
      { key: 'name', title: 'Name', width: 150 },
      { key: 'action', title: 'Action', width: 100, fixed: 'end' as const }
    ]
    render(
      <VirtualTable
        dataSource={makeData(3).map((row) => ({ ...row, action: 'Edit' }))}
        columns={fixedColumns}
        virtualItemHeight={40}
        virtualHeight={400}
      />
    )
    expect(screen.getByText('ID').closest('th')?.style.position).toBe('sticky')
    expect(screen.getByText('Action').closest('th')?.style.position).toBe('sticky')
  })

  it('has no a11y violations for default, selection, loading, and empty states', async () => {
    const table = render(
      <VirtualTable
        dataSource={makeData(5)}
        columns={columns}
        virtualHeight={240}
        virtualItemHeight={40}
      />
    )
    await expectNoA11yViolations(table.container)
    table.unmount()

    const selected = render(
      <VirtualTable
        dataSource={makeData(5)}
        columns={columns}
        rowSelection={{ selectedRowKeys: [2] }}
        virtualHeight={240}
        virtualItemHeight={40}
      />
    )
    await expectNoA11yViolations(selected.container)
    selected.unmount()

    const loading = render(
      <VirtualTable dataSource={makeData(3)} columns={columns} loading virtualHeight={240} />
    )
    await expectNoA11yViolations(loading.container)
    loading.unmount()

    const empty = render(<VirtualTable dataSource={[]} columns={columns} virtualHeight={240} />)
    await expectNoA11yViolations(empty.container)
  })

  it('does not rebuild an omitted dataSource identity on parent rerender', () => {
    function Host() {
      const [, setTick] = useState(0)
      return (
        <>
          <button type="button" onClick={() => setTick((n) => n + 1)}>
            bump
          </button>
          <VirtualTable columns={columns} virtualHeight={200} virtualItemHeight={40} />
        </>
      )
    }
    const { container } = render(<Host />)
    const first = container.querySelector('table')
    fireEvent.click(screen.getByRole('button', { name: 'bump' }))
    expect(container.querySelector('table')).toBe(first)
  })

  it('renders fewer rows at overscan 0 than at overscan 20', () => {
    const narrow = render(
      <VirtualTable
        dataSource={makeData(200)}
        columns={columns}
        virtualItemHeight={40}
        virtualHeight={160}
        overscan={0}
      />
    )
    const wide = render(
      <VirtualTable
        dataSource={makeData(200)}
        columns={columns}
        virtualItemHeight={40}
        virtualHeight={160}
        overscan={20}
      />
    )
    expect(dataRowsOf(narrow.container).length).not.toBe(dataRowsOf(wide.container).length)
  })

  it('defaults to 40px rows and two extra rows on each side of the viewport', () => {
    const { container } = render(
      <VirtualTable dataSource={makeData(30)} columns={columns} virtualHeight={200} />
    )
    expect(dataRowsOf(container)[0]?.style.height).toBe('40px')
    expect(dataRowsOf(container)).toHaveLength(7)
    const scroller = container.querySelector('table')!.parentElement!
    fireEvent.scroll(scroller, { target: { scrollTop: 400 } })
    expect(dataRowsOf(container)).toHaveLength(9)
    expect(dataRowsOf(container)[0]).toHaveTextContent('Row 9')
  })

  it('pages five rows and shows a pager when pagination pageSize is 5', () => {
    const { container } = render(
      <VirtualTable
        dataSource={makeData(30)}
        columns={columns}
        pagination={{ pageSize: 5 }}
        virtualHeight={400}
        virtualItemHeight={40}
      />
    )
    expect(dataRowsOf(container)).toHaveLength(5)
    expect(container.querySelector('nav')).toBeTruthy()
  })

  it('skips width getter reads when column window is off or falls back to fixed columns', () => {
    const rows: Record<string, unknown>[] = []

    function Host(props: { cols: TableColumn[]; widths: Record<string, number>; flag: boolean }) {
      const [tick, setTick] = useState(0)
      return (
        <div className={`outer-${tick}`}>
          <button type="button" onClick={() => setTick((n) => n + 1)}>
            bump
          </button>
          <VirtualTable
            columns={props.cols}
            columnWidths={props.widths}
            dataSource={rows}
            width={800}
            virtualizeColumns={props.flag}
          />
        </div>
      )
    }

    const runCase = (fixedFirst: boolean, flag: boolean) => {
      let reads = 0
      const cols = Array.from({ length: 16 }, (_, i) => {
        const col: TableColumn = { key: `c${i}`, title: `Col ${i}` }
        if (i === 0 && fixedFirst) col.fixed = 'start'
        Object.defineProperty(col, 'width', {
          enumerable: true,
          get() {
            reads += 1
            return 100
          }
        })
        return col
      })
      // Table treats 0 as a valid controlled width (>= 0), whereas the wrapper
      // guard only accepts positive widths and would read column.width itself.
      const widths: Record<string, number> = Object.fromEntries(cols.map((col) => [col.key, 0]))
      const view = render(<Host cols={cols} widths={widths} flag={flag} />)
      reads = 0
      fireEvent.click(view.getByRole('button', { name: 'bump' }))
      expect(reads).toBe(0)
      expect(view.container.querySelectorAll('thead th')).toHaveLength(16)
      view.unmount()
    }

    runCase(false, false)
    runCase(true, true)
  })
})
