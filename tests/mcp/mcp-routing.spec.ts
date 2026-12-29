import { access, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'

import {
  extractMarkdownSection,
  loadSkillIndex,
  normalizeName
} from '../../packages/mcp/src/skill-index'
import {
  getTigercatComponent,
  routeTigercatTask,
  searchTigercat
} from '../../packages/mcp/src/router'
import {
  renderToolResult,
  TIGERCAT_SERVER_INSTRUCTIONS,
  TIGERCAT_TOOLS
} from '../../packages/mcp/src/server'
import type { SkillIndex } from '../../packages/mcp/src/types'

// vitest 统一从仓库根运行(vitest.config.ts 在根目录)。
const REPO_ROOT = process.cwd()

// 响应体积预算:回归到旧的整文件打包行为(单组件 ~37K、双组件 route ~116K)时必须报红。
const COMPONENT_BUDGET_CHARS = 14_000
const ROUTE_BUDGET_CHARS = 24_000

let index: SkillIndex

beforeAll(async () => {
  index = await loadSkillIndex(REPO_ROOT)
})

describe('normalizeName', () => {
  it('keeps CJK characters so Chinese aliases survive normalization', () => {
    expect(normalizeName('日期选择器')).toBe('日期选择器')
    expect(normalizeName('DatePicker')).toBe('datepicker')
    expect(normalizeName('表单 校验!')).toBe('表单校验')
  })
})

describe('extractMarkdownSection', () => {
  it('extracts exactly one `## Name` section', () => {
    const text = '# T\n\n## Button\n\nbody-a\n\n## ButtonGroup\n\nbody-b\n'
    expect(extractMarkdownSection(text, 'Button')).toBe('## Button\n\nbody-a\n')
    expect(extractMarkdownSection(text, 'ButtonGroup')).toBe('## ButtonGroup\n\nbody-b\n')
    expect(extractMarkdownSection(text, 'Missing')).toBeUndefined()
  })

  it('finds a props section for every indexed component (truncation regression)', async () => {
    const missing: string[] = []
    const cache = new Map<string, string>()

    for (const component of index.components.values()) {
      const path = component.references.props
      let text = cache.get(path)
      if (text === undefined) {
        text = await readFile(join(REPO_ROOT, path), 'utf8')
        cache.set(path, text)
      }
      if (extractMarkdownSection(text, component.name) === undefined) {
        missing.push(`${component.name} (${path})`)
      }
    }

    expect(missing).toEqual([])
  })

  it('finds an examples section with registered modules for every indexed component', async () => {
    const missing: string[] = []
    const cache = new Map<string, string>()
    const moduleDirs = new Set<string>()

    for (const component of index.components.values()) {
      const path = component.references.examples
      let text = cache.get(path)
      if (text === undefined) {
        text = await readFile(join(REPO_ROOT, path), 'utf8')
        cache.set(path, text)
      }
      const section = extractMarkdownSection(text, component.name)
      if (section === undefined) {
        missing.push(`${component.name} (${path})`)
        continue
      }
      const modules = [...section.matchAll(/`(examples\/example\/[^`]+)`/g)]
      expect(modules.length, component.name).toBeGreaterThan(0)
      for (const module of modules) {
        moduleDirs.add(module[1])
      }
    }

    expect(missing).toEqual([])
    for (const dir of moduleDirs) {
      await expect(access(join(REPO_ROOT, dir, 'demo.json'))).resolves.toBeUndefined()
    }
  })
})

describe('getTigercatComponent', () => {
  it('serves complete props, selected inheritance, public callbacks and registered demos', async () => {
    const props = async (component: string): Promise<string> => {
      const result = await getTigercatComponent(index, { component, framework: 'react' })
      return result.matches[0].sources.find((source) => source.path.includes('/props/'))?.text || ''
    }
    const footer = await props('Footer')
    expect(footer).toContain('[Complete props]')
    expect(footer).toContain("`size?`: `'default' | 'compact'`; default `'default'`.")
    for (const [component, count] of Object.entries({
      Space: 8,
      Popconfirm: 17,
      SchemaForm: 29,
      Gantt: 33,
      OrgChart: 25
    })) {
      expect(await props(component)).toContain(`/${count} compact props`)
    }
    for (const [component, callbacks] of Object.entries({
      ImageAnnotation: ['onChange', 'onSelect', 'onToolChange', 'onReady', 'onError'],
      Drag: ['onDragStart', 'onDragOver', 'onDrop', 'onDragEnd'],
      InfiniteScroll: ['onLoadMore'],
      MarkdownEditor: ['onChange', 'onModeChange'],
      WorkflowDetailShell: ['onSubmit', 'onDetailAction'],
      WorkflowTimeline: ['onAction']
    })) {
      const events =
        (await props(component))
          .split('\n')
          .find((line) => line.startsWith('Events/callback props:')) || ''
      for (const callback of callbacks) expect(events, component).toContain(`\`${callback}?\``)
    }
    for (const [component, paths] of Object.entries({
      QRCode: ['qrcode/01/'],
      AvatarGroup: ['avatar/03/', 'avatar/04/']
    })) {
      const result = await getTigercatComponent(index, { component, framework: 'react' })
      const examples =
        result.matches[0].sources.find((source) => source.path.includes('/examples/'))?.text || ''
      for (const path of paths) expect(examples).toContain(path)
    }
  })

  it('returns the requested component own props section, within budget', async () => {
    // Tag 的 props 落在 basic 分类文件 12KB 截断线之后,旧实现会把它整段切丢。
    const result = await getTigercatComponent(index, { component: 'Tag', framework: 'react' })

    expect(result.found).toBe(true)
    const propsSource = result.matches[0].sources.find((source) => source.section === 'Tag')
    expect(propsSource?.text).toContain('TagProps')
    expect(propsSource?.truncated).toBe(false)
    expect(JSON.stringify(result).length).toBeLessThan(COMPONENT_BUDGET_CHARS)
  })

  it('downgrades session-level shared docs to pointers without text', async () => {
    const result = await getTigercatComponent(index, { component: 'Button', framework: 'react' })
    const sources = result.matches[0].sources

    const pointerPaths = sources.filter((source) => source.text === undefined).map((s) => s.path)
    expect(pointerPaths).toContain('skills/tigercat/references/component-index.md')
    expect(pointerPaths).toContain('skills/tigercat/references/shared/patterns/common.md')
    expect(pointerPaths).toContain('skills/tigercat/references/shared/glossary.md')
  })

  it('resolves Chinese aliases', async () => {
    const result = await getTigercatComponent(index, { component: '日期选择' })
    expect(result.found).toBe(true)
    expect(result.matches.map((match) => match.component.name)).toContain('DatePicker')
  })

  it('resolves 日期选择器 and Kanban to keepers', async () => {
    const datePicker = await getTigercatComponent(index, { component: '日期选择器' })
    expect(datePicker.found).toBe(true)
    expect(datePicker.matches.map((match) => match.component.name)).toContain('DatePicker')

    const kanban = await getTigercatComponent(index, { component: 'Kanban' })
    expect(kanban.found).toBe(true)
    expect(kanban.matches.map((match) => match.component.name)).toContain('TaskBoard')
  })

  it('inlines the examples section for the requested component without truncating', async () => {
    const result = await getTigercatComponent(index, { component: 'Input', framework: 'react' })
    const examples = result.matches[0].sources.find(
      (source) => source.path.includes('/examples/') && source.section === 'Input'
    )
    expect(examples?.truncated).toBe(false)
    expect(examples?.text).toContain('## Input')
    expect(examples?.text).toContain('onChange={(next) => setValue(next)}')
    expect(examples?.text).not.toContain('event.target.value')
    expect(JSON.stringify(result).length).toBeLessThan(COMPONENT_BUDGET_CHARS)
  })

  it('routes notification as a command API, not a missing component', async () => {
    const result = await getTigercatComponent(index, { component: 'notification' })
    expect(result.found).toBe(true)
    expect(result.matches).toEqual([])
    expect(result.commandApi?.name).toBe('notification')
    expect(result.sources?.some((source) => source.path.endsWith('command-apis.md'))).toBe(true)
    expect(result.sources?.some((source) => source.path.includes('shared/props/feedback.md'))).toBe(
      false
    )
  })

  it('reads each shared reference once per multi-match request and refreshes on the next', async () => {
    const paths: string[] = []
    const originalReadText = index.source.readText
    index.source.readText = (path: string) => {
      paths.push(path)
      return originalReadText.call(index.source, path)
    }
    try {
      const first = await getTigercatComponent(index, { component: 'Grid' })
      const firstPaths = [...paths]
      expect(firstPaths.length).toBe(new Set(firstPaths).size)
      expect(
        firstPaths.filter((path) => path === 'skills/tigercat/references/react/index.md')
      ).toHaveLength(1)
      expect(
        firstPaths.filter((path) => path === 'skills/tigercat/references/vue/index.md')
      ).toHaveLength(1)

      paths.length = 0
      index.source.readText = async (path: string) => {
        paths.push(path)
        const text = await originalReadText.call(index.source, path)
        return path.endsWith('react/index.md') ? `${text}\n<!-- next request -->` : text
      }
      const second = await getTigercatComponent(index, { component: 'Grid' })
      expect(second.matches).toHaveLength(2)
      const reactSources = second.matches.map((match) =>
        match.sources.find((source) => source.path === 'skills/tigercat/references/react/index.md')
      )
      for (const source of reactSources) {
        expect(source?.text).toContain('<!-- next request -->')
      }
      expect(second.matches.map((match) => match.component.name)).toEqual(
        first.matches.map((match) => match.component.name)
      )
    } finally {
      index.source.readText = originalReadText
    }
  })
})

describe('routeTigercatTask', () => {
  it('routes an English task within budget and inlines each source only once', async () => {
    const result = await routeTigercatTask(index, {
      task: 'add a DatePicker with Form validation',
      framework: 'react'
    })

    expect(result.intent).toBe('component')
    const names = result.matches.map((match) => match.component.name)
    expect(names).toContain('DatePicker')
    expect(names).toContain('Form')

    // 正文只允许出现在顶层 sources;matches 里只留元数据,否则同一正文双份内联。
    for (const match of result.matches) {
      for (const source of match.sources) {
        expect(source.text).toBeUndefined()
      }
    }
    expect(result.sources.some((source) => typeof source.text === 'string')).toBe(true)

    // 同分类不同组件的 props 小节都要在(dedupe 键必须含 section)。
    const sections = result.sources.map((source) => source.section).filter(Boolean)
    expect(sections).toContain('DatePicker')
    expect(sections).toContain('Form')

    expect(JSON.stringify(result).length).toBeLessThan(ROUTE_BUDGET_CHARS)
  })

  it('routes a Chinese task to the same components', async () => {
    const result = await routeTigercatTask(index, {
      task: '给表单加一个带校验的日期选择器',
      framework: 'react'
    })

    expect(result.intent).toBe('component')
    const names = result.matches.map((match) => match.component.name)
    expect(names).toContain('DatePicker')
    expect(names).toContain('Form')
  })

  it('falls back to the skill index for unroutable tasks', async () => {
    const result = await routeTigercatTask(index, { task: 'zzz nothing matches here' })

    expect(result.intent).toBe('unknown')
    const fallback = result.sources.find((source) => source.path.endsWith('SKILL.md'))
    expect(fallback?.text).toContain('Tigercat')

    const topicSlugs = async (task: string): Promise<string[]> =>
      (await routeTigercatTask(index, { task })).topics.map((topic) => topic.slug)

    expect(await topicSlugs('FIGMA')).toEqual(['tokens'])
    expect(await topicSlugs('figma-file')).toEqual(['tokens'])
    expect(await topicSlugs('figma.file')).toEqual(['tokens'])
    expect(await topicSlugs('figma_file')).toEqual(['tokens'])
    expect(await topicSlugs('figma2-file')).toEqual([])
    expect(await topicSlugs('2figma')).toEqual([])
    expect(await topicSlugs('a11y-file')).toEqual(['accessibility'])
    expect(await topicSlugs('a11y2-file')).toEqual([])
    expect(await topicSlugs('暗')).toEqual([])
    expect(await topicSlugs('暗色')).toEqual(['theme'])
  })

  it('routes command APIs to the compact command-apis reference', async () => {
    const result = await routeTigercatTask(index, {
      task: 'show an imperative notification toast',
      framework: 'react'
    })

    expect(result.topics.map((topic) => topic.slug)).toContain('commandApis')
    const inlined = result.sources.filter((source) => typeof source.text === 'string')
    expect(inlined.map((source) => source.path)).toContain(
      'skills/tigercat/references/command-apis.md'
    )
    expect(inlined.some((source) => source.path.includes('shared/props/feedback.md'))).toBe(false)
    expect(JSON.stringify(result).length).toBeLessThan(ROUTE_BUDGET_CHARS)
  })

  it('does not treat selection or row as Select/Row', async () => {
    const result = await routeTigercatTask(index, {
      task: 'table with pagination and row selection',
      framework: 'vue'
    })

    const names = result.matches.map((match) => match.component.name)
    expect(names).toContain('Table')
    expect(names).toContain('Pagination')
    expect(names).not.toContain('Select')
    expect(names).not.toContain('Row')
    expect(JSON.stringify(result).length).toBeLessThan(ROUTE_BUDGET_CHARS)
  })

  it('joins tree select into TreeSelect and drops Select', async () => {
    const result = await routeTigercatTask(index, {
      task: 'tree select cascading check',
      framework: 'vue'
    })

    const names = result.matches.map((match) => match.component.name)
    expect(names).toContain('TreeSelect')
    expect(names).not.toContain('Select')
  })

  it('still routes explicit Grid / Row / Col names', async () => {
    const result = await routeTigercatTask(index, {
      task: 'Grid layout with Row Col',
      framework: 'vue'
    })

    const names = result.matches.map((match) => match.component.name)
    expect(names).toContain('Row')
    expect(names).toContain('Col')
  })
})

describe('searchTigercat', () => {
  it('matches Chinese alias queries', async () => {
    const result = await searchTigercat(index, { query: '表格' })
    expect(result.results.length).toBeGreaterThan(0)
    expect(result.results[0].kind).toBe('alias')
  })
})

describe('server surface', () => {
  it('exposes server instructions covering tool order and cost model', () => {
    expect(TIGERCAT_SERVER_INSTRUCTIONS).toContain('tigercat_route')
    expect(TIGERCAT_SERVER_INSTRUCTIONS).toContain('at most once per session')
    expect(TIGERCAT_SERVER_INSTRUCTIONS).toContain('framework')
  })

  it('describes every tool with usage guidance', () => {
    expect(TIGERCAT_TOOLS.map((tool) => tool.name)).toEqual([
      'tigercat_search',
      'tigercat_component',
      'tigercat_route',
      'tigercat_reference',
      'tigercat_example'
    ])
    for (const tool of TIGERCAT_TOOLS) {
      expect(tool.description.length).toBeGreaterThan(80)
    }
  })

  it('renders sources as separate raw-markdown blocks with inlined flags', async () => {
    const lookup = await getTigercatComponent(index, { component: 'Tag', framework: 'react' })
    const rendered = renderToolResult(lookup)

    const [summary, ...blocks] = rendered.content
    expect(blocks.length).toBeGreaterThan(0)

    // 摘要 JSON 不携带正文,inlined 标记区分内联块与会话级指针。
    const parsed = JSON.parse(summary.text) as {
      matches: Array<{ sources: Array<{ text?: string; inlined: boolean }> }>
    }
    for (const source of parsed.matches[0].sources) {
      expect(source.text).toBeUndefined()
      expect(typeof source.inlined).toBe('boolean')
    }
    expect(parsed.matches[0].sources.some((source) => source.inlined)).toBe(true)
    expect(parsed.matches[0].sources.some((source) => !source.inlined)).toBe(true)

    const tagBlock = blocks.find((block) => block.text.includes('§ Tag'))
    expect(tagBlock?.text).toContain('TagProps')
    expect(tagBlock?.text.startsWith('===== reference material:')).toBe(true)
  })

  it('keeps nested route flags consistent with the actual response bodies', async () => {
    const route = await routeTigercatTask(index, { task: 'Button theme', framework: 'react' })
    const [summary, ...blocks] = renderToolResult(route).content
    type Source = { path: string; section?: string; text?: string; inlined: boolean }
    const parsed = JSON.parse(summary.text) as {
      sources: Source[]
      matches: Array<{ sources: Source[] }>
      topics: Array<{ sources: Source[] }>
    }

    expect(blocks).toHaveLength(4)
    expect(parsed.sources.filter((source) => source.inlined).map((source) => source.path)).toEqual(
      expect.arrayContaining([
        'skills/tigercat/references/shared/props/button.md',
        'skills/tigercat/references/examples/button.md',
        'skills/tigercat/references/react/index.md',
        'skills/tigercat/references/theme.md'
      ])
    )
    for (const source of [...parsed.matches, ...parsed.topics].flatMap((item) => item.sources)) {
      const top = parsed.sources.find(
        (candidate) => candidate.path === source.path && candidate.section === source.section
      )
      expect(top).toBeDefined()
      expect(source.text).toBeUndefined()
      expect(source.inlined).toBe(top?.inlined)
    }
    for (const path of [
      'skills/tigercat/references/component-index.md',
      'skills/tigercat/references/shared/glossary.md',
      'skills/tigercat/references/shared/patterns/common.md'
    ]) {
      expect(parsed.sources.find((source) => source.path === path)?.inlined).toBe(false)
    }
    const headings = blocks.map((block) => block.text.split('\n')[0])
    expect(new Set(headings).size).toBe(blocks.length)
  })
})
