import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'

import {
  buildFrameworkPackageSubpathFacts,
  loadPublicComponentExports
} from './scripts/lib/public-components.mjs'

const publicComponents = loadPublicComponentExports(__dirname)

// Per-component subpath aliases so a spec can import `@expcat/tigercat-vue/Button`
// instead of the root barrel, which re-evaluates all public components in every
// file. Generated from the same facts `pnpm exports:check` syncs into each
// package's `exports` map, so a spec can only reach a genuinely published
// subpath. Vite matches string aliases by prefix and takes the first hit, so
// these must be spread ahead of the root-package aliases below.
function buildSubpathAliases(framework: 'vue' | 'react') {
  return Object.fromEntries(
    buildFrameworkPackageSubpathFacts(publicComponents[framework]).map(({ subpath, target }) => [
      `@expcat/tigercat-${framework}/${subpath.replace(/^\.\//, '')}`,
      resolve(__dirname, `./packages/${framework}/src/components/${target}`)
    ])
  )
}

function buildHookAliases(framework: 'vue' | 'react') {
  const hookDir = framework === 'vue' ? 'composables' : 'hooks'
  const names =
    framework === 'vue'
      ? [
          'useDrag',
          'useFormController',
          'useChartInteraction',
          'useResponsiveChartSize',
          'useFullscreen'
        ]
      : [
          'useDrag',
          'useControlledState',
          'useFormController',
          'useChartInteraction',
          'useResponsiveChartSize',
          'useFullscreen'
        ]
  return Object.fromEntries(
    names.map((name) => [
      `@expcat/tigercat-${framework}/${name}`,
      resolve(__dirname, `./packages/${framework}/src/${hookDir}/${name}`)
    ])
  )
}

function buildNotificationAliases() {
  return {
    '@expcat/tigercat-vue/notification': resolve(
      __dirname,
      './packages/vue/src/components/NotificationRoot.ts'
    ),
    '@expcat/tigercat-react/notification': resolve(
      __dirname,
      './packages/react/src/components/NotificationRoot.tsx'
    )
  }
}

const testAliases = {
  '@expcat/tigercat-core/locales': resolve(__dirname, './packages/core/src/utils/i18n/locales'),
  '@expcat/tigercat-core/icons': resolve(__dirname, './packages/core/src/utils/icons'),
  ...buildSubpathAliases('vue'),
  ...buildSubpathAliases('react'),
  ...buildHookAliases('vue'),
  ...buildHookAliases('react'),
  ...buildNotificationAliases(),
  '@expcat/tigercat-core': resolve(__dirname, './packages/core/src'),
  '@expcat/tigercat-vue': resolve(__dirname, './packages/vue/src'),
  '@expcat/tigercat-react': resolve(__dirname, './packages/react/src'),
  '@expcat/tigercat-cli': resolve(__dirname, './packages/cli/src'),
  '@expcat/tigercat-mcp': resolve(__dirname, './packages/mcp/src'),
  // Example apps resolve this in their own Vite config. Specs that render
  // those SFCs need the same prefix.
  '@demo-shared': resolve(__dirname, './examples/example/shared')
}

// Specs that must run in the `forks` pool, i.e. their own process.
// - cli.spec.ts calls `process.chdir()`, which worker threads do not support.
// - The imperative-API specs mount process-global Message/Notification
//   containers and drive real timers, so they are sensitive to the event-loop
//   contention a shared worker thread brings.
// - imperative-side-effects.spec.ts must also explicitly await the root
//   entry's lazy imports inside async `act`; fork isolation alone did not
//   eliminate its mount timeout.
const FORK_ONLY_SPECS = [
  'tests/core/cli.spec.ts',
  'tests/core/imperative-side-effects.spec.ts',
  'tests/react/Notification.spec.tsx',
  'tests/vue/Message.spec.ts',
  'tests/vue/Notification.spec.ts'
]

// Dual-framework axe/ARIA regressions. Default `pnpm test` skips them; run via
// `pnpm test:a11y`. Their helpers scan by file path (see
// `tests/utils/a11y-helpers.ts`), so selecting them never turns on the
// per-component scans of other specs in the same run. Those need an explicit
// `TIGER_A11Y=1` from the caller.
const A11Y_SUITE_SPECS = [
  'tests/core/a11y-aa-regression.spec.tsx',
  'tests/core/a11y-interactive-regression.spec.tsx',
  'tests/core/composite-a11y-roles.spec.tsx'
]

// The same imperative-API specs are kept out of the coverage run and executed
// on their own by `pnpm test:special`. Declared here rather than as CLI
// `--exclude` flags because `projects` does not inherit CLI include/exclude.
const COVERAGE_EXCLUDED_SPECS = FORK_ONLY_SPECS.slice(1)

const isCoverageRun = process.argv.includes('--coverage')
// Only decides collection: the dedicated a11y specs stay excluded unless the
// caller selects them by path (`pnpm test:a11y`, `pnpm test:group:core` or an
// explicit file argument). It must not set process-level environment.
const isA11ySuiteRun = process.argv.some((arg) =>
  /a11y-aa-regression|a11y-interactive-regression|composite-a11y-roles/.test(arg)
)
// The unit project never runs fork-only specs. The fork-only project drops the
// coverage-excluded ones when coverage is on, so a coverage run pays for a
// single fork (`cli.spec.ts`) and `pnpm test:special` re-runs the four
// excluded specs.
const forkOnlyInclude = isCoverageRun
  ? FORK_ONLY_SPECS.filter((spec) => !COVERAGE_EXCLUDED_SPECS.includes(spec))
  : FORK_ONLY_SPECS

const sharedTestOptions = {
  globals: true,
  forbidOnly: true,
  environment: 'happy-dom' as const,
  setupFiles: ['./tests/setup.ts'],
  // Benchmark mode replaces each project's test globs. Keep local checkout
  // copies outside benchmarks/ out of both project runs.
  benchmark: {
    include: ['benchmarks/**/*.bench.{js,ts}']
  }
}

export default defineConfig({
  plugins: [vue()],
  test: {
    ...sharedTestOptions,
    include: ['tests/**/*.{test,spec}.{js,ts,tsx}'],
    // `threads` reuses worker threads instead of forking a process per file,
    // which cuts the framework start-up overhead that dominates this suite
    // (measured 2026-07-26: 72.6s -> 52.5s wall on the full run). File-level
    // isolation is kept, so specs still may not depend on execution order.
    projects: [
      {
        plugins: [vue()],
        test: {
          ...sharedTestOptions,
          name: 'unit',
          pool: 'threads',
          include: ['tests/**/*.{test,spec}.{js,ts,tsx}'],
          exclude: [...FORK_ONLY_SPECS, ...(isA11ySuiteRun ? [] : A11Y_SUITE_SPECS)]
        },
        resolve: { alias: testAliases }
      },
      {
        plugins: [vue()],
        test: {
          ...sharedTestOptions,
          name: 'fork-only',
          pool: 'forks',
          include: forkOnlyInclude
        },
        resolve: { alias: testAliases }
      }
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text'],
      exclude: ['node_modules/', 'tests/', 'dist/', '**/*.d.ts', '**/*.config.*', '**/__mocks__'],
      // Conservative floors set ~5pts below the measured baseline
      // (lines 90.3 / statements 88.5 / functions 89.8 / branches 81.9) so normal
      // drift stays green while regressions (deleted tests, large untested additions) trip the gate.
      thresholds: {
        lines: 85,
        statements: 83,
        functions: 84,
        branches: 76
      }
    }
  },
  resolve: { alias: testAliases }
})
