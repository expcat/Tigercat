import {
  sanitizeHtml,
  isValidUrl,
  parseHeight,
  matchesHotkey,
  parseHotkey
} from './rich-text-editor-utils'
import { escapeHtmlEntities } from './html-escape'
import type {
  MarkdownEditorMode,
  MarkdownInsertResult,
  MarkdownRenderer,
  MarkdownSelection,
  MarkdownToolbarButton,
  MarkdownToolbarItem,
  MarkdownToolbarSeparator
} from '../types/markdown-editor'
import type { TigerLocaleMarkdownEditor } from '../types/locale'
export { parseHeight as parseMarkdownHeight }

/** Container fill: optional `--tiger-md-bg`, then registered `--tiger-surface`. */
export const markdownEditorContainerBase =
  'flex flex-col border border-[var(--tiger-border)] rounded-[var(--tiger-radius-md)] overflow-hidden bg-[var(--tiger-md-bg,var(--tiger-surface))] text-[var(--tiger-text)]'

export const markdownEditorContainerDisabled = 'opacity-50 cursor-not-allowed'

/** Toolbar fill: optional `--tiger-md-toolbar-bg`, then registered `--tiger-surface-muted`. */
export const markdownEditorToolbarClasses =
  'flex flex-wrap items-center justify-between gap-2 px-2 py-1.5 border-b border-[var(--tiger-border)] bg-[var(--tiger-md-toolbar-bg,var(--tiger-surface-muted))]'

export const markdownEditorToolbarGroupClasses = 'flex flex-wrap items-center gap-1'

export const markdownEditorToolbarButtonBase =
  'inline-flex items-center justify-center min-w-8 h-8 px-2 rounded text-sm font-medium transition-colors duration-150 text-[var(--tiger-text-secondary)] hover:bg-[var(--tiger-outline-bg-hover)] hover:text-[var(--tiger-text)] disabled:cursor-not-allowed disabled:opacity-50 outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--tiger-primary)]'

export const markdownEditorToolbarButtonActive =
  'bg-[var(--tiger-primary)]/10 text-[var(--tiger-primary)]'

export const markdownEditorToolbarSeparatorClasses = 'w-px h-5 mx-1 bg-[var(--tiger-border)]'

/** Body fill: same surface chain as the container. */
export const markdownEditorBodyClasses =
  'grid flex-1 min-h-0 bg-[var(--tiger-md-bg,var(--tiger-surface))]'

export const markdownEditorTextareaClasses =
  'w-full h-full min-h-0 resize-none border-0 outline-none bg-transparent p-4 font-mono text-sm leading-7 text-[var(--tiger-text)] placeholder:text-[var(--tiger-text-secondary)] disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--tiger-primary)]'

export const markdownEditorPreviewClasses =
  'h-full min-h-0 overflow-auto p-4 text-sm leading-7 text-[var(--tiger-text)] [&_a]:text-[var(--tiger-primary)] [&_a]:underline [&_blockquote]:border-l-4 [&_blockquote]:border-[var(--tiger-border)] [&_blockquote]:pl-3 [&_blockquote]:text-[var(--tiger-text-secondary)] [&_code]:rounded [&_code]:bg-[var(--tiger-surface-muted)] [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.9em] [&_h1]:mb-3 [&_h1]:text-2xl [&_h1]:font-semibold [&_h2]:mb-2 [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:mb-2 [&_h3]:text-lg [&_h3]:font-semibold [&_hr]:my-4 [&_hr]:border-[var(--tiger-border)] [&_img]:max-w-full [&_li]:my-1 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:my-2 [&_pre]:my-3 [&_pre]:overflow-auto [&_pre]:rounded [&_pre]:bg-[var(--tiger-surface-muted)] [&_pre]:p-3 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_table]:my-3 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-[var(--tiger-border)] [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:border-[var(--tiger-border)] [&_th]:bg-[var(--tiger-surface-muted)] [&_th]:px-2 [&_th]:py-1 [&_th]:text-left [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-6'

export const markdownEditorEmptyPreviewClasses = 'text-[var(--tiger-text-secondary)]'

export const markdownEditorSplitDividerClasses = 'border-l border-[var(--tiger-border)]'

function markdownToolbarTooltip(label: string, hotkey?: string): string {
  return hotkey ? `${label} (${hotkey})` : label
}

/** Build the built-in Markdown toolbar from resolved locale labels. */
export function createDefaultMarkdownToolbar(
  labels: Required<TigerLocaleMarkdownEditor>
): MarkdownToolbarItem[] {
  return [
    {
      name: 'bold',
      label: 'B',
      tooltip: markdownToolbarTooltip(labels.bold, 'Ctrl+B'),
      hotkey: 'Ctrl+B'
    },
    {
      name: 'italic',
      label: 'I',
      tooltip: markdownToolbarTooltip(labels.italic, 'Ctrl+I'),
      hotkey: 'Ctrl+I'
    },
    { name: 'strikethrough', label: 'S', tooltip: labels.strikethrough },
    { type: 'separator' },
    { name: 'heading', label: 'H', tooltip: labels.heading },
    { name: 'blockquote', label: labels.blockquote, tooltip: labels.blockquote },
    { name: 'unorderedList', label: labels.unorderedList, tooltip: labels.unorderedList },
    { name: 'orderedList', label: '1.', tooltip: labels.orderedList },
    { type: 'separator' },
    { name: 'inlineCode', label: '`', tooltip: labels.inlineCode },
    { name: 'codeBlock', label: '{}', tooltip: labels.codeBlock },
    {
      name: 'link',
      label: labels.link,
      tooltip: markdownToolbarTooltip(labels.link, 'Ctrl+K'),
      hotkey: 'Ctrl+K'
    },
    { name: 'image', label: labels.image, tooltip: labels.image },
    { name: 'table', label: labels.table, tooltip: labels.table },
    { name: 'horizontalRule', label: 'HR', tooltip: labels.horizontalRule }
  ]
}

export function isMarkdownToolbarSeparator(
  item: MarkdownToolbarItem
): item is MarkdownToolbarSeparator {
  return (item as MarkdownToolbarSeparator).type === 'separator'
}

export function getMarkdownToolbarButtons(items: MarkdownToolbarItem[]): MarkdownToolbarButton[] {
  return items.filter((item): item is MarkdownToolbarButton => !isMarkdownToolbarSeparator(item))
}

export function getMarkdownContainerClasses(disabled: boolean, className?: string): string {
  const parts = [markdownEditorContainerBase]
  if (disabled) parts.push(markdownEditorContainerDisabled)
  if (className) parts.push(className)
  return parts.join(' ')
}

export function getMarkdownToolbarButtonClasses(active: boolean): string {
  return active
    ? `${markdownEditorToolbarButtonBase} ${markdownEditorToolbarButtonActive}`
    : markdownEditorToolbarButtonBase
}

export function getMarkdownBodyClasses(showBoth: boolean): string {
  return showBoth
    ? `${markdownEditorBodyClasses} grid-cols-2`
    : `${markdownEditorBodyClasses} grid-cols-1`
}

/** Narrow split view shows one pane. Wide split shows both. */
export function resolveMarkdownPanes(
  mode: MarkdownEditorMode,
  narrow: boolean,
  narrowPane: 'edit' | 'preview'
): { edit: boolean; preview: boolean } {
  if (mode === 'edit') return { edit: true, preview: false }
  if (mode === 'preview') return { edit: false, preview: true }
  if (!narrow) return { edit: true, preview: true }
  return narrowPane === 'preview' ? { edit: false, preview: true } : { edit: true, preview: false }
}

export function isMarkdownNarrowViewport(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(max-width: 767px)').matches
}

export function subscribeMarkdownNarrow(onChange: () => void): () => void {
  if (typeof matchMedia !== 'function') return () => undefined
  const query = matchMedia('(max-width: 767px)')
  const listener = () => onChange()
  query.addEventListener?.('change', listener)
  return () => query.removeEventListener?.('change', listener)
}

export function escapeMarkdownHtml(value: string): string {
  return escapeHtmlEntities(value)
}

function escapeAttribute(value: string): string {
  return escapeMarkdownHtml(value).replace(/`/g, '&#96;')
}

function normalizeMarkdown(value: string): string {
  return value.replace(/\r\n?/g, '\n')
}

const UNORDERED_LIST_ITEM_PATTERN = /^[ \t]*[-*+][ \t]+(.*)$/
const ORDERED_LIST_ITEM_PATTERN = /^[ \t]*\d+[.)][ \t]+(.*)$/
const HEADING_PATTERN = /^(#{1,6})[^\S\n\u2028\u2029]+(.*)$/
const BLOCKQUOTE_PATTERN = /^>[^\S\n\u2028\u2029]?/
const CODE_FENCE_PATTERN =
  /^\x60{3}[^\S\n\u2028\u2029]*([^\x60\s\u2028\u2029][^\x60\n\u2028\u2029]*)?$/
const CODE_FENCE_CLOSE_PATTERN = /^```[^\S\n\u2028\u2029]*$/
const HORIZONTAL_RULE_PATTERN =
  /^[^\S\n\u2028\u2029]*([-*_])(?:[^\S\n\u2028\u2029]*\1){2,}[^\S\n\u2028\u2029]*$/
const TABLE_ROW_START_PATTERN = /^[^\S\n\u2028\u2029]*\|/
const TABLE_DIVIDER_PATTERN =
  /^[^\S\n\u2028\u2029]*\|?[^\S\n\u2028\u2029]*:?-{3,}:?[^\S\n\u2028\u2029]*(\|[^\S\n\u2028\u2029]*:?-{3,}:?[^\S\n\u2028\u2029]*)*\|?[^\S\n\u2028\u2029]*$/

function isBlockStart(line: string): boolean {
  return (
    HEADING_PATTERN.test(line) ||
    HORIZONTAL_RULE_PATTERN.test(line) ||
    BLOCKQUOTE_PATTERN.test(line) ||
    UNORDERED_LIST_ITEM_PATTERN.test(line) ||
    ORDERED_LIST_ITEM_PATTERN.test(line) ||
    CODE_FENCE_PATTERN.test(line) ||
    TABLE_ROW_START_PATTERN.test(line) ||
    TABLE_DIVIDER_PATTERN.test(line)
  )
}

/** Private-use mark that cannot appear in escaped markdown source. */
const MARKDOWN_SLOT_MARK = '\uE000'

function stashMarkdownSlot(slots: string[], fragment: string): string {
  const token = `${MARKDOWN_SLOT_MARK}MD${slots.length}${MARKDOWN_SLOT_MARK}`
  slots.push(fragment)
  return token
}

function restoreMarkdownSlots(html: string, slots: string[]): string {
  const open = `${MARKDOWN_SLOT_MARK}MD`
  let output = ''
  let cursor = 0
  while (cursor < html.length) {
    const start = html.indexOf(open, cursor)
    if (start === -1) {
      output += html.slice(cursor)
      break
    }
    output += html.slice(cursor, start)
    let digitsEnd = start + open.length
    while (digitsEnd < html.length) {
      const code = html.charCodeAt(digitsEnd)
      if (code < 48 || code > 57) break
      digitsEnd++
    }
    if (
      digitsEnd > start + open.length &&
      html.charCodeAt(digitsEnd) === MARKDOWN_SLOT_MARK.charCodeAt(0)
    ) {
      const index = Number(html.slice(start + open.length, digitsEnd))
      output += slots[index] ?? ''
      cursor = digitsEnd + 1
      continue
    }
    output += html[start]
    cursor = start + 1
  }
  return output
}

export function renderMarkdownInline(value: string): string {
  let html = escapeMarkdownHtml(value)
  const slots: string[] = []
  html = html.replace(/`([^`]+)`/g, (_m, code) => stashMarkdownSlot(slots, `<code>${code}</code>`))
  html = html.replace(
    /!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;([^&]*)&quot;)?\)/g,
    (_m, alt, src, title) => {
      if (!isValidUrl(src)) return ''
      const titleAttr = title ? ` title="${title}"` : ''
      return stashMarkdownSlot(slots, `<img src="${src}" alt="${alt}"${titleAttr} />`)
    }
  )
  html = html.replace(
    /\[([^\]]+)\]\(([^)\s]+)(?:\s+&quot;([^&]*)&quot;)?\)/g,
    (_m, text, href, title) => {
      if (!isValidUrl(href)) return text
      const titleAttr = title ? ` title="${title}"` : ''
      return stashMarkdownSlot(
        slots,
        `<a href="${escapeAttribute(href)}"${titleAttr} target="_blank" rel="noreferrer">${text}</a>`
      )
    }
  )
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  html = html.replace(/__([^_]+)__/g, '<strong>$1</strong>')
  html = html.replace(/~~([^~]+)~~/g, '<del>$1</del>')
  html = html.replace(/(^|\W)\*([^*]+)\*/g, '$1<em>$2</em>')
  html = html.replace(/(^|\W)_([^_]+)_/g, '$1<em>$2</em>')
  return restoreMarkdownSlots(html, slots).replace(/\n/g, '<br />')
}

function renderList(
  lines: string[],
  startIndex: number,
  ordered: boolean
): { html: string; next: number } {
  const tag = ordered ? 'ol' : 'ul'
  const matcher = ordered ? ORDERED_LIST_ITEM_PATTERN : UNORDERED_LIST_ITEM_PATTERN
  const items: string[] = []
  let index = startIndex
  while (index < lines.length) {
    const match = lines[index].match(matcher)
    if (!match) break
    items.push(`<li>${renderMarkdownInline(match[1])}</li>`)
    index++
  }
  return { html: `<${tag}>${items.join('')}</${tag}>`, next: index }
}

function renderTable(lines: string[], startIndex: number): { html: string; next: number } | null {
  if (startIndex + 1 >= lines.length) return null
  const header = lines[startIndex]
  const divider = lines[startIndex + 1]
  if (!header.includes('|') || !divider.includes('|') || !TABLE_DIVIDER_PATTERN.test(divider)) {
    return null
  }

  const splitRow = (row: string) =>
    row
      .trim()
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map((cell) => cell.trim())

  const headers = splitRow(header)
  const rows: string[][] = []
  let index = startIndex + 2
  while (index < lines.length && lines[index].includes('|') && lines[index].trim() !== '') {
    rows.push(splitRow(lines[index]))
    index++
  }

  const thead = `<thead><tr>${headers.map((cell) => `<th>${renderMarkdownInline(cell)}</th>`).join('')}</tr></thead>`
  const tbody = rows.length
    ? `<tbody>${rows
        .map(
          (row) =>
            `<tr>${row.map((cell) => `<td>${renderMarkdownInline(cell)}</td>`).join('')}</tr>`
        )
        .join('')}</tbody>`
    : ''
  return { html: `<table>${thead}${tbody}</table>`, next: index }
}

function renderMarkdownBlocks(
  markdown: string,
  fenceLanguages?: { prefix: string; classes: string[] }
): string {
  const lines = normalizeMarkdown(markdown).split('\n')
  const blocks: string[] = []
  let index = 0

  while (index < lines.length) {
    const line = lines[index]

    if (line.trim() === '') {
      index++
      continue
    }

    const table = renderTable(lines, index)
    if (table) {
      blocks.push(table.html)
      index = table.next
      continue
    }

    const fence = line.match(CODE_FENCE_PATTERN)
    if (fence) {
      const info = fence[1] ? fence[1].trim() : ''
      const language = (info ? info.split(/[^\S\n\u2028\u2029]+/)[0] : '') || undefined
      const code: string[] = []
      index++
      while (index < lines.length && !CODE_FENCE_CLOSE_PATTERN.test(lines[index])) {
        code.push(lines[index])
        index++
      }
      if (index < lines.length) index++
      let languageClass = ''
      if (language) {
        const escapedLanguage = escapeMarkdownHtml(language)
        if (fenceLanguages && !/^[\w-]+$/.test(language)) {
          const token = `language-${fenceLanguages.prefix}${fenceLanguages.classes.length}x`
          fenceLanguages.classes.push(` class="language-${escapedLanguage}"`)
          languageClass = ` class="${token}"`
        } else {
          languageClass = ` class="language-${escapedLanguage}"`
        }
      }
      blocks.push(`<pre><code${languageClass}>${escapeMarkdownHtml(code.join('\n'))}</code></pre>`)
      continue
    }

    const heading = line.match(HEADING_PATTERN)
    if (heading) {
      const level = heading[1].length
      blocks.push(`<h${level}>${renderMarkdownInline(heading[2].trim())}</h${level}>`)
      index++
      continue
    }

    if (HORIZONTAL_RULE_PATTERN.test(line)) {
      blocks.push('<hr />')
      index++
      continue
    }

    if (BLOCKQUOTE_PATTERN.test(line)) {
      const quote: string[] = []
      while (index < lines.length && BLOCKQUOTE_PATTERN.test(lines[index])) {
        quote.push(lines[index].replace(BLOCKQUOTE_PATTERN, ''))
        index++
      }
      blocks.push(
        `<blockquote>${renderMarkdownBlocks(quote.join('\n'), fenceLanguages)}</blockquote>`
      )
      continue
    }

    if (UNORDERED_LIST_ITEM_PATTERN.test(line)) {
      const list = renderList(lines, index, false)
      if (list.next > index) {
        blocks.push(list.html)
        index = list.next
        continue
      }
    }

    if (ORDERED_LIST_ITEM_PATTERN.test(line)) {
      const list = renderList(lines, index, true)
      if (list.next > index) {
        blocks.push(list.html)
        index = list.next
        continue
      }
    }

    const paragraph: string[] = [line]
    index++
    while (index < lines.length && lines[index].trim() !== '' && !isBlockStart(lines[index])) {
      paragraph.push(lines[index])
      index++
    }
    blocks.push(`<p>${renderMarkdownInline(paragraph.join('\n'))}</p>`)
  }

  return blocks.join('\n')
}

export function renderMarkdownToHtml(markdown: string, renderer?: MarkdownRenderer): string {
  if (renderer) return sanitizeHtml(renderer.render(markdown))
  let prefix = 'mdflang'
  while (markdown.includes(prefix)) prefix += 'x'
  const fenceLanguages = { prefix, classes: [] as string[] }
  const rendered = sanitizeHtml(renderMarkdownBlocks(markdown, fenceLanguages))
  if (fenceLanguages.classes.length === 0) return rendered
  const tokenPattern = new RegExp(` class="language-${prefix}(\\d+)x"`, 'g')
  return rendered.replace(tokenPattern, (match, index: string) => {
    return fenceLanguages.classes[Number(index)] ?? match
  })
}

function wrapSelection(
  selection: MarkdownSelection,
  before: string,
  after: string,
  placeholder: string
): MarkdownInsertResult {
  const selected = selection.value.slice(selection.selectionStart, selection.selectionEnd)
  const body = selected || placeholder
  const value =
    selection.value.slice(0, selection.selectionStart) +
    before +
    body +
    after +
    selection.value.slice(selection.selectionEnd)
  const selectionStart = selection.selectionStart + before.length
  return {
    value,
    selectionStart,
    selectionEnd: selectionStart + body.length
  }
}

function prefixLines(
  selection: MarkdownSelection,
  prefixFactory: (index: number) => string,
  placeholder: string
): MarkdownInsertResult {
  const selected =
    selection.value.slice(selection.selectionStart, selection.selectionEnd) || placeholder
  const lines = selected.split('\n')
  const body = lines.map((line, index) => `${prefixFactory(index)}${line}`).join('\n')
  const value =
    selection.value.slice(0, selection.selectionStart) +
    body +
    selection.value.slice(selection.selectionEnd)
  return {
    value,
    selectionStart: selection.selectionStart,
    selectionEnd: selection.selectionStart + body.length
  }
}

function insertBlock(selection: MarkdownSelection, block: string): MarkdownInsertResult {
  const before = selection.value.slice(0, selection.selectionStart)
  const after = selection.value.slice(selection.selectionEnd)
  let prefix = ''
  if (before) {
    if (before.endsWith('\n\n')) prefix = ''
    else if (before.endsWith('\n')) prefix = '\n'
    else prefix = '\n\n'
  }
  let suffix = ''
  if (after) {
    if (after.startsWith('\n\n')) suffix = ''
    else if (after.startsWith('\n')) suffix = '\n'
    else suffix = '\n\n'
  }
  const value = `${before}${prefix}${block}${suffix}${after}`
  const selectionStart = before.length + prefix.length
  return { value, selectionStart, selectionEnd: selectionStart + block.length }
}

export function applyMarkdownToolbarAction(
  action: MarkdownToolbarButton | string,
  selection: MarkdownSelection,
  placeholders?: Partial<TigerLocaleMarkdownEditor>
): MarkdownInsertResult {
  const name = typeof action === 'string' ? action : action.name
  if (typeof action !== 'string' && action.action) return action.action(selection)
  const p = placeholders ?? {}

  switch (name) {
    case 'bold':
      return wrapSelection(selection, '**', '**', p.placeholderStrong ?? 'strong text')
    case 'italic':
      return wrapSelection(selection, '*', '*', p.placeholderEmphasis ?? 'emphasis')
    case 'strikethrough':
      return wrapSelection(selection, '~~', '~~', p.placeholderDeleted ?? 'deleted text')
    case 'inlineCode':
      return wrapSelection(selection, '`', '`', p.placeholderCode ?? 'code')
    case 'heading':
      return prefixLines(selection, () => '## ', p.placeholderHeading ?? 'Heading')
    case 'blockquote':
      return prefixLines(selection, () => '> ', p.placeholderQuote ?? 'Quote')
    case 'unorderedList':
      return prefixLines(selection, () => '- ', p.placeholderListItem ?? 'List item')
    case 'orderedList':
      return prefixLines(
        selection,
        (index) => `${index + 1}. `,
        p.placeholderListItem ?? 'List item'
      )
    case 'codeBlock':
      return wrapSelection(selection, '```\n', '\n```', p.placeholderCode ?? 'code')
    case 'link':
      return wrapSelection(
        selection,
        '[',
        '](https://example.com)',
        p.placeholderLinkText ?? 'link text'
      )
    case 'image':
      return wrapSelection(
        selection,
        '![',
        '](https://example.com/image.png)',
        p.placeholderImageAlt ?? 'alt text'
      )
    case 'table':
      return insertBlock(
        selection,
        p.placeholderTable ?? '| Column | Value |\n| --- | --- |\n| Name | Tigercat |'
      )
    case 'horizontalRule':
      return insertBlock(selection, '---')
    default:
      return selection
  }
}

export function markdownHotkeyMatches(
  event: { ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; altKey: boolean; key: string },
  hotkey: string
): boolean {
  return matchesHotkey(event, parseHotkey(hotkey))
}

export function findMarkdownHotkeyMatch(
  toolbar: MarkdownToolbarItem[],
  event: { ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; altKey: boolean; key: string }
): MarkdownToolbarButton | null {
  for (const item of toolbar) {
    if (isMarkdownToolbarSeparator(item) || !item.hotkey) continue
    if (markdownHotkeyMatches(event, item.hotkey)) return item
  }
  return null
}
