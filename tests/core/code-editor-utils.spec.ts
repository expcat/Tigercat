import { describe, it, expect, vi } from 'vitest'
import {
  tokenizeLine,
  getTokenClasses,
  getCodeEditorContainerClasses,
  getLineNumberClasses,
  countLines,
  generateLineNumbers,
  buildCodeEditorLineModels,
  handleTabKey,
  getActiveLineIndex,
  tokenClassesLight,
  tokenClassesDark
} from '@expcat/tigercat-core'

describe('code-editor-utils', () => {
  it('uses the current implementation when highlighters share a name', () => {
    const options = {
      value: 'same source',
      language: 'plain',
      theme: 'light',
      activeLine: 0,
      highlightActiveLine: false,
      disabled: false
    } as const
    const first = buildCodeEditorLineModels({
      ...options,
      highlighter: { name: 'same', highlightLine: () => [{ text: 'AAA' }] }
    })
    const second = buildCodeEditorLineModels({
      ...options,
      highlighter: { name: 'same', highlightLine: () => [{ text: 'BBB' }] }
    })

    expect(first.lines[0].tokens).toEqual([{ text: 'AAA' }])
    expect(second.lines[0].tokens).toEqual([{ text: 'BBB' }])
  })

  it('reuses split lines on cache hits and splits once on miss while rebuilding row models', () => {
    const base = Array.from({ length: 200 }, (_, i) => `const item${i}: number = ${i}`).join('\n')
    const edited = base.slice(0, -1) + '7'
    const options = {
      language: 'typescript',
      theme: 'light',
      highlightActiveLine: true,
      disabled: false
    } as const

    const cold = buildCodeEditorLineModels({ ...options, value: base, activeLine: 0 })
    let splitsDuringHit = 0
    let splitsDuringMiss = 0
    let phase: 'hit' | 'miss' = 'hit'
    const original = String.prototype.split
    const splitSpy = vi.spyOn(String.prototype, 'split')
    splitSpy.mockImplementation(function (this: string, separator?: string, limit?: number) {
      if (separator === '\n') {
        if (phase === 'hit') splitsDuringHit++
        else splitsDuringMiss++
      }
      return original.call(this, separator, limit)
    })
    let hit: ReturnType<typeof buildCodeEditorLineModels>
    let changed: ReturnType<typeof buildCodeEditorLineModels>
    try {
      hit = buildCodeEditorLineModels({ ...options, value: base, activeLine: 5 })
      phase = 'miss'
      changed = buildCodeEditorLineModels({ ...options, value: edited, activeLine: 5 })
    } finally {
      splitSpy.mockRestore()
    }

    expect(splitsDuringHit).toBe(0)
    expect(splitsDuringMiss).toBe(1)
    expect(hit.lines).not.toBe(cold.lines)
    expect(hit.lines[0]).not.toBe(cold.lines[0])
    expect(hit.lines).toHaveLength(200)
    expect(hit.lines[5].isActive).toBe(true)
    expect(hit.lines[0].isActive).toBe(false)
    expect(changed.lines[199].text).toBe('const item199: number = 197')
    expect(changed.lines[199].tokens.map((token) => token.text).join('')).toBe(
      changed.lines[199].text
    )
  })

  it('keeps custom highlightLine priority, highlightCode fallback and token class updates', () => {
    const highlightCode = vi.fn((code: string) =>
      code.split('\n').map((text) => [{ text: `block:${text}` }])
    )
    const both = {
      name: 'both',
      highlightLine: (line: string) => [{ text: `line:${line}` }],
      highlightCode
    }
    const lineFirst = buildCodeEditorLineModels({
      value: 'alpha\nbeta',
      language: 'plain',
      theme: 'light',
      activeLine: 1,
      highlightActiveLine: true,
      disabled: false,
      highlighter: both
    })
    expect(lineFirst.lines.map((line) => line.tokens[0].text)).toEqual(['line:alpha', 'line:beta'])
    expect(highlightCode).not.toHaveBeenCalled()

    const shortCode = {
      name: 'short',
      highlightCode: (code: string) => (code.length >= 0 ? [[{ text: 'first-only' }]] : [])
    }
    const blockFallback = buildCodeEditorLineModels({
      value: 'alpha\nbeta',
      language: 'plain',
      theme: 'light',
      activeLine: 0,
      highlightActiveLine: false,
      disabled: false,
      highlighter: shortCode
    })
    expect(blockFallback.lines.map((line) => line.tokens)).toEqual([
      [{ text: 'first-only' }],
      [{ text: 'beta' }]
    ])

    const originalKeyword = tokenClassesLight.keyword
    try {
      tokenClassesLight.keyword = 'custom-keyword-class'
      const remapped = buildCodeEditorLineModels({
        value: 'const remapped = 1\nconst other = 2',
        language: 'typescript',
        theme: 'light',
        activeLine: 0,
        highlightActiveLine: false,
        disabled: false
      })
      expect(remapped.lines[0].tokens[0]).toEqual({
        text: 'const',
        className: 'custom-keyword-class'
      })
      expect(remapped.lines[1].tokens[0].className).toBe('custom-keyword-class')
      tokenClassesLight.keyword = originalKeyword
      const restored = buildCodeEditorLineModels({
        value: 'const remapped = 1\nconst other = 3',
        language: 'typescript',
        theme: 'light',
        activeLine: 0,
        highlightActiveLine: false,
        disabled: false
      })
      expect(restored.lines[0].tokens[0].className).toBe(originalKeyword)
      expect(remapped.lines[0].tokens[0].className).toBe('custom-keyword-class')
    } finally {
      tokenClassesLight.keyword = originalKeyword
    }
  })

  describe('tokenizeLine', () => {
    it('should tokenize plain text', () => {
      const tokens = tokenizeLine('hello world', 'plain')
      expect(tokens).toHaveLength(1)
      expect(tokens[0].type).toBe('plain')
    })

    it('should tokenize JavaScript keywords', () => {
      const tokens = tokenizeLine('const x = 1', 'javascript')
      expect(tokens[0]).toEqual({ type: 'keyword', value: 'const' })
    })

    it('should tokenize TypeScript keywords', () => {
      const tokens = tokenizeLine('interface Foo {}', 'typescript')
      expect(tokens[0]).toEqual({ type: 'keyword', value: 'interface' })
    })

    it('should tokenize strings with double quotes', () => {
      const tokens = tokenizeLine('"hello"', 'javascript')
      const stringToken = tokens.find((t) => t.type === 'string')
      expect(stringToken?.value).toBe('"hello"')
    })

    it('should tokenize strings with single quotes', () => {
      const tokens = tokenizeLine("'world'", 'javascript')
      const stringToken = tokens.find((t) => t.type === 'string')
      expect(stringToken?.value).toBe("'world'")
    })

    it('should tokenize template strings', () => {
      const tokens = tokenizeLine('`template`', 'javascript')
      const stringToken = tokens.find((t) => t.type === 'string')
      expect(stringToken?.value).toBe('`template`')
    })

    it('should tokenize single-line comments', () => {
      const tokens = tokenizeLine('// comment', 'javascript')
      expect(tokens[0]).toEqual({ type: 'comment', value: '// comment' })
    })

    it('should tokenize Python comments', () => {
      const tokens = tokenizeLine('# comment', 'python')
      expect(tokens[0]).toEqual({ type: 'comment', value: '# comment' })
    })

    it('should tokenize numbers', () => {
      const tokens = tokenizeLine('42', 'javascript')
      expect(tokens[0]).toEqual({ type: 'number', value: '42' })
    })

    it('stops number tokens at identifier characters', () => {
      const tokens = tokenizeLine('1foo', 'javascript')
      expect(tokens[0]).toEqual({ type: 'number', value: '1' })
      expect(tokens[1]).toEqual({ type: 'plain', value: 'foo' })
    })

    it('tokenizes html tags instead of a whole-line plain token', () => {
      const tokens = tokenizeLine('<div>', 'html')
      expect(tokens.some((token) => token.type === 'keyword' && token.value === 'div')).toBe(true)
      expect(tokens).not.toEqual([{ type: 'plain', value: '<div>' }])
    })

    it('tokenizes css property names', () => {
      const tokens = tokenizeLine('color: red;', 'css')
      expect(tokens[0]).toEqual({ type: 'keyword', value: 'color' })
    })

    it('tokenizes markdown headings', () => {
      const tokens = tokenizeLine('# Title', 'markdown')
      expect(tokens[0]).toEqual({ type: 'keyword', value: '#' })
    })

    it('should tokenize punctuation', () => {
      const tokens = tokenizeLine('{}', 'javascript')
      expect(tokens[0]).toEqual({ type: 'punctuation', value: '{' })
      expect(tokens[1]).toEqual({ type: 'punctuation', value: '}' })
    })

    it('should handle mixed tokens', () => {
      const tokens = tokenizeLine('const x = 42 // answer', 'javascript')
      const types = tokens.map((t) => t.type)
      expect(types).toContain('keyword')
      expect(types).toContain('number')
      expect(types).toContain('comment')
    })

    it('should handle empty string', () => {
      const tokens = tokenizeLine('', 'javascript')
      expect(tokens).toHaveLength(0)
    })

    it('should handle Python keywords', () => {
      const tokens = tokenizeLine('def foo():', 'python')
      expect(tokens[0]).toEqual({ type: 'keyword', value: 'def' })
    })

    it('should handle JSON keywords', () => {
      const tokens = tokenizeLine('true', 'json')
      expect(tokens[0]).toEqual({ type: 'keyword', value: 'true' })
    })

    it('should handle escaped strings', () => {
      const tokens = tokenizeLine('"hello \\"world\\""', 'javascript')
      const stringToken = tokens.find((t) => t.type === 'string')
      expect(stringToken).toBeTruthy()
    })
  })

  describe('getActiveLineIndex', () => {
    it('returns the line containing the caret', () => {
      expect(getActiveLineIndex('a\nb', 2)).toBe(1)
    })
  })

  describe('getTokenClasses', () => {
    it('should return light theme classes', () => {
      expect(getTokenClasses('keyword', 'light')).toBe(tokenClassesLight.keyword)
      expect(getTokenClasses('string', 'light')).toBe(tokenClassesLight.string)
    })

    it('should return dark theme classes', () => {
      expect(getTokenClasses('keyword', 'dark')).toBe(tokenClassesDark.keyword)
      expect(getTokenClasses('comment', 'dark')).toBe(tokenClassesDark.comment)
    })

    it('should return empty for plain', () => {
      expect(getTokenClasses('plain', 'light')).toBe('')
    })
  })

  describe('getCodeEditorContainerClasses', () => {
    it('should return light theme classes', () => {
      const classes = getCodeEditorContainerClasses('light', false)
      expect(classes).toContain('--tiger-surface')
      expect(classes).toContain('font-mono')
    })

    it('should return dark theme classes', () => {
      const classes = getCodeEditorContainerClasses('dark', false)
      expect(classes).toContain('--tiger-surface')
    })

    it('should include disabled classes', () => {
      const classes = getCodeEditorContainerClasses('light', true)
      expect(classes).toContain('opacity-60')
    })

    it('should append custom className', () => {
      const classes = getCodeEditorContainerClasses('light', false, 'my-editor')
      expect(classes).toContain('my-editor')
    })
  })

  describe('getLineNumberClasses', () => {
    it('should return light line number classes', () => {
      const classes = getLineNumberClasses('light')
      expect(classes).toContain('--tiger-surface-muted')
    })

    it('should return dark line number classes', () => {
      const classes = getLineNumberClasses('dark')
      expect(classes).toContain('--tiger-surface-muted')
    })
  })

  describe('countLines', () => {
    it('should count single line', () => {
      expect(countLines('hello')).toBe(1)
    })

    it('should count multiple lines', () => {
      expect(countLines('a\nb\nc')).toBe(3)
    })

    it('should handle empty string', () => {
      expect(countLines('')).toBe(1)
    })

    it('should count trailing newline', () => {
      expect(countLines('a\n')).toBe(2)
    })
  })

  describe('generateLineNumbers', () => {
    it('should generate 1 to N', () => {
      expect(generateLineNumbers(3)).toEqual([1, 2, 3])
    })

    it('should handle single line', () => {
      expect(generateLineNumbers(1)).toEqual([1])
    })

    it('should handle zero', () => {
      expect(generateLineNumbers(0)).toEqual([])
    })
  })

  describe('handleTabKey', () => {
    it('should insert spaces at cursor', () => {
      const result = handleTabKey('hello', 5, 5, 2)
      expect(result.value).toBe('hello  ')
      expect(result.selectionStart).toBe(7)
    })

    it('should replace selection', () => {
      const result = handleTabKey('hello world', 5, 11, 2)
      expect(result.value).toBe('hello  ')
      expect(result.selectionStart).toBe(7)
    })

    it('should insert at beginning', () => {
      const result = handleTabKey('hello', 0, 0, 4)
      expect(result.value).toBe('    hello')
      expect(result.selectionStart).toBe(4)
    })

    it('should use custom tab size', () => {
      const result = handleTabKey('x', 1, 1, 4)
      expect(result.value).toBe('x    ')
      expect(result.selectionStart).toBe(5)
    })

    it('indents each selected line and keeps the original text', () => {
      const result = handleTabKey('a\nb\nc', 0, 5, 2)
      expect(result.value).toBe('  a\n  b\n  c')
    })

    it('clamps invalid tabSize so repeat does not throw', () => {
      expect(handleTabKey('x', 0, 0, 0).value).toBe('  x')
      expect(handleTabKey('x', 0, 0, Number.NaN).value).toBe('  x')
    })

    it('retokenizes when the language changes even if every line keeps its text', () => {
      const value = 'interface Foo { a: number }'
      const options = {
        value,
        theme: 'light',
        activeLine: 0,
        highlightActiveLine: false,
        disabled: false
      } as const
      const ts = buildCodeEditorLineModels({ ...options, language: 'typescript' })
      const js = buildCodeEditorLineModels({ ...options, language: 'javascript' })
      const byText = (tokens: { text: string; className?: string }[], text: string) =>
        tokens.find((token) => token.text === text)
      expect(byText(ts.lines[0].tokens, 'interface')).toEqual({
        text: 'interface',
        className: tokenClassesLight.keyword
      })
      expect(byText(ts.lines[0].tokens, 'number')).toEqual({
        text: 'number',
        className: tokenClassesLight.keyword
      })
      expect(byText(js.lines[0].tokens, 'interface')).toEqual({ text: 'interface' })
      expect(byText(js.lines[0].tokens, 'number')).toEqual({ text: 'number' })
      expect(js.lines[0].tokens.map((token) => token.text).join('')).toBe(value)
    })

    it('does not publish the cache when a highlighter throws, so a retry calls it again', () => {
      const highlightLine = vi.fn(() => {
        throw new Error('boom')
      })
      const options = {
        value: 'stable',
        language: 'plain',
        theme: 'light',
        activeLine: 0,
        highlightActiveLine: false,
        disabled: false,
        highlighter: { name: 'boom', highlightLine }
      } as const
      expect(() => buildCodeEditorLineModels(options)).toThrow('boom')
      expect(() => buildCodeEditorLineModels(options)).toThrow('boom')
      expect(highlightLine).toHaveBeenCalledTimes(2)
    })
  })
})
