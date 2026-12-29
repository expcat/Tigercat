/**
 * @vitest-environment node
 */
import { expect, it } from 'vitest'
import { sideEffectFreeChunks } from '../../scripts/lib/side-effect-free-chunks.mjs'

it('drops only bare local split-chunk imports from side-effect-free entry wrappers', async () => {
  const plugin = sideEffectFreeChunks()
  const kept = [
    'import { foo } from "../chunk-ABCDEFGH.mjs";',
    'import "./init.js";',
    'import "chunk-ABCDEFGH.js";',
    'export { bar } from "./chunk-ABCDEFGH.js";',
    'export const lazy = () => import("./chunk-XYZ12345.js");',
    'export const example = `import "./chunk-XYZ12345.js";`;'
  ].join('\n')
  const code = 'import "./chunk-XYZ12345.js";\nimport "../chunk-ABCDEFGH.mjs";\n' + kept
  const entry = { entryPoint: 'src/components/Button.ts', path: 'dist/components/Button.mjs' }
  expect(await plugin.renderChunk(code, entry)).toEqual({ code: kept })
  expect(await plugin.renderChunk(kept, entry)).toBeUndefined()
  const chunk = { entryPoint: undefined, path: 'dist/chunk-ABCDEFGH.mjs' }
  expect(await plugin.renderChunk(code, chunk)).toBeUndefined()
})
