/**
 * FileManager types
 *
 * Folders are identified by `key` (not `name`). Breadcrumb labels show `name`;
 * `currentPath` is an array of folder keys.
 *
 * Toolbar chrome does not include view / sort / hidden controls — the parent
 * owns those props. Search matches names in the **current folder only**.
 *
 * The root is `h-full` and at least 20rem. A parent height replaces that floor
 * so the file list is the internal scroller.
 */

import type { TigerLocale } from './locale'

export type FileType = 'file' | 'folder'

export type FileViewMode = 'list' | 'grid'

/** Sort key. `'none'` keeps the current folder order. Drag does not disable sort. */
export type FileSortField = 'name' | 'size' | 'type' | 'modified' | 'none'

export type FileSortOrder = 'asc' | 'desc'

/** Extra list-view columns. The name is always shown. */
export type FileColumn = 'size' | 'type' | 'modified'

export interface FileItem {
  /** Unique key among siblings in the same folder (`1` and `'1'` are distinct). */
  key: string | number
  name: string
  type: FileType
  /** File extension (e.g. 'ts', 'png') */
  extension?: string
  /** Size in bytes */
  size?: number
  /**
   * Modification time. ISO-8601 values sort as dates; anything else compares
   * as a string.
   */
  modified?: string
  /** MIME type */
  mimeType?: string
  /** Glyph shown in place of the default file or folder mark */
  icon?: string
  /** Children for folders */
  children?: FileItem[]
  /** Whether the node is disabled */
  disabled?: boolean
  /** Custom metadata */
  [key: string]: unknown
}

export interface FileManagerProps {
  /**
   * File/folder tree data.
   * `undefined` is an empty uncontrolled tree; `[]` is a controlled empty tree.
   * @default undefined
   */
  files?: FileItem[]
  /** View mode */
  viewMode?: FileViewMode
  /** Grid column count when `viewMode="grid"` */
  gridColumns?: number
  /** Currently selected file keys (controlled) */
  selectedKeys?: (string | number)[]
  /**
   * Default selected file keys (uncontrolled).
   * Used when `selectedKeys` is omitted.
   */
  defaultSelectedKeys?: (string | number)[]
  /** Allow multiple selection */
  multiple?: boolean
  /** Extra list-view columns (`size` / `type` / `modified`). Name is always shown. */
  columns?: FileColumn[]
  /**
   * Sort field. `'none'` keeps the current folder's `files` order.
   * When drag is also on, the pointer reorders the sorted layer and the
   * source index is recovered by id.
   */
  sortField?: FileSortField
  /** Sort order */
  sortOrder?: FileSortOrder
  /**
   * Current directory as folder **keys** (controlled).
   * Omit for an internal path buffer. Double-click / breadcrumb / Backspace
   * change the visible folder without a parent handler.
   */
  currentPath?: (string | number)[]
  /** Uncontrolled initial path (folder keys) */
  defaultCurrentPath?: (string | number)[]
  /** Show hidden files (prefixed with .) */
  showHidden?: boolean
  /**
   * Reorder the current folder with the shared pointer session.
   * A filter does not turn dragging off. Arrow keys move the insertion
   * point while a drag is active; Escape cancels. Order commits on drop.
   */
  draggable?: boolean
  /** Loading state */
  loading?: boolean
  /** Empty text */
  emptyText?: string
  /**
   * Searchable
   * @default false
   */
  searchable?: boolean
  /**
   * Search text (controlled). `''` is a real empty query.
   * Matches names in the current folder only.
   */
  searchText?: string
  /** Uncontrolled initial search text */
  defaultSearchText?: string
  /** Custom class */
  className?: string
  /** Locale override merged on top of ConfigProvider locale */
  locale?: Partial<TigerLocale>
  /** Called when an item is selected */
  onSelect?: (item: FileItem) => void
  /** Called when an item is opened (file) */
  onOpen?: (item: FileItem) => void
  /** Called when navigating into a folder / breadcrumb */
  onNavigate?: (path: (string | number)[]) => void
  /** Called when the selected keys change */
  onSelectedKeysChange?: (keys: (string | number)[]) => void
  /** Called when the current path changes */
  onCurrentPathChange?: (path: (string | number)[]) => void
  /** Called when the search text changes */
  onSearchTextChange?: (text: string) => void
  /**
   * Called when items are reordered via drag-and-drop (requires `draggable`).
   * `items` is the reordered **current-folder** source array (not a filtered
   * view). `fromIndex` (`sourceFrom`) and `toIndex` (`sourceTo`) are the dragged
   * item's and drop target's indices in the **pre-move** source array, not
   * indices in a filtered or sorted visible list. `items[toIndex]` is the moved
   * item, whereas the drop target's position in `items` depends on direction:
   * it moves to `toIndex + 1` when `fromIndex > toIndex` and to `toIndex - 1` when
   * `fromIndex < toIndex`. To reference the drop target, use the pre-move source
   * at `toIndex` or find it by `key` in `items`. When filtering and sorting leave
   * source order unchanged, `fromIndex`/`toIndex` equal the visible indices.
   */
  onReorder?: (items: FileItem[], fromIndex: number, toIndex: number) => void
  /**
   * Called with a new `files` tree after a current-folder reorder.
   * The tree is rewritten immutably at `currentPath`; other folders stay.
   */
  onFilesChange?: (files: FileItem[]) => void
}
