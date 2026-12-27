import { type PropType } from 'vue'
import type {
  TableColumn,
  TableSize,
  TableResponsiveMode,
  TableCardBreakpoint,
  SortState,
  PaginationConfig,
  RowSelectionConfig,
  ExpandableConfig,
  FilterRule,
  TigerLocaleInput,
  TigerLocaleTable,
  TableCardRenderContext,
  TableCardLayoutItem,
  TableCardSelectionPosition,
  TableExportScope,
  TableFixedPosition,
  TableSortLevel
} from '@expcat/tigercat-core'

/**
 * Public TS prop interface for Vue Table — surfaces in IDE / docs.
 */
export interface VueTableProps {
  columns: TableColumn[]
  columnLockable?: boolean
  dataSource?: Record<string, unknown>[]
  hiddenColumnKeys?: string[]
  defaultHiddenColumnKeys?: string[]
  sort?: SortState
  defaultSort?: SortState
  filters?: Record<string, unknown>
  defaultFilters?: Record<string, unknown>
  size?: TableSize
  bordered?: boolean
  striped?: boolean
  hoverable?: boolean
  loading?: boolean
  locale?: TigerLocaleInput
  labels?: Partial<TigerLocaleTable>
  emptyText?: string
  pagination?: PaginationConfig | false
  rowSelection?: RowSelectionConfig
  expandable?: ExpandableConfig
  rowKey?: string | ((record: Record<string, unknown>) => string | number)
  rowClassName?: string | ((record: Record<string, unknown>, index: number) => string)
  stickyHeader?: boolean
  maxHeight?: string | number
  tableLayout?: 'auto' | 'fixed'
  responsiveMode?: TableResponsiveMode
  cardBreakpoint?: TableCardBreakpoint
  cardClassName?: string | ((record: Record<string, unknown>, index: number) => string | undefined)
  renderCard?: (context: TableCardRenderContext<Record<string, unknown>>) => unknown
  cardSelectionPosition?: TableCardSelectionPosition
  cardPadding?: string | false
  cardFieldGap?: string
  // v0.6.0
  virtual?: boolean
  virtualHeight?: number
  virtualItemHeight?: number
  autoVirtual?: boolean
  virtualThreshold?: number
  virtualizeColumns?: boolean
  width?: number | 'auto'
  overscan?: number
  scrollToIndex?: number
  sorts?: TableSortLevel[]
  columnWidths?: Record<string, number>
  grid?: boolean
  collapsedGroupKeys?: string[]
  editable?: boolean
  editableCells?: Record<string, number[]>
  filterMode?: 'basic' | 'advanced'
  advancedFilterRules?: FilterRule[]
  columnDraggable?: boolean
  rowDraggable?: boolean
  summaryRow?: {
    show: boolean
    data?: Record<string, unknown>
    sum?: boolean | string[]
  }
  cardItemHeight?: number
  groupBy?: string
  exportable?: boolean
  exportScope?: TableExportScope
  exportFilename?: string
  columnOrder?: string[]
  columnFixed?: Record<string, TableFixedPosition | false>
  cardViewport?: boolean
  ariaLabel?: string
  cardLayout?: TableCardLayoutItem[]
}

/**
 * Vue runtime prop definitions consumed by `defineComponent({ props })`.
 *
 * Kept as a const object (not wrapped in a function) so its inferred type can
 * be reused by helper modules without circular type traps.
 */
export const tableProps = {
  columns: {
    type: Array as PropType<TableColumn[]>,
    required: true as const
  },
  columnLockable: {
    type: Boolean,
    default: false
  },
  dataSource: {
    type: Array as PropType<Record<string, unknown>[]>,
    default: undefined
  },
  hiddenColumnKeys: {
    type: Array as PropType<string[]>,
    default: undefined
  },
  defaultHiddenColumnKeys: {
    type: Array as PropType<string[]>,
    default: undefined
  },
  sort: {
    type: Object as PropType<SortState>
  },
  defaultSort: {
    type: Object as PropType<SortState>,
    default: () => ({
      key: null,
      direction: null
    })
  },
  filters: {
    type: Object as PropType<Record<string, unknown>>
  },
  defaultFilters: {
    type: Object as PropType<Record<string, unknown>>,
    default: () => ({})
  },
  size: {
    type: String as PropType<TableSize>,
    default: 'md' as TableSize
  },
  bordered: {
    type: Boolean,
    default: false
  },
  striped: {
    type: Boolean,
    default: false
  },
  hoverable: {
    type: Boolean,
    default: true
  },
  loading: {
    type: Boolean,
    default: false
  },
  locale: {
    type: [Object, Function] as PropType<TigerLocaleInput>
  },
  labels: {
    type: Object as PropType<Partial<TigerLocaleTable>>
  },
  emptyText: {
    type: String,
    default: undefined
  },
  pagination: {
    type: [Object, Boolean] as PropType<PaginationConfig | false>,
    default: undefined
  },
  rowSelection: {
    type: Object as PropType<RowSelectionConfig>
  },
  expandable: {
    type: Object as PropType<ExpandableConfig>
  },
  rowKey: {
    type: [String, Function] as PropType<
      string | ((record: Record<string, unknown>) => string | number)
    >,
    default: 'id'
  },
  rowClassName: {
    type: [String, Function] as PropType<
      string | ((record: Record<string, unknown>, index: number) => string)
    >
  },
  stickyHeader: {
    type: Boolean,
    default: false
  },
  maxHeight: {
    type: [String, Number] as PropType<string | number>
  },
  tableLayout: {
    type: String as PropType<'auto' | 'fixed'>,
    default: 'auto'
  },
  responsiveMode: {
    type: String as PropType<TableResponsiveMode>,
    default: 'scroll' as TableResponsiveMode
  },
  cardBreakpoint: {
    type: String as PropType<TableCardBreakpoint>,
    default: 'sm' as TableCardBreakpoint
  },
  cardClassName: {
    type: [String, Function] as PropType<
      string | ((record: Record<string, unknown>, index: number) => string | undefined)
    >
  },
  renderCard: {
    type: Function as PropType<
      (context: TableCardRenderContext<Record<string, unknown>>) => unknown
    >
  },
  cardSelectionPosition: {
    type: String as PropType<TableCardSelectionPosition>,
    default: 'controls-row' as TableCardSelectionPosition
  },
  cardPadding: {
    type: [String, Boolean] as PropType<string | false>,
    default: undefined
  },
  cardFieldGap: {
    type: String,
    default: 'gap-3'
  },
  // --- v0.6.0 props ---
  virtual: { type: Boolean, default: false },
  autoVirtual: { type: Boolean, default: false },
  virtualHeight: { type: Number, default: 400 },
  virtualItemHeight: { type: Number, default: 40 },
  virtualThreshold: { type: Number, default: 1000 },
  virtualizeColumns: { type: Boolean, default: false },
  width: { type: [Number, String] as PropType<number | 'auto'>, default: 'auto' },
  overscan: { type: Number, default: 5 },
  scrollToIndex: { type: Number, default: undefined },
  _scrollCommand: {
    type: Object as PropType<{ seq: number; index: number }>,
    default: undefined
  },
  sorts: { type: Array as PropType<TableSortLevel[]>, default: undefined },
  columnWidths: { type: Object as PropType<Record<string, number>>, default: undefined },
  grid: { type: Boolean, default: false },
  collapsedGroupKeys: { type: Array as PropType<string[]>, default: undefined },
  editable: { type: Boolean, default: false },
  editableCells: { type: Object as PropType<Record<string, number[]>> },
  filterMode: { type: String as PropType<'basic' | 'advanced'>, default: 'basic' },
  advancedFilterRules: { type: Array as PropType<FilterRule[]>, default: undefined },
  columnDraggable: { type: Boolean, default: false },
  rowDraggable: { type: Boolean, default: false },
  summaryRow: {
    type: Object as PropType<{
      show: boolean
      data?: Record<string, unknown>
      sum?: boolean | string[]
    }>
  },
  cardItemHeight: { type: Number, default: undefined },
  groupBy: { type: String },
  exportable: { type: Boolean, default: false },
  exportScope: { type: String as PropType<TableExportScope>, default: 'all' },
  exportFilename: { type: String, default: 'export' },
  columnOrder: { type: Array as PropType<string[]>, default: undefined },
  columnFixed: {
    type: Object as PropType<Record<string, TableFixedPosition | false>>,
    default: undefined
  },
  cardViewport: { type: Boolean, default: undefined },
  ariaLabel: { type: String, default: undefined },
  cardLayout: {
    type: Array as PropType<TableCardLayoutItem[]>,
    default: undefined
  }
} as const

export const tableEmits = [
  'change',
  'row-click',
  'selection-change',
  'sort-change',
  'filter-change',
  'update:hiddenColumnKeys',
  'hidden-column-keys-change',
  'page-change',
  'expand-change',
  'cell-change',
  'column-order-change',
  'column-fixed-change',
  'row-order-change',
  'export',
  'select-loaded',
  'update:sorts',
  'update:columnWidths',
  'update:collapsedGroupKeys'
] as const

export type TableEmits = (typeof tableEmits)[number]
