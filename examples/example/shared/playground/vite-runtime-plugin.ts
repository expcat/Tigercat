/// <reference types="node" />

import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { build, type Plugin, type ResolvedConfig, type Rolldown } from 'vite'

export const PLAYGROUND_RUNTIME_ID = 'virtual:tigercat-playground-runtime'
const NUL = String.fromCharCode(0)
const RESOLVED_RUNTIME_ID = NUL + PLAYGROUND_RUNTIME_ID
const SUBPATH_MODULE_ID = 'virtual:tigercat-playground-subpath/'
const RESOLVED_SUBPATH_PREFIX = NUL + SUBPATH_MODULE_ID

export interface PlaygroundRuntimeEntry {
  file: string
  devUrl: string
}

export interface TigercatPlaygroundOptions {
  packageName: string
}

function readComponentSubpaths(packageName: string, fromDir: string): string[] {
  const require = createRequire(path.join(fromDir, 'package.json'))
  let entry: string
  try {
    entry = require.resolve(packageName)
  } catch {
    return []
  }
  const pkgJsonPath = path.resolve(path.dirname(entry), '..', 'package.json')
  const pkg = JSON.parse(readFileSync(pkgJsonPath, 'utf-8')) as {
    name?: string
    exports?: Record<string, unknown>
  }
  if (pkg.name !== packageName || !pkg.exports) return []
  return Object.keys(pkg.exports)
    .filter((key) => /^\.\/[A-Z][^/]*$/.test(key))
    .map((key) => key.slice(2))
    .sort((a, b) => a.localeCompare(b))
}

function reExportSource(specifier: string, hasDefault: boolean): string {
  const lines = ['export * from ' + JSON.stringify(specifier)]
  if (hasDefault) lines.push('export { default } from ' + JSON.stringify(specifier))
  return lines.join('\n') + '\n'
}

async function createSubpathEntrySource(
  context: Pick<Rolldown.PluginContext, 'resolve'>,
  packageName: string,
  sub: string | null
): Promise<string> {
  if (!sub)
    return (
      'export { ConfigProvider } from ' + JSON.stringify(packageName + '/ConfigProvider') + '\n'
    )
  const specifier = packageName + '/' + sub
  const resolved = await context.resolve(specifier, undefined, { skipSelf: true })
  let hasDefault = false
  if (resolved && !resolved.external && resolved.id && !resolved.id.startsWith(NUL)) {
    try {
      hasDefault = /^[ \t]*export\s+default\s/m.test(readFileSync(resolved.id, 'utf-8'))
    } catch {
      hasDefault = false
    }
  }
  return reExportSource(specifier, hasDefault)
}

async function bundleTigercatRuntime(
  options: TigercatPlaygroundOptions,
  config: ResolvedConfig,
  componentSubpaths: string[]
): Promise<{ fileNames: Record<string, string>; files: Map<string, string> }> {
  const { packageName } = options
  const isVue = packageName.endsWith('-vue')
  const input: Record<string, string> = {
    tigercat: path.join(config.root, 'src/playground/runtime-tigercat.ts')
  }
  for (const name of componentSubpaths) {
    input['tigercat-' + name] = RESOLVED_SUBPATH_PREFIX + name
  }
  const external = (id: string): boolean =>
    isVue
      ? id === 'vue'
      : id === 'react' ||
        id === 'react-dom' ||
        id === 'react-dom/client' ||
        id === 'react/jsx-runtime' ||
        id === 'react/jsx-dev-runtime'

  const subpathPlugin: Plugin = {
    name: 'tigercat-subpath-entries',
    resolveId(id) {
      if (id.startsWith(RESOLVED_SUBPATH_PREFIX)) return id
      return null
    },
    async load(id) {
      if (!id.startsWith(RESOLVED_SUBPATH_PREFIX)) return null
      const sub = id.slice(RESOLVED_SUBPATH_PREFIX.length)
      return createSubpathEntrySource(this, packageName, sub)
    }
  }
  const result = await build({
    root: config.root,
    configFile: false,
    envDir: false,
    publicDir: false,
    logLevel: 'error',
    esbuild: isVue ? undefined : { jsx: 'automatic', jsxImportSource: 'react' },
    plugins: [subpathPlugin],
    resolve: { alias: [...config.resolve.alias] },
    build: {
      write: false,
      minify: 'oxc',
      target: 'es2022',
      modulePreload: false,
      reportCompressedSize: false,
      rolldownOptions: {
        input,
        external,
        preserveEntrySignatures: 'strict',
        output: {
          format: 'es',
          entryFileNames: 'assets/playground-runtime/[name]-[hash].js',
          chunkFileNames: 'assets/playground-runtime/chunk-[hash].js',
          assetFileNames: 'assets/playground-runtime/asset-[hash][extname]'
        }
      }
    }
  })

  const outputs = (Array.isArray(result) ? result : [result]).flatMap((item) =>
    'output' in item ? item.output : []
  )
  const files = new Map<string, string>()
  const fileNames: Record<string, string> = {}
  const entries = new Set(Object.keys(input))
  for (const output of outputs) {
    if (output.type === 'chunk') {
      files.set(output.fileName, output.code)
      if (output.isEntry && entries.has(output.name)) fileNames[output.name] = output.fileName
    } else if (
      output.type === 'asset' &&
      output.fileName.startsWith('assets/playground-runtime/')
    ) {
      files.set(output.fileName, String(output.source))
    }
  }
  if (!fileNames.tigercat || !fileNames['tigercat-ConfigProvider']) {
    throw new Error('Tigercat playground runtime sub-build is missing required entries')
  }
  fileNames.tigercatShell = fileNames['tigercat-ConfigProvider']
  return { fileNames, files }
}

export function playgroundRuntimePlugin(
  entries: Record<string, PlaygroundRuntimeEntry>,
  tigercat?: TigercatPlaygroundOptions
): Plugin {
  let config: ResolvedConfig
  let componentSubpaths: string[] = []
  let bundledPromise: ReturnType<typeof bundleTigercatRuntime> | undefined

  const subpathDevUrl = (sub: string): string => '/@id/' + SUBPATH_MODULE_ID + sub

  return {
    name: 'tigercat-playground-runtime',
    enforce: 'pre',
    config() {
      // Keep the complete Core namespace available to edited demos without
      // pulling workflow and chart code into the initial example shell.
      return {
        build: {
          rolldownOptions: {
            output: {
              codeSplitting: {
                groups: [
                  {
                    name: 'playground-workflow',
                    test: /\/packages\/core\/src\/utils\/(workflow-|schema-form-utils|form-dependency-utils)/,
                    includeDependenciesRecursively: false
                  },
                  {
                    name: 'playground-chart',
                    test: /\/packages\/core\/src\/utils\/(chart\/|chart-interaction|heatmap-chart-utils)/,
                    includeDependenciesRecursively: false
                  }
                ]
              }
            }
          }
        }
      }
    },
    configResolved(nextConfig) {
      config = nextConfig
      if (!tigercat) return
      componentSubpaths = readComponentSubpaths(tigercat.packageName, config.root)
    },
    buildStart() {
      if (!tigercat || config.command !== 'build') return
      // Build the isolated runtime alongside the app. The virtual module
      // awaits this same promise and propagates any build error.
      bundledPromise = bundleTigercatRuntime(tigercat, config, componentSubpaths)
      void bundledPromise.catch(() => {})
    },
    resolveId(id) {
      if (id === PLAYGROUND_RUNTIME_ID) return RESOLVED_RUNTIME_ID
      if (id === SUBPATH_MODULE_ID || id.startsWith(SUBPATH_MODULE_ID)) {
        return RESOLVED_SUBPATH_PREFIX + id.slice(SUBPATH_MODULE_ID.length)
      }
      if (id.startsWith(RESOLVED_SUBPATH_PREFIX)) return id
      return null
    },
    async load(id) {
      if (id.startsWith(RESOLVED_SUBPATH_PREFIX) && tigercat) {
        const sub = id.slice(RESOLVED_SUBPATH_PREFIX.length)
        return createSubpathEntrySource(this, tigercat.packageName, sub || null)
      }
      if (id !== RESOLVED_RUNTIME_ID) return null

      if (config.command === 'serve') {
        const urls: Record<string, string> = Object.fromEntries(
          Object.entries(entries).map(([key, entry]) => [key, entry.devUrl])
        )
        for (const name of componentSubpaths) {
          urls['tigercat-' + name] = subpathDevUrl(name)
        }
        if (urls['tigercat-ConfigProvider']) urls.tigercatShell = urls['tigercat-ConfigProvider']
        return 'export default ' + JSON.stringify(urls)
      }

      const values: string[] = []
      for (const [key, entry] of Object.entries(entries)) {
        if (tigercat && (key === 'tigercat' || key === 'tigercatShell')) continue
        const referenceId = this.emitFile({
          type: 'chunk',
          id: path.resolve(entry.file),
          name: 'playground-' + key,
          // Vite 对非 lib 构建传 preserveEntrySignatures: false,不按 chunk
          // 覆盖的话 rolldown 会剥掉这些 import-map 入口的导出签名
          preserveSignature: 'strict'
        })
        values.push(JSON.stringify(key) + ': import.meta.ROLLUP_FILE_URL_' + referenceId)
      }
      const buildResult = await bundledPromise
      if (buildResult) {
        const referenceIds = new Map<string, string>()
        for (const [fileName, source] of buildResult.files) {
          referenceIds.set(fileName, this.emitFile({ type: 'asset', fileName, source }))
        }
        for (const [key, fileName] of Object.entries(buildResult.fileNames)) {
          const referenceExpr = 'import.meta.ROLLUP_FILE_URL_' + referenceIds.get(fileName)
          values.push(JSON.stringify(key) + ': ' + referenceExpr)
        }
      }
      return 'export default { ' + values.join(', ') + ' }'
    }
  }
}
