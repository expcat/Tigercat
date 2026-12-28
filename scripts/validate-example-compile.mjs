#!/usr/bin/env node

import { basename, dirname, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createJiti } from 'jiti'
import { collectFiles, readText } from './utils/files.mjs'
import { c } from './utils/term.mjs'

const jiti = createJiti(import.meta.url, {
  alias: {
    '@demo-shared': resolve(dirname(fileURLToPath(import.meta.url)), '../examples/example/shared')
  }
})
const { compileDemoBundle, transformModule } = await jiti.import(
  '../examples/example/shared/playground/compiler-utils.ts'
)
const { compileFile: compileVueDemoFile } = await jiti.import(
  '../examples/example/vue3/src/playground/vue-sfc.ts'
)

// Use the exact same per-file compiler as each framework's compiler.worker.ts.
export function compileExampleFile(framework, filename, source) {
  if (framework === 'Vue') return compileVueDemoFile(filename, source)
  return {
    code: transformModule(source, { filename, jsx: /\.[jt]sx$/.test(filename) }),
    css: ''
  }
}

export function compileExampleBundle(framework, bundle) {
  return compileDemoBundle({
    bundle,
    compileFile: (filename, source) => compileExampleFile(framework, filename, source)
  })
}

const frameworks = [
  { name: 'React', root: 'examples/example/react/src/examples', entry: 'App.tsx' },
  { name: 'Vue', root: 'examples/example/vue3/src/examples', entry: 'App.vue' }
]

function displayPath(path) {
  return relative(process.cwd(), path).split(sep).join('/')
}

export async function runExampleCompileCheck() {
  const failures = []
  const counts = { React: 0, Vue: 0 }

  for (const framework of frameworks) {
    const metadataFiles = collectFiles(framework.root, ['.json'])
      .filter((file) => basename(file) === 'demo.json')
      .sort()

    for (const metadataFile of metadataFiles) {
      const path = displayPath(metadataFile)
      const directory = dirname(metadataFile)
      try {
        const meta = JSON.parse(readText(metadataFile))
        const files = {}
        for (const file of collectFiles(directory, [
          '.ts',
          '.tsx',
          '.js',
          '.jsx',
          '.vue',
          '.css',
          '.json'
        ])) {
          if (basename(file) === 'demo.json') continue
          files[`/${basename(file)}`] = readText(file)
        }
        const entry = `/${meta.entry}`
        await compileExampleBundle(framework.name, {
          entry,
          files,
          sourceHash: 'check'
        })
        counts[framework.name]++
      } catch (error) {
        failures.push(`${path}: ${error instanceof Error ? error.message : String(error)}`)
      }
    }
  }

  if (failures.length > 0) {
    console.error(c('red', 'Example compile validation failed:'))
    for (const failure of failures) console.error(`- ${failure}`)
    process.exitCode = 1
    return counts
  }

  console.log(
    c(
      'green',
      `Example compile validation passed (${counts.React} React + ${counts.Vue} Vue examples).`
    )
  )
  return counts
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await runExampleCompileCheck()
}
