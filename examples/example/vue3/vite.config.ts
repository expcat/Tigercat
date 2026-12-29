import path from 'node:path'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import {
  playgroundRuntimePlugin,
  type PlaygroundRuntimeEntry
} from '../shared/playground/vite-runtime-plugin.ts'
import {
  buildFrameworkPackageSubpathFacts,
  loadPublicComponentExports
} from '../../../scripts/lib/public-components.mjs'

const workspaceRoot = path.resolve(import.meta.dirname, '../../..')
const vueComponentsDir = path.resolve(workspaceRoot, 'packages/vue/src/components')
const vueComponentAlias = (component: string) => path.resolve(vueComponentsDir, component)
const componentAliases = buildFrameworkPackageSubpathFacts(
  loadPublicComponentExports(workspaceRoot).vue
)
  .filter((fact) => fact.component !== fact.target)
  .map((fact) => ({
    find: `@expcat/tigercat-vue/${fact.component}`,
    replacement: vueComponentAlias(fact.target)
  }))
const sharedPlaygroundDir = path.resolve(import.meta.dirname, '../shared/playground')
const runtimeEntry = (file: string, devUrl: string): PlaygroundRuntimeEntry => ({ file, devUrl })
const runtimeEntries = {
  framework: runtimeEntry(
    path.resolve(import.meta.dirname, 'src/playground/runtime-vue.ts'),
    '/src/playground/runtime-vue.ts'
  ),
  tigercat: runtimeEntry(
    path.resolve(import.meta.dirname, 'src/playground/runtime-tigercat.ts'),
    '/src/playground/runtime-tigercat.ts'
  ),
  core: runtimeEntry(
    path.resolve(import.meta.dirname, 'src/playground/runtime-core.ts'),
    '/src/playground/runtime-core.ts'
  ),
  iconsRegistry: runtimeEntry(
    path.resolve(sharedPlaygroundDir, 'runtime-icons-registry.ts'),
    `/@fs/${path.resolve(sharedPlaygroundDir, 'runtime-icons-registry.ts').replace(/^\//, '')}`
  ),
  shared: runtimeEntry(
    path.resolve(sharedPlaygroundDir, 'runtime-shared.ts'),
    `/@fs/${path.resolve(sharedPlaygroundDir, 'runtime-shared.ts').replace(/^\//, '')}`
  ),
  tailwind: runtimeEntry(
    path.resolve(sharedPlaygroundDir, 'runtime-tailwind.ts'),
    `/@fs/${path.resolve(sharedPlaygroundDir, 'runtime-tailwind.ts').replace(/^\//, '')}`
  )
}

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  base: command === 'serve' ? '/' : '/Tigercat/vue/',
  plugins: [
    playgroundRuntimePlugin(runtimeEntries, {
      packageName: '@expcat/tigercat-vue'
    }),
    vue(),
    tailwindcss()
  ],
  build: {
    chunkSizeWarningLimit: 650
  },
  resolve: {
    alias: [
      { find: '@demo-shared', replacement: path.resolve(import.meta.dirname, '../shared') },
      ...componentAliases,
      {
        find: /^@expcat\/tigercat-vue\/(.+)$/,
        replacement: `${vueComponentsDir}/$1`
      },
      {
        find: '@expcat/tigercat-vue',
        replacement: path.resolve(workspaceRoot, 'packages/vue/src/index.ts')
      },

      {
        find: '@expcat/tigercat-core/icons/common',
        replacement: path.resolve(workspaceRoot, 'packages/core/src/utils/icons/common.ts')
      },
      {
        find: '@expcat/tigercat-core/icons/picker',
        replacement: path.resolve(workspaceRoot, 'packages/core/src/utils/icons/picker.ts')
      },
      {
        find: '@expcat/tigercat-core/icons/status',
        replacement: path.resolve(workspaceRoot, 'packages/core/src/utils/icons/status.ts')
      },
      {
        find: '@expcat/tigercat-core/icons/table',
        replacement: path.resolve(workspaceRoot, 'packages/core/src/utils/icons/table.ts')
      },
      {
        find: '@expcat/tigercat-core/icons/registry',
        replacement: path.resolve(workspaceRoot, 'packages/core/src/utils/icons/registry.ts')
      },
      {
        find: '@expcat/tigercat-core/utils/table-export',
        replacement: path.resolve(workspaceRoot, 'packages/core/src/utils/table-export.ts')
      },
      {
        find: '@expcat/tigercat-core/workflow-designer',
        replacement: path.resolve(workspaceRoot, 'packages/core/src/workflow-designer.ts')
      },
      {
        find: '@expcat/tigercat-core/schema-form',
        replacement: path.resolve(workspaceRoot, 'packages/core/src/schema-form.ts')
      },

      {
        find: '@expcat/tigercat-core/utils/data-export',
        replacement: path.resolve(workspaceRoot, 'packages/core/src/utils/data-export.ts')
      },
      {
        find: /^@expcat\/tigercat-core\/locales\/(.+)$/,
        replacement: path.resolve(workspaceRoot, 'packages/core/src/utils/i18n/locales/$1.ts')
      },
      {
        find: '@expcat/tigercat-core',
        replacement: path.resolve(workspaceRoot, 'packages/core/src/index.ts')
      }
    ]
  },
  server: {
    port: 5173,
    cors: true,
    fs: {
      allow: [path.resolve(import.meta.dirname, '..'), workspaceRoot]
    }
  }
}))
