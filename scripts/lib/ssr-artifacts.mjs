import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Window } from 'happy-dom'
import { collectFiles } from '../utils/files.mjs'

const ROOT_HTML_MARKERS = ['保存', 'tiger-bar-grad-', 'url(#']

function readRootMarkup(htmlDir) {
  const html = readFileSync(join(htmlDir, 'index.html'), 'utf8')
  return html.replace(/<!--[\s\S]*?-->/g, '').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
}

function hasDateInput(markup) {
  const window = new Window()
  try {
    // Parse inert markup so quoted text cannot masquerade as an input or attribute.
    const template = window.document.createElement('template')
    template.innerHTML = markup
    const inputs = template.content.querySelectorAll('input[value="2024-01-15"]')
    return Array.from(inputs).some((input) => !input.closest('textarea, title, style, noscript'))
  } finally {
    window.close()
  }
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
