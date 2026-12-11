#!/usr/bin/env node

/**
 * generate-api-baseline.mjs — 公共 API 基线快照生成器
 *
 * 产出 api-reports/public-api-baseline.json：一份确定性的公共 API 快照，配合
 * `--check` 护栏（与 docs:api 漂移闸同范式）捕捉未同步的公共 API 变更——
 * 删除导出 / 删 prop / 改名 / 改 extends 都会让快照产生 diff，必须有意（regenerate
 * 并记入 docs/MIGRATION.md）。与 validate-api.mjs（当下双端一致性）层次互补：本快照
 * 防的是「与上一提交版相比」的回归。
 *
 * 快照内容（均排序、确定性输出）：
 *  - propsInterfaces：core/src/types/*.ts 中每个 `*Props` 接口的 own props 与 extends 基类
 *  - core.exports：core index.ts 以 `export *` 暴露的子模块中所有导出声明 / 重导出名
 *  - vue / react：各 index 文件的命名导出（exports）与公开组件列表（components）
 *                  以及由根入口重导出来源派生的运行时子路径（runtimeSubpaths）
 *
 * 不含版本号（版本对齐由 check-release-readiness.mjs 守护），使快照仅在 API 形状
 * 真正变化时才 diff。
 *
 * 用法：
 *   node scripts/generate-api-baseline.mjs           # 写入快照
 *   pnpm api:baseline                                # 同上
 */

import { readFileSync, writeFileSync, existsSync, statSync, mkdirSync } from 'fs'
import { dirname, join, relative, resolve } from 'path'
import { fileURLToPath } from 'url'
import prettier from 'prettier'
import ts from 'typescript'
import {
  buildFrameworkPackageSubpathFacts,
  collectFrameworkRuntimeSubpaths,
  loadPublicComponentExports
} from './lib/public-components.mjs'
import { collectFiles } from './utils/files.mjs'

const __dirname = fileURLToPath(new URL('.', import.meta.url))
const ROOT = join(__dirname, '..')
const CORE_SRC = join(ROOT, 'packages', 'core', 'src')
const TYPES_DIR = join(CORE_SRC, 'types')
const OUT_DIR = join(ROOT, 'api-reports')
const OUT_FILE = join(OUT_DIR, 'public-api-baseline.json')

const uniqSorted = (arr) => [...new Set(arr)].sort((a, b) => a.localeCompare(b))

function resolveTsSpecifier(fromFile, specifier) {
  if (!specifier.startsWith('.')) return null
  const base = resolve(dirname(fromFile), specifier)
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, join(base, 'index.ts')]) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate
  }
  return null
}

function relativeSpecifiers(content) {
  const specs = []
  const star = /export\s+\*\s+from\s+['"](\.[^'"]+)['"]/g
  let match
  while ((match = star.exec(content)) !== null) specs.push(match[1])
  return specs
}

function walkExportNames(entryFile) {
  const seen = new Set()
  const names = []

  function visit(file) {
    if (!file || seen.has(file)) return
    seen.add(file)
    const content = readFileSync(file, 'utf8')
    names.push(...extractExportNames(content))
    for (const specifier of relativeSpecifiers(content)) {
      visit(resolveTsSpecifier(file, specifier))
    }
  }

  visit(entryFile)
  return uniqSorted(names)
}

// Names exported from a source file: declaration exports + `export { ... }` specifiers
// (including `export type { ... }` and re-exports). Captures the externally visible name
// (alias when `X as Y`). `export *` wildcards are skipped (their targets are walked directly).
function extractExportNames(content) {
  const names = []

  const declRe =
    /^\s*export\s+(?:declare\s+)?(?:abstract\s+)?(?:const|let|var|function|async\s+function|class|interface|type|enum)\s+([A-Za-z_$][\w$]*)/gm
  let m
  while ((m = declRe.exec(content)) !== null) names.push(m[1])

  const blockRe = /export\s+(?:type\s+)?\{([^}]*)\}/g
  while ((m = blockRe.exec(content)) !== null) {
    for (let spec of m[1].split(',')) {
      spec = spec.trim().replace(/^type\s+/, '')
      if (!spec || spec === 'default') continue
      const parts = spec.split(/\s+as\s+/)
      const name = (parts[1] || parts[0]).trim()
      if (/^[A-Za-z_$][\w$]*$/.test(name)) names.push(name)
    }
  }

  return names
}

// Read a balanced `{ ... }` block; openIdx points at the opening brace.
function readBalanced(content, openIdx) {
  let depth = 0
  for (let i = openIdx; i < content.length; i++) {
    const ch = content[i]
    if (ch === '{') depth++
    else if (ch === '}') {
      depth--
      if (depth === 0) return { body: content.slice(openIdx + 1, i), end: i + 1 }
    }
  }
  return { body: content.slice(openIdx + 1), end: content.length }
}

// Collapse nested object-type bodies so only top-level interface members remain.
function stripNested(body) {
  let prev
  do {
    prev = body
    body = body.replace(/\{[^{}]*\}/g, '{}')
  } while (body !== prev)
  return body
}

function extractMembers(body) {
  const stripped = stripNested(body)
  const names = []
  // Member starts after line/statement boundary: `name?:` or `name(` (methods).
  const re = /(?:^|[;\n,])\s*(?:readonly\s+)?([A-Za-z_$][\w$]*)\s*\??\s*[:(]/g
  let m
  while ((m = re.exec(stripped)) !== null) names.push(m[1])
  return uniqSorted(names)
}

function parseHeritage(text) {
  const source = ts.createSourceFile(
    'heritage.ts',
    `interface Baseline${text} {}`,
    ts.ScriptTarget.Latest,
    true
  )
  const declaration = source.statements[0]
  return uniqSorted(
    (declaration.heritageClauses || []).flatMap((clause) =>
      clause.types.map((type) => type.expression.getText(source))
    )
  )
}

function extractPropsInterfaces(content) {
  const result = {}
  const re = /export\s+interface\s+([A-Za-z_$][\w$]*Props)([^{]*)\{/g
  let m
  while ((m = re.exec(content)) !== null) {
    const name = m[1]
    const heritage = m[2]
    const openIdx = re.lastIndex - 1
    const { body, end } = readBalanced(content, openIdx)
    result[name] = { extends: parseHeritage(heritage), props: extractMembers(body) }
    re.lastIndex = end
  }
  return result
}

function sortKeys(value) {
  if (Array.isArray(value)) return value
  if (value && typeof value === 'object') {
    const out = {}
    for (const key of Object.keys(value).sort((a, b) => a.localeCompare(b))) {
      out[key] = sortKeys(value[key])
    }
    return out
  }
  return value
}

// --- Build snapshot ---

const propsInterfaces = {}
for (const file of collectFiles(TYPES_DIR, ['.ts'])) {
  Object.assign(propsInterfaces, extractPropsInterfaces(readFileSync(file, 'utf-8')))
}

const coreExportNames = walkExportNames(join(CORE_SRC, 'index.ts'))
const coreSubpaths = {}
const { buildCorePackageEntries } = await import('./lib/public-components.mjs')
for (const entry of buildCorePackageEntries()) {
  if (!entry.source || entry.subpath === '.') continue
  coreSubpaths[entry.subpath] = walkExportNames(join(ROOT, 'packages/core', entry.source))
}

const vueIndex = readFileSync(join(ROOT, 'packages', 'vue', 'src', 'index.ts'), 'utf-8')
const reactIndex = readFileSync(join(ROOT, 'packages', 'react', 'src', 'index.tsx'), 'utf-8')
const publicComponentExports = loadPublicComponentExports(ROOT)

// Hook and imperative subpaths that `exports` derives from where each root barrel
// re-exports a name. The component list does not see them, so record them here to
// make a dropped or retargeted entry an explicit snapshot diff.
function buildRuntimeSubpathFacts(indexContent, framework) {
  return Object.entries(collectFrameworkRuntimeSubpaths(indexContent, framework))
    .map(([subpath, target]) => ({
      subpath,
      target: target.import.replace(/^\.\/dist\//, '').replace(/\.mjs$/, '')
    }))
    .sort((a, b) => a.subpath.localeCompare(b.subpath))
}

const snapshot = sortKeys({
  _comment:
    'Generated by scripts/generate-api-baseline.mjs — do not edit by hand. Run `pnpm api:baseline` to regenerate. A diff means the public API changed and must be intentional (record breaking changes in docs/MIGRATION.md).',
  propsInterfaces,
  core: { exports: coreExportNames, subpaths: coreSubpaths },
  vue: {
    components: publicComponentExports.vue,
    componentSubpaths: buildFrameworkPackageSubpathFacts(publicComponentExports.vue),
    exports: uniqSorted(extractExportNames(vueIndex)),
    runtimeSubpaths: buildRuntimeSubpathFacts(vueIndex, 'vue')
  },
  react: {
    components: publicComponentExports.react,
    componentSubpaths: buildFrameworkPackageSubpathFacts(publicComponentExports.react),
    exports: uniqSorted(extractExportNames(reactIndex)),
    runtimeSubpaths: buildRuntimeSubpathFacts(reactIndex, 'react')
  }
})

const prettierConfig = (await prettier.resolveConfig(OUT_FILE)) ?? {}
const formattedSnapshot = await prettier.format(JSON.stringify(snapshot, null, 2), {
  ...prettierConfig,
  parser: 'json'
})

const checkOnly = process.argv.includes('--check')
if (checkOnly) {
  if (!existsSync(OUT_FILE) || readFileSync(OUT_FILE, 'utf8') !== formattedSnapshot) {
    console.error('Public API baseline is out of date. Run pnpm api:baseline.')
    process.exit(1)
  }
} else {
  mkdirSync(OUT_DIR, { recursive: true })
  writeFileSync(OUT_FILE, formattedSnapshot)
}

console.log(
  `Public API baseline ${checkOnly ? 'checked' : 'written'}: ${relative(ROOT, OUT_FILE)} — ` +
    `${Object.keys(propsInterfaces).length} props interfaces, ` +
    `${snapshot.core.exports.length} core exports, ` +
    `${snapshot.vue.components.length} vue / ${snapshot.react.components.length} react components, ` +
    `${snapshot.vue.runtimeSubpaths.length} vue / ${snapshot.react.runtimeSubpaths.length} react runtime subpaths.`
)
