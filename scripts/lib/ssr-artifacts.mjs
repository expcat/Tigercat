import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { collectFiles } from '../utils/files.mjs'

const ROOT_HTML_MARKERS = ['保存', 'tiger-bar-grad-', 'url(#']
const DATE_INPUT_VALUE_RE = /(?:^|\s)value\s*=\s*(?:"2024-01-15"|'2024-01-15')(?=\s|\/?$)/i
const INPUT_TAG_RE = /<input\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi

function readRootMarkup(htmlDir) {
  const html = readFileSync(join(htmlDir, 'index.html'), 'utf8')
  return html.replace(/<!--[\s\S]*?-->/g, '').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
}

function hasDateInput(markup) {
  const tags = markup.match(INPUT_TAG_RE) ?? []
  return tags.some((tag) => {
    const attributes = tag.slice('<input'.length, tag.endsWith('/>') ? -2 : -1)
    return DATE_INPUT_VALUE_RE.test(attributes)
  })
}

export function assertSsrArtifacts(framework, directory) {
  const htmlDir = join(directory, framework === 'next' ? '.next/server/app' : '.output/public')
  const cssDir = join(directory, framework === 'next' ? '.next/static' : '.output/public/_nuxt')
  const rootMarkup = readRootMarkup(htmlDir)
  const css = collectFiles(cssDir, ['.css'])
    .map((file) => readFileSync(file, 'utf8'))
    .join('\n')
  if (!hasDateInput(rootMarkup)) {
    throw new Error(`${framework} SSR root page is missing date input value="2024-01-15"`)
  }
  for (const [kind, content, markers] of [
    ['HTML', rootMarkup, ROOT_HTML_MARKERS],
    ['CSS', css, ['--tiger-primary']]
  ]) {
    const missing = markers.filter((marker) => !content.includes(marker))
    if (missing.length > 0) {
      throw new Error(`${framework} SSR ${kind} is missing: ${missing.join(', ')}`)
    }
  }
}
