/**
 * @vitest-environment happy-dom
 */

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, it, expect, vi } from 'vitest'
import { render, fireEvent, screen } from '@testing-library/vue'
import { defineComponent, h, nextTick, ref } from 'vue'
import type { VirtualTableHandle } from '@expcat/tigercat-vue/VirtualTable'
import { VirtualTable } from '@expcat/tigercat-vue/VirtualTable'
import type { TableColumn } from '@expcat/tigercat-core'
import { expectNoA11yViolations, expectNoA11yViolationsIsolated } from '../utils'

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

describe('VirtualTable (Vue)', () => {
  it('renders headers and visible rows as a native table', () => {
    const { container } = render(VirtualTable, {
      props: {
        dataSource: makeData(10),
        columns,
        virtualHeight: 400,
        virtualItemHeight: 40,
        'data-testid': 'vt'
      }
    })
    expect(container.querySelector('table')).toBeTruthy()
    expect(screen.getByRole('columnheader', { name: 'ID' })).toBeTruthy()
    expect(screen.getByText('Row 1')).toBeTruthy()
    expect(container.querySelector('table')?.getAttribute('aria-rowcount')).toBe('11')
  })

  it('shows empty and loading text', async () => {
    const { rerender } = render(VirtualTable, {
      props: { dataSource: [], columns, emptyText: 'Nothing here' }
    })
    expect(screen.getByText('Nothing here')).toBeTruthy()
    await rerender({ dataSource: makeData(2), columns, loading: true })
    expect(screen.getByText('Loading')).toBeTruthy()
  })

  it('windows large datasets and pins row height', () => {
    const { container } = render(VirtualTable, {
      props: {
        dataSource: makeData(1000),
        columns,
        virtualItemHeight: 40,
        virtualHeight: 200,
        overscan: 5
      }
    })
    const rows = dataRowsOf(container)
    expect(rows).toHaveLength(10)
    expect(rows[0].style.minHeight).toBe('40px')
    expect(container.querySelector('[data-tiger-table-virtual-spacer] td')).toBeTruthy()
  })

  it('emits row-click from click and keyboard without rowSelection', async () => {
    const { container, emitted } = render(VirtualTable, {
      props: {
        dataSource: makeData(3),
        columns,
        virtualItemHeight: 40,
        virtualHeight: 400,
        onRowClick: () => undefined
      }
    })
    const rows = dataRowsOf(container)
    await fireEvent.click(rows[0])
    await fireEvent.keyDown(rows[0], { key: 'Enter' })
    expect(emitted()['row-click']?.length).toBeGreaterThanOrEqual(1)
    expect(rows[0].getAttribute('tabindex')).toBe('0')
  })

  it('selects by id and ignores cell button clicks', async () => {
    const cols: TableColumn[] = [
      { key: 'id', title: 'ID' },
      {
        key: 'name',
        title: 'Name',
        render: (row) => h('button', { type: 'button' }, `Open ${String(row.id)}`)
      }
    ]
    const { container, emitted } = render(VirtualTable, {
      props: {
        dataSource: makeData(3),
        columns: cols,
        virtualItemHeight: 40,
        virtualHeight: 400,
        rowSelection: { selectedRowKeys: [1] }
      }
    })
    expect(dataRowsOf(container)[0].getAttribute('aria-selected')).toBe('true')
    await fireEvent.click(screen.getByRole('button', { name: 'Open 2' }))
    expect(emitted()['selection-change']).toBeUndefined()
    await fireEvent.click(dataRowsOf(container)[1])
    expect(emitted()['selection-change']?.[0]).toEqual([[1, 2]])
  })

  it('falls back to the dataSource index when the row has no id', async () => {
    const { container, emitted } = render(VirtualTable, {
      props: {
        dataSource: [{ name: 'ghost' }],
        columns: [{ key: 'name', title: 'Name' }],
        rowSelection: {}
      }
    })
    await fireEvent.click(dataRowsOf(container)[0])
    expect(emitted()['selection-change']?.[0]).toEqual([['tiger-row:0']])
  })

  it('exposes scrollToIndex', async () => {
    const exposed = ref<VirtualTableHandle | null>(null)
    const Wrapper = defineComponent({
      setup() {
        return () =>
          h(VirtualTable, {
            ref: (value: VirtualTableHandle | null) => {
              exposed.value = value
            },
            dataSource: makeData(1000),
            columns,
            virtualItemHeight: 40,
            virtualHeight: 200,
            overscan: 2
          })
      }
    })
    const { container } = render(Wrapper)
    exposed.value?.scrollToIndex(500)
    await nextTick()
    expect(container.textContent).toContain('Row 501')
  })

  it('exposes scrollToIndex that repeats after returning to the top', async () => {
    const exposed = ref<VirtualTableHandle | null>(null)
    const Wrapper = defineComponent({
      setup() {
        return () =>
          h(VirtualTable, {
            ref: (value: VirtualTableHandle | null) => {
              exposed.value = value
            },
            dataSource: makeData(30),
            columns,
            virtualItemHeight: 40,
            virtualHeight: 200
          })
      }
    })
    const { container } = render(Wrapper)
    const scroller = container.querySelector('table')!.parentElement!
    exposed.value?.scrollToIndex(20)
    await nextTick()
    expect(scroller.scrollTop).toBe(800)
    expect(container.textContent).toContain('Row 21')
    await fireEvent.scroll(scroller, { target: { scrollTop: 0 } })
    expect(scroller.scrollTop).toBe(0)
    expect(container.textContent).not.toContain('Row 21')
    exposed.value?.scrollToIndex(20)
    await nextTick()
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
    const exposed = ref<VirtualTableHandle | null>(null)
    const ariaLabel = ref<string | undefined>(undefined)
    const Wrapper = defineComponent({
      setup() {
        return () =>
          h(VirtualTable, {
            ref: (value: VirtualTableHandle | null) => {
              exposed.value = value
            },
            dataSource: makeData(100),
            columns,
            virtualItemHeight: 40,
            virtualHeight: 200,
            ariaLabel: ariaLabel.value
          })
      }
    })
    const { container } = render(Wrapper)
    const scrollport = container.querySelector('table')!.parentElement!
    expect(scrollport.getAttribute('tabindex')).toBe('0')
    expect(scrollport.getAttribute('role')).toBe('region')
    expect(scrollport.getAttribute('aria-label')).toBe('Data table')

    exposed.value?.scrollToIndex(20)
    await nextTick()
    expect(scrollport.scrollTop).toBe(800)
    expect(container.textContent).toContain('Row 21')
    await expectNoA11yViolationsIsolated(container, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }
    })

    ariaLabel.value = 'Virtual users'
    await nextTick()
    const updatedScroller = container.querySelector('table')!.parentElement!
    expect(updatedScroller.getAttribute('aria-label')).toBe('Virtual users')
    expect(container.querySelector('[data-tiger-virtual="enabled"]')).not.toBeNull()
    vi.restoreAllMocks()
  })

  it('moves arrow-key focus beyond the rendered virtual window', async () => {
    const { container } = render(VirtualTable, {
      props: {
        dataSource: makeData(200),
        columns,
        virtualItemHeight: 40,
        virtualHeight: 160,
        overscan: 0
      }
    })
    const scroller = container.querySelector('table')?.parentElement as HTMLElement
    const first = dataRowsOf(container)[0]
    expect(first.getAttribute('data-tiger-table-page-index')).toBe('0')
    first.focus()
    for (let step = 1; step <= 9; step += 1) {
      await fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'ArrowDown' })
    }
    await nextTick()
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
    const { container } = render(VirtualTable, {
      props: {
        dataSource: rows,
        columns: wide,
        width: 400,
        virtualizeColumns: true,
        virtualItemHeight: 40,
        virtualHeight: 200
      }
    })
    const headerCells = container.querySelectorAll('thead th:not([aria-hidden])')
    expect(headerCells).toHaveLength(6)
    expect(container.querySelector('table')?.getAttribute('aria-colcount')).toBe('10')
  })

  it('has no a11y violations for default, selection, loading, and empty states', async () => {
    const table = render(VirtualTable, {
      props: {
        dataSource: makeData(5),
        columns,
        virtualHeight: 240,
        virtualItemHeight: 40
      }
    })
    await expectNoA11yViolations(table.container)
    table.unmount()

    const selected = render(VirtualTable, {
      props: {
        dataSource: makeData(5),
        columns,
        rowSelection: { selectedRowKeys: [2] },
        virtualHeight: 240,
        virtualItemHeight: 40
      }
    })
    await expectNoA11yViolations(selected.container)
    selected.unmount()

    const loading = render(VirtualTable, {
      props: { dataSource: makeData(3), columns, loading: true, virtualHeight: 240 }
    })
    await expectNoA11yViolations(loading.container)
    loading.unmount()

    const empty = render(VirtualTable, {
      props: { dataSource: [], columns, virtualHeight: 240 }
    })
    await expectNoA11yViolations(empty.container)
  })

  it('renders fewer rows at overscan 0 than at overscan 20', () => {
    const narrow = render(VirtualTable, {
      props: {
        dataSource: makeData(200),
        columns,
        virtualItemHeight: 40,
        virtualHeight: 160,
        overscan: 0
      }
    })
    const wide = render(VirtualTable, {
      props: {
        dataSource: makeData(200),
        columns,
        virtualItemHeight: 40,
        virtualHeight: 160,
        overscan: 20
      }
    })
    expect(dataRowsOf(narrow.container).length).not.toBe(dataRowsOf(wide.container).length)
  })

  it('defaults to 40px rows and two extra rows on each side of the viewport', async () => {
    const { container } = render(VirtualTable, {
      props: { dataSource: makeData(30), columns, virtualHeight: 200 }
    })
    expect(dataRowsOf(container)[0]?.style.height).toBe('40px')
    expect(dataRowsOf(container)).toHaveLength(7)
    const scroller = container.querySelector('table')!.parentElement!
    await fireEvent.scroll(scroller, { target: { scrollTop: 400 } })
    expect(dataRowsOf(container)).toHaveLength(9)
    expect(dataRowsOf(container)[0]).toHaveTextContent('Row 9')
    const typeSrc = readFileSync(
      resolve(process.cwd(), 'packages/core/src/types/virtual-table.ts'),
      'utf8'
    )
    const marker = typeSrc.indexOf('virtualItemHeight?:')
    expect(typeSrc.slice(Math.max(0, marker - 180), marker)).toContain('@default 40')
    const propsDoc = readFileSync(
      resolve(process.cwd(), 'skills/tigercat/references/shared/props/virtual-table.md'),
      'utf8'
    )
    const row = propsDoc.split('\n').find((line) => line.includes('virtualItemHeight?'))
    expect(row).toContain('`40`')
    expect(row).not.toContain('`48`')
  })

  it('pages five rows and shows a pager when pagination pageSize is 5', () => {
    const { container } = render(VirtualTable, {
      props: {
        dataSource: makeData(30),
        columns,
        pagination: { pageSize: 5 },
        virtualHeight: 400,
        virtualItemHeight: 40
      }
    })
    expect(dataRowsOf(container)).toHaveLength(5)
    expect(container.querySelector('nav')).toBeTruthy()
  })

  it('skips width getter reads when column window is off or falls back to fixed columns', async () => {
    const rows: Record<string, unknown>[] = []

    const runCase = async (fixedFirst: boolean, flag: boolean) => {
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
      const tick = ref(0)
      const Host = defineComponent({
        setup() {
          return () =>
            h('div', [
              h('button', { type: 'button', onClick: () => tick.value++ }, 'bump'),
              h(VirtualTable, {
                class: `outer-${tick.value}`,
                columns: cols,
                columnWidths: widths,
                dataSource: rows,
                width: 800,
                virtualizeColumns: flag
              })
            ])
        }
      })
      const view = render(Host)
      reads = 0
      await fireEvent.click(view.getByRole('button', { name: 'bump' }))
      await nextTick()
      expect(reads).toBe(0)
      expect(view.container.querySelectorAll('thead th')).toHaveLength(16)
      view.unmount()
    }

    await runCase(false, false)
    await runCase(true, true)
  })
})
