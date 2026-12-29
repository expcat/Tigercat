/**
 * @vitest-environment node
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { assertSsrArtifacts } from '../../scripts/lib/ssr-artifacts.mjs'

const tempDirs: string[] = []
const intro = '<p>formatted input (2024-01-15 with format yyyy-MM-dd)</p>'
const markers =
  '<button>保存</button><svg><linearGradient id="tiger-bar-grad-0"/><rect fill="url(#tiger-bar-grad-0)"/></svg>'
const input = '<input type="text" value="2024-01-15">'

interface ArtifactTree {
  rootHtml?: string
  extraHtml?: Record<string, string>
  css?: string
}

function createArtifactDir(framework: string, tree: ArtifactTree): string {
  const dir = mkdtempSync(join(tmpdir(), 'tigercat-ssr-artifacts-'))
  tempDirs.push(dir)
  const files: Record<string, string> = {
    ...(framework === 'next'
      ? { '.next/static/app.css': tree.css ?? ':root{--tiger-primary:#1677ff}' }
      : { '.output/public/_nuxt/app.css': tree.css ?? ':root{--tiger-primary:#1677ff}' })
  }
  const htmlDir = framework === 'next' ? '.next/server/app' : '.output/public'
  if (tree.rootHtml !== undefined) files[`${htmlDir}/index.html`] = tree.rootHtml
  for (const [name, html] of Object.entries(tree.extraHtml ?? {})) {
    files[`${htmlDir}/${name}.html`] = html
  }
  for (const [rel, content] of Object.entries(files)) {
    const full = join(dir, rel)
    mkdirSync(dirname(full), { recursive: true })
    writeFileSync(full, content)
  }
  return dir
}

const healthyHtml = `<!doctype html><html><body>${intro}${markers}${input}</body></html>`

describe('assertSsrArtifacts', () => {
  afterEach(() => {
    for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true })
  })

  it.each(['next', 'nuxt'])('accepts the %s root page with a real date input', (framework) => {
    const dir = createArtifactDir(framework, { rootHtml: healthyHtml })
    expect(() => assertSsrArtifacts(framework, dir)).not.toThrow()
  })

  it('accepts value attribute with reordered attributes and surrounding spaces', () => {
    const reordered =
      '<input class="x" data-v="1" value = "2024-01-15" type="text"/>' +
      "<input value='2024-01-15'>"
    const dir = createArtifactDir('nuxt', {
      rootHtml: `<html><body>${markers}${reordered}</body></html>`
    })
    expect(() => assertSsrArtifacts('nuxt', dir)).not.toThrow()
  })

  it.each(['next', 'nuxt'])(
    'rejects %s when only intro copy, data-value or subpage HTML has the date',
    (framework) => {
      const dir = createArtifactDir(framework, {
        rootHtml: `<html><body>${intro}${markers}<input data-value="2024-01-15"></body></html>`,
        extraHtml: { sub: `<html><body>${input}</body></html>` }
      })
      expect(() => assertSsrArtifacts(framework, dir)).toThrow(/date input/)
    }
  )

  it.each(['next', 'nuxt'])(
    'rejects %s when the date only appears in serialized scripts or comments',
    (framework) => {
      const payload = '<script>self.__next_f.push("value=\\"2024-01-15\\"")</script>'
      const dir = createArtifactDir(framework, {
        rootHtml: `<html><body>${intro}${markers}<!-- ${input} -->${payload}</body></html>`
      })
      expect(() => assertSsrArtifacts(framework, dir)).toThrow(/date input/)
    }
  )

  it.each([
    '<input-widget value="2024-01-15"></input-widget>',
    `<input title='expected value="2024-01-15" here' value="wrong">`,
    '<textarea><input value="2024-01-15"></textarea>'
  ])('rejects a date outside the input value attribute in %s', (markup) => {
    const dir = createArtifactDir('next', { rootHtml: markers + markup })
    expect(() => assertSsrArtifacts('next', dir)).toThrow(/date input/)
  })

  it.each([
    [
      'HTML marker missing from root',
      '<input value="2024-01-15">',
      ':root{--tiger-primary:#1677ff}'
    ],
    [
      'CSS marker missing',
      `<button>保存</button><div class="tiger-bar-grad-">url(#</div>${input}`,
      ':root{--tiger-color:#1677ff}'
    ]
  ])('still rejects when %s', (_label, body, css) => {
    for (const framework of ['next', 'nuxt']) {
      const dir = createArtifactDir(framework, {
        rootHtml: `<html><body>${body}</body></html>`,
        css
      })
      expect(() => assertSsrArtifacts(framework, dir)).toThrow()
    }
  })
})
