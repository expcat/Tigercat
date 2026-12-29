/**
 * @vitest-environment node
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

import { assertCoreLocaleUtf8 } from '../../scripts/lib/check-locale-charset.mjs'

const localeIds = [
  'ar-SA',
  'de-DE',
  'en-US',
  'es-ES',
  'fr-FR',
  'id-ID',
  'ja-JP',
  'ko-KR',
  'pt-BR',
  'th-TH',
  'vi-VN',
  'zh-CN',
  'zh-TW'
]

const tempDirs: string[] = []

function createLocalesDir(): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'tigercat-locale-charset-'))
  tempDirs.push(dir)
  for (const id of localeIds) {
    writeFileSync(path.join(dir, `${id}.js`), "export default { text: '中文 日本語 العربية' }\n")
  }
  return dir
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()
    if (dir) rmSync(dir, { recursive: true, force: true })
  }
})

describe('assertCoreLocaleUtf8', () => {
  it('accepts UTF-8 locale text containing only ASCII hex escapes', () => {
    const dir = createLocalesDir()
    writeFileSync(
      path.join(dir, 'zh-CN.js'),
      "export default { text: '今天', space: '\\\\x20', letter: '\\\\u0041' }\n"
    )
    expect(() => assertCoreLocaleUtf8(dir)).not.toThrow()
  })

  it('rejects \\uXXXX escapes for non-ASCII characters and reports the first sequence', () => {
    const dir = createLocalesDir()
    writeFileSync(path.join(dir, 'zh-CN.js'), "export default { a: '\\\\u4fdd', b: '\\\\u65e5' }")
    expect(() => assertCoreLocaleUtf8(dir)).toThrowError(/zh-CN\.js.*\\u4fdd/)
  })

  it('rejects \\xNN escapes of non-ASCII bytes including uppercase hex', () => {
    const dir = createLocalesDir()
    writeFileSync(path.join(dir, 'ja-JP.js'), "export default { text: '\\\\xE4' }")
    expect(() => assertCoreLocaleUtf8(dir)).toThrowError(/ja-JP\.js.*\\xE4/)
  })

  it('rejects \\u{...} code point escapes for non-ASCII characters', () => {
    const dir = createLocalesDir()
    writeFileSync(path.join(dir, 'ar-SA.js'), "export default { text: '\\\\u{4FDD}' }")
    expect(() => assertCoreLocaleUtf8(dir)).toThrowError(/ar-SA\.js.*\\u\{4FDD\}/)
  })

  it('rejects a missing expected locale entry file', () => {
    const dir = createLocalesDir()
    rmSync(path.join(dir, 'ko-KR.js'))
    expect(() => assertCoreLocaleUtf8(dir)).toThrowError(/ko-KR\.js/)
  })
})
