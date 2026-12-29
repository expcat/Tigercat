import { defineConfig } from 'tsup'
import { buildCoreTsupEntries } from '../../scripts/lib/public-components.mjs'
import { sideEffectFreeChunks } from '../../scripts/lib/side-effect-free-chunks.mjs'

export default defineConfig({
  entry: buildCoreTsupEntries(),
  format: ['esm'],
  dts: true,
  clean: true,
  sourcemap: false,
  splitting: true,
  plugins: [sideEffectFreeChunks()],
  // esbuild writes ASCII by default and turns every non-ASCII character of the
  // locale dictionaries into a six-byte `\uXXXX` escape. Ship UTF-8 instead and
  // let the consuming bundler choose its own output charset.
  esbuildOptions(options) {
    options.charset = 'utf8'
  }
})
