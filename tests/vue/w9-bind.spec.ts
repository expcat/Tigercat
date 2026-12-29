/**
 * @vitest-environment happy-dom
 */
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, waitFor } from '@testing-library/vue'
import { defineComponent, h, nextTick } from 'vue'
import { Table } from '../../packages/vue/src/components/Table'
import { Timeline } from '../../packages/vue/src/components/Timeline'
import { Collapse } from '../../packages/vue/src/components/Collapse'
import { CollapsePanel } from '../../packages/vue/src/components/CollapsePanel'
import { BarChart } from '../../packages/vue/src/components/BarChart'
import { LineChart } from '../../packages/vue/src/components/LineChart'
import { PieChart } from '../../packages/vue/src/components/PieChart'
import { RadarChart } from '../../packages/vue/src/components/RadarChart'
import { GaugeChart } from '../../packages/vue/src/components/GaugeChart'
import { HeatmapChart } from '../../packages/vue/src/components/HeatmapChart'
import { SunburstChart } from '../../packages/vue/src/components/SunburstChart'
import { TreeMapChart } from '../../packages/vue/src/components/TreeMapChart'
import { Gantt } from '../../packages/vue/src/components/Gantt'
import { OrgChart } from '../../packages/vue/src/components/OrgChart'
import { CodeEditor } from '../../packages/vue/src/components/CodeEditor'
import { MarkdownEditor } from '../../packages/vue/src/components/MarkdownEditor'
import { RichTextEditor } from '../../packages/vue/src/components/RichTextEditor'
import { FileManager } from '../../packages/vue/src/components/FileManager'
import { ImageAnnotation } from '../../packages/vue/src/components/ImageAnnotation'
import { Drag } from '../../packages/vue/src/components/Drag'
import { PrintLayout } from '../../packages/vue/src/components/PrintLayout'
import { ActivityFeed } from '../../packages/vue/src/components/ActivityFeed'
import { MockResizeObserver } from '../utils/mock-observers'
import { installFrameScheduler } from '../utils/frame-scheduler'

const bindLayoutCalls = vi.hoisted(() => ({ count: 0 }))
vi.mock('@expcat/tigercat-core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@expcat/tigercat-core')>()
  return {
    ...actual,
    layoutGroupedOrStackedBars: (...args: Parameters<typeof actual.layoutGroupedOrStackedBars>) => {
      bindLayoutCalls.count += 1
      return actual.layoutGroupedOrStackedBars(...args)
    }
  }
})
import { CommentThread } from '../../packages/vue/src/components/CommentThread'

const columns = [
  { key: 'name', title: 'Name', sortable: true, filter: { type: 'text' } },
  {
    key: 'qty',
    title: 'Qty',
    sortable: true,
    edit: 'number' as const,
    sum: true,
    cellFormatter: (value: unknown) => `n:${value}`
  }
]

function nameCells(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll('tbody tr')).map(
    (row) => row.querySelectorAll('td')[0]?.textContent ?? ''
  )
}

describe('W9 view bindings', () => {
  it('filters, sorts, hides, and resizes from real Table header and props', async () => {
    const onFilterChange = vi.fn()
    const { container, getByLabelText, rerender } = render(Table, {
      props: {
        columns,
        dataSource: [
          { id: 1, name: 'b', qty: 2 },
          { id: 2, name: 'a', qty: 1 },
          { id: 3, name: 'ba', qty: 3 }
        ],
        rowKey: 'id',
        pagination: false,
        onFilterChange
      }
    })
    await nextTick()
    expect(nameCells(container)).toEqual(['b', 'a', 'ba'])
    const filterRegion = container.querySelector('thead [data-tiger-table-filter]')!
    const filterInput = getByLabelText('Filter Name')
    expect(filterRegion.contains(filterInput)).toBe(true)
    await fireEvent.update(filterInput, 'ba')
    await waitFor(() => expect(onFilterChange).toHaveBeenCalledWith({ name: 'ba' }))
    await waitFor(() => expect(nameCells(container)).toEqual(['ba']))

    await fireEvent.update(filterInput, '')
    await waitFor(() => expect(nameCells(container)).toEqual(['b', 'a', 'ba']))

    const nameTh = container.querySelector('[data-tiger-table-column-key="name"]')!
    expect(nameTh.getAttribute('aria-sort')).toBe('none')
    await fireEvent.click(nameTh.querySelector('[data-tiger-table-sort]')!)
    expect(nameTh.getAttribute('aria-sort')).toBe('ascending')
    expect(nameCells(container)).toEqual(['a', 'b', 'ba'])
    await fireEvent.click(nameTh.querySelector('[data-tiger-table-sort]')!)
    expect(nameTh.getAttribute('aria-sort')).toBe('descending')
    expect(nameCells(container)).toEqual(['ba', 'b', 'a'])

    await rerender({
      columns,
      dataSource: [
        { id: 1, name: 'b', qty: 2 },
        { id: 2, name: 'a', qty: 1 }
      ],
      rowKey: 'id',
      pagination: false,
      hiddenColumnKeys: ['qty'],
      columnWidths: { name: 80 }
    })
    await nextTick()
    expect(container.querySelector('[data-tiger-table-column-key="qty"]')).toBeNull()
    const resizedTh = container.querySelector('[data-tiger-table-column-key="name"]') as HTMLElement
    expect(resizedTh.getAttribute('data-tiger-col-width')).toBe('80')
    expect(resizedTh.style.width).toBe('80px')
  })

  it('selects the page across pages on real checkboxes and announces count changes', async () => {
    const onSelectionChange = vi.fn()
    const { getByRole } = render(Table, {
      props: {
        columns,
        dataSource: [
          { id: 1, name: 'a', qty: 1 },
          { id: 2, name: 'b', qty: 2 },
          { id: 3, name: 'c', qty: 3 }
        ],
        rowKey: 'id',
        pagination: { pageSize: 2 },
        rowSelection: {
          getCheckboxProps: (record: { id: number }) => ({ disabled: record.id === 2 })
        },
        onSelectionChange
      }
    })
    await nextTick()
    const selectAll = getByRole('checkbox', { name: 'Select all on this page' })
    await fireEvent.click(selectAll)
    expect(onSelectionChange).toHaveBeenLastCalledWith([1])
    const liveRegion = document.querySelector('[data-tiger-live-region="polite"]')!

    await fireEvent.click(getByRole('button', { name: 'Next page' }))
    await fireEvent.click(getByRole('checkbox', { name: 'Select row 1' }))
    expect(onSelectionChange).toHaveBeenLastCalledWith([1, 3])
    await waitFor(() => expect(liveRegion.textContent).toBe('2 selected'))

    await fireEvent.click(getByRole('button', { name: 'Previous page' }))
    onSelectionChange.mockClear()
    await fireEvent.click(getByRole('checkbox', { name: 'Select row 2' }))
    expect(onSelectionChange).not.toHaveBeenCalled()
    await fireEvent.click(selectAll)
    expect(onSelectionChange).toHaveBeenLastCalledWith([3])
  })

  it('exports the current page with formatted cells', async () => {
    const onExport = vi.fn()
    const { getByText } = render(Table, {
      props: {
        columns,
        dataSource: [
          { id: 1, name: 'a', qty: 4 },
          { id: 2, name: 'b', qty: 5 }
        ],
        rowKey: 'id',
        pagination: { pageSize: 1 },
        exportScope: 'page',
        exportable: true,
        onExport
      }
    })
    await nextTick()
    await fireEvent.click(getByText('Export CSV'))
    expect(onExport).toHaveBeenCalledExactlyOnceWith('\uFEFFName,Qty\r\na,n:4')
  })

  it('moves grid cells, validates editors, spans groups, and sums', async () => {
    const grid = render(Table, {
      props: {
        columns: [{ key: 'name', title: 'Name' }],
        dataSource: [{ id: 1, name: 'a' }],
        rowKey: 'id',
        pagination: false,
        grid: true
      }
    })
    const table = grid.container.querySelector('table')!
    expect(table.getAttribute('data-keyboard-mode')).toBe('grid')
    table.focus()
    await fireEvent.keyDown(table, { key: 'ArrowRight' })
    expect(table.getAttribute('data-grid-cell')).toBe('0-0')

    const edit = render(Table, {
      props: {
        columns: [
          {
            key: 'qty',
            title: 'Qty',
            edit: 'number',
            validate: () => false
          }
        ],
        dataSource: [{ id: 1, qty: 1 }],
        rowKey: 'id',
        pagination: false
      }
    })
    await fireEvent.dblClick(edit.container.querySelector('td')!)
    await fireEvent.blur(edit.container.querySelector('input')!)
    expect(edit.emitted()['cell-change']).toBeUndefined()

    const grouped = render(Table, {
      props: {
        columns: [
          { key: 'name', title: 'Name', rowSpan: 2 },
          { key: 'dept', title: 'Dept' }
        ],
        dataSource: [
          { id: 1, name: 'Ada', dept: 'Eng' },
          { id: 2, name: 'Bea', dept: 'Eng' }
        ],
        rowKey: 'id',
        pagination: false,
        groupBy: 'dept',
        collapsedGroupKeys: [],
        summaryRow: { show: true, sum: ['qty'] }
      }
    })
    expect(grouped.container.querySelector('[rowspan="2"]')).toBeTruthy()
    expect(grouped.container.querySelector('[data-tiger-group]')?.textContent).toContain('2')
    await fireEvent.click(grouped.container.querySelector('[data-tiger-group]')!)
    expect(grouped.container.textContent).not.toContain('Ada')
    expect(grouped.container.querySelector('[data-tiger-summary]')).toBeTruthy()
  })

  it('virtualizes cards by height and exposes drag handles', async () => {
    const rows = Array.from({ length: 30 }, (_, index) => ({
      id: index,
      name: `row-${index}`
    }))
    const { container } = render(Table, {
      props: {
        columns: [{ key: 'name', title: 'Name' }],
        dataSource: rows,
        rowKey: 'id',
        pagination: false,
        responsiveMode: 'card',
        cardViewport: true,
        cardItemHeight: 40,
        rowDraggable: true,
        columnDraggable: true
      }
    })
    const window = container
      .querySelector('[data-tiger-card-window]')
      ?.getAttribute('data-tiger-card-window')
    expect(window).toBeTruthy()
    expect(window).not.toBe('0-30')
    expect(container.textContent).not.toContain('row-29')
    const handles = render(Table, {
      props: {
        columns: [{ key: 'name', title: 'Name' }],
        dataSource: [{ id: 1, name: 'Ada' }],
        rowKey: 'id',
        pagination: false,
        rowDraggable: true,
        columnDraggable: true
      }
    })
    expect(handles.container.querySelector('[data-tiger-row-drag-handle]')).toBeTruthy()
    expect(handles.container.querySelector('[data-tiger-col-drag-handle]')).toBeTruthy()
    const ordered = render(Table, {
      props: {
        columns: [
          { key: 'name', title: 'Name' },
          { key: 'qty', title: 'Qty' }
        ],
        dataSource: [
          { id: 1, name: 'Ada' },
          { id: 2, name: 'Bea' }
        ],
        rowKey: 'id',
        pagination: false,
        rowDraggable: true,
        columnDraggable: true
      }
    })
    await fireEvent.dragStart(ordered.container.querySelector('[data-tiger-row-drag-handle]')!)
    const bodyRows = ordered.container.querySelectorAll('tbody tr')
    await fireEvent.drop(bodyRows[1]!)
    expect(ordered.emitted()['row-order-change']?.[0]?.[0]).toEqual([
      { id: 2, name: 'Bea' },
      { id: 1, name: 'Ada' }
    ])
    expect(ordered.container.querySelector('[data-tiger-drag-live]')?.textContent).toBeTruthy()
    await fireEvent.dragStart(ordered.container.querySelector('[data-tiger-col-drag-handle]')!)
    await fireEvent.drop(ordered.container.querySelectorAll('[data-tiger-col-drag-handle]')[1]!)
    const nextColumns = ordered.emitted()['column-order-change']?.[0]?.[0] as { key: string }[]
    expect(nextColumns.map((column) => column.key)).toEqual(['qty', 'name'])
  })

  it('places timeline labels opposite the axis, including horizontal', () => {
    const { container } = render(Timeline, {
      props: {
        mode: 'horizontal',
        items: [{ label: '2024-01-02', content: 'Ship' }]
      }
    })
    const time = container.querySelector('time')
    expect(time?.getAttribute('datetime')).toBe('2024-01-02')
    expect(time?.getAttribute('data-timeline-label-side')).toBe('start')
    expect(container.querySelector('[data-timeline-mode="horizontal"]')).toBeTruthy()
  })

  it('keeps nested collapse keys on their own level', async () => {
    const Host = defineComponent({
      setup() {
        return () =>
          h(
            Collapse,
            { defaultActiveKey: ['outer'] },
            {
              default: () =>
                h(
                  CollapsePanel,
                  { panelKey: 'outer', header: 'Outer' },
                  {
                    default: () =>
                      h(
                        Collapse,
                        { defaultActiveKey: [] },
                        {
                          default: () => h(CollapsePanel, { panelKey: 'inner', header: 'Inner' })
                        }
                      )
                  }
                )
            }
          )
      }
    })
    const { getByRole } = render(Host)
    const inner = getByRole('button', { name: 'Inner' })
    await fireEvent.click(inner)
    expect(inner.getAttribute('aria-expanded')).toBe('true')
    expect(getByRole('button', { name: 'Outer' }).getAttribute('aria-expanded')).toBe('true')
  })

  it('binds chart, editor, and feed helpers', async () => {
    const bar = render(BarChart, {
      props: {
        responsive: false,
        width: 200,
        height: 120,
        data: [{ x: 'a', y: 1 }],
        bind: {
          mode: 'stacked',
          series: [
            { key: 's', data: [{ x: 'a', y: 2 }] },
            { key: 't', data: [{ x: 'a', y: 3 }] }
          ],
          line: [{ y: 5 }]
        }
      }
    })
    expect(bar.container.querySelector('[data-tiger-bar-layout="stacked"]')).toBeTruthy()
    expect(bar.container.querySelector('[data-combo-line]')?.getAttribute('data-combo-line')).toBe(
      '5'
    )

    const line = render(LineChart, {
      props: {
        responsive: false,
        width: 200,
        height: 120,
        data: [{ x: 1, y: 2 }],
        bind: {
          time: [Date.UTC(2024, 0, 1)],
          domain: { min: 0, max: 10 },
          reference: { value: 4, end: 6 },
          brush: { min: 1, max: 3 },
          secondAxis: true,
          tooltip: [{ name: 'A', value: 2 }],
          tooltipTotal: 4
        }
      }
    })
    expect(
      line.container.querySelector('[data-time-tick]')?.getAttribute('data-time-tick')
    ).toMatch(/2024/)
    expect(line.container.querySelector('[data-reference]')?.getAttribute('data-reference')).toBe(
      '4'
    )
    expect(
      line.container.querySelector('[data-brush-start]')?.getAttribute('data-brush-start')
    ).toBe('1')
    expect(line.container.querySelector('[data-second-axis]')).toBeTruthy()
    expect(
      line.container.querySelector('[data-tooltip-row]')?.getAttribute('data-tooltip-row')
    ).toContain('A:2:')

    const pie = render(PieChart, {
      props: {
        responsive: false,
        width: 160,
        height: 160,
        data: [{ value: 1 }, { value: 4 }],
        bind: {
          rose: true,
          base: 40,
          max: 4,
          values: [1, 4],
          labels: [
            { index: 0, x: 0, y: 0, width: 10, height: 20 },
            { index: 1, x: 0, y: 4, width: 10, height: 20 }
          ]
        }
      }
    })
    const labelYs = [...pie.container.querySelectorAll('[data-pie-label-y]')].map((node) =>
      Number(node.getAttribute('data-pie-label-y'))
    )
    expect(labelYs[1]).toBeGreaterThan(labelYs[0])
    const radii = [...pie.container.querySelectorAll('[data-pie-radius]')].map((node) =>
      Number(node.getAttribute('data-pie-radius'))
    )
    expect(radii[1]).toBeGreaterThan(radii[0])

    const radar = render(RadarChart, {
      props: {
        responsive: false,
        width: 160,
        height: 160,
        data: [{ label: 'A', value: 50 }],
        bind: { values: [50], indicators: [{ name: 'A', max: 100 }] }
      }
    })
    expect(
      radar.container.querySelector('[data-radar-ratio]')?.getAttribute('data-radar-ratio')
    ).toBe('0.5')

    const gauge = render(GaugeChart, {
      props: { responsive: false, width: 160, height: 100, value: 40, bind: { display: 'arc' } }
    })
    expect(
      gauge.container.querySelector('[data-gauge-pointer]')?.getAttribute('data-gauge-pointer')
    ).toBe('false')

    const heat = render(HeatmapChart, {
      props: {
        responsive: false,
        width: 160,
        height: 120,
        xLabels: ['A'],
        yLabels: ['One'],
        data: [{ x: 'A', y: 'One', value: 1 }],
        bind: {
          minColor: '#fff',
          maxColor: '#000',
          value: 1,
          min: 0,
          max: 2,
          calendar: [Date.UTC(2024, 5, 1)]
        }
      }
    })
    expect(
      heat.container.querySelector('[data-heat-label]')?.getAttribute('data-heat-label')
    ).toBeTruthy()
    expect(heat.container.querySelector('[data-calendar-tick]')).toBeTruthy()

    const sun = render(SunburstChart, {
      props: {
        responsive: false,
        width: 160,
        height: 160,
        data: [],
        bind: { roots: [{ id: 'root', children: [{ id: 'leaf' }] }] }
      }
    })
    expect(sun.container.querySelector('[data-drill-node="root"]')).toBeTruthy()
    await fireEvent.click(sun.container.querySelector('[data-drill-node="root"]')!)
    expect(sun.container.querySelector('[data-drill-node="leaf"]')).toBeTruthy()
    await fireEvent.click(sun.container.querySelector('[data-tiger-breadcrumb]')!)
    expect(sun.container.querySelector('[data-drill-node="root"]')).toBeTruthy()

    const tree = render(TreeMapChart, {
      props: {
        responsive: false,
        width: 160,
        height: 120,
        data: [],
        bind: { roots: [{ id: 'map', children: [{ id: 'cell' }] }] }
      }
    })
    await fireEvent.click(tree.container.querySelector('[data-drill-node="map"]')!)
    expect(tree.container.querySelector('[data-drill-node="cell"]')).toBeTruthy()

    const gantt = render(Gantt, {
      props: {
        data: [],
        bind: {
          tasks: [
            { id: 'm', start: 5, end: 5 },
            { id: 'bar', start: 1, end: 4 }
          ],
          dependency: 'SS',
          source: { x: 0, width: 10 },
          target: { x: 20, width: 8 },
          window: { start: 0, end: 6 },
          viewportHeight: 40,
          rowHeight: 20
        }
      }
    })
    expect(gantt.container.querySelector('[data-gantt-milestone="m"]')).toBeTruthy()
    expect(gantt.container.querySelector('[data-gantt-milestone="bar"]')).toBeNull()
    expect(
      gantt.container.querySelector('[data-gantt-anchor]')?.getAttribute('data-gantt-anchor')
    ).toBe('0,20')

    const org = render(OrgChart, {
      props: {
        data: [{ id: 'a', label: 'Ada' }],
        bind: {
          nodes: [
            {
              id: 'ada',
              label: 'Ada',
              children: [{ id: 'bea', label: 'Bea' }]
            }
          ],
          collapsed: ['ada'],
          query: 'bea'
        }
      }
    })
    expect(org.container.querySelector('[data-org-visible="bea"]')).toBeNull()
    expect(org.container.querySelector('[data-org-match]')?.getAttribute('data-org-match')).toBe(
      'bea'
    )
    await fireEvent.click(org.container.querySelector('[data-tiger-org-zoom-in]')!)

    const code = render(CodeEditor, {
      props: {
        modelValue: 'alpha (beta)',
        bind: {
          query: 'alpha',
          replacement: 'omega',
          caret: 6,
          scrollTop: 0,
          viewportHeight: 40,
          lineHeight: 20,
          lineCount: 80,
          language: { id: 'demo', keywords: ['alpha'] }
        }
      }
    })
    expect(code.container.querySelector('[data-code-match="0"]')).toBeTruthy()
    expect(code.container.querySelector('[data-bracket]')?.getAttribute('data-bracket')).toContain(
      '-'
    )
    expect(
      code.container.querySelector('[data-line-window]')?.getAttribute('data-line-window')
    ).toContain('demo')
    await fireEvent.click(code.container.querySelector('[data-tiger-replace]')!)
    expect(code.emitted()['update:modelValue']?.[0]?.[0]).toBe('omega (beta)')

    const markdown = render(MarkdownEditor, {
      props: {
        modelValue: '# Title\n- [ ] task',
        bind: { html: '<b>bold</b>', lockScroll: true }
      }
    })
    expect(markdown.container.querySelector('[data-toc="Title"]')).toBeTruthy()
    expect(markdown.container.querySelector('[data-markdown-task="open"]')).toBeTruthy()
    expect(markdown.container.querySelector('[data-lock-scroll]')).toBeTruthy()
    const editPane = markdown.container.querySelector('textarea') as HTMLTextAreaElement
    const preview = markdown.container.querySelector('div.overflow-auto') as HTMLElement
    Object.defineProperty(editPane, 'scrollHeight', { configurable: true, value: 200 })
    Object.defineProperty(editPane, 'clientHeight', { configurable: true, value: 100 })
    Object.defineProperty(preview, 'scrollHeight', { configurable: true, value: 400 })
    Object.defineProperty(preview, 'clientHeight', { configurable: true, value: 100 })
    editPane.scrollTop = 50
    await fireEvent.scroll(editPane)
    expect(preview.scrollTop).toBe(150)
    await fireEvent.click(markdown.container.querySelector('[data-tiger-md-paste]')!)
    expect(String(markdown.emitted()['update:modelValue']?.[0]?.[0])).toContain('bold')

    const rich = render(RichTextEditor, { props: { bind: true } })
    await fireEvent.click(rich.container.querySelector('[data-tiger-slash="table"]')!)
    await fireEvent.click(rich.container.querySelector('[data-tiger-slash="image"]')!)
    expect(rich.container.querySelector('[data-tiger-rte-serial]')?.textContent).toContain('|')
    expect(rich.container.querySelector('[data-shortcut]')?.getAttribute('data-shortcut')).toBe(
      'heading'
    )

    const files = render(FileManager, {
      props: {
        files: [
          { key: 'a', name: 'Alpha', type: 'file' },
          {
            key: 'b',
            name: 'Beta',
            type: 'folder',
            children: [{ key: 'c', name: 'Gamma', type: 'file' }]
          }
        ],
        bind: {
          query: 'gamma',
          recursive: true,
          name: 'Alpha\n',
          permission: { readable: false, writable: false }
        }
      }
    })
    expect(files.container.querySelector('[data-tiger-file-open]')?.hasAttribute('disabled')).toBe(
      true
    )
    expect(
      files.container.querySelector('[data-tiger-file-rename]')?.hasAttribute('disabled')
    ).toBe(true)
    expect(files.container.querySelector('[data-file-hit="Gamma"]')).toBeTruthy()
    const photo = new File(['x'], 'photo.png', { type: 'image/png' })
    const upload = files.container.querySelector('[data-tiger-file-upload]') as HTMLInputElement
    Object.defineProperty(upload, 'files', { value: [photo] })
    await fireEvent.change(upload)
    expect(files.container.querySelector('[data-file-upload]')?.textContent).toBe('photo.png')
    expect(files.container.querySelector('[data-file-preview]')?.textContent).toBe('photo.png')
    const renamed = render(FileManager, {
      props: {
        files: [
          { key: 'z', name: 'Zed', type: 'file' },
          { key: 'a', name: 'Alpha', type: 'file' }
        ],
        bind: { name: 'Alpha\n', permission: { readable: true, writable: true } }
      }
    })
    await fireEvent.click(renamed.container.querySelector('[data-tiger-file-rename]')!)
    expect(renamed.container.querySelector('[data-file-action]')?.textContent).toBe('Alpha')
    await fireEvent.click(renamed.container.querySelector('[data-tiger-file-open]')!)
    expect(renamed.emitted().open?.[0]?.[0]).toMatchObject({
      key: 'a',
      name: 'Alpha',
      type: 'file'
    })

    const note = render(ImageAnnotation, { props: { src: '' } })
    expect(note.container.querySelector('[data-tiger-nudge]')).toBeNull()

    const drag = render(Drag, { props: { items: [{ id: 'a' }, { id: 'b' }] } })
    const dragItems = drag.container.querySelectorAll('li')
    await fireEvent.dragStart(dragItems[0]!)
    expect(drag.container.querySelector('[data-tiger-drag-preview]')?.textContent).toBe('a')
    await fireEvent.dragOver(dragItems[1]!)
    expect(drag.container.querySelector('[data-tiger-drag-live]')?.textContent).toBeTruthy()

    const print = render(PrintLayout, {
      props: { bind: { contentHeightMm: 500, pageHeightMm: 200, marginMm: 10, manualBreaks: 1 } }
    })
    expect(print.container.querySelectorAll('[data-page-number]').length).toBeGreaterThan(1)

    const onLoadMore = vi.fn()
    const feed = render(ActivityFeed, {
      props: {
        groupByDate: true,
        hasMore: true,
        onLoadMore,
        items: [
          { id: '1', title: 'Newest', time: '2024-05-02T00:00:00Z' },
          { id: '2', title: 'Older', time: '2024-05-01T00:00:00Z' }
        ]
      }
    })
    expect(feed.container.querySelector('[data-activity-date="2024-05-02"]')).toBeTruthy()
    expect(feed.container.querySelector('[aria-live="polite"]')?.textContent).toContain('Newest')
    await fireEvent.click(feed.container.querySelector('[data-tiger-next-page]')!)
    expect(onLoadMore).toHaveBeenCalledTimes(1)

    const comments = render(CommentThread, {
      props: {
        editable: true,
        rich: true,
        items: [{ id: 'c1', content: '<script>x</script><b>ok</b>' }]
      }
    })
    expect(comments.container.querySelector('[data-comment-html]')?.innerHTML).not.toContain(
      'script'
    )
    await fireEvent.click(comments.container.querySelector('[data-comment-edit="c1"]')!)
    expect(comments.emitted().edit?.[0]?.[0]).toMatchObject({ id: 'c1' })
    await fireEvent.click(comments.container.querySelector('[data-comment-delete="c1"]')!)
    expect(comments.emitted().delete?.[0]?.[0]).toBe('c1')
  })

  it('reuses Bar bind layout on main data, hover and resize rerenders until series or mode changes', async () => {
    vi.stubGlobal('ResizeObserver', MockResizeObserver)
    const frames = installFrameScheduler()
    try {
      const series = [
        {
          key: 's',
          data: [
            { x: 'a', y: 2 },
            { x: 'b', y: 4 }
          ]
        },
        {
          key: 't',
          data: [
            { x: 'a', y: 3 },
            { x: 'b', y: 5 }
          ]
        }
      ]
      const baseProps = {
        width: 200,
        height: 120,
        responsive: true,
        hoverable: true,
        data: [
          { x: 'a', y: 1 },
          { x: 'b', y: 2 }
        ],
        bind: { mode: 'stacked' as const, series, line: [{ y: 7 }] }
      }
      const layoutSpanCount = (container: HTMLElement) =>
        container.querySelectorAll('[data-tiger-bar-layout] > span[data-bar-series]').length
      bindLayoutCalls.count = 0
      const { container, rerender } = render(BarChart, { props: baseProps })
      await waitFor(() => expect(MockResizeObserver.instances.length).toBeGreaterThan(0))
      expect(layoutSpanCount(container)).toBe(4)
      expect(container.querySelector('[data-combo-line]')?.getAttribute('data-combo-line')).toBe(
        '7'
      )

      bindLayoutCalls.count = 0
      await rerender({
        ...baseProps,
        data: [
          { x: 'a', y: 9 },
          { x: 'b', y: 10 }
        ],
        title: 'After'
      })
      await fireEvent.mouseEnter(container.querySelectorAll('rect[data-bar-index]')[0])
      MockResizeObserver.instances[0].trigger(320, 180)
      frames.flush()
      await nextTick()
      await nextTick()
      expect(container.querySelector('svg')).toHaveAttribute('width', '320')
      expect(layoutSpanCount(container)).toBe(4)
      expect(bindLayoutCalls.count).toBe(0)

      await rerender({
        ...baseProps,
        bind: {
          mode: 'grouped',
          series: [
            { key: 's', data: [{ x: 'a', y: 8 }] },
            { key: 't', data: [{ x: 'a', y: 6 }] }
          ],
          line: [{ y: 7 }]
        }
      })
      expect(bindLayoutCalls.count).toBeGreaterThan(0)
      expect(
        Array.from(container.querySelectorAll('[data-bar-series]')).map((el) =>
          el.getAttribute('data-bar-y1')
        )
      ).toEqual(['8', '6'])
    } finally {
      MockResizeObserver.reset()
      vi.unstubAllGlobals()
    }
  })
})
