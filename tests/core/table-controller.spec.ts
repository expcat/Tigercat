import { describe, expect, it, vi } from 'vitest'
import {
  commitTableCellEdit,
  getNextTableColumnFixed,
  getNextTableSelectRowKeys,
  getNextTableSortState,
  mergeTablePagination,
  paginateData,
  calculatePagination,
  resolveTableKeyList,
  resolveTablePaginationTotal,
  resolveTableExportRecords,
  resolveTableView,
  shouldSkipTableLocalProcessing,
  DEFAULT_TABLE_PAGINATION,
  type TableColumn
} from '@expcat/tigercat-core'
import {
  reorderTableColumnsByKey,
  reorderTableRowsByKey,
  resolveTableRecordKey
} from '../../packages/core/src/utils/table-controller'

const columns: TableColumn[] = [
  { key: 'nameCol', title: 'Name', dataKey: 'name', sortable: true },
  { key: 'dept', title: 'Dept', dataKey: 'department' },
  { key: 'age', title: 'Age' }
]

const rows = [
  { id: 1, name: 'Carol', department: 'Engineering', age: 31 },
  { id: 2, name: 'Alice', department: 'Design', age: 29 },
  { id: 3, name: 'Bob', department: 'Engineering', age: 35 },
  { id: 4, name: 'Dora', department: 'Design', age: 27 }
]

// Row ids differ from source indexes, so a key and a position stay distinguishable.
const positionedRows = [
  { id: 10, name: 'Ann', department: 'Design', age: 5 },
  { id: 11, name: 'Ben', department: 'Engineering', age: 3 },
  { id: 12, name: 'Cal', department: 'Design', age: 9 },
  { id: 13, name: 'Dan', department: 'Engineering', age: 1 },
  { id: 14, name: 'Eve', department: 'Design', age: 7 },
  { id: 15, name: 'Fay', department: 'Engineering', age: 2 }
]

describe('table controller', () => {
  it('cycles sort null → asc → desc → null', () => {
    const first = getNextTableSortState({ key: null, direction: null }, 'nameCol')
    expect(first).toEqual({ key: 'nameCol', direction: 'asc' })
    const second = getNextTableSortState(first, 'nameCol')
    expect(second).toEqual({ key: 'nameCol', direction: 'desc' })
    expect(getNextTableSortState(second, 'nameCol')).toEqual({ key: null, direction: null })
  })

  it('treats undefined key lists as uncontrolled and null as empty controlled', () => {
    expect(resolveTableKeyList(undefined, 'selectedRowKeys')).toEqual({
      controlled: false,
      keys: []
    })
    expect(resolveTableKeyList([], 'selectedRowKeys')).toEqual({
      controlled: true,
      keys: []
    })
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(resolveTableKeyList(null, 'selectedRowKeys')).toEqual({
      controlled: true,
      keys: []
    })
    warn.mockRestore()
  })

  it('does not append a key that is already selected', () => {
    expect(
      getNextTableSelectRowKeys({
        selectedRowKeys: [1, 2],
        key: 2,
        checked: true
      })
    ).toEqual([1, 2])
  })

  it('lets radio selection clear', () => {
    expect(
      getNextTableSelectRowKeys({
        selectedRowKeys: [2],
        key: 2,
        checked: false,
        type: 'radio'
      })
    ).toEqual([])
  })

  it('falls back to the dataSource index instead of a page offset', () => {
    const record = { name: 'No id' }
    expect(resolveTableRecordKey(record, 11, 'id')).toBe('tiger-row:11')
    expect(resolveTableRecordKey({ id: 7 }, 11, 'id')).toBe(7)
    expect(resolveTableRecordKey({ id: 7 }, 11, 'id', (row) => `k-${row.id}`)).toBe('k-7')
  })

  it('keeps page-2 identity distinct when records have no id', () => {
    const data = [{ name: 'a' }, { name: 'b' }]
    const view = resolveTableView({
      columns: [{ key: 'name', title: 'Name' }],
      dataSource: data,
      pagination: { current: 2, pageSize: 1 },
      currentPage: 2,
      currentPageSize: 1,
      rowKey: 'id'
    })
    expect(view.pageRowKeys).toEqual(['tiger-row:1'])
    expect(view.pageSourceIndices).toEqual([1])
  })

  it.each([undefined, 'dept'])(
    'keeps each source index for repeated object references with groupBy=%s',
    (groupBy) => {
      const record = { name: 'Alice', department: 'Design' }
      const view = resolveTableView({
        columns,
        dataSource: [record, record],
        filters: { nameCol: 'Alice' },
        sort: { key: 'nameCol', direction: 'asc' },
        groupBy,
        pagination: false,
        currentPage: 1,
        currentPageSize: 10
      })

      expect(view.pageSourceIndices).toEqual([0, 1])
      expect(view.pageRowKeys).toEqual(['tiger-row:0', 'tiger-row:1'])
    }
  )

  it.each([
    { situation: 'no filter or sort', query: {}, page: [2, 3], all: [0, 1, 2, 3, 4, 5] },
    {
      situation: 'a filter',
      query: { filters: { nameCol: 'a' } },
      page: [3, 5],
      all: [0, 2, 3, 5]
    },
    {
      situation: 'a sort',
      query: { sort: { key: 'age', direction: 'desc' as const } },
      page: [0, 1],
      all: [2, 4, 0, 1, 5, 3]
    }
  ])(
    'keeps selection, edits and exports on source rows with $situation',
    ({ query, page, all }) => {
      const view = resolveTableView({
        columns,
        dataSource: positionedRows,
        pagination: { current: 2, pageSize: 2 },
        currentPage: 2,
        currentPageSize: 2,
        rowKey: 'id',
        ...query
      })
      const sourceRows = (indexes: number[]) => indexes.map((index) => positionedRows[index])
      const sourceKeys = (indexes: number[]) => sourceRows(indexes).map((row) => row.id)

      // Selection emits these keys, and each belongs to its page row's source record.
      expect(view.pageSourceIndices).toEqual(page)
      expect(view.pageRowKeys).toEqual(sourceKeys(page))
      expect(view.processedRowKeys).toEqual(sourceKeys(all))

      // Both frameworks pick export rows from the view's records and keys.
      const exportRows = (scope: 'page' | 'selected' | 'all') =>
        resolveTableExportRecords({
          scope,
          pageRecords: view.paginatedData,
          processedRecords: view.processedData,
          processedKeys: view.processedRowKeys,
          selectedKeys: sourceKeys(page).slice(1)
        })
      expect(exportRows('all')).toEqual(sourceRows(all))
      expect(exportRows('page')).toEqual(sourceRows(page))
      expect(exportRows('selected')).toEqual(sourceRows(page).slice(1))

      // An edit of the second page row changes that source row only.
      const [editedRow] = sourceRows(page).slice(1)
      const next = commitTableCellEdit(
        positionedRows,
        view.pageSourceIndices[1],
        columns[0],
        'Edited'
      )
      expect(next.filter((row, index) => row !== positionedRows[index])).toEqual([
        { ...editedRow, name: 'Edited' }
      ])
    }
  )

  it('groups the full processed set before paginating', () => {
    const data = Array.from({ length: 15 }, (_, index) => ({
      id: index + 1,
      name: `E${index}`,
      department: 'Engineering'
    }))
    const view = resolveTableView({
      columns,
      dataSource: data,
      groupBy: 'dept',
      pagination: { current: 2, pageSize: 10 },
      currentPage: 2,
      currentPageSize: 10,
      rowKey: 'id'
    })
    expect(view.paginatedData).toHaveLength(5)
    expect(view.groupBlocks?.map((block) => [block.key, block.count, block.continued])).toEqual([
      ['Engineering', 15, true]
    ])
    expect(view.groupBlocks?.[0]?.records).toHaveLength(5)
  })

  it('reads each grouped row value once per view', () => {
    let reads = 0
    const data = Array.from({ length: 20 }, (_, index) => {
      const row = { id: index + 1, name: `E${index}`, department: '', age: index }
      // The getter counts how often the controller reads the grouped field.
      Object.defineProperty(row, 'department', {
        enumerable: true,
        get: () => {
          reads += 1
          return index % 2 ? 'Design' : 'Engineering'
        }
      })
      return row
    })
    const view = resolveTableView({
      columns,
      dataSource: data,
      groupBy: 'dept',
      pagination: { current: 2, pageSize: 8 },
      currentPage: 2,
      currentPageSize: 8,
      rowKey: 'id'
    })

    // Grouping reads each value. The page blocks reuse them instead of reading again.
    expect(reads).toBe(20)
    expect(view.groupBlocks?.map((block) => [block.key, block.count, block.continued])).toEqual([
      ['Engineering', 10, true],
      ['Design', 10, false]
    ])
    expect(view.groupBlocks?.map((block) => block.records.map((row) => row.id))).toEqual([
      [17, 19],
      [2, 4, 6, 8, 10, 12]
    ])
  })

  it('reads the record field named by groupBy when no column has that key', () => {
    const view = resolveTableView({
      columns,
      // Null and missing values are blank and share the empty-string group.
      dataSource: [
        { id: 1, name: 'a', region: 'east' },
        { id: 2, name: 'b', region: null },
        { id: 3, name: 'c' },
        { id: 4, name: 'd', region: '' }
      ],
      groupBy: 'region',
      pagination: false,
      currentPage: 1,
      currentPageSize: 10,
      rowKey: 'id'
    })
    expect(
      view.groupBlocks?.map((block) => [block.key, block.records.map((row) => row.id)])
    ).toEqual([
      ['east', [1]],
      ['', [2, 3, 4]]
    ])
  })

  it('reads advanced filters and groups through dataKey', () => {
    const filtered = resolveTableView({
      columns,
      dataSource: rows,
      filterMode: 'advanced',
      advancedFilterRules: [{ column: 'nameCol', operator: 'equals', value: 'Alice' }],
      pagination: false,
      currentPage: 1,
      currentPageSize: 10,
      rowKey: 'id'
    })
    expect(filtered.processedData.map((row) => row.name)).toEqual(['Alice'])

    const grouped = resolveTableView({
      columns,
      dataSource: rows,
      groupBy: 'dept',
      pagination: false,
      currentPage: 1,
      currentPageSize: 10,
      rowKey: 'id'
    })
    expect(grouped.groupBlocks?.map((block) => block.key).sort()).toEqual(['Design', 'Engineering'])
  })

  it('does not fall back to column filters when advanced rules are empty', () => {
    const view = resolveTableView({
      columns,
      dataSource: rows,
      filters: { nameCol: 'Alice' },
      filterMode: 'advanced',
      advancedFilterRules: [],
      pagination: false,
      currentPage: 1,
      currentPageSize: 10,
      rowKey: 'id'
    })
    expect(view.processedData).toHaveLength(4)
  })

  it('skips local filter/sort/group in remote mode', () => {
    const view = resolveTableView({
      columns,
      dataSource: rows,
      filters: { nameCol: 'Alice' },
      sort: { key: 'nameCol', direction: 'asc' },
      groupBy: 'dept',
      pagination: { remote: true, total: 0, current: 1, pageSize: 10 },
      currentPage: 1,
      currentPageSize: 10,
      rowKey: 'id'
    })
    expect(view.paginatedData.map((row) => row.name)).toEqual(['Carol', 'Alice', 'Bob', 'Dora'])
    expect(view.groupBlocks).toBeNull()
    expect(view.paginationInfo?.total).toBe(0)
    expect(view.paginationInfo?.totalPages).toBe(0)
  })

  it('treats remote total 0 as a real total even with leftover rows', () => {
    expect(resolveTablePaginationTotal({ remote: true, total: 0 }, 8)).toBe(0)
    expect(resolveTablePaginationTotal({ total: 0 }, 8)).toBe(0)
    expect(resolveTablePaginationTotal({}, 8)).toBe(8)
  })

  it('merges pagination objects with table defaults and leaves total unset', () => {
    expect(DEFAULT_TABLE_PAGINATION.total).toBeUndefined()
    const merged = mergeTablePagination({ pageSize: 20 })
    expect(merged).toMatchObject({
      pageSize: 20,
      showSizeChanger: true,
      showTotal: true,
      defaultPageSize: 10
    })
    expect(shouldSkipTableLocalProcessing(merged)).toBe(false)
  })

  it('reorders the full column list, including hidden columns', () => {
    const full: TableColumn[] = [
      { key: 'hidden', title: 'Hidden' },
      { key: 'name', title: 'Name' },
      { key: 'age', title: 'Age' }
    ]
    const next = reorderTableColumnsByKey(full, 'age', 'name')
    expect(next.map((column) => column.key)).toEqual(['hidden', 'age', 'name'])
  })

  it('reorders the full dataSource by row key', () => {
    const next = reorderTableRowsByKey(rows, 4, 1, (record) => record.id as number)
    expect(next.map((row) => row.id)).toEqual([4, 1, 2, 3])
  })

  it('writes edits into the dataSource index', () => {
    const next = commitTableCellEdit(rows, 1, columns[0], 'Ada')
    expect(next[1].name).toBe('Ada')
    expect(rows[1].name).toBe('Alice')
  })

  it('relocks an end-fixed column back to the end', () => {
    expect(getNextTableColumnFixed('end', 'end')).toBe(false)
    expect(getNextTableColumnFixed(false, 'end')).toBe('end')
    expect(getNextTableColumnFixed(undefined, undefined)).toBe('start')
  })

  it('clamps paginate current and pageSize', () => {
    expect(paginateData([1, 2, 3], 0, 2)).toEqual([1, 2])
    expect(paginateData([1, 2, 3], 1, 0)).toEqual([1])
    expect(calculatePagination(10, 1, 0).totalPages).toBe(10)
    expect(calculatePagination(0, 1, 10)).toMatchObject({
      total: 0,
      totalPages: 0,
      hasNext: false
    })
  })
})
