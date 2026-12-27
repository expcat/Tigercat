/**
 * @vitest-environment happy-dom
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { h } from 'vue'
import { fireEvent, render, screen, within } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import { ConfigProvider } from '@expcat/tigercat-vue/ConfigProvider'
import { DataTableWithToolbar } from '@expcat/tigercat-vue/DataTableWithToolbar'
import { Table } from '@expcat/tigercat-vue/Table'
import type { TableColumn, TableToolbarFilterValue } from '@expcat/tigercat-core'
import { enUS } from '@expcat/tigercat-core/locales/en-US'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { expectNoA11yViolations } from '../utils'

interface RowData extends Record<string, unknown> {
  id: number
  name: string
}

const columns: TableColumn<RowData>[] = [{ key: 'name', title: 'Name' }]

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

describe('DataTableWithToolbar (Vue)', () => {
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(20, 20, 240, 32)
    )
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('emits filter and pagination changes', async () => {
    const onFiltersChange = vi.fn()
    const onPageChange = vi.fn()
    const onPageSizeChange = vi.fn()

    render(DataTableWithToolbar, {
      props: {
        columns,
        dataSource: [{ id: 1, name: 'A' }],
        toolbar: {
          filters: [
            {
              key: 'status',
              label: '状态',
              options: [
                { label: '启用', value: 'active' },
                { label: '禁用', value: 'disabled' }
              ]
            }
          ]
        },
        pagination: { current: 1, pageSize: 10, total: 20, showTotal: true }
      },
      attrs: {
        onFiltersChange,
        onPageChange,
        onPageSizeChange
      }
    })

    await userEvent.click(screen.getByText('状态'))
    await userEvent.click(screen.getByText('启用'))

    expect(onFiltersChange).toHaveBeenCalledWith({ status: 'active' })

    await userEvent.click(screen.getByRole('button', { name: 'Next page' }))
    expect(onPageChange).toHaveBeenCalledWith({ current: 2, pageSize: 10 })
    expect(onPageSizeChange).not.toHaveBeenCalled()

    await userEvent.selectOptions(screen.getByLabelText('Items per page'), '20')
    expect(onPageSizeChange).toHaveBeenCalledWith({ current: 1, pageSize: 20 })
    expect(onPageChange).toHaveBeenCalledTimes(1)
  })

  it('renders custom toolbar filters and emits object filter values', async () => {
    const onFiltersChange = vi.fn()

    render(DataTableWithToolbar, {
      props: {
        columns,
        dataSource: [{ id: 1, name: 'A' }],
        toolbar: {
          filters: [
            {
              key: 'ageRange',
              label: '年龄段',
              render: ({ value, setValue }) => {
                const range =
                  value && typeof value === 'object'
                    ? (value as { min?: string; max?: string })
                    : {}
                return h('div', { class: 'flex items-center gap-1' }, [
                  h('input', {
                    'aria-label': '最小年龄',
                    value: range.min ?? '',
                    onInput: (event: Event) =>
                      setValue({
                        ...range,
                        min: (event.target as HTMLInputElement).value
                      })
                  }),
                  h('input', {
                    'aria-label': '最大年龄',
                    value: range.max ?? '',
                    onInput: (event: Event) =>
                      setValue({
                        ...range,
                        max: (event.target as HTMLInputElement).value
                      })
                  })
                ])
              }
            }
          ]
        },
        pagination: false
      },
      attrs: {
        onFiltersChange
      }
    })

    await userEvent.type(screen.getByLabelText('最小年龄'), '18')
    await userEvent.type(screen.getByLabelText('最大年龄'), '35')

    expect(onFiltersChange).toHaveBeenLastCalledWith({
      ageRange: { min: '18', max: '35' }
    })
  })

  it('renders filters-extra slot and lets it update filters', async () => {
    const onFiltersChange = vi.fn()

    render({
      render() {
        return h(
          DataTableWithToolbar,
          {
            columns,
            dataSource: [{ id: 1, name: 'A' }],
            pagination: false,
            onFiltersChange
          },
          {
            'filters-extra': ({
              setFilter
            }: {
              setFilter: (key: string, value: TableToolbarFilterValue) => void
            }) =>
              h('input', {
                'aria-label': '额外最小年龄',
                onInput: (event: Event) =>
                  setFilter('ageRange', {
                    min: (event.target as HTMLInputElement).value
                  })
              })
          }
        )
      }
    })

    await userEvent.type(screen.getByLabelText('额外最小年龄'), '21')

    expect(onFiltersChange).toHaveBeenLastCalledWith({
      ageRange: { min: '21' }
    })
  })

  it('delegates pagination rendering to Table', async () => {
    const onPageChange = vi.fn()

    render(DataTableWithToolbar, {
      props: {
        columns,
        dataSource: [{ id: 1, name: 'A' }],
        pagination: { current: 1, pageSize: 10, total: 20, showTotal: true }
      },
      attrs: {
        onPageChange
      }
    })

    expect(screen.getByText('Total 20 items')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Next page' }))
    expect(onPageChange).toHaveBeenCalledWith({ current: 2, pageSize: 10 })
  })

  it('threads pagination.ellipsisJump through to Table ellipsis jump', async () => {
    const onPageChange = vi.fn()
    render(DataTableWithToolbar, {
      props: {
        columns,
        dataSource: [{ id: 1, name: 'A' }],
        pagination: { current: 1, pageSize: 10, total: 200, ellipsisJump: true }
      },
      attrs: {
        onPageChange
      }
    })

    const button = screen.getAllByRole('button', { name: 'Go to page' })[0]
    const input = Array.from(
      screen.getByRole('navigation').querySelectorAll('input[aria-label="Go to page"]')
    )[0]
    await userEvent.click(button)
    expect(input).toHaveFocus()
    expect(onPageChange).not.toHaveBeenCalled()

    await fireEvent.update(input, '12')
    expect(onPageChange).not.toHaveBeenCalled()
    await fireEvent.keyDown(input, { key: 'Enter' })
    expect(onPageChange).toHaveBeenCalledWith({ current: 12, pageSize: 10 })
  })

  it('threads responsiveMode, cardBreakpoint and hideInCard through to Table', () => {
    stubCardViewport(true)
    const cardColumns: TableColumn<RowData>[] = [
      { key: 'name', title: 'Name' },
      { key: 'id', title: 'ID', hideInCard: true }
    ]

    const { container } = render(DataTableWithToolbar, {
      props: {
        columns: cardColumns,
        dataSource: [{ id: 1, name: 'A' }],
        responsiveMode: 'card',
        cardBreakpoint: 'lg',
        pagination: false
      }
    })

    const cardList = container.querySelector('[data-tiger-table-mobile="card"]')!
    expect(cardList).toBeTruthy()
    expect(container.querySelector('table')).not.toBeInTheDocument()
    expect(cardList.textContent).not.toContain('ID')
  })

  it('threads cardLayout through to the responsive card grid', () => {
    stubCardViewport(true)
    const cardColumns: TableColumn<RowData>[] = [
      { key: 'name', title: 'Name', cardTitle: true },
      { key: 'id', title: 'ID', cardGrid: { colSpan: 6, labelPosition: 'top' } }
    ]

    const { container } = render(DataTableWithToolbar, {
      props: {
        columns: cardColumns,
        dataSource: [{ id: 1, name: 'A' }],
        responsiveMode: 'card',
        pagination: false,
        cardLayout: [{ key: 'id', colSpan: 3, hideLabel: true }]
      }
    })

    const idField = container.querySelector('[data-tiger-table-mobile="card"] .grid-cols-12 > div')!
    expect(idField).toHaveClass('col-span-12', 'sm:col-span-3')
    expect(idField).toHaveTextContent('1')
    expect(idField).not.toHaveTextContent('ID')
  })

  it('renders bulk actions with selected count', () => {
    render(DataTableWithToolbar, {
      props: {
        columns,
        dataSource: [],
        toolbar: {
          bulkActions: [{ key: 'export', label: '导出' }]
        },
        rowSelection: { selectedRowKeys: [1, 2] },
        pagination: false
      }
    })

    expect(screen.getByText('Selected 2 items')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '导出' })).toBeInTheDocument()
  })

  it('uses table labels for toolbar text and keeps toolbar overrides first', () => {
    const initial = render(DataTableWithToolbar, {
      props: {
        columns,
        dataSource: [],
        labels: {
          searchPlaceholder: 'Find rows',
          searchButtonText: 'Find',
          selectedText: 'Chosen',
          selectedItemsText: 'rows'
        },
        toolbar: {
          bulkActions: [{ key: 'export', label: 'Export' }],
          defaultSearchValue: ''
        },
        rowSelection: { selectedRowKeys: [1] },
        pagination: false
      },
      attrs: { onSearch: vi.fn() }
    })

    expect(screen.getByPlaceholderText('Find rows')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Find' })).toBeInTheDocument()
    expect(screen.getByText('Chosen 1 rows')).toBeInTheDocument()

    initial.unmount()

    render(DataTableWithToolbar, {
      props: {
        columns,
        dataSource: [],
        labels: { searchButtonText: 'Find', selectedText: 'Chosen' },
        toolbar: {
          bulkActions: [{ key: 'export', label: 'Export' }],
          defaultSearchValue: '',
          searchButtonText: 'Go',
          bulkActionsLabel: 'Picked'
        },
        rowSelection: { selectedRowKeys: [1] },
        pagination: false
      },
      attrs: { onSearch: vi.fn() }
    })

    expect(screen.getByRole('button', { name: 'Go' })).toBeInTheDocument()
    expect(screen.getByText('Picked 1 items')).toBeInTheDocument()
  })

  it('renders search input when only search-change listener is provided', () => {
    const onSearchChange = vi.fn()

    render(DataTableWithToolbar, {
      props: {
        columns,
        dataSource: [],
        toolbar: {}
      },
      attrs: {
        onSearchChange
      }
    })

    expect(screen.getByPlaceholderText('Search')).toBeInTheDocument()
  })

  it.each(['onSearchOnce', 'onSearchChangeOnce'])('renders search input with %s', (listener) => {
    render(DataTableWithToolbar, {
      props: { columns, dataSource: [], toolbar: {} },
      attrs: { [listener]: vi.fn() }
    })

    expect(screen.getByPlaceholderText('Search')).toBeInTheDocument()
  })

  it('uses table labels for query actions', async () => {
    render(DataTableWithToolbar, {
      props: {
        columns,
        dataSource: [],
        labels: {
          searchButtonText: 'Find',
          resetText: 'Clear',
          expandText: 'Show query',
          collapseText: 'Hide query'
        },
        query: { fields: [{ key: 'name', label: 'Name' }], defaultCollapsed: true },
        pagination: false
      }
    })

    expect(screen.getByRole('button', { name: 'Find' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Clear' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Show query' }))
    expect(screen.getByRole('button', { name: 'Hide query' })).toBeInTheDocument()
  })

  it('uses the table locale for the query reset button', () => {
    const { container } = render({
      render() {
        return h(ConfigProvider, { locale: zhCN }, () =>
          h(DataTableWithToolbar, {
            columns,
            dataSource: [],
            query: { fields: [{ key: 'name', label: 'Name' }] },
            pagination: false
          })
        )
      }
    })

    const names = [...container.querySelectorAll('[data-tiger-table-query] button')].map(
      (button) => button.textContent
    )
    expect(names).toEqual(['搜索', '重置', '收起'])
  })

  it('keeps query api when query is passed and replaced after mount', async () => {
    const { rerender } = render(DataTableWithToolbar, {
      props: { columns, dataSource: [], pagination: false }
    })
    const first = { fields: [{ key: 'name', label: 'Name' }] }
    await rerender({ columns, dataSource: [], pagination: false, query: first })
    const second = { fields: [{ key: 'city', label: 'City' }] }
    await rerender({ columns, dataSource: [], pagination: false, query: second })
    expect(typeof first.api?.getQueryValues).toBe('function')
    expect(typeof second.api?.getQueryValues).toBe('function')
  })

  it('stops applying submitted query conditions when the query is removed', async () => {
    const props = {
      columns,
      dataSource: [
        { id: 1, name: 'Ann' },
        { id: 2, name: 'Bob' }
      ],
      pagination: false
    }
    const { rerender, container } = render(DataTableWithToolbar, {
      props: { ...props, query: { fields: [{ key: 'name', label: 'Name' }] } }
    })

    await userEvent.type(screen.getByPlaceholderText('Name'), 'Ann')
    await userEvent.click(screen.getByRole('button', { name: 'Search' }))
    expect(screen.getByText('Ann')).toBeInTheDocument()
    expect(screen.queryByText('Bob')).not.toBeInTheDocument()

    await rerender({ ...props, query: undefined })

    expect(container.querySelector('[data-tiger-table-query]')).not.toBeInTheDocument()
    expect(screen.getByText('Ann')).toBeInTheDocument()
    expect(screen.getByText('Bob')).toBeInTheDocument()
  })

  it('keeps collapsed query conditions and drops only removed field keys', async () => {
    const cityColumns: TableColumn<RowData>[] = [
      { key: 'name', title: 'Name' },
      { key: 'city', title: 'City' }
    ]
    const rows = [
      { id: 1, name: 'Ann', city: 'Bern' },
      { id: 2, name: 'Bob', city: 'Bern' },
      { id: 3, name: 'Cleo', city: 'Oslo' }
    ]
    const toolbar = {
      filters: [
        {
          key: 'name',
          label: 'Name',
          value: 'Bob',
          options: [
            { label: 'Ann', value: 'Ann' },
            { label: 'Bob', value: 'Bob' },
            { label: 'Cleo', value: 'Cleo' }
          ]
        }
      ]
    }
    const props = { columns: cityColumns, dataSource: rows, toolbar, pagination: false }
    const { rerender } = render(DataTableWithToolbar, {
      props: {
        ...props,
        query: {
          fields: [
            { key: 'name', label: 'Name' },
            { key: 'city', label: 'City' }
          ]
        }
      }
    })
    const table = screen.getByRole('table')
    // While its field is present, the query condition wins over the same-key toolbar filter.
    expect(within(table).getByText('Ann')).toBeInTheDocument()
    expect(within(table).getByText('Bob')).toBeInTheDocument()
    expect(within(table).getByText('Cleo')).toBeInTheDocument()

    await userEvent.type(screen.getByPlaceholderText('Name'), 'Ann')
    await userEvent.type(screen.getByPlaceholderText('City'), 'Bern')
    await userEvent.click(screen.getByRole('button', { name: 'Search' }))
    expect(within(table).getByText('Ann')).toBeInTheDocument()
    expect(within(table).queryByText('Bob')).not.toBeInTheDocument()

    await rerender({ ...props, query: { fields: [{ key: 'city', label: 'City' }] } })
    expect(within(table).queryByText('Ann')).not.toBeInTheDocument()
    expect(within(table).getByText('Bob')).toBeInTheDocument()
    expect(within(table).queryByText('Cleo')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Collapse' }))
    expect(screen.getByText('City: Bern')).toBeInTheDocument()
    expect(within(table).getByText('Bob')).toBeInTheDocument()
    expect(within(table).queryByText('Ann')).not.toBeInTheDocument()
  })

  it('submits search on enter without search button', async () => {
    const onSearch = vi.fn()

    render(DataTableWithToolbar, {
      props: {
        columns,
        dataSource: [],
        toolbar: { searchPlaceholder: '搜索名称', showSearchButton: false }
      },
      attrs: {
        onSearch
      }
    })

    const input = screen.getByPlaceholderText('搜索名称') as HTMLInputElement
    await userEvent.type(input, 'Alpha{enter}')

    expect(onSearch).toHaveBeenCalledWith('Alpha')
    expect(screen.queryByRole('button', { name: 'Search' })).not.toBeInTheDocument()
  })

  it('forwards selection-change event', async () => {
    const onSelectionChange = vi.fn()

    render(DataTableWithToolbar, {
      props: {
        columns,
        dataSource: [{ id: 1, name: 'A' }],
        rowSelection: {
          selectedRowKeys: [],
          type: 'checkbox'
        },
        pagination: false
      },
      attrs: {
        onSelectionChange
      }
    })

    const checkboxes = screen.getAllByRole('checkbox') as HTMLInputElement[]
    await userEvent.click(checkboxes[1])

    expect(onSelectionChange).toHaveBeenCalledWith([1])
  })
  it('uses ConfigProvider locale for pagination text', () => {
    render({
      render() {
        return h(ConfigProvider, { locale: zhCN }, () =>
          h(DataTableWithToolbar, {
            columns,
            dataSource: [{ id: 1, name: 'A' }],
            pagination: { current: 1, pageSize: 10, total: 20, showTotal: true }
          })
        )
      }
    })

    expect(screen.getByText('共 20 条')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '上一页' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '下一页' })).toBeInTheDocument()
    expect(screen.getByText('10 条/页')).toBeInTheDocument()
  })

  it('uses ConfigProvider locale for toolbar text', () => {
    render({
      render() {
        return h(ConfigProvider, { locale: zhCN }, () =>
          h(DataTableWithToolbar, {
            columns,
            dataSource: [],
            toolbar: {
              bulkActions: [{ key: 'export', label: '导出' }],
              defaultSearchValue: ''
            },
            rowSelection: { selectedRowKeys: [1] },
            pagination: false,
            onSearch: vi.fn()
          })
        )
      }
    })

    expect(screen.getByPlaceholderText('搜索')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '搜索' })).toBeInTheDocument()
    expect(screen.getByText('已选择 1 项')).toBeInTheDocument()
  })

  it('uses Chinese locale for simple pagination text and aria labels', () => {
    render({
      render() {
        return h(ConfigProvider, { locale: zhCN }, () =>
          h(DataTableWithToolbar, {
            columns,
            dataSource: [{ id: 1, name: 'A' }],
            pagination: { current: 1, pageSize: 10, total: 1, showTotal: true }
          })
        )
      }
    })

    expect(screen.getByRole('button', { name: '上一页' })).toBeDisabled()
    expect(screen.getByRole('button', { name: '下一页' })).toBeDisabled()
    expect(screen.getByText('第 1 页，共 1 页')).toBeInTheDocument()
    expect(screen.getByText('10 条/页')).toBeInTheDocument()
  })

  it('lets pagination locale override ConfigProvider locale', () => {
    render({
      render() {
        return h(ConfigProvider, { locale: zhCN }, () =>
          h(DataTableWithToolbar, {
            columns,
            dataSource: [{ id: 1, name: 'A' }],
            pagination: { current: 1, pageSize: 10, total: 20, showTotal: true, locale: enUS }
          })
        )
      }
    })

    expect(screen.getByText('Total 20 items')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next page' })).toBeInTheDocument()
    expect(screen.getByText('10 / page')).toBeInTheDocument()
  })

  it('can disable pagination i18n and use custom text overrides', () => {
    const { unmount } = render({
      render() {
        return h(ConfigProvider, { locale: zhCN }, () =>
          h(DataTableWithToolbar, {
            columns,
            dataSource: [{ id: 1, name: 'A' }],
            pagination: {
              current: 1,
              pageSize: 10,
              total: 20,
              showTotal: true,
              locale: false,
              prevAriaLabel: 'Back',
              nextAriaLabel: 'Forward',
              pageIndicatorText: (cur: number, tot: number) => `P.${cur}/${tot}`,
              pageSizeText: (size: number) => `${size} items/page`
            }
          })
        )
      }
    })
    expect(screen.getByText('Total 20 items')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Back' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Forward' })).toBeInTheDocument()
    expect(screen.getByText('P.1/2')).toBeInTheDocument()
    expect(screen.getByText('10 items/page')).toBeInTheDocument()

    unmount()

    render({
      render() {
        return h(ConfigProvider, { locale: zhCN }, () =>
          h(DataTableWithToolbar, {
            columns,
            dataSource: [{ id: 1, name: 'A' }],
            pagination: {
              current: 1,
              pageSize: 10,
              total: 20,
              showTotal: true,
              locale: false,
              totalText: (total: number, range: [number, number]) =>
                `Rows ${range[0]}-${range[1]} / ${total}`
            }
          })
        )
      }
    })
    expect(screen.getByText('Rows 1-10 / 20')).toBeInTheDocument()
  })

  it('uses custom page size option labels without appending locale text', () => {
    render({
      render() {
        return h(ConfigProvider, { locale: zhCN }, () =>
          h(DataTableWithToolbar, {
            columns,
            dataSource: [{ id: 1, name: 'A' }],
            pagination: {
              current: 1,
              pageSize: 10,
              total: 20,
              showTotal: true,
              pageSizeOptions: [{ value: 10, label: '10 条/页（默认）' }]
            }
          })
        )
      }
    })

    expect(screen.getByText('10 条/页（默认）')).toBeInTheDocument()
  })

  it('uses ConfigProvider locale for plain Table pagination text', () => {
    render({
      render() {
        return h(ConfigProvider, { locale: zhCN }, () =>
          h(Table, {
            columns,
            dataSource: [{ id: 1, name: 'A' }],
            pagination: { current: 1, pageSize: 10, total: 20, showTotal: true }
          })
        )
      }
    })

    expect(screen.getByText('共 20 条')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '下一页' })).toBeInTheDocument()
  })
  describe('Column Settings', () => {
    const multiColumns: TableColumn<RowData>[] = [
      { key: 'name', title: 'Name' },
      { key: 'email', title: 'Email' },
      { key: 'actions', title: 'Actions', hideable: false }
    ]

    it('renders the column settings entry and toggles column visibility', async () => {
      const onHiddenColumnKeysChange = vi.fn()
      const onUpdateHiddenColumnKeys = vi.fn()

      render(DataTableWithToolbar, {
        props: {
          columns: multiColumns,
          dataSource: [{ id: 1, name: 'A', email: 'a@example.com' }],
          toolbar: { showColumnSettings: true },
          pagination: false
        },
        attrs: {
          onHiddenColumnKeysChange,
          'onUpdate:hiddenColumnKeys': onUpdateHiddenColumnKeys
        }
      })

      await userEvent.click(screen.getByRole('button', { name: 'Column settings' }))

      const emailCheckbox = screen.getByRole('checkbox', { name: 'Email' })
      expect(emailCheckbox).toBeChecked()

      await userEvent.click(emailCheckbox)
      expect(onHiddenColumnKeysChange).toHaveBeenCalledWith(['email'])
      expect(onUpdateHiddenColumnKeys).toHaveBeenCalledWith(['email'])
      expect(screen.queryByRole('columnheader', { name: 'Email' })).not.toBeInTheDocument()

      await userEvent.click(screen.getByRole('checkbox', { name: 'Email' }))
      expect(onHiddenColumnKeysChange).toHaveBeenLastCalledWith([])
      expect(screen.getByRole('columnheader', { name: 'Email' })).toBeInTheDocument()
    })

    it('disables checkboxes for non-hideable and locked columns', async () => {
      render(DataTableWithToolbar, {
        props: {
          columns: multiColumns,
          dataSource: [{ id: 1, name: 'A', email: 'a@example.com' }],
          toolbar: {
            showColumnSettings: true,
            columnSettings: { lockedColumnKeys: ['name'] }
          },
          pagination: false
        }
      })

      await userEvent.click(screen.getByRole('button', { name: 'Column settings' }))

      expect(screen.getByRole('checkbox', { name: 'Name' })).toBeDisabled()
      expect(screen.getByRole('checkbox', { name: 'Actions' })).toBeDisabled()
      expect(screen.getByRole('checkbox', { name: 'Email' })).toBeEnabled()
    })

    it('renders lock buttons and toggles a column fixed state when columnLockable', async () => {
      render(DataTableWithToolbar, {
        props: {
          columns: multiColumns,
          dataSource: [{ id: 1, name: 'A', email: 'a@example.com' }],
          columnLockable: true,
          pagination: false
        }
      })

      const lockButton = screen.getByRole('button', { name: 'Lock column Name' })
      expect(lockButton).toBeInTheDocument()

      await userEvent.click(lockButton)
      expect(screen.getByRole('button', { name: 'Unlock column Name' })).toBeInTheDocument()
    })

    it('localizes the lock-column aria-label via labels override', () => {
      render(DataTableWithToolbar, {
        props: {
          columns: multiColumns,
          dataSource: [{ id: 1, name: 'A', email: 'a@example.com' }],
          columnLockable: true,
          labels: { lockColumnAriaLabel: 'Pin {column}', unlockColumnAriaLabel: 'Unpin {column}' },
          pagination: false
        }
      })

      expect(screen.getByRole('button', { name: 'Pin Name' })).toBeInTheDocument()
    })

    it('localizes the lock-column aria-label from the active locale', () => {
      render({
        setup() {
          return () =>
            h(ConfigProvider, { locale: zhCN }, () =>
              h(DataTableWithToolbar, {
                columns: multiColumns,
                dataSource: [{ id: 1, name: 'A', email: 'a@example.com' }],
                columnLockable: true,
                pagination: false
              })
            )
        }
      })

      expect(screen.getByRole('button', { name: '锁定Name列' })).toBeInTheDocument()
    })

    it('keeps internal state untouched in controlled mode and only emits', async () => {
      const onHiddenColumnKeysChange = vi.fn()

      render(DataTableWithToolbar, {
        props: {
          columns: multiColumns,
          dataSource: [{ id: 1, name: 'A', email: 'a@example.com' }],
          toolbar: { showColumnSettings: true },
          hiddenColumnKeys: [],
          pagination: false
        },
        attrs: {
          onHiddenColumnKeysChange
        }
      })

      await userEvent.click(screen.getByRole('button', { name: 'Column settings' }))
      await userEvent.click(screen.getByRole('checkbox', { name: 'Email' }))

      expect(onHiddenColumnKeysChange).toHaveBeenCalledWith(['email'])
      // Controlled: parent did not update the prop, so the column stays visible
      expect(screen.getByRole('columnheader', { name: 'Email' })).toBeInTheDocument()
    })
  })

  describe('Toolbar layout customization', () => {
    it('replaces built-in select filter wrapper classes with itemClass and applies itemStyle', () => {
      const { container } = render(DataTableWithToolbar, {
        props: {
          columns,
          dataSource: [],
          toolbar: {
            filters: [
              {
                key: 'status',
                label: '状态',
                options: [{ label: '启用', value: 'active' }],
                itemClass: 'custom-filter-item',
                itemStyle: { flexBasis: '9rem' }
              }
            ]
          },
          pagination: false
        }
      })

      const wrapper = container.querySelector('.custom-filter-item') as HTMLElement
      expect(wrapper).toBeInTheDocument()
      expect(wrapper).not.toHaveClass('sm:max-w-[180px]', 'w-full')
      expect(wrapper.style.flexBasis).toBe('9rem')
    })

    it('replaces render-based filter wrapper classes with itemClass and applies itemStyle', () => {
      const { container } = render(DataTableWithToolbar, {
        props: {
          columns,
          dataSource: [],
          toolbar: {
            filters: [
              {
                key: 'ageRange',
                label: '年龄段',
                itemClass: 'age-filter-item',
                itemStyle: { minWidth: '7.5rem' },
                render: () => h('input', { 'aria-label': '最小年龄' })
              }
            ]
          },
          pagination: false
        }
      })

      const wrapper = container.querySelector('.age-filter-item') as HTMLElement
      expect(wrapper).toBeInTheDocument()
      expect(wrapper).not.toHaveClass('w-full', 'sm:w-auto')
      expect(wrapper.style.minWidth).toBe('7.5rem')
      expect(screen.getByLabelText('最小年龄')).toBeInTheDocument()
    })

    it('replaces search wrapper sizing classes with searchClassName but keeps structural classes', () => {
      const { container } = render(DataTableWithToolbar, {
        props: {
          columns,
          dataSource: [],
          toolbar: { searchPlaceholder: '搜索', searchClassName: 'custom-search w-64' },
          pagination: false
        }
      })

      const wrapper = container.querySelector('.custom-search') as HTMLElement
      expect(wrapper).toBeInTheDocument()
      expect(wrapper).toHaveClass('flex', 'items-center', 'gap-2', 'w-64')
      expect(wrapper).not.toHaveClass('sm:max-w-[320px]', 'sm:min-w-[220px]')
    })

    it('appends toolbar className and applies toolbar style on the container', () => {
      const { container } = render(DataTableWithToolbar, {
        props: {
          columns,
          dataSource: [],
          toolbar: {
            searchPlaceholder: '搜索',
            className: 'custom-toolbar',
            style: { padding: '4px' }
          },
          pagination: false
        }
      })

      const toolbar = container.querySelector('.tiger-data-table-toolbar') as HTMLElement
      expect(toolbar).toHaveClass('custom-toolbar', 'flex')
      expect(toolbar.style.padding).toBe('4px')
    })

    it('replaces the entire built-in toolbar with the #toolbar slot and wires the context', async () => {
      const onFiltersChange = vi.fn()
      const onSearchChange = vi.fn()
      const onSearch = vi.fn()
      const onHiddenColumnKeysChange = vi.fn()

      const { container } = render({
        render() {
          return h(
            DataTableWithToolbar,
            {
              columns,
              dataSource: [{ id: 1, name: 'A' }],
              pagination: false,
              toolbar: {
                searchPlaceholder: '内置搜索',
                filters: [
                  { key: 'status', label: '状态', options: [{ label: '启用', value: 'active' }] }
                ],
                bulkActions: [{ key: 'export', label: '导出' }],
                showColumnSettings: true
              },
              onFiltersChange,
              onSearchChange,
              onSearch,
              onHiddenColumnKeysChange
            },
            {
              toolbar: ({
                searchValue,
                setSearch,
                submitSearch,
                setFilter,
                selectedCount,
                setHiddenColumnKeys
              }: {
                searchValue: string
                setSearch: (value: string) => void
                submitSearch: () => void
                setFilter: (key: string, value: TableToolbarFilterValue) => void
                selectedCount: number
                setHiddenColumnKeys: (keys: string[]) => void
              }) =>
                h('div', { 'data-testid': 'custom-toolbar' }, [
                  h('span', `selected:${selectedCount}`),
                  h('input', {
                    'aria-label': '自定义搜索',
                    value: searchValue,
                    onInput: (event: Event) => setSearch((event.target as HTMLInputElement).value)
                  }),
                  h('button', { onClick: () => submitSearch() }, '提交'),
                  h('button', { onClick: () => setFilter('status', 'active') }, '筛选'),
                  h('button', { onClick: () => setHiddenColumnKeys(['name']) }, '隐藏列')
                ])
            }
          )
        }
      })

      // Built-in toolbar region is fully replaced
      expect(container.querySelector('.tiger-data-table-toolbar')).not.toBeInTheDocument()
      expect(container.querySelector('[role="toolbar"]')).not.toBeInTheDocument()
      expect(screen.queryByPlaceholderText('内置搜索')).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: '导出' })).not.toBeInTheDocument()
      expect(screen.getByTestId('custom-toolbar')).toBeInTheDocument()
      expect(screen.getByText('selected:0')).toBeInTheDocument()

      await userEvent.type(screen.getByLabelText('自定义搜索'), 'a')
      expect(onSearchChange).toHaveBeenCalledWith('a')

      await userEvent.click(screen.getByRole('button', { name: '提交' }))
      expect(onSearch).toHaveBeenCalledWith('a')

      await userEvent.click(screen.getByRole('button', { name: '筛选' }))
      expect(onFiltersChange).toHaveBeenCalledWith({ status: 'active' })

      await userEvent.click(screen.getByRole('button', { name: '隐藏列' }))
      expect(onHiddenColumnKeysChange).toHaveBeenCalledWith(['name'])
      expect(screen.queryByRole('columnheader', { name: 'Name' })).not.toBeInTheDocument()
    })
  })

  describe('Card customization passthrough', () => {
    it('forwards declared renderCard and cardClassName props to the inner Table', () => {
      stubCardViewport(true)
      const { container } = render(DataTableWithToolbar, {
        props: {
          columns,
          dataSource: [{ id: 1, name: 'A' }],
          responsiveMode: 'card',
          pagination: false,
          cardClassName: (record: Record<string, unknown>) =>
            record.id === 1 ? 'custom-card-active' : 'custom-card',
          renderCard: ({ record }: { record: Record<string, unknown> }) =>
            h('div', { 'data-testid': 'custom-card-content' }, `自定义 ${record.name}`)
        }
      })

      expect(screen.getByTestId('custom-card-content')).toHaveTextContent('自定义 A')
      expect(container.querySelector('.custom-card-active')).toBeInTheDocument()
    })

    it('forwards the #card slot through DataTableWithToolbar and prefers it over renderCard', () => {
      stubCardViewport(true)
      render({
        render() {
          return h(
            DataTableWithToolbar,
            {
              columns,
              dataSource: [{ id: 1, name: 'A' }],
              responsiveMode: 'card',
              pagination: false,
              renderCard: () => h('div', 'prop 卡片')
            },
            {
              card: ({ record }: { record: Record<string, unknown> }) =>
                h('div', { 'data-testid': 'slot-card' }, `插槽 ${record.name}`)
            }
          )
        }
      })

      expect(screen.getByTestId('slot-card')).toHaveTextContent('插槽 A')
      expect(screen.queryByText('prop 卡片')).not.toBeInTheDocument()
    })
  })

  it('filters rows locally when search has no callback', async () => {
    render(DataTableWithToolbar, {
      props: {
        columns,
        dataSource: [
          { id: 1, name: 'Ada' },
          { id: 2, name: 'Lin' }
        ],
        toolbar: { searchPlaceholder: 'Find rows' },
        pagination: false
      }
    })

    await userEvent.type(screen.getByRole('searchbox'), 'ada')
    expect(screen.getByText('Ada')).toBeInTheDocument()
    expect(screen.queryByText('Lin')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Search' })).toBeEnabled()
  })

  it('does not re-run filterFn when only searchPlaceholder changes', async () => {
    const rows = Array.from({ length: 1000 }, (_, id) => ({
      id,
      name: id % 2 ? 'odd' : 'even'
    }))
    const filterFn = vi.fn((value: unknown, condition: unknown) => value === condition)
    const filterColumns: TableColumn<RowData>[] = [
      { key: 'name', title: 'Name', filter: { filterFn } }
    ]
    const toolbarFilters = [
      { key: 'name', label: 'Name', value: 'even', options: [{ label: 'Even', value: 'even' }] }
    ]
    const toolbar = { filters: toolbarFilters, searchPlaceholder: 'Before' }
    const pagination = { pageSize: 10 }
    const { container, rerender } = render(DataTableWithToolbar, {
      props: { columns: filterColumns, dataSource: rows, pagination, toolbar }
    })
    expect(filterFn).toHaveBeenCalledTimes(1000)
    expect(filterFn.mock.calls[0]).toEqual(['even', 'even'])
    filterFn.mockClear()

    await rerender({
      columns: filterColumns,
      dataSource: rows,
      pagination,
      class: 'wrapper-only',
      toolbar
    })
    expect(filterFn).not.toHaveBeenCalled()
    filterFn.mockClear()

    await rerender({
      columns: filterColumns,
      dataSource: rows,
      pagination,
      toolbar: { filters: toolbarFilters, searchPlaceholder: 'After' }
    })
    expect(screen.getByPlaceholderText('After')).toBeInTheDocument()
    expect(filterFn).not.toHaveBeenCalled()
    const bodyRows = () =>
      Array.from(container.querySelectorAll('tbody tr[data-tiger-table-page-index]')).map(
        (row) => row.textContent
      )
    expect(bodyRows()[0]).toContain('even')

    await rerender({
      columns: filterColumns,
      dataSource: rows,
      pagination,
      toolbar: {
        filters: [{ ...toolbarFilters[0], value: 'odd' }],
        searchPlaceholder: 'After'
      }
    })
    expect(filterFn).toHaveBeenCalled()
    expect(bodyRows()[0]).toContain('odd')
  })

  it('updates bulk count from inner table selection', async () => {
    render(DataTableWithToolbar, {
      props: {
        columns,
        dataSource: [{ id: 1, name: 'Ada' }],
        rowSelection: { type: 'checkbox' },
        toolbar: { bulkActions: [{ key: 'export', label: 'Export' }] },
        pagination: false
      }
    })

    expect(screen.getByRole('button', { name: 'Export' })).toBeDisabled()
    const checkboxes = screen.getAllByRole('checkbox')
    await userEvent.click(checkboxes[checkboxes.length - 1])
    expect(screen.getByText(/Selected 1/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Export' })).toBeEnabled()
  })

  it('resets default pagination once on local search from page two', async () => {
    const rows = Array.from({ length: 30 }, (_, id) => ({
      id,
      name: id < 23 ? `Match ${id}` : `Other ${id}`
    }))
    const onPageChange = vi.fn()
    render(DataTableWithToolbar, {
      props: { columns, dataSource: rows, toolbar: { search: true } },
      attrs: { onPageChange }
    })

    await userEvent.click(screen.getByRole('button', { name: 'Next page' }))
    expect(screen.getByText('Match 10')).toBeInTheDocument()
    await userEvent.type(screen.getByRole('searchbox'), 'Match')
    expect(screen.getByText('Match 0')).toBeInTheDocument()
    expect(screen.queryByText('Match 10')).not.toBeInTheDocument()
    expect(onPageChange.mock.calls).toEqual([
      [{ current: 2, pageSize: 10 }],
      [{ current: 1, pageSize: 10 }]
    ])
  })

  it('keeps the first size selection across equivalent pagination props', async () => {
    const sortFn = vi.fn(() => 0)
    const props = {
      columns: [{ key: 'name', title: 'Name', sortFn }],
      defaultSort: { key: 'name', direction: 'asc' as const },
      dataSource: Array.from({ length: 30 }, (_, id) => ({ id, name: `Row ${id}` })),
      toolbar: { search: true },
      onPageChange: vi.fn(),
      onPageSizeChange: vi.fn()
    }
    const { rerender } = render(DataTableWithToolbar, { props })

    await userEvent.selectOptions(screen.getByLabelText('Items per page'), '20')
    expect(props.onPageSizeChange).toHaveBeenCalledWith({ current: 1, pageSize: 20 })
    expect(props.onPageChange).not.toHaveBeenCalled()
    expect(sortFn).toHaveBeenCalled()
    sortFn.mockClear()
    await rerender({ pagination: {} })
    expect(sortFn).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }))
    expect(screen.getByText('Row 20')).toBeInTheDocument()
    await userEvent.type(screen.getByRole('searchbox'), 'R')
    await rerender({ pagination: { pageSize: 10 } })
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }))
    expect(props.onPageChange.mock.calls).toEqual([
      [{ current: 2, pageSize: 20 }],
      [{ current: 1, pageSize: 20 }],
      [{ current: 2, pageSize: 10 }]
    ])
    expect(props.onPageSizeChange).toHaveBeenCalledTimes(1)
  })

  it('puts id and style on the outer wrapper', () => {
    const { container } = render(DataTableWithToolbar, {
      props: {
        columns,
        dataSource: [],
        pagination: false
      },
      attrs: {
        id: 'members-grid',
        style: { height: '200px' }
      }
    })
    const root = container.querySelector('#members-grid')
    expect(root).toHaveAttribute('data-tiger-data-table-with-toolbar')
    expect(root).toHaveStyle({ height: '200px' })
  })

  describe('Accessibility', () => {
    it('should have no accessibility violations', async () => {
      const { container } = render(DataTableWithToolbar, {
        props: {
          columns,
          dataSource: [{ id: 1, name: 'A' }],
          rowSelection: { type: 'checkbox' },
          toolbar: {
            searchPlaceholder: 'Find rows',
            filters: [{ key: 'status', label: 'Status', options: [{ label: 'On', value: 'on' }] }],
            bulkActions: [{ key: 'export', label: 'Export' }],
            showColumnSettings: true
          },
          pagination: false
        }
      })
      await userEvent.click(screen.getByRole('button', { name: 'Column settings' }))
      await expectNoA11yViolations(container)
    })
  })
})
