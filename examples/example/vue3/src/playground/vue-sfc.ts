import { compileScript, compileStyle, compileTemplate, parse } from '@vue/compiler-sfc'

import { transformModule } from '@demo-shared/playground/compiler-utils'

function hashText(value: string): string {
  let hash = 2166136261
  for (let index = 0; index < value.length; index++) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(36)
}

// Compile a single-file component to plain JavaScript + collected CSS, erasing
// TypeScript with the same transform applied to standalone script files.
export function compileVueFile(filename: string, source: string): { code: string; css: string } {
  const parsed = parse(source, { filename })
  if (parsed.errors.length > 0) throw parsed.errors[0]

  const descriptor = parsed.descriptor
  const id = hashText(`${filename}:${source}`)
  let code: string

  if (descriptor.script || descriptor.scriptSetup) {
    const script = compileScript(descriptor, {
      id,
      inlineTemplate: true,
      genDefaultAs: '__sfc__'
    })
    code = script.content
  } else if (descriptor.template) {
    const template = compileTemplate({
      id,
      filename,
      source: descriptor.template.content,
      scoped: descriptor.styles.some((style) => style.scoped)
    })
    if (template.errors.length > 0) throw template.errors[0]
    code = `${template.code.replace('export function render', 'function render')}\nconst __sfc__ = { render }`
  } else {
    code = 'const __sfc__ = {}'
  }

  code += '\nexport default __sfc__'

  if (descriptor.styles.some((style) => style.scoped)) {
    code += `\n__sfc__.__scopeId = "data-v-${id}"`
  }

  const css = descriptor.styles
    .map((style, index) => {
      if (style.lang && style.lang !== 'css') {
        throw new Error(`浏览器示例仅支持原生 CSS，不支持 <style lang="${style.lang}">`)
      }
      const result = compileStyle({
        id: `data-v-${id}`,
        filename: `${filename}?style=${index}`,
        source: style.content,
        scoped: style.scoped
      })
      if (result.errors.length > 0) throw result.errors[0]
      return result.code
    })
    .join('\n')

  return { code: transformModule(code, { filename, jsx: false }), css }
}

// Shared per-file compiler used by both the browser worker and the offline
// example compile check so both accept and reject the same module output.
export function compileFile(filename: string, source: string): { code: string; css: string } {
  if (filename.endsWith('.vue')) {
    return compileVueFile(filename, source)
  }
  return {
    code: transformModule(source, { filename, jsx: false }),
    css: ''
  }
}
