/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi } from 'vitest'
import {
  crc32,
  buildStoredZip,
  exportDataToCsv,
  exportDataToMarkdown,
  exportDataToXlsx,
  downloadDataExport,
  runDataExport,
  resolveDataExportFilename,
  resolveDataExportColumns,
  formatDataExportCellValue,
  sanitizeDataExportRows
} from '@expcat/tigercat-core/utils/data-export'
import type { TableColumn } from '@expcat/tigercat-core'
import type { RunDataExportInput } from '../../packages/core/src/utils/data-export'
import { exportData } from '../../packages/core/src/utils/data-export-utils'

const columns: TableColumn[] = [
  { key: 'name', title: 'Name' },
  { key: 'age', title: 'Age' },
  { key: 'city', title: 'City' }
]

const data = [
  { name: 'Alice', age: 25, city: 'New York' },
  { name: 'Bob', age: 30, city: 'London' }
]

const decoder = new TextDecoder()

/** Parse a STORED-only zip produced by buildStoredZip into name -> content text */
function readZipEntries(bytes: Uint8Array): Map<string, string> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const entries = new Map<string, string>()
  let offset = 0

  while (view.getUint32(offset, true) === 0x04034b50) {
    const dataSize = view.getUint32(offset + 18, true)
    const nameLength = view.getUint16(offset + 26, true)
    const extraLength = view.getUint16(offset + 28, true)
    const name = decoder.decode(bytes.subarray(offset + 30, offset + 30 + nameLength))
    const start = offset + 30 + nameLength + extraLength
    entries.set(name, decoder.decode(bytes.subarray(start, start + dataSize)))
    offset = start + dataSize
  }

  return entries
}

describe('crc32', () => {
  it('matches the standard check vector', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926)
    expect(crc32(new Uint8Array(0))).toBe(0)
  })
})

describe('buildStoredZip', () => {
  it('writes a valid STORED archive: local header, entry CRC, end record, verbatim data', () => {
    const payload = new TextEncoder().encode('123456789')
    const zip = buildStoredZip([{ name: 'a.txt', data: payload }])
    const view = new DataView(zip.buffer)

    expect(view.getUint32(0, true)).toBe(0x04034b50) // local file header signature
    expect(view.getUint32(14, true)).toBe(0xcbf43926) // entry CRC recorded in header
    expect(view.getUint32(zip.length - 22, true)).toBe(0x06054b50) // end of central directory
    expect(view.getUint16(zip.length - 22 + 10, true)).toBe(1) // total entry count
    expect(readZipEntries(zip).get('a.txt')).toBe('123456789') // stored data is verbatim
  })
})

describe('exportDataToXlsx', () => {
  it('packs the minimal OOXML file set', () => {
    const entries = readZipEntries(exportDataToXlsx(columns, data))

    expect([...entries.keys()].sort()).toEqual([
      '[Content_Types].xml',
      '_rels/.rels',
      'xl/_rels/workbook.xml.rels',
      'xl/styles.xml',
      'xl/workbook.xml',
      'xl/worksheets/sheet1.xml'
    ])
  })

  it('writes headers and rows with inline strings and numeric cells', () => {
    const sheet = readZipEntries(exportDataToXlsx(columns, data)).get('xl/worksheets/sheet1.xml')!

    expect(sheet).toContain('<row r="1">')
    expect(sheet).toContain('<t xml:space="preserve">Name</t>')
    expect(sheet).toContain('<t xml:space="preserve">Alice</t>')
    expect(sheet).toContain('<c r="B2"><v>25</v></c>')
    expect(sheet).toContain('<row r="3">')
  })

  it('escapes XML special characters', () => {
    const sheet = readZipEntries(
      exportDataToXlsx(columns, [{ name: '<Alice> & "Bob"', age: 1, city: '' }])
    ).get('xl/worksheets/sheet1.xml')!

    expect(sheet).toContain('&lt;Alice&gt; &amp; &quot;Bob&quot;')
  })

  it('sanitizes sheet names and falls back to Sheet1', () => {
    const sanitized = readZipEntries(
      exportDataToXlsx(columns, data, { sheetName: 'My: [Sheet]/2026' })
    ).get('xl/workbook.xml')!
    expect(sanitized).toContain('name="My   Sheet  2026"')

    const fallback = readZipEntries(exportDataToXlsx(columns, data, { sheetName: '///' })).get(
      'xl/workbook.xml'
    )!
    expect(fallback).toContain('name="Sheet1"')
  })

  it('extracts cell values via dataKey and cellFormatter', () => {
    const sheet = readZipEntries(
      exportDataToXlsx([{ key: 'col-a', dataKey: 'name', title: 'Name' }], data, {
        cellFormatter: (value) => `${value}!`
      })
    ).get('xl/worksheets/sheet1.xml')!

    expect(sheet).toContain('<t xml:space="preserve">Alice!</t>')
  })
})

describe('exportDataToMarkdown', () => {
  it('renders a GFM table; empty data keeps header and separator only', () => {
    const lines = exportDataToMarkdown(columns, data).split('\n')

    expect(lines[0]).toBe('| Name | Age | City |')
    expect(lines[1]).toBe('| --- | --- | --- |')
    expect(lines[2]).toBe('| Alice | 25 | New York |')
    expect(lines[3]).toBe('| Bob | 30 | London |')

    expect(exportDataToMarkdown(columns, []).split('\n')).toHaveLength(2)
  })

  it('maps column alignment to separator syntax', () => {
    const aligned: TableColumn[] = [
      { key: 'a', title: 'A', align: 'center' },
      { key: 'b', title: 'B', align: 'right' },
      { key: 'c', title: 'C', align: 'left' }
    ]
    expect(exportDataToMarkdown(aligned, []).split('\n')[1]).toBe('| :---: | ---: | --- |')
  })

  it('escapes pipes, backslashes and newlines', () => {
    const markdown = exportDataToMarkdown(columns, [{ name: 'A|B', age: 1, city: 'line1\nline2' }])
    expect(markdown).toContain('A\\|B')
    expect(markdown).toContain('line1 line2')

    const withBackslash = exportDataToMarkdown(columns, [{ name: 'a\\b', age: 1, city: '' }])
    expect(withBackslash).toContain('a\\\\b')
  })
})

describe('exportData', () => {
  it('dispatches to the matching serializer', () => {
    expect(exportData(columns, data, 'xlsx')).toBeInstanceOf(Uint8Array)
    expect(typeof exportData(columns, data, 'markdown')).toBe('string')
    expect(typeof exportData(columns, data, 'csv')).toBe('string')
    expect(exportDataToCsv(columns, data).startsWith('\uFEFF')).toBe(true)
  })

  it('rejects an unknown format', () => {
    expect(() => exportData(columns, data, 'pdf' as never)).toThrow(/Unknown export format/)
  })
})

describe('export cell contract', () => {
  it('skips render-only columns and hidden keys', () => {
    const mixed: TableColumn[] = [
      { key: 'name', title: 'Name' },
      { key: 'actions', title: 'Ops', render: () => 'edit' },
      { key: 'secret', title: 'Secret' }
    ]
    const rows = [{ name: 'Ada', secret: 'x' }]
    const visible = resolveDataExportColumns(mixed, rows, ['secret'])
    expect(visible.map((column) => column.key)).toEqual(['name'])

    const sheet = readZipEntries(
      exportDataToXlsx(mixed, rows, { hiddenColumnKeys: ['secret'] })
    ).get('xl/worksheets/sheet1.xml')!
    expect(sheet).toContain('Ada')
    expect(sheet).not.toContain('Secret')
    expect(sheet).not.toContain('edit')
  })

  it('writes ISO dates, JSON objects, and prefixes formulas', () => {
    expect(formatDataExportCellValue(new Date('2026-01-02T00:00:00.000Z'))).toBe(
      '2026-01-02T00:00:00.000Z'
    )
    expect(formatDataExportCellValue({ a: 1 })).toBe('{"a":1}')

    const csv = exportDataToCsv([{ key: 'v', title: 'V' }], [{ v: '=SUM(A1)' }])
    expect(csv).toContain("'=SUM(A1)")

    const sheet = readZipEntries(exportDataToXlsx([{ key: 'v', title: 'V' }], [{ v: '=cmd' }])).get(
      'xl/worksheets/sheet1.xml'
    )!
    expect(sheet).toContain('&apos;=cmd')
  })
})

describe('sanitizeDataExportRows', () => {
  it('rejects duplicate effective field keys before formatting', () => {
    const formatter = vi.fn((value: unknown) => value)
    const rows = [{ v: 1 }]
    const shared: TableColumn[] = [
      { key: 'before', dataKey: 'v', title: 'Before' },
      { key: 'after', dataKey: 'v', title: 'After' }
    ]
    expect(() => sanitizeDataExportRows(shared, rows, formatter)).toThrow(
      'Duplicate export field "v" (columns "before" and "after")'
    )
    expect(formatter).not.toHaveBeenCalled()

    expect(() =>
      sanitizeDataExportRows(
        [
          { key: 'v', title: 'A' },
          { key: 'v', title: 'B' }
        ],
        rows
      )
    ).toThrow('Duplicate export field "v"')
    expect(() =>
      sanitizeDataExportRows(
        [
          { key: 'before', dataKey: 'v', title: 'A' },
          { key: 'v', title: 'B' }
        ],
        rows
      )
    ).toThrow('Duplicate export field "v"')

    const csv = exportDataToCsv(shared, rows, {
      cellFormatter: (value, column) => `${column.key}:${value}`
    })
    expect(csv).toContain('Before,After')
    expect(csv).toContain('before:1,after:1')
  })

  it('keeps distinct fields and removes hidden/render-only columns before the check', () => {
    const aliasColumns: TableColumn[] = [
      { key: 'before', dataKey: 'before', title: 'Before' },
      { key: 'after', dataKey: 'after', title: 'After' }
    ]
    const rows = [{ v: 1 }, { v: 2 }].map((row) => ({ ...row, before: row.v, after: row.v }))
    expect(
      sanitizeDataExportRows(aliasColumns, rows, (value, column) => `${column.key}:${value}`)
    ).toEqual([
      { before: 'before:1', after: 'after:1' },
      { before: 'before:2', after: 'after:2' }
    ])

    const mixed: TableColumn[] = [
      { key: 'before', dataKey: 'v', title: 'Before' },
      { key: 'after', dataKey: 'v', title: 'After' },
      { key: 'ghost', title: 'Ghost', render: () => 'x' }
    ]
    const visible = resolveDataExportColumns(mixed, [{ v: 7 }], ['after'])
    expect(
      sanitizeDataExportRows(visible, [{ v: 7 }], (value, column) => `${column.key}:${value}`)
    ).toEqual([{ v: 'before:7' }])
  })
})

describe('resolveDataExportFilename', () => {
  it('keeps an existing suffix and falls back when empty', () => {
    expect(resolveDataExportFilename('report.xlsx', 'xlsx')).toBe('report.xlsx')
    expect(resolveDataExportFilename('report', 'xlsx')).toBe('report.xlsx')
    expect(resolveDataExportFilename('', 'xlsx')).toBe('export.xlsx')
    expect(resolveDataExportFilename('a/b:c', 'csv')).toBe('a-b-c.csv')
  })
})

describe('downloadDataExport', () => {
  it.each([
    ['xlsx' as const, 'report.xlsx'],
    ['markdown' as const, 'report.md'],
    ['csv' as const, 'report.csv']
  ])('creates and clicks a link for %s downloads', async (format, expectedName) => {
    const clickSpy = vi.fn()
    const link = { href: '', download: '', style: { display: '' }, click: clickSpy }
    const createElementSpy = vi.spyOn(document, 'createElement').mockReturnValue(link as never)
    const appendSpy = vi.spyOn(document.body, 'appendChild').mockImplementation((n) => n)
    const removeSpy = vi.spyOn(document.body, 'removeChild').mockImplementation((n) => n)
    const revokeURL = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})

    downloadDataExport(
      format === 'xlsx' ? exportDataToXlsx(columns, data) : format === 'csv' ? 'a,b' : '| a |',
      format === 'xlsx' ? 'report.xlsx' : 'report',
      format
    )

    expect(createElementSpy).toHaveBeenCalledWith('a')
    expect(link.download).toBe(expectedName)
    expect(clickSpy).toHaveBeenCalled()
    expect(revokeURL).not.toHaveBeenCalled()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(revokeURL).toHaveBeenCalled()

    createElementSpy.mockRestore()
    appendSpy.mockRestore()
    removeSpy.mockRestore()
    revokeURL.mockRestore()
  })
})

describe('runDataExport parity with sync serializers', () => {
  async function captureDownload(input: RunDataExportInput<Record<string, unknown>>) {
    const blobs: Blob[] = []
    const clicked: string[] = []
    let rafs = 0
    const rafCallAtFirstCell: number[] = []
    const inputWithSpy: RunDataExportInput<Record<string, unknown>> = {
      ...input,
      cellFormatter: (value, column, record) => {
        rafCallAtFirstCell.push(rafs)
        return input.cellFormatter ? input.cellFormatter(value, column, record) : value
      }
    }
    const createUrl = vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
      blobs.push(blob as Blob)
      return `blob:mock-${blobs.length}`
    })
    const revokeUrl = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement
    ) {
      clicked.push(this.download)
    })
    const raf = vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((cb) => {
      rafs += 1
      return setTimeout(() => cb(0), 0) as unknown as number
    })
    try {
      const format = await runDataExport(inputWithSpy)
      const bytes = blobs.length ? new Uint8Array(await blobs[0]!.arrayBuffer()) : null
      return { format, bytes, clicked, rafs, firstCellAfterRafs: rafCallAtFirstCell[0] }
    } finally {
      createUrl.mockRestore()
      revokeUrl.mockRestore()
      click.mockRestore()
      raf.mockRestore()
    }
  }

  function toExportBytes(content: Uint8Array | string): Uint8Array {
    return typeof content === 'string' ? new TextEncoder().encode(content) : content
  }

  it('writes identical bytes to sync serializers for sparse rows across chunk boundaries', async () => {
    const rows = new Array<Record<string, unknown>>(405)
    for (let index = 0; index < rows.length; index++) {
      if (index !== 199 && index !== 200 && index !== 201 && index !== 0 && index !== 404) {
        rows[index] = { name: `Row ${index}`, age: index, city: `C${index}` }
      }
    }

    for (const format of ['csv', 'markdown', 'xlsx'] as const) {
      const syncBytes = toExportBytes(
        format === 'xlsx'
          ? exportDataToXlsx(columns, rows)
          : format === 'csv'
            ? exportDataToCsv(columns, rows)
            : exportDataToMarkdown(columns, rows)
      )
      const result = await captureDownload({
        columns,
        dataSource: rows,
        format,
        fileName: 'sparse'
      })
      expect(result.bytes?.length).toBe(syncBytes.length)
      if (result.bytes && result.bytes.length === syncBytes.length) {
        let diff = 0
        for (let index = 0; index < syncBytes.length; index++) {
          if (result.bytes[index] !== syncBytes[index]) diff++
        }
        expect(diff).toBe(0)
      }
      expect(result.clicked).toEqual([`sparse.${format === 'markdown' ? 'md' : format}`])
      expect(result.rafs).toBe(3)
    }
  })

  it('keeps first-frame yield and 200-row chunk yields at frame boundaries', async () => {
    for (const count of [0, 200, 201, 400, 401]) {
      const items = Array.from({ length: count }, (_, index) => ({
        ...data[index % 2],
        age: index
      }))
      const expectedRafs = count <= 200 ? 1 : count <= 400 ? 2 : 3
      for (const format of ['csv', 'markdown', 'xlsx'] as const) {
        const syncBytes = toExportBytes(
          format === 'xlsx'
            ? exportDataToXlsx(columns, items)
            : format === 'csv'
              ? exportDataToCsv(columns, items)
              : exportDataToMarkdown(columns, items)
        )
        const result = await captureDownload({ columns, dataSource: items, format })
        expect(result.bytes?.length).toBe(syncBytes.length)
        if (result.bytes && result.bytes.length === syncBytes.length) {
          let diff = 0
          for (let index = 0; index < syncBytes.length; index++) {
            if (result.bytes[index] !== syncBytes[index]) diff++
          }
          expect(diff).toBe(0)
        }
        expect(result.rafs).toBe(expectedRafs)
        if (count > 0) expect(result.firstCellAfterRafs).toBe(1)
      }
    }
  })
})
