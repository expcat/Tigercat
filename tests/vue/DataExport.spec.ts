/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/vue'
import { reactive, nextTick } from 'vue'
import { DataExport } from '@expcat/tigercat-vue/DataExport'
import { ConfigProvider } from '@expcat/tigercat-vue/ConfigProvider'
import { zhTW } from '@expcat/tigercat-core/locales/zh-TW'
import type { TableColumn, DataExportFormat } from '@expcat/tigercat-core'
import { expectNoA11yViolations } from '../utils'
import { installFrameScheduler } from '../utils/frame-scheduler'

const columns: TableColumn[] = [
  { key: 'name', title: 'Name' },
  { key: 'age', title: 'Age' }
]

const data = [
  { name: 'Alice', age: 25 },
  { name: 'Bob', age: 30 }
]

let createObjectURLSpy: ReturnType<typeof vi.fn>

beforeEach(() => {
  createObjectURLSpy = vi.fn(() => 'blob:mock')
  URL.createObjectURL = createObjectURLSpy as typeof URL.createObjectURL
  URL.revokeObjectURL = vi.fn() as typeof URL.revokeObjectURL
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('DataExport', () => {
  it('renders a dropdown trigger with the default format items', async () => {
    render(DataExport, { props: { columns, dataSource: data } })

    const trigger = screen.getByRole('button', { name: 'Export data' })
    expect(trigger).toHaveAttribute('aria-haspopup', 'menu')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await fireEvent.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(await screen.findByRole('menuitem', { name: 'Export Excel' })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Export CSV' })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Export Markdown' })).toBeInTheDocument()
  })

  it('renders a plain button for a single format', () => {
    render(DataExport, { props: { columns, dataSource: data, formats: ['markdown'] } })

    expect(screen.getByRole('button', { name: 'Export Markdown' })).toBeInTheDocument()
    expect(screen.queryByRole('menuitem')).not.toBeInTheDocument()
  })

  it('keeps a disabled trigger when formats is empty', () => {
    render(DataExport, { props: { columns, dataSource: data, formats: [] } })
    expect(screen.getByRole('button', { name: 'Export data' })).toBeDisabled()
  })

  it('resolves labels from an official locale object', () => {
    render({
      components: { ConfigProvider, DataExport },
      setup() {
        return { columns, data, zhTW }
      },
      template: `
        <ConfigProvider :locale="zhTW">
          <DataExport :columns="columns" :data-source="data" :formats="['xlsx']" />
        </ConfigProvider>
      `
    })
    expect(screen.getByRole('button', { name: '匯出 Excel' })).toBeInTheDocument()
    expect(screen.queryByText('导出 Excel')).not.toBeInTheDocument()
    expect(screen.queryByText('Export Excel')).not.toBeInTheDocument()
  })

  it('lets explicit labels override locale', () => {
    render(DataExport, {
      props: {
        columns,
        dataSource: data,
        formats: ['xlsx'],
        labels: { xlsxText: 'Download workbook' }
      }
    })
    expect(screen.getByRole('button', { name: 'Download workbook' })).toBeInTheDocument()
  })

  it('keeps a caller aria-label on a single format and the trigger label on many', () => {
    const single = render(DataExport, {
      props: { columns, dataSource: data, formats: ['markdown'] },
      attrs: { 'aria-label': 'Save table' }
    })
    expect(screen.getByRole('button', { name: 'Save table' })).toHaveAttribute(
      'aria-label',
      'Save table'
    )
    single.unmount()

    render(DataExport, { props: { columns, dataSource: data } })
    expect(screen.getByRole('button', { name: 'Export data' })).toHaveAttribute(
      'aria-label',
      'Export data'
    )
  })

  it('passes the real multi-format click to onClick without calling it for keyboard open', async () => {
    const onClick = vi.fn()
    const props = { columns, dataSource: data }
    const view = render(DataExport, { props, attrs: { onClick } })
    const trigger = screen.getByRole('button', { name: 'Export data' })
    const click = new MouseEvent('click', { bubbles: true })

    await fireEvent(trigger, click)
    await screen.findByRole('menuitem', { name: 'Export Excel' })
    await waitFor(() => expect(onClick).toHaveBeenCalledTimes(1))
    const clickArgument = onClick.mock.calls[0]?.[0] as MouseEvent
    const callsAfterClick = onClick.mock.calls.length
    view.unmount()

    render(DataExport, { props, attrs: { onClick } })
    const keyboardTrigger = screen.getByRole('button', { name: 'Export data' })
    await fireEvent.keyDown(keyboardTrigger, { key: 'ArrowDown' })
    await screen.findByRole('menuitem', { name: 'Export Excel' })

    expect(clickArgument).toBe(click)
    expect(clickArgument.target).toBe(trigger)
    expect(onClick.mock.calls.slice(callsAfterClick)).toEqual([])
  })

  it('exports on click and emits export with the format', async () => {
    const { emitted } = render(DataExport, {
      props: { columns, dataSource: data, formats: ['markdown'] }
    })

    await fireEvent.click(screen.getByRole('button', { name: 'Export Markdown' }))

    await waitFor(() => expect(emitted().export).toBeTruthy())
    expect(emitted().export[0]).toEqual(['markdown'])
    expect(createObjectURLSpy).toHaveBeenCalled()
  })

  it('exports the selected format from the opened menu', async () => {
    const { emitted } = render(DataExport, { props: { columns, dataSource: data } })

    await fireEvent.click(screen.getByRole('button', { name: 'Export data' }))
    await fireEvent.click(await screen.findByRole('menuitem', { name: 'Export Excel' }))

    await waitFor(() => expect(emitted().export).toBeTruthy())
    expect(emitted().export[0]).toEqual(['xlsx'])
  })

  it('only starts one export when clicked twice', async () => {
    const { emitted } = render(DataExport, {
      props: { columns, dataSource: data, formats: ['markdown'] }
    })

    const button = screen.getByRole('button', { name: 'Export Markdown' })
    await fireEvent.click(button)
    await fireEvent.click(button)

    await waitFor(() => expect(emitted().export).toBeTruthy())
    expect(emitted().export).toHaveLength(1)
  })

  it('does not export while disabled', async () => {
    const { emitted } = render(DataExport, {
      props: { columns, dataSource: data, formats: ['markdown'], disabled: true }
    })

    const button = screen.getByRole('button', { name: 'Export Markdown' })
    expect(button).toBeDisabled()
    await fireEvent.click(button)

    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(emitted().export).toBeUndefined()
  })

  it('emits error and a live status when serialization fails', async () => {
    const { emitted } = render(DataExport, {
      props: {
        columns,
        dataSource: data,
        formats: ['markdown'],
        cellFormatter: () => {
          throw new Error('boom')
        }
      }
    })

    await fireEvent.click(screen.getByRole('button', { name: 'Export Markdown' }))

    await waitFor(() => expect(emitted().error).toBeTruthy())
    expect((emitted().error[0] as [Error])[0].message).toBe('boom')
    expect(await screen.findByRole('status')).toHaveTextContent('Export failed')
  })

  it('gives customExport filtered columns and formatted rows', async () => {
    const customExport = vi.fn()
    const exportColumns: TableColumn[] = [
      { key: 'name', title: 'Name' },
      { key: 'secret', title: 'Secret' },
      { key: 'actions', title: 'Ops', render: () => 'edit' }
    ]
    render(DataExport, {
      props: {
        columns: exportColumns,
        dataSource: [{ name: 'Ada', secret: 'hidden' }],
        hiddenColumnKeys: ['secret'],
        cellFormatter: (value: unknown, column: TableColumn) =>
          column.key === 'name' ? `X:${value}` : value,
        customExport,
        formats: ['csv']
      }
    })

    await fireEvent.click(screen.getByRole('button', { name: 'Export CSV' }))

    await waitFor(() => expect(customExport).toHaveBeenCalled())
    const info = customExport.mock.calls[0][0] as {
      columns: TableColumn[]
      dataSource: Array<Record<string, unknown>>
    }
    expect(info.columns.map((column) => column.key)).toEqual(['name'])
    expect(info.dataSource).toEqual([{ name: 'X:Ada' }])
  })

  it('reports duplicate export fields through error and unlocks the trigger', async () => {
    const customExport = vi.fn()
    const dupColumns: TableColumn[] = [
      { key: 'before', dataKey: 'v', title: 'Before' },
      { key: 'after', dataKey: 'v', title: 'After' }
    ]
    const { emitted } = render(DataExport, {
      props: {
        columns: dupColumns,
        dataSource: [{ v: 1 }],
        formats: ['csv'],
        cellFormatter: (value: unknown, column: TableColumn) => `${column.key}:${value}`,
        customExport
      }
    })

    const button = screen.getByRole('button', { name: 'Export CSV' })
    await fireEvent.click(button)

    await waitFor(() => expect(emitted().error).toBeTruthy())
    expect((emitted().error[0] as [Error])[0].message).toBe(
      'Duplicate export field "v" (columns "before" and "after")'
    )
    expect(customExport).not.toHaveBeenCalled()
    expect(emitted().export).toBeUndefined()
    expect(await screen.findByRole('status')).toHaveTextContent('Export failed')
    await waitFor(() => expect(button).not.toBeDisabled())
    expect(button).not.toHaveAttribute('aria-busy')
  })

  it('gives customExport both values for distinct alias dataKeys', async () => {
    const customExport = vi.fn()
    const aliasColumns: TableColumn[] = [
      { key: 'before', dataKey: 'before', title: 'Before' },
      { key: 'after', dataKey: 'after', title: 'After' }
    ]
    const rows = [{ v: 1 }].map((row) => ({ ...row, before: row.v, after: row.v }))
    render(DataExport, {
      props: {
        columns: aliasColumns,
        dataSource: rows,
        formats: ['csv'],
        cellFormatter: (value: unknown, column: TableColumn) => `${column.key}:${value}`,
        customExport
      }
    })

    await fireEvent.click(screen.getByRole('button', { name: 'Export CSV' }))

    await waitFor(() => expect(customExport).toHaveBeenCalled())
    const info = customExport.mock.calls[0][0] as {
      columns: TableColumn[]
      dataSource: Array<Record<string, unknown>>
    }
    expect(info.columns.map((column) => column.key)).toEqual(['before', 'after'])
    expect(info.dataSource).toEqual([{ before: 'before:1', after: 'after:1' }])
  })

  it('exports the inputs captured when the request was accepted', async () => {
    const frames = installFrameScheduler()
    const downloadNames: string[] = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement
    ) {
      downloadNames.push(this.download)
    })
    const onExport = vi.fn()
    const state = reactive({ columns, dataSource: data, fileName: 'first' })
    render({
      components: { DataExport },
      setup() {
        return { state, onExport }
      },
      template: `
        <DataExport
          :columns="state.columns"
          :data-source="state.dataSource"
          :file-name="state.fileName"
          :formats="['markdown']"
          @export="onExport" />
      `
    })

    const button = screen.getByRole('button', { name: 'Export Markdown' })
    await fireEvent.click(button)
    expect(button).toHaveAttribute('aria-busy', 'true')
    expect(button).toHaveTextContent('Exporting...')

    state.dataSource = [{ name: 'Later', age: 99 }]
    state.fileName = 'second'
    await nextTick()

    await waitFor(() => {
      frames.flush()
      expect(onExport).toHaveBeenCalledWith('markdown')
    })
    expect(downloadNames).toEqual(['first.md'])
    const blob = createObjectURLSpy.mock.calls[0][0] as Blob
    const content = await blob.text()
    expect(content).toContain('Alice')
    expect(content).toContain('Bob')
    expect(content).not.toContain('Later')
  })

  it('keeps the captured strategy for an in-flight request and retries with new inputs', async () => {
    const frames = installFrameScheduler()
    type ExportInfo = {
      format: DataExportFormat
      columns: TableColumn[]
      dataSource: Array<Record<string, unknown>>
      fileName: string
    }
    const firstExport = vi.fn((_info: ExportInfo): Promise<void> =>
      Promise.reject(new Error('first failed'))
    )
    const secondExport = vi.fn((_info: ExportInfo): void => {})
    const onExport = vi.fn()
    const onError = vi.fn()
    const state = reactive<{
      columns: TableColumn[]
      dataSource: Array<Record<string, unknown>>
      fileName: string
      customExport: (info: ExportInfo) => void | Promise<void>
    }>({ columns, dataSource: data, fileName: 'first', customExport: firstExport })
    render({
      components: { DataExport },
      setup() {
        return { state, onExport, onError }
      },
      template: `
        <DataExport
          :columns="state.columns"
          :data-source="state.dataSource"
          :file-name="state.fileName"
          :custom-export="state.customExport"
          :formats="['csv']"
          @export="onExport"
          @error="onError" />
      `
    })

    const button = screen.getByRole('button', { name: 'Export CSV' })
    await fireEvent.click(button)
    state.dataSource = [{ name: 'Later', age: 99 }]
    state.fileName = 'second'
    state.customExport = secondExport
    await nextTick()

    frames.flush()
    await waitFor(() => expect(firstExport).toHaveBeenCalledTimes(1))
    const firstInfo = firstExport.mock.calls[0][0]
    expect(firstInfo.fileName).toBe('first')
    expect(firstInfo.dataSource).toEqual([
      { name: 'Alice', age: 25 },
      { name: 'Bob', age: 30 }
    ])
    expect(secondExport).not.toHaveBeenCalled()

    await waitFor(() => expect(onError).toHaveBeenCalledTimes(1))
    expect((onError.mock.calls[0][0] as Error).message).toBe('first failed')
    await waitFor(() => expect(button).not.toBeDisabled())
    expect(button).not.toHaveAttribute('aria-busy')

    await fireEvent.click(button)
    frames.flush()
    await waitFor(() => expect(secondExport).toHaveBeenCalledTimes(1))
    const retryInfo = secondExport.mock.calls[0][0]
    expect(retryInfo.fileName).toBe('second')
    expect(retryInfo.dataSource).toEqual([{ name: 'Later', age: 99 }])
    await waitFor(() => expect(onExport).toHaveBeenCalledWith('csv'))
  })

  it('has no a11y violations for single, open menu, and disabled states', async () => {
    const single = render(DataExport, {
      props: { columns, dataSource: data, formats: ['xlsx'] }
    })
    await expectNoA11yViolations(single.container)
    single.unmount()

    const dropdown = render(DataExport, { props: { columns, dataSource: data } })
    await fireEvent.click(screen.getByRole('button', { name: 'Export data' }))
    await screen.findByRole('menuitem', { name: 'Export Excel' })
    await expectNoA11yViolations(dropdown.container)
    dropdown.unmount()

    const disabled = render(DataExport, {
      props: { columns, dataSource: data, formats: ['xlsx'], disabled: true }
    })
    await expectNoA11yViolations(disabled.container)
  })
})
