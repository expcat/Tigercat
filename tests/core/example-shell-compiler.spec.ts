/**
 * @vitest-environment node
 */

import { build } from 'esbuild'
import { init as lexerReady, parse as parseModule } from 'es-module-lexer'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  compileDemoBundle,
  demoFileSpecifier,
  transformModule
} from '../../examples/example/shared/playground/compiler-utils'
import type {
  DemoCompileRequest,
  DemoCompileResponse,
  DemoSourceBundle
} from '../../examples/example/shared/playground/types'
import {
  compileExampleBundle,
  compileExampleFile
} from '../../scripts/validate-example-compile.mjs'

interface WorkerScope {
  onmessage: ((event: MessageEvent<DemoCompileRequest>) => Promise<void>) | null
  postMessage: (message: DemoCompileResponse) => void
  posted: DemoCompileResponse[]
}

const workerScope: WorkerScope = {
  onmessage: null,
  postMessage(message) {
    this.posted.push(message)
  },
  posted: []
}

async function runVueCompilerWorker(bundle: DemoSourceBundle): Promise<DemoCompileResponse> {
  workerScope.posted = []
  vi.stubGlobal('self', workerScope)
  try {
    await import('../../examples/example/vue3/src/playground/compiler.worker')
    await workerScope.onmessage?.({
      data: { type: 'compile', requestId: 1, bundle }
    } as MessageEvent<DemoCompileRequest>)
  } finally {
    vi.unstubAllGlobals()
  }
  if (!workerScope.posted[0]) throw new Error('Vue compiler worker did not respond')
  return workerScope.posted[0]
}

afterEach(() => {
  vi.unstubAllGlobals()
})

async function loadFromCompiledModules(
  modules: Record<string, string>,
  entry: string,
  exportName: string
): Promise<unknown> {
  const output = await build({
    stdin: {
      contents: `export { ${exportName} } from ${JSON.stringify(entry)}`,
      resolveDir: process.cwd(),
      loader: 'js'
    },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    plugins: [
      {
        name: 'demo-modules',
        setup(builder) {
          builder.onResolve({ filter: /^@demo-file\// }, (args) => ({
            path: args.path,
            namespace: 'demo'
          }))
          builder.onLoad({ filter: /.*/, namespace: 'demo' }, (args) => ({
            contents: modules[args.path],
            loader: 'js',
            resolveDir: process.cwd()
          }))
        }
      }
    ]
  })
  const url =
    'data:text/javascript;base64,' + Buffer.from(output.outputFiles[0].text).toString('base64')
  const mod = (await import(/* @vite-ignore */ url)) as Record<string, unknown>
  return mod[exportName]
}

describe('example playground compiler', () => {
  it('compiles sibling files and rewrites relative imports', async () => {
    const result = await compileDemoBundle({
      bundle: {
        entry: '/App.tsx',
        sourceHash: 'test',
        files: {
          '/App.tsx': [
            "import { label } from './data'",
            "export const loadStatic = () => import('./helper.js')",
            'export const loadTemplate = () => import(' +
              String.fromCharCode(96) +
              './helper.js' +
              String.fromCharCode(96) +
              ')',
            'export default function App() { return label }'
          ].join('\n'),
          '/data.ts': "export const label = 'ok'",
          '/helper.js':
            "export function format(value) { return 'js:' + (value?.toUpperCase() ?? '') }"
        }
      },
      compileFile(filename, source) {
        return {
          code: transformModule(source, { filename, jsx: filename.endsWith('.tsx') }),
          css: ''
        }
      }
    })

    expect(result.modules[demoFileSpecifier('/data.ts')]).toContain("export const label = 'ok'")
    expect(result.js).toContain(demoFileSpecifier('/data.ts'))
    expect(result.js).not.toContain('./data')
    expect(result.modules[demoFileSpecifier('/helper.js')]).toContain('js:')
    for (const code of Object.values(result.modules)) {
      expect(() => transformModule(code, { filename: '/check.js', jsx: false })).not.toThrow()
    }
    expect(result.js).toContain('import("' + demoFileSpecifier('/helper.js') + '")')
    expect(result.js).not.toMatch(/import\(\s*@demo-file/)

    const loadStatic = (await loadFromCompiledModules(
      result.modules,
      demoFileSpecifier('/App.tsx'),
      'loadStatic'
    )) as () => Promise<{ format: (value: string) => string }>
    expect((await loadStatic()).format('a')).toBe('js:A')

    const loadTemplate = (await loadFromCompiledModules(
      result.modules,
      demoFileSpecifier('/App.tsx'),
      'loadTemplate'
    )) as () => Promise<{ format: (value: string) => string }>
    expect((await loadTemplate()).format('b')).toBe('js:B')
  })

  it('rejects relative imports that are not in the bundle', async () => {
    const compileFile = (filename: string, source: string) => ({
      code: transformModule(source, { filename, jsx: true }),
      css: ''
    })
    for (const statement of [
      "import { label } from './missing'\nexport default function App() { return label }",
      "export const load = () => import('./missing')\nexport default function App() { return 'x' }"
    ]) {
      await expect(
        compileDemoBundle({
          bundle: { entry: '/App.tsx', sourceHash: 'test', files: { '/App.tsx': statement } },
          compileFile
        })
      ).rejects.toThrow('找不到示例文件：./missing')
    }
  })

  it('produces identical output and syntax between the Vue worker and offline compile check', async () => {
    const bundle: DemoSourceBundle = {
      entry: '/App.vue',
      sourceHash: 'parity',
      files: {
        '/App.vue': [
          '<script lang="ts">',
          'import { helper } from "./helper.js"',
          'interface Item { label: string }',
          'const items: Item[] = [{ label: "a" }]',
          'export const load = async () => {',
          '  const mod = await import("./lazy")',
          '  return mod.format(helper + ":" + items[0].label)',
          '}',
          'export default { name: "App" }',
          '</script>',
          '<template><button class="box">{{ load ? "ok" : "" }}</button></template>',
          '<style scoped>.box { color: red; }</style>'
        ].join('\n'),
        '/helper.js': 'export const helper = "eager"',
        '/lazy.ts': 'export function format(value: string): string { return value.toUpperCase() }',
        '/data.json': '{"count": 1}',
        '/extra.css': '.extra { margin: 0; }'
      }
    }

    const workerResult = await runVueCompilerWorker(bundle)
    expect(workerResult.type).toBe('compiled')
    if (workerResult.type !== 'compiled') return

    const offlineResult = await compileExampleBundle('Vue', bundle)
    expect(offlineResult).toEqual({
      js: workerResult.js,
      css: workerResult.css,
      imports: workerResult.imports,
      modules: workerResult.modules
    })
    expect(offlineResult.css).toContain('.box[data-v-')
    expect(offlineResult.css).toContain('.extra')
    expect(Object.values(offlineResult.modules).join('\n')).not.toMatch(
      /interface\s+Item|:\s*(?:Item|string)\b/
    )

    const load = (await loadFromCompiledModules(
      offlineResult.modules,
      demoFileSpecifier('/App.vue'),
      'load'
    )) as () => Promise<string>
    expect(await load()).toBe('EAGER:A')

    await lexerReady
    const defaultExportCases: Array<{
      label: string
      source: string
      pick: (component: Record<string, unknown>) => unknown
      expected: unknown
    }> = [
      {
        label: 'block comment with line-start export default',
        source: [
          '<script setup>',
          '/*',
          'export default old',
          '*/',
          'const a = 1',
          '</script>',
          '<template><div>{{ a }}</div></template>'
        ].join('\n'),
        pick: (component) => typeof component.setup,
        expected: 'function'
      },
      {
        label: 'template literal with line-start export default',
        source: [
          '<script setup>',
          'const doc = `',
          'export default foo',
          '`',
          '</script>',
          '<template><div>{{ doc }}</div></template>'
        ].join('\n'),
        pick: (component) => typeof component.setup,
        expected: 'function'
      },
      {
        label: 'plain script default export',
        source: '<script>export default { name: "X" }</script><template><div>a</div></template>',
        pick: (component) => component.name,
        expected: 'X'
      },
      {
        label: 'template-only SFC with scoped style',
        source:
          '<template><div class="only">t</div></template><style scoped>.only{color:red}</style>',
        pick: (component) => typeof component.render,
        expected: 'function'
      },
      {
        label: 'template-only SFC without scoped style',
        source: '<template><div>t</div></template>',
        pick: (component) => typeof component.render,
        expected: 'function'
      }
    ]

    for (const { label, source, pick, expected } of defaultExportCases) {
      const caseBundle: DemoSourceBundle = {
        entry: '/App.vue',
        sourceHash: 'default-export',
        files: { '/App.vue': source }
      }
      const caseWorker = await runVueCompilerWorker(caseBundle)
      expect(caseWorker.type).toBe('compiled')
      if (caseWorker.type !== 'compiled') continue

      const caseOffline = await compileExampleBundle('Vue', caseBundle)
      expect({
        js: caseOffline.js,
        css: caseOffline.css,
        imports: caseOffline.imports,
        modules: caseOffline.modules
      }).toEqual({
        js: caseWorker.js,
        css: caseWorker.css,
        imports: caseWorker.imports,
        modules: caseWorker.modules
      })

      const appModule = caseOffline.modules[demoFileSpecifier('/App.vue')]
      const [, exportRecords] = parseModule(appModule)
      const defaultExports = exportRecords.filter((record) => record.n === 'default')
      expect.soft(defaultExports, label).toHaveLength(1)
      if (defaultExports.length !== 1) continue

      const component = (await loadFromCompiledModules(
        caseOffline.modules,
        demoFileSpecifier('/App.vue'),
        'default'
      )) as Record<string, unknown>
      expect(pick(component)).toBe(expected)
    }
  })

  it('accepts or rejects module failures identically between worker and offline check', async () => {
    const runPair = async (files: Record<string, string>) => {
      const bundle: DemoSourceBundle = { entry: '/App.vue', files, sourceHash: 'reject' }
      const workerResult = await runVueCompilerWorker(bundle)
      let offlineError = ''
      let offlineResult: Awaited<ReturnType<typeof compileExampleBundle>> | null = null
      try {
        offlineResult = await compileExampleBundle('Vue', bundle)
      } catch (error) {
        offlineError = error instanceof Error ? error.message : String(error)
      }
      return { workerResult, offlineError, offlineResult }
    }

    for (const source of [
      '<script setup lang="ts">\nconst broken: = 1\n</script><template><div/></template>',
      '<script setup lang="ts">\nconst load = () => import("./missing")\n</script><template><div @click="load">x</div></template>',
      '<script setup>\nconst load = () => import("lodash")\n</script><template><div @click="load">x</div></template>'
    ]) {
      const { workerResult, offlineError, offlineResult } = await runPair({ '/App.vue': source })
      expect(workerResult.type).toBe('compile-error')
      expect(offlineResult).toBeNull()
      if (workerResult.type === 'compile-error') {
        expect(offlineError).toBe(workerResult.diagnostics[0]?.text)
      }
    }

    const nonLiteral: DemoSourceBundle = {
      entry: '/App.vue',
      sourceHash: 'non-literal',
      files: {
        '/App.vue':
          '<script setup>\nconst load = (name) => import("./pages/" + name)\n</script><template><div @click="load">x</div></template>'
      }
    }
    const workerNonLiteral = await runVueCompilerWorker(nonLiteral)
    expect(workerNonLiteral.type).toBe('compiled')
    const offlineNonLiteral = await compileExampleBundle('Vue', nonLiteral)
    expect(offlineNonLiteral.js).toBe(
      workerNonLiteral.type === 'compiled' ? workerNonLiteral.js : ''
    )
    expect(offlineNonLiteral.js).toContain('import("./pages/" + name)')
    expect(compileExampleFile('Vue', '/x.ts', 'export const n: number = 1').code).not.toContain(
      ': number'
    )
  })
})
