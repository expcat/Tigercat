import { init, parse } from 'es-module-lexer'

// Only for the Core, Vue and React packages, which declare sideEffects: false.
// Splitting emits extra bare imports of shared chunks in the entry wrappers.
// esbuild drops those imports (and warns) when a consumer bundles the package.
export function sideEffectFreeChunks() {
  return {
    name: 'tigercat-side-effect-free-chunks',
    async renderChunk(code, { entryPoint, path }) {
      if (!entryPoint || !/\.m?js$/.test(path)) return
      await init
      const [imports] = parse(code)
      let output = ''
      let start = 0
      for (const { d, n, ss, se } of imports) {
        if (d !== -1 || !/^(?:\.\.?\/)+chunk-[A-Z0-9]+\.m?js$/.test(n)) continue
        if (!/^import\s*['"]/.test(code.slice(ss, se))) continue
        output += code.slice(start, ss)
        start = code[se] === ';' ? se + 1 : se
        if (code[start] === '\n') start++
      }
      if (start) return { code: output + code.slice(start) }
    }
  }
}
