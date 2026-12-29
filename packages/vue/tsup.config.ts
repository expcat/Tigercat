import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'tsup'
import {
  buildFrameworkTsupEntries,
  createLazyLoadingBarHostPlugin,
  loadPublicComponentExports
} from '../../scripts/lib/public-components.mjs'
import { sideEffectFreeChunks } from '../../scripts/lib/side-effect-free-chunks.mjs'

const root = fileURLToPath(new URL('../..', import.meta.url))
const indexContent = readFileSync(new URL('./src/index.ts', import.meta.url), 'utf8')
const components = loadPublicComponentExports(root).vue

const external = ['vue']

export default defineConfig({
  entry: buildFrameworkTsupEntries(components, 'vue', indexContent),
  format: ['esm'],
  dts: {
    compilerOptions: {
      rootDir: '..'
    }
  },
  clean: true,
  onSuccess: async () => {
    execFileSync(
      process.execPath,
      [
        fileURLToPath(new URL('../../scripts/rewrite-framework-root-index.mjs', import.meta.url)),
        'vue'
      ],
      { stdio: 'inherit' }
    )
  },
  splitting: true,
  plugins: [sideEffectFreeChunks()],
  esbuildPlugins: [createLazyLoadingBarHostPlugin()],
  external
})
