import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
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
const reactComponentsDir = path.resolve(workspaceRoot, 'packages/react/src/components')
const reactComponentAlias = (component: string) => path.resolve(reactComponentsDir, component)
const componentAliases = buildFrameworkPackageSubpathFacts(
  loadPublicComponentExports(workspaceRoot).react
)
  .filter((fact) => fact.component !== fact.target)
  .map((fact) => ({
    find: `@expcat/tigercat-react/${fact.component}`,
    replacement: reactComponentAlias(fact.target)
  }))
const sharedPlaygroundDir = path.resolve(import.meta.dirname, '../shared/playground')
const runtimeEntry = (file: string, devUrl: string): PlaygroundRuntimeEntry => ({ file, devUrl })
const runtimeEntries = {
  framework: runtimeEntry(
    path.resolve(import.meta.dirname, 'src/playground/runtime-react.ts'),
    '/src/playground/runtime-react.ts'
  ),
  renderer: runtimeEntry(
    path.resolve(import.meta.dirname, 'src/playground/runtime-renderer.ts'),
    '/src/playground/runtime-renderer.ts'
  ),
  jsxRuntime: runtimeEntry(
    path.resolve(import.meta.dirname, 'src/playground/runtime-jsx.ts'),
    '/src/playground/runtime-jsx.ts'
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
  context: runtimeEntry(
    path.resolve(import.meta.dirname, 'src/playground/runtime-context.ts'),
    '/src/playground/runtime-context.ts'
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
  base: command === 'serve' ? '/' : '/Tigercat/react/',
  plugins: [
    playgroundRuntimePlugin(runtimeEntries, {
      packageName: '@expcat/tigercat-react'
    }),
    react(),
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
        find: /^@expcat\/tigercat-react\/(.+)$/,
        replacement: `${reactComponentsDir}/$1`
      },
      {
        find: '@expcat/tigercat-react',
        replacement: path.resolve(workspaceRoot, 'packages/react/src/index.tsx')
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
    port: 5174,
    cors: true,
    fs: {
      allow: [path.resolve(import.meta.dirname, '..'), workspaceRoot]
    }
  }
}))
