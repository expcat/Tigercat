/**
 * @vitest-environment node
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { afterAll, describe, expect, it } from 'vitest'
import { resolveTigerLocale } from '@expcat/tigercat-core'
import { arSA } from '../../packages/core/src/utils/i18n/locales/ar-SA'
import { deDE } from '../../packages/core/src/utils/i18n/locales/de-DE'
import { enUS } from '../../packages/core/src/utils/i18n/locales/en-US'
import { esES } from '../../packages/core/src/utils/i18n/locales/es-ES'
import { frFR } from '../../packages/core/src/utils/i18n/locales/fr-FR'
import { idID } from '../../packages/core/src/utils/i18n/locales/id-ID'
import { jaJP } from '../../packages/core/src/utils/i18n/locales/ja-JP'
import { koKR } from '../../packages/core/src/utils/i18n/locales/ko-KR'
import { ptBR } from '../../packages/core/src/utils/i18n/locales/pt-BR'
import { thTH } from '../../packages/core/src/utils/i18n/locales/th-TH'
import { viVN } from '../../packages/core/src/utils/i18n/locales/vi-VN'
import { zhCN } from '../../packages/core/src/utils/i18n/locales/zh-CN'
import { zhTW } from '../../packages/core/src/utils/i18n/locales/zh-TW'

const rootDir = fileURLToPath(new URL('../..', import.meta.url))
const consumerParent = pathToFileURL(join(rootDir, 'packages/vue/package.json')).href

const subpaths = [
  { id: 'ar-SA', name: 'arSA', locale: arSA, defaultRemoved: true },
  { id: 'de-DE', name: 'deDE', locale: deDE, defaultRemoved: true },
  { id: 'en-US', name: 'enUS', locale: enUS, defaultRemoved: false },
  { id: 'es-ES', name: 'esES', locale: esES, defaultRemoved: true },
  { id: 'fr-FR', name: 'frFR', locale: frFR, defaultRemoved: true },
  { id: 'id-ID', name: 'idID', locale: idID, defaultRemoved: true },
  { id: 'ja-JP', name: 'jaJP', locale: jaJP, defaultRemoved: true },
  { id: 'ko-KR', name: 'koKR', locale: koKR, defaultRemoved: true },
  { id: 'pt-BR', name: 'ptBR', locale: ptBR, defaultRemoved: true },
  { id: 'th-TH', name: 'thTH', locale: thTH, defaultRemoved: true },
  { id: 'vi-VN', name: 'viVN', locale: viVN, defaultRemoved: true },
  { id: 'zh-CN', name: 'zhCN', locale: zhCN, defaultRemoved: false },
  { id: 'zh-TW', name: 'zhTW', locale: zhTW, defaultRemoved: true }
] as const

function loadBuiltLocaleNamespace(id: string): Promise<Record<string, unknown>> {
  const url = import.meta.resolve(`@expcat/tigercat-core/locales/${id}`, consumerParent)
  expect(url).toBe(pathToFileURL(join(rootDir, `packages/core/dist/locales/${id}.js`)).href)
  return import(url) as Promise<Record<string, unknown>>
}

const tempDirs: string[] = []
afterAll(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

function makeConsumerDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'tigercat-locale-consumer-'))
  tempDirs.push(dir)
  const scopeDir = join(dir, 'node_modules', '@expcat')
  mkdirSync(scopeDir, { recursive: true })
  symlinkSync(join(rootDir, 'packages/core'), join(scopeDir, 'tigercat-core'), 'dir')
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ type: 'module' }))
  return dir
}

describe('locale subpath ESM exports (D002)', () => {
  it.each(subpaths)(
    '$id publishes its declared ESM keys without an unexpected default',
    async (entry) => {
      const ns = await loadBuiltLocaleNamespace(entry.id)
      expect(Object.keys(ns).sort()).toEqual([entry.name])
      expect('default' in ns).toBe(false)
      expect(ns[entry.name]).toStrictEqual(entry.locale)

      const resolved = await resolveTigerLocale(() => loadBuiltLocaleNamespace(entry.id))
      expect(resolved).toBe(ns[entry.name])

      const dts = readFileSync(join(rootDir, `packages/core/dist/locales/${entry.id}.d.ts`), 'utf8')
      expect(dts).not.toMatch(/\bexport\s+default\b/)
      expect(dts).not.toMatch(/\bas\s+default\b/)
      expect(dts).toContain(entry.name)
    }
  )

  it('resolves all 13 package subpaths through real Node ESM import and static bindings', () => {
    const dir = makeConsumerDir()
    const script = `
      import { arSA } from '@expcat/tigercat-core/locales/ar-SA'
      import { arSA as localeAlias } from '@expcat/tigercat-core/locales/ar-SA'
      const ids = ${JSON.stringify(subpaths.map((entry) => entry.id))}
      const out = {}
      for (const id of ids) {
        const ns = await import('@expcat/tigercat-core/locales/' + id)
        out[id] = { keys: Object.keys(ns).sort(), hasDefault: 'default' in ns, ns }
      }
      console.log(JSON.stringify({
        arSame: arSA === out['ar-SA'].ns.arSA,
        aliasSame: localeAlias === arSA,
        keys: Object.fromEntries(ids.map((id) => [id, out[id].keys])),
        hasDefault: Object.fromEntries(ids.map((id) => [id, out[id].hasDefault]))
      }))
    `
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
      cwd: dir,
      encoding: 'utf8'
    })
    expect(result.status, result.stderr).toBe(0)
    const parsed = JSON.parse(result.stdout.trim()) as {
      arSame: boolean
      aliasSame: boolean
      keys: Record<string, string[]>
      hasDefault: Record<string, boolean>
    }
    expect(parsed.arSame).toBe(true)
    expect(parsed.aliasSame).toBe(true)
    for (const entry of subpaths) {
      expect(parsed.keys[entry.id]).toEqual([entry.name])
      expect(parsed.hasDefault[entry.id]).toBe(false)
    }
  })

  it('rejects default imports for the 11 packs in tsc and accepts named and aliased imports', () => {
    const dir = makeConsumerDir()
    const namedLines = subpaths
      .map((entry) => `import { ${entry.name} } from '@expcat/tigercat-core/locales/${entry.id}'`)
      .join('\n')
    const namedValues = subpaths.map((entry) => entry.name).join(', ')
    writeFileSync(
      join(dir, 'named.ts'),
      `${namedLines}\nimport { arSA as locale } from '@expcat/tigercat-core/locales/ar-SA'\n` +
        `import type { TigerLocale } from '@expcat/tigercat-core'\n` +
        `const packs: TigerLocale[] = [${namedValues}, locale]\n` +
        `const lazy: () => Promise<unknown> = () => import('@expcat/tigercat-core/locales/ar-SA')\n` +
        `export { packs, lazy }\n`
    )
    const defaultImports = subpaths
      .filter((entry) => entry.defaultRemoved)
      .map(
        (entry, index) =>
          `import def${index} from '@expcat/tigercat-core/locales/${entry.id}'\nexport const v${index} = def${index}`
      )
      .join('\n')
    writeFileSync(join(dir, 'default-import.ts'), defaultImports + '\n')
    writeFileSync(
      join(dir, 'tsconfig.json'),
      JSON.stringify({
        compilerOptions: {
          target: 'ES2022',
          module: 'NodeNext',
          moduleResolution: 'NodeNext',
          strict: true,
          skipLibCheck: true,
          noEmit: true
        },
        files: ['named.ts', 'default-import.ts']
      })
    )
    const tscBin = join(rootDir, 'node_modules/typescript/bin/tsc')
    const result = spawnSync(process.execPath, [tscBin, '-p', join(dir, 'tsconfig.json')], {
      cwd: dir,
      encoding: 'utf8'
    })
    const output = result.stdout + result.stderr
    expect(result.status).not.toBe(0)
    const defaultErrors = output.split('\n').filter((line) => line.includes('default-import.ts'))
    expect(defaultErrors).toHaveLength(11)
    for (const line of defaultErrors) expect(line).toContain('TS1192')
    expect(output).not.toContain('named.ts(')
  })
})
