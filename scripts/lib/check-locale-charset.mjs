import { existsSync } from 'node:fs'
import path from 'node:path'

import { readText } from '../utils/files.mjs'

const EXPECTED_LOCALE_IDS = [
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

const HEX_ESCAPE_PATTERN = /\\(?:x([0-9a-fA-F]{2})|u([0-9a-fA-F]{4})|u\{([0-9a-fA-F]+)\})/g

export function assertCoreLocaleUtf8(localesDir) {
  for (const localeId of EXPECTED_LOCALE_IDS) {
    const fileName = `${localeId}.js`
    const filePath = path.join(localesDir, fileName)
    if (!existsSync(filePath)) {
      throw new Error(
        `Core locale charset check failed: missing expected locale file ${fileName} in ${localesDir}`
      )
    }

    // Read the unpacked text verbatim. Decoding escapes first would hide an
    // ASCII-escaped build (tsup default charset) and defeat this gate.
    const text = readText(filePath)
    for (const match of text.matchAll(HEX_ESCAPE_PATTERN)) {
      const hex = match[1] ?? match[2] ?? match[3]
      if (Number.parseInt(hex, 16) >= 0x80) {
        throw new Error(
          `Core locale charset regression: ${fileName} contains non-ASCII escape ${match[0]} (expected UTF-8 raw characters; check packages/core/tsup.config.ts charset: 'utf8')`
        )
      }
    }
  }
}
