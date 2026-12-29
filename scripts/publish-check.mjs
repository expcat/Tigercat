#!/usr/bin/env node

import { execFile, spawn, spawnSync } from 'node:child_process'
import {
  cpSync,
  existsSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync
} from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'
import { build as esbuild } from 'esbuild'

import { readJson, readJsonc, writeJson } from './utils/files.mjs'
import { assertSsrArtifacts } from './lib/ssr-artifacts.mjs'
import { assertCoreLocaleUtf8 } from './lib/check-locale-charset.mjs'

const rootDir = process.cwd()
const argv = process.argv.slice(2)
const publishedOnly = argv.includes('--published')
const skipBuild = argv.includes('--skip-build')
const version = getRootVersion(rootDir)
const tempDir = mkdtempSync(path.join(tmpdir(), 'tigercat-publish-check-'))
const tarballsDir = path.join(tempDir, 'tarballs')
const examplesDir = path.join(tempDir, 'examples')
const execFileAsync = promisify(execFile)
let esmImportCounter = 0
const npmEnvSuffixesToStrip = new Set([
  'catalog',
  'npm-globalconfig',
  'verify-deps-before-run',
  '-jsr-registry'
])

process.noDeprecation = true

const publishablePackages = [
  { name: '@expcat/tigercat-core', dir: path.join(rootDir, 'packages', 'core') },
  { name: '@expcat/tigercat-vue', dir: path.join(rootDir, 'packages', 'vue') },
  { name: '@expcat/tigercat-react', dir: path.join(rootDir, 'packages', 'react') },
  { name: '@expcat/tigercat-cli', dir: path.join(rootDir, 'packages', 'cli') },
  { name: '@expcat/tigercat-mcp', dir: path.join(rootDir, 'packages', 'mcp') }
]

const exampleProjects = [
  {
    name: 'vue3 example',
    dir: path.join(examplesDir, 'example', 'vue3'),
    buildArgs: ['run', 'build'],
    prepare: prepareVueExample
  },
  {
    name: 'react example',
    dir: path.join(examplesDir, 'example', 'react'),
    buildArgs: ['run', 'build'],
    prepare: prepareReactExample
  },
  {
    name: 'nuxt example',
    ssr: 'nuxt',
    dir: path.join(examplesDir, 'nuxt'),
    buildArgs: ['run', 'build'],
    prepare: prepareStandardExample
  },
  {
    name: 'nextjs example',
    ssr: 'next',
    dir: path.join(examplesDir, 'nextjs'),
    buildArgs: ['run', 'build'],
    prepare: prepareNextExample
  }
]

const buttonSubpathBundleLimits = {
  react: 6000,
  vue: 10000
}
const npmInstallTimeoutMs = Number(
  process.env.TIGERCAT_PUBLISH_CHECK_NPM_TIMEOUT_MS ?? 10 * 60 * 1000
)

if (process.env.TIGERCAT_PUBLISH_CHECK_LIBRARY !== '1') {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error))
    process.exitCode = 1
  })
}

async function main() {
  if (publishedOnly) {
    try {
      const tag = version ? `@${version}` : '@latest'
      await runPublishedPackageSmoke({
        rootDir,
        version,
        label: `Tigercat ${tag}`,
        installTargets: [
          `@expcat/tigercat-core${tag}`,
          `@expcat/tigercat-vue${tag}`,
          `@expcat/tigercat-react${tag}`,
          `@expcat/tigercat-cli${tag}`,
          `@expcat/tigercat-mcp${tag}`
        ]
      })
    } finally {
      removeDirWithRetry(tempDir)
    }
    return
  }

  try {
    console.log(`Running local publish check for Tigercat v${version}`)

    console.log('')
    if (skipBuild) {
      console.log('1/4 Reusing packages built by the release gate...')
    } else {
      console.log('1/4 Building publishable packages...')
      runOrThrow('pnpm', ['build'], { cwd: rootDir })
    }

    console.log('')
    console.log('2/4 Packing local tarballs...')
    mkdirSync(tarballsDir, { recursive: true })
    const tarballs = Object.fromEntries(
      publishablePackages.map((pkg) => [pkg.name, packPackage(pkg.dir, tarballsDir)])
    )

    console.log('')
    console.log('3/4 Verifying published package tarballs...')
    await runPublishedPackageSmoke({
      rootDir,
      version,
      label: `local Tigercat tarballs v${version}`,
      installTargets: [
        tarballs['@expcat/tigercat-core'],
        tarballs['@expcat/tigercat-vue'],
        tarballs['@expcat/tigercat-react'],
        tarballs['@expcat/tigercat-cli'],
        tarballs['@expcat/tigercat-mcp']
      ],
      verifyLocalFeedbackIsolation: true
    })

    console.log('')
    console.log('4/4 Verifying examples against local tarballs...')
    await smokeExamples(tarballs)

    console.log('')
    console.log('Local publish check passed.')
  } finally {
    removeDirWithRetry(tempDir)
  }
}

function packPackage(packageDir, destinationDir) {
  const result = spawnSync('pnpm', ['pack', '--pack-destination', destinationDir], {
    cwd: packageDir,
    encoding: 'utf8',
    shell: process.platform === 'win32',
    env: createCommandEnv('pnpm')
  })

  if (result.status !== 0) {
    throw new Error(result.stderr || `pnpm pack failed in ${packageDir}`)
  }

  const tarballName = String(result.stdout)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .at(-1)

  if (!tarballName) {
    throw new Error(`Could not determine tarball name for ${packageDir}`)
  }

  const tarballPath = path.isAbsolute(tarballName)
    ? tarballName
    : path.join(destinationDir, tarballName)
  if (!existsSync(tarballPath)) {
    throw new Error(`Packed tarball missing: ${tarballPath}`)
  }

  assertTarballHasNoCjsArtifacts(tarballPath)
  return tarballPath
}

function assertTarballHasNoCjsArtifacts(tarballPath) {
  const result = spawnSync('tar', ['-tf', tarballPath], {
    encoding: 'utf8',
    shell: process.platform === 'win32'
  })

  if (result.status !== 0) {
    throw new Error(result.stderr || `Could not inspect tarball ${tarballPath}`)
  }

  const cjsEntries = result.stdout
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.endsWith('.cjs'))

  if (cjsEntries.length > 0) {
    throw new Error(
      `${path.basename(tarballPath)} must not include CJS artifacts: ${cjsEntries.join(', ')}`
    )
  }
}

async function smokeExamples(tarballs) {
  copyExampleFixtures()

  for (const example of exampleProjects) {
    console.log(`Building ${example.name}...`)
    example.prepare(example.dir, tarballs)
    await installWithRetry(
      [
        'install',
        '--no-audit',
        '--fund=false'
        // npm 10 arborist crashes on Nuxt 4's peer tree (`edgesOut` of null).
      ],
      example.dir
    )
    runOrThrow('npm', example.buildArgs, { cwd: example.dir })
    if (example.ssr) assertSsrArtifacts(example.ssr, example.dir)
  }
}

function copyExampleFixtures() {
  copyDir(
    path.join(rootDir, 'examples', 'example', 'shared'),
    path.join(examplesDir, 'example', 'shared')
  )
  copyDir(
    path.join(rootDir, 'examples', 'example', 'vue3'),
    path.join(examplesDir, 'example', 'vue3')
  )
  copyDir(
    path.join(rootDir, 'examples', 'example', 'react'),
    path.join(examplesDir, 'example', 'react')
  )
  copyDir(path.join(rootDir, 'examples', 'nuxt'), path.join(examplesDir, 'nuxt'))
  copyDir(path.join(rootDir, 'examples', 'nextjs'), path.join(examplesDir, 'nextjs'))
}

function copyDir(sourceDir, destinationDir) {
  cpSync(sourceDir, destinationDir, {
    recursive: true,
    filter: (sourcePath) => {
      const name = path.basename(sourcePath)
      return !['node_modules', 'dist', '.nuxt', '.next', '.output'].includes(name)
    }
  })
}

function prepareNextExample(exampleDir, tarballs) {
  prepareStandardExample(exampleDir, tarballs)
  rewriteTailwindEntry(path.join(exampleDir, 'app', 'globals.css'), '@expcat/tigercat-react')
}

function prepareVueExample(exampleDir, tarballs) {
  prepareStandardExample(exampleDir, tarballs)
  embedSharedFixture(exampleDir)
  rewriteViteExampleConfig(path.join(exampleDir, 'vite.config.ts'))
  rewriteTsconfig(path.join(exampleDir, 'tsconfig.json'))
  rewriteTailwindEntry(path.join(exampleDir, 'src', 'style.css'), '@expcat/tigercat-vue')
  rewriteTailwindEntry(
    path.join(exampleDir, '.publish-shared', 'sandbox.css'),
    '@expcat/tigercat-vue'
  )
}

function prepareReactExample(exampleDir, tarballs) {
  prepareStandardExample(exampleDir, tarballs)
  embedSharedFixture(exampleDir)
  rewriteViteExampleConfig(path.join(exampleDir, 'vite.config.ts'))
  rewriteTsconfig(path.join(exampleDir, 'tsconfig.json'))
  rewriteTailwindEntry(path.join(exampleDir, 'src', 'index.css'), '@expcat/tigercat-react')
  rewriteTailwindEntry(
    path.join(exampleDir, '.publish-shared', 'sandbox.css'),
    '@expcat/tigercat-react'
  )
}

function embedSharedFixture(exampleDir) {
  copyDir(path.join(examplesDir, 'example', 'shared'), path.join(exampleDir, '.publish-shared'))
}

function prepareStandardExample(exampleDir, tarballs) {
  const packageJsonPath = path.join(exampleDir, 'package.json')
  const packageJson = readJson(packageJsonPath)

  for (const sectionName of ['dependencies', 'devDependencies']) {
    const section = packageJson[sectionName]
    if (!section) continue

    for (const [dependencyName, dependencyVersion] of Object.entries(section)) {
      if (dependencyVersion === 'catalog:') {
        section[dependencyName] = readWorkspaceCatalogValue(rootDir, dependencyName)
        continue
      }

      if (dependencyVersion === 'workspace:*') {
        const tarballPath = tarballs[dependencyName]
        if (!tarballPath) {
          throw new Error(`Missing tarball mapping for ${dependencyName}`)
        }

        section[dependencyName] = `file:${toPortablePath(path.relative(exampleDir, tarballPath))}`
      }
    }
  }

  if (needsNodeTypes(exampleDir)) {
    packageJson.devDependencies ??= {}
    packageJson.devDependencies['@types/node'] ??= readWorkspaceCatalogValue(rootDir, '@types/node')
  }

  const coreTarballPath = tarballs['@expcat/tigercat-core']
  if (
    coreTarballPath &&
    !packageJson.dependencies?.['@expcat/tigercat-core'] &&
    !packageJson.devDependencies?.['@expcat/tigercat-core']
  ) {
    packageJson.devDependencies ??= {}
    packageJson.devDependencies['@expcat/tigercat-core'] = `file:${toPortablePath(
      path.relative(exampleDir, coreTarballPath)
    )}`
  }

  if (
    (packageJson.dependencies?.['@expcat/tigercat-core'] ||
      packageJson.devDependencies?.['@expcat/tigercat-core']) &&
    !packageJson.dependencies?.tailwindcss &&
    !packageJson.devDependencies?.tailwindcss
  ) {
    packageJson.devDependencies ??= {}
    packageJson.devDependencies.tailwindcss = readWorkspaceCatalogValue(rootDir, 'tailwindcss')
  }

  writeJson(packageJsonPath, packageJson)
}

function rewriteViteExampleConfig(filePath) {
  const source = readFileSync(filePath, 'utf-8')
  const aliasReplacement = `resolve: {\n    alias: {\n      '@demo-shared': path.resolve(import.meta.dirname, './.publish-shared')\n    }\n  },`
  const withAlias = source
    .replace(/resolve:\s*\{\s*alias:\s*\{[\s\S]*?\}\s*\},/m, aliasReplacement)
    .replace(/resolve:\s*\{\s*alias:\s*\[[\s\S]*?\r?\n {4}\]\r?\n {2}\},/m, aliasReplacement)

  const next = withAlias
    .replace(
      /import\s*\{[^}]*\}\s*from\s*['"][^'"]*\/scripts\/lib\/public-components\.mjs['"]\r?\n/,
      ''
    )
    .replace(/^const (?:vue|react)Component(?:sDir|Alias) = .*\r?\n/gm, '')
    .replace(
      /^const componentAliases = buildFrameworkPackageSubpathFacts\([\s\S]*?^ {2}\}\)\)\r?\n/m,
      ''
    )
    .replace(/chunkSizeWarningLimit:\s*\d+/, 'chunkSizeWarningLimit: 1024')
    .replaceAll(
      "'../shared/playground/vite-runtime-plugin.ts'",
      "'./.publish-shared/playground/vite-runtime-plugin.ts'"
    )
    .replaceAll(
      "path.resolve(import.meta.dirname, '../shared/playground')",
      "path.resolve(import.meta.dirname, './.publish-shared/playground')"
    )

  if (withAlias === source) {
    throw new Error(`Could not rewrite Vite aliases in ${filePath}`)
  }
  if (
    /public-components\.mjs|\b(?:buildFrameworkPackageSubpathFacts|loadPublicComponentExports|componentAliases|(?:vue|react)Component(?:sDir|Alias))\b/.test(
      next
    )
  ) {
    throw new Error(`Could not remove workspace component facts in ${filePath}`)
  }

  writeFileSync(filePath, next)
}

function rewriteTsconfig(filePath) {
  const tsconfig = readJsonc(filePath)
  const paths = tsconfig.compilerOptions?.paths

  if (!paths) return

  if (paths['@demo-shared/*']) {
    paths['@demo-shared/*'] = ['./.publish-shared/*']
  }

  for (const key of Object.keys(paths)) {
    if (key.startsWith('@expcat/tigercat-')) {
      delete paths[key]
    }
  }

  if (Array.isArray(tsconfig.include)) {
    tsconfig.include = tsconfig.include.map((value) =>
      value === '../shared' || value === '../shared/**/*.ts' ? './.publish-shared/**/*.ts' : value
    )
  }

  if (Array.isArray(tsconfig.exclude)) {
    tsconfig.exclude = tsconfig.exclude.map((value) =>
      value.startsWith('../shared/') ? value.replace('../shared/', './.publish-shared/') : value
    )
  }

  writeJson(filePath, tsconfig)
}

function rewriteTailwindEntry(filePath, frameworkPackageName) {
  if (!existsSync(filePath)) {
    throw new Error(`Missing Tailwind entry ${filePath}`)
  }

  const source = readFileSync(filePath, 'utf-8')
  const next = source
    .replace(
      /@plugin\s+['"][^'"]*packages\/core\/src\/tailwind-plugin\.ts['"]\s*;/,
      '@plugin "@expcat/tigercat-core/tailwind";'
    )
    .replace(
      /@source\s+['"][^'"]*packages\/(?:vue|react)\/(?:src|dist)['"]\s*;/g,
      `@source "../node_modules/${frameworkPackageName}/dist/**/*.{js,mjs}";`
    )
    .replace(
      /@source\s+['"][^'"]*packages\/core\/(?:src|dist)['"]\s*;/g,
      '@source "../node_modules/@expcat/tigercat-core/dist/**/*.{js,mjs}";'
    )

  if (next === source) {
    throw new Error(`Could not rewrite Tailwind entry in ${filePath}`)
  }

  writeFileSync(filePath, next)
}

function needsNodeTypes(exampleDir) {
  const tsconfigPath = path.join(exampleDir, 'tsconfig.json')
  if (!existsSync(tsconfigPath)) return false

  const tsconfig = readJsonc(tsconfigPath)
  return tsconfig.compilerOptions?.types?.includes('node') === true
}

function runOrThrow(command, args, options) {
  const result = spawnSync(command, args, {
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: createCommandEnv(command, options?.env),
    ...options
  })

  if (result.status !== 0) {
    throw new Error(
      `${command} ${args.join(' ')} failed${options?.cwd ? ` in ${options.cwd}` : ''}`
    )
  }
}

function getRootVersion(rootDir = process.cwd()) {
  const packagePath = path.join(rootDir, 'package.json')
  if (!existsSync(packagePath)) {
    throw new Error('Could not find root package.json')
  }

  return JSON.parse(readFileSync(packagePath, 'utf-8')).version
}

function readWorkspaceCatalogValue(rootDir, packageName) {
  const workspacePath = path.join(rootDir, 'pnpm-workspace.yaml')
  if (!existsSync(workspacePath)) {
    throw new Error('Could not find pnpm-workspace.yaml')
  }

  const source = readFileSync(workspacePath, 'utf-8')
  const escapedName = packageName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = new RegExp(`^\\s*['"]?${escapedName}['"]?:\\s*(\\S+)`, 'm').exec(source)

  if (!match) {
    throw new Error(`Could not resolve catalog version for ${packageName}`)
  }

  return match[1].replace(/^['"]|['"]$/g, '')
}

async function installWithRetry(args, cwd, waitMs = 3000) {
  const attempts = 3
  const effectiveArgs = args.some((arg) => arg.startsWith('--loglevel='))
    ? args
    : [...args, '--loglevel=error']

  for (let attempt = 1; attempt <= attempts; attempt++) {
    const result = await runNpmInstall(effectiveArgs, cwd)

    if (result.status === 0) {
      return
    }

    if (attempt === attempts) {
      const reason = result.timedOut ? ' timed out' : ''
      throw new Error(`npm ${args[0]}${reason} in ${cwd}`)
    }

    console.log(`npm ${args[0]} failed; retrying (${attempt + 1}/${attempts})...`)
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, waitMs)
  }
}

function runNpmInstall(args, cwd) {
  return new Promise((resolve) => {
    let finished = false
    let timedOut = false
    const child = spawn('npm', args, {
      cwd,
      stdio: 'inherit',
      shell: process.platform === 'win32',
      env: createCommandEnv('npm')
    })
    const timeout = setTimeout(() => {
      timedOut = true
      terminateProcessTree(child.pid)
    }, npmInstallTimeoutMs)

    const finish = (result) => {
      if (finished) return
      finished = true
      clearTimeout(timeout)
      resolve({ timedOut, ...result })
    }

    child.on('error', (error) => finish({ status: 1, error }))
    child.on('close', (code, signal) => finish({ status: code ?? 1, signal }))
  })
}

function terminateProcessTree(pid) {
  if (!pid) return

  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' })
    return
  }

  try {
    process.kill(pid, 'SIGTERM')
  } catch {
    // Process may have exited between timeout and termination.
  }
}

async function runPublishedPackageSmoke({
  rootDir = process.cwd(),
  version,
  label,
  installTargets,
  verifyLocalFeedbackIsolation = false
}) {
  const effectiveVersion = version || getRootVersion(rootDir)
  const tempDir = mkdtempSync(path.join(tmpdir(), 'tigercat-published-smoke-'))

  try {
    console.log(`Running published package smoke test for ${label}`)
    writeFileSync(
      path.join(tempDir, 'package.json'),
      JSON.stringify({ private: true, type: 'module' }, null, 2)
    )

    await installWithRetry(
      [
        'install',
        '--no-audit',
        '--fund=false',
        ...installTargets,
        `vue@${readWorkspaceCatalogValue(rootDir, 'vue')}`,
        `@vue/server-renderer@${readWorkspaceCatalogValue(rootDir, '@vue/server-renderer')}`,
        `react@${readWorkspaceCatalogValue(rootDir, 'react')}`,
        `react-dom@${readWorkspaceCatalogValue(rootDir, 'react-dom')}`,
        `tailwindcss@${readWorkspaceCatalogValue(rootDir, 'tailwindcss')}`
      ],
      tempDir,
      5000
    )

    await verifyInstalledPackages(tempDir, effectiveVersion)
    // Local tarballs only: historical published versions predate the lazy Root bridge
    // and are not required to satisfy current HEAD feedback chunk boundaries.
    if (verifyLocalFeedbackIsolation) {
      await verifyFrameworkImperativeIsolation(tempDir)
    }
    console.log('Published package smoke test passed.')
  } finally {
    removeDirWithRetry(tempDir)
  }
}

function removeDirWithRetry(dir, attempts = 5, waitMs = 1000) {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      rmSync(dir, { recursive: true, force: true })
      return
    } catch (error) {
      if (attempt === attempts) {
        throw error
      }
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, waitMs)
    }
  }
}

async function verifyInstalledPackages(tempDir, version) {
  assertInstalledPackagesHaveNoCjsArtifacts(tempDir)

  const coreDir = path.join(tempDir, 'node_modules', '@expcat', 'tigercat-core')
  const corePackageJson = readJson(path.join(coreDir, 'package.json'))
  const coreRootExport = corePackageJson.exports?.['.']
  const coreRootTarget =
    typeof coreRootExport === 'string'
      ? coreRootExport
      : coreRootExport?.import || coreRootExport?.default || corePackageJson.main

  if (typeof coreRootTarget !== 'string' || coreRootTarget !== corePackageJson.main) {
    throw new Error(
      `Core root export mismatch: exports['.']=${JSON.stringify(coreRootExport)}, main=${corePackageJson.main}`
    )
  }

  const coreRootJsPath = path.join(coreDir, coreRootTarget)
  if (!existsSync(coreRootJsPath)) {
    throw new Error(`Installed Core root JS entry is missing: ${coreRootTarget}`)
  }
  const coreRootCode = readFileSync(coreRootJsPath, 'utf8')
  if (coreRootCode.length === 0 || !coreRootCode.includes('LAYOUT_GRID_CSS')) {
    throw new Error(
      `Installed Core root JS entry is empty or lacks root exports: ${coreRootTarget}`
    )
  }
  if (
    /\bfrom\s+["']tailwindcss|\bimport\s*\(\s*["']tailwindcss|\bimport\s+["']tailwindcss/.test(
      coreRootCode
    )
  ) {
    throw new Error('Installed Core root JS entry must not import tailwindcss')
  }

  const coreRoot = await importFromTemp(tempDir, '@expcat/tigercat-core')
  if (typeof coreRoot.LAYOUT_GRID_CSS !== 'string' || !coreRoot.LAYOUT_GRID_CSS) {
    throw new Error('core root export LAYOUT_GRID_CSS is missing')
  }

  const tailwind = await importFromTemp(tempDir, '@expcat/tigercat-core/tailwind')
  const vue = await importFromTemp(tempDir, 'vue')
  const vueServer = await importFromTemp(tempDir, '@vue/server-renderer')
  const vueLib = await importFromTemp(tempDir, '@expcat/tigercat-vue')
  const react = await importFromTemp(tempDir, 'react')
  const reactServer = await importFromTemp(tempDir, 'react-dom/server')
  const reactLib = await importFromTemp(tempDir, '@expcat/tigercat-react')

  if (typeof tailwind.createTigercatPlugin !== 'function') {
    throw new Error('core export createTigercatPlugin is missing')
  }

  const vueHtml = await vueServer.renderToString(
    vue.createSSRApp({
      render: () => vue.h(vueLib.Button, { variant: 'primary' }, () => 'Smoke')
    })
  )
  if (!vueHtml.includes('Smoke')) {
    throw new Error('Vue SSR smoke render failed')
  }

  const reactHtml = reactServer.renderToString(
    react.createElement(reactLib.Button, { variant: 'primary' }, 'Smoke')
  )
  if (!reactHtml.includes('Smoke')) {
    throw new Error('React SSR smoke render failed')
  }

  await verifyFrameworkButtonTreeShaking(tempDir)
  await verifyI18nTreeShaking(tempDir)
  await verifyFrameworkApiSubpaths(tempDir)

  const cliEntry = path.join(tempDir, 'node_modules', '@expcat', 'tigercat-cli', 'dist', 'index.js')
  const cliResult = spawnSync(process.execPath, [cliEntry, '--version'], {
    cwd: tempDir,
    encoding: 'utf8'
  })

  if (cliResult.status !== 0) {
    throw new Error(cliResult.stderr || 'CLI smoke check failed')
  }

  const cliVersion = String(cliResult.stdout).trim()
  if (cliVersion !== version) {
    throw new Error(`CLI reported ${cliVersion}, expected ${version}`)
  }

  // MCP 是 stdio 服务器包而非组件库,不参与 tree-shaking/体积断言,
  // 只验证库导出、bin 可执行(--help 不会启动 stdio)与版本一致。
  const mcpLib = await importFromTemp(tempDir, '@expcat/tigercat-mcp')
  if (typeof mcpLib.createTigercatMcpServer !== 'function') {
    throw new Error('mcp export createTigercatMcpServer is missing')
  }

  const mcpDir = path.join(tempDir, 'node_modules', '@expcat', 'tigercat-mcp')
  const mcpEntry = path.join(mcpDir, 'dist', 'index.js')
  const mcpResult = spawnSync(process.execPath, [mcpEntry, '--help'], {
    cwd: tempDir,
    encoding: 'utf8'
  })

  if (mcpResult.status !== 0 || !String(mcpResult.stdout).includes('tigercat-mcp')) {
    throw new Error(mcpResult.stderr || 'MCP CLI smoke check failed')
  }

  const mcpVersion = readJson(path.join(mcpDir, 'package.json')).version
  if (mcpVersion !== version) {
    throw new Error(`MCP package reports ${mcpVersion}, expected ${version}`)
  }

  const coreLocaleDir = path.join(
    tempDir,
    'node_modules',
    '@expcat',
    'tigercat-core',
    'dist',
    'locales'
  )
  assertCoreLocaleUtf8(coreLocaleDir)
}

function toPortablePath(filePath) {
  return filePath.split(path.sep).join('/')
}

function assertInstalledPackagesHaveNoCjsArtifacts(tempDir) {
  const packageRoot = path.join(tempDir, 'node_modules', '@expcat')
  const cjsFiles = []

  for (const packageName of [
    'tigercat-core',
    'tigercat-vue',
    'tigercat-react',
    'tigercat-cli',
    'tigercat-mcp'
  ]) {
    const packageDir = path.join(packageRoot, packageName)
    if (!existsSync(packageDir)) continue

    for (const filePath of walkFiles(packageDir)) {
      if (filePath.endsWith('.cjs')) {
        cjsFiles.push(path.relative(tempDir, filePath))
      }
    }
  }

  if (cjsFiles.length > 0) {
    throw new Error(
      `Installed Tigercat packages must not include CJS artifacts: ${cjsFiles.join(', ')}`
    )
  }
}

function walkFiles(dir) {
  const files = []
  for (const entry of readdirSync(dir)) {
    const entryPath = path.join(dir, entry)
    const stats = statSync(entryPath)
    if (stats.isDirectory()) {
      files.push(...walkFiles(entryPath))
    } else if (stats.isFile()) {
      files.push(entryPath)
    }
  }
  return files
}

async function importFromTemp(tempDir, specifier) {
  const modulePath = path.join(tempDir, `.tigercat-esm-import-${esmImportCounter++}.mjs`)
  writeFileSync(
    modulePath,
    `import * as namespace from ${JSON.stringify(specifier)};\nexport default namespace;\n`
  )
  const imported = await import(pathToFileURL(modulePath).href)
  return imported.default
}

async function verifyFrameworkButtonTreeShaking(tempDir) {
  const cases = [
    {
      name: 'React root Button import',
      source: `
        import { Button } from '@expcat/tigercat-react';
        export default Button;
      `,
      framework: 'react',
      mode: 'root',
      externals: [
        '@expcat/tigercat-core',
        'react',
        'react-dom',
        'react-dom/client',
        'react/jsx-runtime',
        'react/jsx-dev-runtime'
      ]
    },
    {
      name: 'React Button subpath import',
      source: `
        import { Button } from '@expcat/tigercat-react/Button';
        export default Button;
      `,
      framework: 'react',
      mode: 'button-subpath',
      externals: [
        '@expcat/tigercat-core',
        'react',
        'react-dom',
        'react-dom/client',
        'react/jsx-runtime',
        'react/jsx-dev-runtime'
      ]
    },
    {
      name: 'Vue root Button import',
      source: `
        import { Button } from '@expcat/tigercat-vue';
        export default Button;
      `,
      framework: 'vue',
      mode: 'root',
      externals: ['@expcat/tigercat-core', 'vue']
    },
    {
      name: 'Vue Button subpath import',
      source: `
        import { Button } from '@expcat/tigercat-vue/Button';
        export default Button;
      `,
      framework: 'vue',
      mode: 'button-subpath',
      externals: ['@expcat/tigercat-core', 'vue']
    }
  ]

  for (const bundleCase of cases) {
    const bundle = await bundleInstalledSource(tempDir, bundleCase)
    assertBundleExcludesImperativeApis(bundleCase.name, bundle)
    assertStaticClosureExcludesFeedbackContainers(
      bundleCase.name,
      await bundleInstalledStaticClosure(tempDir, bundleCase)
    )
    if (bundleCase.mode === 'button-subpath') {
      assertButtonSubpathBundleBudget(bundleCase, bundle)
      assertButtonSubpathBundleIsIsolated(bundleCase.name, bundle)
    }
  }
}

function assertBundleExcludesImperativeApis(name, bundle) {
  const forbiddenMarkers = [
    'tiger-message-container',
    'tiger-notification-container',
    'MessageHost',
    'NotificationHost',
    'react-dom/client',
    'createRoot',
    'createApp'
  ]

  const includedMarkers = forbiddenMarkers.filter((marker) => bundle.includes(marker))
  if (includedMarkers.length > 0) {
    throw new Error(
      `${name} should tree-shake imperative Message/notification APIs, but included: ${includedMarkers.join(', ')}`
    )
  }
}

// With code splitting, a module that both the root entry and a lazy chunk reach stays in the
// root's static closure. Bundling without splitting hides that, so this follows the static
// import edges from the entry chunk and returns what a root import loads up front.
async function bundleInstalledStaticClosure(tempDir, { source, externals = [] }) {
  const caseDir = path.join(tempDir, `.tigercat-split-${esmImportCounter++}`)
  mkdirSync(caseDir)
  const entryPath = path.join(caseDir, 'entry.mjs')
  writeFileSync(entryPath, source)

  const result = await esbuild({
    entryPoints: [entryPath],
    absWorkingDir: tempDir,
    outdir: path.join(caseDir, 'out'),
    bundle: true,
    splitting: true,
    format: 'esm',
    platform: 'browser',
    metafile: true,
    write: false,
    logLevel: 'silent',
    external: externals
  })

  const { outputs } = result.metafile
  const entryOutput = Object.keys(outputs).find((output) => outputs[output].entryPoint)
  const staticOutputs = []
  const collect = (output) => {
    if (staticOutputs.includes(output)) return
    staticOutputs.push(output)
    for (const imported of outputs[output].imports) {
      if (imported.kind === 'import-statement' && !imported.external) collect(imported.path)
    }
  }
  if (!entryOutput) throw new Error('esbuild metafile has no entry chunk')
  collect(entryOutput)

  // All outputs of one build share a directory, so their names are unique. esbuild keys the
  // metafile by a path that need not match `outputFiles[].path` on a symlinked temp directory.
  const textByName = new Map(
    result.outputFiles.map((file) => [path.basename(file.path), file.text])
  )
  return staticOutputs
    .map((output) => {
      const text = textByName.get(path.basename(output))
      if (text === undefined) throw new Error(`esbuild returned no text for ${output}`)
      return text
    })
    .join('\n')
}

function assertStaticClosureExcludesFeedbackContainers(name, staticClosure) {
  const forbiddenMarkers = [
    'data-tiger-message-container',
    'data-tiger-notification-container',
    'data-tiger-loading-bar-container'
  ]

  const includedMarkers = forbiddenMarkers.filter((marker) => staticClosure.includes(marker))
  if (includedMarkers.length > 0) {
    throw new Error(
      `${name} should load feedback containers on first call only, but its static closure included: ${includedMarkers.join(', ')}`
    )
  }
}

function assertButtonSubpathBundleBudget({ name, framework }, bundle) {
  const limit = buttonSubpathBundleLimits[framework]
  const size = Buffer.byteLength(bundle, 'utf8')

  if (size > limit) {
    throw new Error(
      `${name} bundle is ${size} bytes, exceeding the ${limit} byte Button subpath budget`
    )
  }
}

function assertButtonSubpathBundleIsIsolated(name, bundle) {
  const forbiddenMarkers = [
    'ChartCanvas',
    'chart-tooltip',
    'chart-legend',
    'tiger-chart',
    'CodeEditor',
    'RichTextEditor',
    'MarkdownEditor',
    'defineLocale',
    'DATEPICKER_LOCALES',
    'zhCN',
    'jaJP',
    'koKR',
    'arSA'
  ]

  const includedMarkers = forbiddenMarkers.filter((marker) => bundle.includes(marker))
  if (includedMarkers.length > 0) {
    throw new Error(
      `${name} should not pull charts, editors, or full locale bundles, but included: ${includedMarkers.join(', ')}`
    )
  }
}

async function verifyI18nTreeShaking(tempDir) {
  const cases = [
    {
      name: 'defineText root import',
      source: `
        import { defineText } from '@expcat/tigercat-core';
        export default defineText({ modal: { okText: 'Confirm' } });
      `,
      forbiddenMarkers: getFullLocaleBundleMarkers()
    },
    {
      name: 'React DatePicker subpath import',
      source: `
        import { DatePicker } from '@expcat/tigercat-react/DatePicker';
        export default DatePicker;
      `,
      externals: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime'],
      forbiddenMarkers: getFullLocaleBundleMarkers()
    },
    {
      name: 'Vue DatePicker subpath import',
      source: `
        import { DatePicker } from '@expcat/tigercat-vue/DatePicker';
        export default DatePicker;
      `,
      externals: ['vue'],
      forbiddenMarkers: getFullLocaleBundleMarkers()
    },
    {
      name: 'React DatePicker with zh-CN locale',
      source: `
        import { DatePicker } from '@expcat/tigercat-react/DatePicker';
        import { zhCN } from '@expcat/tigercat-core/locales/zh-CN';
        export default { DatePicker, locale: zhCN };
      `,
      externals: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime'],
      requiredMarkers: ['今天'],
      forbiddenMarkers: getFullLocaleBundleMarkers({ allowZhCN: true })
    },
    {
      name: 'Vue DatePicker with zh-CN locale',
      source: `
        import { DatePicker } from '@expcat/tigercat-vue/DatePicker';
        import { zhCN } from '@expcat/tigercat-core/locales/zh-CN';
        export default { DatePicker, locale: zhCN };
      `,
      externals: ['vue'],
      requiredMarkers: ['今天'],
      forbiddenMarkers: getFullLocaleBundleMarkers({ allowZhCN: true })
    }
  ]

  for (const bundleCase of cases) {
    const bundle = decodeNonAsciiEscapes(await bundleInstalledSource(tempDir, bundleCase))
    assertBundleIncludesMarkers(bundleCase.name, bundle, bundleCase.requiredMarkers ?? [])
    assertBundleExcludesMarkers(bundleCase.name, bundle, bundleCase.forbiddenMarkers)
  }
}

// The Core dist keeps non-ASCII text in UTF-8, and esbuild's default ASCII
// charset writes that text back as `\xNN` or `\uNNNN` escapes. Decode them
// before matching and write every marker as readable text, so one marker matches
// the shipped UTF-8 spelling and the bundled ASCII spelling alike.
function decodeNonAsciiEscapes(text) {
  return text
    .replace(/\\x([0-9a-fA-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
}

async function bundleInstalledSource(tempDir, { name, source, externals = [] }) {
  const entryPath = path.join(tempDir, `.tigercat-bundle-${esmImportCounter++}.mjs`)
  writeFileSync(entryPath, source)

  const result = await esbuild({
    entryPoints: [entryPath],
    absWorkingDir: tempDir,
    bundle: true,
    format: 'esm',
    platform: 'browser',
    write: false,
    logLevel: 'silent',
    external: externals
  })

  const output = result.outputFiles?.[0]?.text
  if (!output) {
    throw new Error(`${name} did not produce a bundle`)
  }

  return output
}

function getFullLocaleBundleMarkers({ allowZhCN = false } = {}) {
  return [
    'DATEPICKER_LOCALES',
    'getDatePickerLabelsFromLocale',
    'getDatePickerLocalePreset',
    'FR_FR_DATEPICKER_LOCALE',
    'AR_SA_DATEPICKER_LOCALE',
    "Aujourd'hui",
    'الشهر السابق',
    'fr-FR',
    'ar-SA',
    ...(allowZhCN ? [] : ['ZH_CN_DATEPICKER_LOCALE', '今天'])
  ]
}

function assertBundleIncludesMarkers(name, bundle, markers) {
  const missingMarkers = markers.filter((marker) => !bundle.includes(marker))
  if (missingMarkers.length > 0) {
    throw new Error(`${name} should include markers: ${missingMarkers.join(', ')}`)
  }
}

function assertBundleExcludesMarkers(name, bundle, markers) {
  const includedMarkers = markers.filter((marker) => bundle.includes(marker))
  if (includedMarkers.length > 0) {
    throw new Error(
      `${name} should tree-shake unused i18n data, but included: ${includedMarkers.join(', ')}`
    )
  }
}

// `./useFullscreen` and `./notification` are `exports` entries derived from where the
// root barrel re-exports a name. `./Message` and `./LoadingBar` are component entries
// that ship an API object. A Vitest source alias keeps passing when one of them is
// dropped from the manifest, so resolve each from the installed package. Only values
// are read and nothing is called, so this needs no DOM.
async function verifyFrameworkApiSubpaths(tempDir) {
  const cases = [
    { subpath: 'useFullscreen', exportName: 'useFullscreen', members: [] },
    {
      subpath: 'notification',
      exportName: 'notification',
      members: ['success', 'warning', 'error', 'info', 'clear']
    },
    {
      subpath: 'Message',
      exportName: 'Message',
      members: ['success', 'warning', 'error', 'info', 'loading', 'clear']
    },
    {
      subpath: 'LoadingBar',
      exportName: 'LoadingBar',
      members: ['start', 'set', 'inc', 'finish', 'error', 'clear']
    }
  ]

  for (const framework of ['vue', 'react']) {
    for (const apiCase of cases) {
      const specifier = `@expcat/tigercat-${framework}/${apiCase.subpath}`
      const namespace = await importFromTemp(tempDir, specifier)
      const exported = namespace[apiCase.exportName]
      const expectedType = apiCase.members.length > 0 ? 'object' : 'function'
      const missingMembers = apiCase.members.filter(
        (member) => typeof exported?.[member] !== 'function'
      )

      if (typeof exported !== expectedType || missingMembers.length > 0) {
        throw new Error(
          `${specifier} should export ${expectedType} ${apiCase.exportName}` +
            (missingMembers.length > 0 ? ` with callable ${missingMembers.join(', ')}` : '')
        )
      }
    }
  }
}

const feedbackContainerDomMarkers = [
  'data-tiger-message-container',
  'data-tiger-notification-container',
  'data-tiger-loading-bar-container'
]
const imperativeImplSourcePattern = /\benqueue(?:Message|Notification)\s*\(/

function imperativeExternalsFor(framework) {
  return framework === 'vue'
    ? ['@expcat/tigercat-core', 'vue']
    : [
        '@expcat/tigercat-core',
        'react',
        'react-dom',
        'react-dom/client',
        'react/jsx-runtime',
        'react/jsx-dev-runtime'
      ]
}

function realPathOrResolved(filePath) {
  try {
    return realpathSync(filePath)
  } catch {
    return path.resolve(filePath)
  }
}

function collectMetafileOutputs(outputs, startKey, edgeKinds) {
  const seen = new Set()
  const queue = [startKey]
  while (queue.length > 0) {
    const key = queue.shift()
    if (!key || seen.has(key) || !outputs[key]) continue
    seen.add(key)
    for (const imported of outputs[key].imports) {
      if (!imported.external && edgeKinds.includes(imported.kind)) {
        queue.push(imported.path)
      }
    }
  }
  return seen
}

function collectStaticAndDynamicOutputs(outputs, entryOutput) {
  const staticOutputs = collectMetafileOutputs(outputs, entryOutput, ['import-statement'])
  const dynamicOutputs = new Set()
  const queue = []
  for (const key of staticOutputs) {
    for (const imported of outputs[key].imports) {
      if (
        !imported.external &&
        imported.kind === 'dynamic-import' &&
        !staticOutputs.has(imported.path)
      ) {
        queue.push(imported.path)
      }
    }
  }
  while (queue.length > 0) {
    const key = queue.shift()
    if (!key || dynamicOutputs.has(key) || staticOutputs.has(key) || !outputs[key]) continue
    dynamicOutputs.add(key)
    for (const imported of outputs[key].imports) {
      if (!imported.external && ['import-statement', 'dynamic-import'].includes(imported.kind)) {
        queue.push(imported.path)
      }
    }
  }
  return { staticOutputs, dynamicOutputs }
}

function findFeedbackImplModules(pkgDir) {
  const files = new Set()
  for (const filePath of walkFiles(pkgDir)) {
    if (!filePath.endsWith('.mjs')) continue
    if (imperativeImplSourcePattern.test(readFileSync(filePath, 'utf8'))) {
      files.add(realPathOrResolved(filePath))
    }
  }
  if (files.size === 0) {
    throw new Error(`No feedback command implementation modules found under ${pkgDir}`)
  }
  return files
}

async function bundleImperativeIsolationGraph(tempDir, pkgDir, framework, label, source) {
  const pkgName = `@expcat/tigercat-${framework}`
  const pkgPrefix = realPathOrResolved(pkgDir) + path.sep
  const caseDir = path.join(tempDir, `.tigercat-imperative-${framework}-${label}`)
  mkdirSync(caseDir, { recursive: true })
  const entryPath = path.join(caseDir, 'entry.mjs')
  writeFileSync(entryPath, source)

  const result = await esbuild({
    entryPoints: [entryPath],
    absWorkingDir: tempDir,
    outdir: path.join(caseDir, 'out'),
    bundle: true,
    splitting: true,
    format: 'esm',
    platform: 'browser',
    metafile: true,
    write: false,
    logLevel: 'silent',
    external: imperativeExternalsFor(framework)
  })

  const { outputs } = result.metafile
  const entryOutput = Object.keys(outputs).find((key) => outputs[key].entryPoint)
  if (!entryOutput) throw new Error(`${pkgName} ${label} graph has no entry chunk`)

  const textByOutput = new Map(
    (result.outputFiles ?? []).map((file) => [path.resolve(file.path), file.text])
  )
  const readOutput = (key) => {
    const text = textByOutput.get(path.resolve(tempDir, key))
    if (text === undefined) throw new Error(`${pkgName} ${label} missing output text for ${key}`)
    return text
  }
  const inputsOf = (set) => {
    const files = new Set()
    for (const key of set) {
      for (const input of Object.keys(outputs[key].inputs)) {
        const realInput = realPathOrResolved(path.resolve(tempDir, input))
        if (realInput.startsWith(pkgPrefix)) {
          files.add(realInput)
        }
      }
    }
    return files
  }
  const { staticOutputs, dynamicOutputs } = collectStaticAndDynamicOutputs(outputs, entryOutput)
  return {
    staticInputs: inputsOf(staticOutputs),
    dynamicInputs: inputsOf(dynamicOutputs),
    staticText: [...staticOutputs].map(readOutput).join('\n')
  }
}

function assertImperativeStaticGraph({
  label,
  graph,
  implModuleFiles,
  requireDynamicImpl,
  forbidContainerDom
}) {
  const staticImpl = [...graph.staticInputs].filter((file) => implModuleFiles.has(file))
  if (staticImpl.length > 0) {
    throw new Error(
      `${label} static closure pulls command implementation: ${staticImpl.join(', ')}`
    )
  }
  if (!requireDynamicImpl) {
    const reachableImpl = [...graph.dynamicInputs].filter((file) => implModuleFiles.has(file))
    if (reachableImpl.length > 0) {
      throw new Error(
        `${label} reaches command implementation without an imperative entry: ${reachableImpl.join(', ')}`
      )
    }
  } else {
    const missingImpl = [...implModuleFiles].filter((file) => !graph.dynamicInputs.has(file))
    if (missingImpl.length > 0) {
      throw new Error(
        `${label} dynamic closure misses lazy command implementation: ${missingImpl.join(', ')}`
      )
    }
  }
  if (forbidContainerDom) {
    const included = feedbackContainerDomMarkers.filter((marker) =>
      graph.staticText.includes(marker)
    )
    if (included.length > 0) {
      throw new Error(
        `${label} static closure includes feedback container DOM: ${included.join(', ')}`
      )
    }
  }
}

async function assertImperativeImplStaticClosures(tempDir, pkgDir, framework, implModuleFiles) {
  const relativeEntries = [...implModuleFiles].map((file) => path.relative(pkgDir, file)).sort()
  for (const relativeFile of relativeEntries) {
    const result = await esbuild({
      entryPoints: [path.join(pkgDir, relativeFile)],
      absWorkingDir: tempDir,
      outdir: path.join(tempDir, `.tigercat-impl-closure-${framework}`),
      bundle: true,
      splitting: true,
      format: 'esm',
      platform: 'browser',
      metafile: true,
      write: false,
      logLevel: 'silent',
      external: imperativeExternalsFor(framework)
    })
    const { outputs } = result.metafile
    const entryKey = Object.keys(outputs).find((key) => outputs[key].entryPoint)
    const staticOutputs = collectMetafileOutputs(outputs, entryKey, ['import-statement'])
    const texts = new Map(
      (result.outputFiles ?? []).map((file) => [path.resolve(file.path), file.text])
    )
    const closureText = [...staticOutputs]
      .map((key) => texts.get(path.resolve(tempDir, key)) ?? '')
      .join('\n')
    const included = feedbackContainerDomMarkers.filter((marker) => closureText.includes(marker))
    if (included.length > 0) {
      throw new Error(
        `${framework} command module ${relativeFile} statically pulls feedback containers: ${included.join(', ')}`
      )
    }
  }
}

export async function verifyFrameworkImperativeIsolation(tempDir) {
  const happyDomPath = path.dirname(
    realPathOrResolved(createRequire(import.meta.url).resolve('happy-dom/package.json'))
  )

  for (const framework of ['vue', 'react']) {
    const pkgName = `@expcat/tigercat-${framework}`
    const pkgDir = path.join(tempDir, 'node_modules', '@expcat', `tigercat-${framework}`)
    const implModuleFiles = findFeedbackImplModules(pkgDir)

    const graphs = {
      rootContainers: await bundleImperativeIsolationGraph(
        tempDir,
        pkgDir,
        framework,
        'root-containers',
        `import { MessageContainer, NotificationContainer } from '${pkgName}'; globalThis.__tc = [MessageContainer, NotificationContainer];`
      ),
      subpathContainers: await bundleImperativeIsolationGraph(
        tempDir,
        pkgDir,
        framework,
        'subpath-containers',
        `import { MessageContainer } from '${pkgName}/MessageContainer'; import { NotificationContainer } from '${pkgName}/NotificationContainer'; globalThis.__tc = [MessageContainer, NotificationContainer];`
      ),
      rootCommands: await bundleImperativeIsolationGraph(
        tempDir,
        pkgDir,
        framework,
        'root-commands',
        `import { Message, notification } from '${pkgName}'; globalThis.__tc = [Message, notification];`
      ),
      subpathCommands: await bundleImperativeIsolationGraph(
        tempDir,
        pkgDir,
        framework,
        'subpath-commands',
        `import { Message } from '${pkgName}/Message'; import { notification } from '${pkgName}/notification'; globalThis.__tc = [Message, notification];`
      )
    }

    assertImperativeStaticGraph({
      label: `${pkgName} root container exports`,
      graph: graphs.rootContainers,
      implModuleFiles,
      requireDynamicImpl: false,
      forbidContainerDom: false
    })
    assertImperativeStaticGraph({
      label: `${pkgName} container subpaths`,
      graph: graphs.subpathContainers,
      implModuleFiles,
      requireDynamicImpl: false,
      forbidContainerDom: false
    })
    assertImperativeStaticGraph({
      label: `${pkgName} root command entry`,
      graph: graphs.rootCommands,
      implModuleFiles,
      requireDynamicImpl: true,
      forbidContainerDom: true
    })
    assertImperativeStaticGraph({
      label: `${pkgName} command subpaths`,
      graph: graphs.subpathCommands,
      implModuleFiles,
      requireDynamicImpl: true,
      forbidContainerDom: true
    })

    await assertImperativeImplStaticClosures(tempDir, pkgDir, framework, implModuleFiles)
    await runImperativeRuntimeIsolationProbe(
      tempDir,
      framework,
      pkgName,
      happyDomPath,
      implModuleFiles
    )
  }
}

const imperativeRuntimeProbeSource = `
import assert from 'node:assert/strict'
import { realpathSync } from 'node:fs'
import { createRequire, registerHooks } from 'node:module'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const [framework, happyDomPackageJson, rootDir, implFilesJson] = process.argv.slice(1)
const pkgName = '@expcat/tigercat-' + framework
const { Window } = createRequire(happyDomPackageJson)('happy-dom')
const window = new Window({ url: 'http://localhost/' })
for (const key of [
  'document', 'HTMLElement', 'Element', 'Node', 'SVGElement', 'MutationObserver',
  'requestAnimationFrame', 'cancelAnimationFrame', 'getComputedStyle',
  'CustomEvent', 'Event', 'KeyboardEvent', 'MouseEvent'
]) {
  if (window[key] !== undefined) {
    globalThis[key] =
      typeof window[key] === 'function' && !/^[A-Z]/.test(key)
        ? window[key].bind(window)
        : window[key]
  }
}
globalThis.window = window

const implFilesLoaded = new Set()
const implModuleFiles = new Set(JSON.parse(implFilesJson))
registerHooks({
  load(url, context, next) {
    const result = next(url, context)
    if (url.startsWith('file:')) {
      const real = realpathSync(fileURLToPath(url))
      if (implModuleFiles.has(real)) implFilesLoaded.add(real)
    }
    return result
  }
})

const delay = (ms) => new Promise((resolveDelay) => setTimeout(resolveDelay, ms))
async function flush() {
  await Promise.resolve()
  await Promise.resolve()
  if (framework === 'vue') {
    const vueMod = await import(import.meta.resolve('vue', pathToFileURL(path.join(rootDir, 'package.json')).href))
    await vueMod.nextTick()
  }
  await new Promise((resolveFrame) => requestAnimationFrame(() => resolveFrame()))
  await Promise.resolve()
}
async function waitFor(condition, label) {
  const startedAt = Date.now()
  while (Date.now() - startedAt < 5000) {
    await flush()
    if (condition()) return
    await delay(20)
  }
  throw new Error('Timed out waiting for ' + label)
}

function assertColdIsolated(label) {
  assert.equal(implFilesLoaded.size, 0, label + ': command implementation loaded: ' + [...implFilesLoaded].join(', '))
  assert.equal(document.body.childNodes.length, 0, label + ': mutated document.body before mount')
  assert.equal(
    document.querySelectorAll('[data-tiger-message-container], [data-tiger-notification-container], [data-tiger-feedback-host]').length,
    0,
    label + ': created feedback host DOM before mount'
  )
}

const contSub = await Promise.all([
  import(pkgName + '/MessageContainer'),
  import(pkgName + '/NotificationContainer')
])
assert.ok(['object', 'function'].includes(typeof contSub[0].MessageContainer))
await delay(80)
await flush()
assertColdIsolated('cold container subpath import')

const [rootMod, msgSub, notifSub] = await Promise.all([
  import(pkgName),
  import(pkgName + '/Message'),
  import(pkgName + '/notification')
])
assert.equal(typeof rootMod.Message?.info, 'function')
assert.equal(typeof msgSub.Message?.info, 'function')
assert.equal(typeof notifSub.notification?.info, 'function')
await delay(100)
await flush()
assertColdIsolated('cold root and command subpath import')

const { ConfigProvider } = await import(pkgName + '/ConfigProvider')
const mountNode = document.createElement('div')
document.body.append(mountNode)
let unmount = () => {}
if (framework === 'vue') {
  const { createApp, h } = await import(
    import.meta.resolve('vue', pathToFileURL(path.join(rootDir, 'package.json')).href)
  )
  const app = createApp({ render: () => h(ConfigProvider, null, () => h('span', 'provider-child')) })
  app.mount(mountNode)
  unmount = () => app.unmount()
} else {
  const React = await import('react')
  const { createRoot } = await import('react-dom/client')
  const reactRoot = createRoot(mountNode)
  reactRoot.render(
    React.createElement(ConfigProvider, null, React.createElement('span', null, 'provider-child'))
  )
  unmount = () => reactRoot.unmount()
}
await waitFor(() => mountNode.textContent.includes('provider-child'), 'ConfigProvider mount')
await flush()
assert.equal(document.querySelectorAll('[data-tiger-feedback-host]').length, 1)
assert.equal(implFilesLoaded.size, 0, 'mounting ConfigProvider alone loaded command implementation')
assert.equal(document.querySelectorAll('[data-tiger-message]').length, 0)
assert.equal(document.querySelectorAll('[data-tiger-notification]').length, 0)

const messageTag = 'isolated-root-message-' + framework
const noticeTag = 'isolated-subpath-notice-' + framework
let closedCount = 0
const closeMessage = rootMod.Message.info({
  content: messageTag,
  duration: 0,
  onClose: () => closedCount++
})
notifSub.notification.info({ title: noticeTag, duration: 0 })
await waitFor(() => {
  const host = document.querySelector('[data-tiger-feedback-host]')
  return Boolean(host && host.textContent.includes(messageTag) && host.textContent.includes(noticeTag))
}, 'open renders feedback inside the mounted ConfigProvider host')
assert.ok(implFilesLoaded.size >= 2, 'open should load Message and notification implementations')

closeMessage()
await waitFor(
  () => !document.querySelector('[data-tiger-feedback-host]')?.textContent.includes(messageTag),
  'close handle removes message from DOM'
)
assert.ok(closedCount >= 1, 'onClose fires when close handle removes message')
notifSub.notification.clear()
await waitFor(
  () => document.querySelectorAll('[data-tiger-notification]').length === 0,
  'notification.clear removes notifications from DOM'
)

unmount()
await flush()
window.close()
console.log(JSON.stringify({ ok: true, loadedImplModules: implFilesLoaded.size, closedCount }))
process.exit(0)
`

async function runImperativeRuntimeIsolationProbe(
  tempDir,
  framework,
  pkgName,
  happyDomPath,
  implModuleFiles
) {
  const happyDomPackageJson = path.join(happyDomPath, 'package.json')
  try {
    const { stdout } = await execFileAsync(
      process.execPath,
      [
        '--input-type=module',
        '-e',
        imperativeRuntimeProbeSource,
        framework,
        happyDomPackageJson,
        tempDir,
        JSON.stringify([...implModuleFiles])
      ],
      { cwd: tempDir, timeout: 30_000, env: { ...process.env, NODE_NO_WARNINGS: '1' } }
    )
    const line = String(stdout).trim().split('\n').filter(Boolean).at(-1)
    const result = JSON.parse(line ?? '{}')
    if (result.ok !== true) {
      throw new Error('unexpected probe result: ' + String(stdout))
    }
  } catch (error) {
    const stderr = typeof error?.stderr === 'string' ? error.stderr.trim() : ''
    throw new Error(
      `${pkgName} installed runtime isolation probe failed: ${stderr || (error instanceof Error ? error.message : String(error))}`,
      { cause: error }
    )
  }
}

function createCommandEnv(command, extraEnv = {}) {
  const env = {
    ...process.env,
    NEXT_TELEMETRY_DISABLED: '1',
    NUXT_TELEMETRY_DISABLED: '1',
    ...extraEnv
  }

  if (command === 'npm') {
    stripNpmConfigEnv(env)
    env.NODE_OPTIONS = appendNodeOption(env.NODE_OPTIONS, '--no-deprecation')
  }

  return env
}

function stripNpmConfigEnv(env) {
  for (const key of Object.keys(env)) {
    const normalizedKey = key.toLowerCase().replace(/_/g, '-')

    if (!normalizedKey.startsWith('npm-config-')) {
      continue
    }

    const suffix = normalizedKey.slice('npm-config-'.length)
    if (npmEnvSuffixesToStrip.has(suffix)) {
      delete env[key]
    }
  }
}

function appendNodeOption(existingValue, option) {
  if (!existingValue) {
    return option
  }

  const parts = existingValue.split(/\s+/).filter(Boolean)
  if (parts.includes(option)) {
    return existingValue
  }

  return `${existingValue} ${option}`
}
