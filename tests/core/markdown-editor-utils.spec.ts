import { describe, it, expect } from 'vitest'
import {
  applyMarkdownToolbarAction,
  createDefaultMarkdownToolbar,
  getMarkdownEditorLabels,
  escapeMarkdownHtml,
  findMarkdownHotkeyMatch,
  getMarkdownBodyClasses,
  getMarkdownContainerClasses,
  getMarkdownToolbarButtonClasses,
  getMarkdownToolbarButtons,
  isMarkdownToolbarSeparator,
  markdownEditorBodyClasses,
  markdownEditorContainerBase,
  markdownEditorContainerDisabled,
  markdownEditorToolbarClasses,
  markdownHotkeyMatches,
  renderMarkdownInline,
  renderMarkdownToHtml
} from '@expcat/tigercat-core'
import type { MarkdownToolbarItem } from '@expcat/tigercat-core'

describe('MarkdownEditor utilities', () => {
  describe('defaultMarkdownToolbar', () => {
    const toolbar = createDefaultMarkdownToolbar(getMarkdownEditorLabels())

    it('contains common markdown formatting actions', () => {
      const names = getMarkdownToolbarButtons(toolbar).map((item) => item.name)
      expect(names).toContain('bold')
      expect(names).toContain('heading')
      expect(names).toContain('link')
      expect(names).toContain('table')
    })

    it('keeps buttons accessible', () => {
      for (const item of getMarkdownToolbarButtons(toolbar)) {
        expect(item.label).toBeTruthy()
        expect(item.tooltip).toBeTruthy()
      }
    })
  })

  describe('toolbar item helpers', () => {
    it('detects separators', () => {
      expect(isMarkdownToolbarSeparator({ type: 'separator' })).toBe(true)
      expect(isMarkdownToolbarSeparator({ name: 'bold', label: 'B' })).toBe(false)
    })

    it('filters toolbar buttons', () => {
      const toolbar: MarkdownToolbarItem[] = [
        { name: 'bold', label: 'B' },
        { type: 'separator' },
        { name: 'link', label: 'Link' }
      ]
      expect(getMarkdownToolbarButtons(toolbar).map((item) => item.name)).toEqual(['bold', 'link'])
    })
  })

  describe('class helpers', () => {
    it('returns container base classes', () => {
      expect(getMarkdownContainerClasses(false)).toContain(markdownEditorContainerBase)
    })

    it('adds disabled and custom classes', () => {
      const result = getMarkdownContainerClasses(true, 'custom')
      expect(result).toContain(markdownEditorContainerDisabled)
      expect(result).toContain('custom')
    })

    it('returns active toolbar classes', () => {
      expect(getMarkdownToolbarButtonClasses(true)).toContain('text-[var(--tiger-primary)]')
    })

    it('returns split body classes', () => {
      expect(getMarkdownBodyClasses(true)).toContain('grid-cols-2')
      expect(getMarkdownBodyClasses(true)).not.toContain('md:grid-cols-2')
      expect(getMarkdownBodyClasses(false)).toContain('grid-cols-1')
    })

    it('lands container fill on registered surface/text, not locked white or bg aliases', () => {
      expect(markdownEditorContainerBase).toContain('--tiger-md-bg')
      expect(markdownEditorContainerBase).toContain('--tiger-text')
      expect(markdownEditorContainerBase).toContain('text-[var(--tiger-text)]')
      expect(markdownEditorContainerBase).not.toContain('--tiger-fill')
      expect(markdownEditorContainerBase).not.toContain('--tiger-bg')
      expect(markdownEditorContainerBase).not.toContain('bg-white')
    })

    it('lands body fill on the same registered surface chain', () => {
      expect(markdownEditorBodyClasses).toContain('--tiger-md-bg')
      expect(markdownEditorBodyClasses).not.toContain('--tiger-fill')
      expect(markdownEditorBodyClasses).not.toContain('bg-white')
    })

    it('lands toolbar fill on registered surface-muted, not locked bg-secondary', () => {
      expect(markdownEditorToolbarClasses).toContain('--tiger-md-toolbar-bg')
      expect(markdownEditorToolbarClasses).not.toContain('--tiger-bg-secondary')
      expect(markdownEditorToolbarClasses).not.toContain('--tiger-fill')
    })
  })

  describe('markdown rendering', () => {
    it('escapes raw html', () => {
      expect(escapeMarkdownHtml('<script>alert(1)</script>')).toBe(
        '&lt;script&gt;alert(1)&lt;/script&gt;'
      )
    })

    it('renders inline markdown', () => {
      const html = renderMarkdownInline('**bold** *em* `code` ~~old~~')
      expect(html).toContain('<strong>bold</strong>')
      expect(html).toContain('<em>em</em>')
      expect(html).toContain('<code>code</code>')
      expect(html).toContain('<del>old</del>')
    })

    it('renders safe links and ignores unsafe links', () => {
      const html = renderMarkdownInline('[site](https://example.com) [bad](javascript:alert(1))')
      expect(html).toContain('<a href="https://example.com"')
      expect(html).not.toContain('javascript:')
    })

    it('keeps relative paths and hash links', () => {
      const html = renderMarkdownInline('[docs](/guide) [here](#anchor)')
      expect(html).toContain('<a href="/guide"')
      expect(html).toContain('<a href="#anchor"')
    })

    it('does not format markers inside code spans', () => {
      const html = renderMarkdownInline('`**x**`')
      expect(html).toBe('<code>**x**</code>')
    })

    it('renders headings, lists, and blockquotes', () => {
      const html = renderMarkdownToHtml('# Title\n\n- one\n- two\n\n> quote')
      expect(html).toContain('<h1>Title</h1>')
      expect(html).toContain('<ul>')
      expect(html).toContain('<blockquote>')
    })

    it('terminates with deterministic HTML when list markers meet U+2028 or U+2029', () => {
      const cases: Array<[string, string]> = [
        ['*\u2028中\u2028', '<p>*\u2028中\u2028</p>'],
        ['-\u2028中\u2028', '<p>-\u2028中\u2028</p>'],
        ['+\u2028a\u2029', '<p>+\u2028a\u2029</p>'],
        ['1.\u2028中\u2028', '<p>1.\u2028中\u2028</p>'],
        ['1)\u2028中\u2029', '<p>1)\u2028中\u2029</p>'],
        ['2)\u2029b\u2029', '<p>2)\u2029b\u2029</p>'],
        ['*\u2029\t中\u2028', '<p>*\u2029\t中\u2028</p>'],
        ['  -\u00a0\u2028x\u2028', '<p>  -\u00a0\u2028x\u2028</p>'],
        // Separator starts with horizontal space, but the item body still contains U+2028.
        ['- \u2028中', '<p>- \u2028中</p>'],
        ['1. \u2028中\u2028后', '<p>1. \u2028中\u2028后</p>'],
        ['*\u2028中\u2028\n- ok', '<p>*\u2028中\u2028</p>\n<ul><li>ok</li></ul>'],
        [
          '- first\n- \u2028bad\u2028\n+ after',
          '<ul><li>first</li></ul>\n<p>- \u2028bad\u2028</p>\n<ul><li>after</li></ul>'
        ],
        ['段落\n1)\u2028第二行\u2028', '<p>段落<br>1)\u2028第二行\u2028</p>'],
        ['段落\n\n1)\u2028第二行\u2028', '<p>段落</p>\n<p>1)\u2028第二行\u2028</p>'],
        ['> *\u2028中\u2028', '<blockquote><p>*\u2028中\u2028</p></blockquote>'],
        ['> 1.\u2028中\u2028', '<blockquote><p>1.\u2028中\u2028</p></blockquote>']
      ]
      for (const [input, expected] of cases) {
        expect(renderMarkdownToHtml(input)).toBe(expected)
        expect(renderMarkdownToHtml(input)).toBe(expected)
      }
    })

    it('keeps regular LF/CRLF lists, paragraphs, blockquotes and code blocks unchanged', () => {
      const cases: Array<[string, string]> = [
        ['- one\n- two\n\npara', '<ul><li>one</li><li>two</li></ul>\n<p>para</p>'],
        ['1. one\r\n2) two', '<ol><li>one</li><li>two</li></ol>'],
        ['- \n- next', '<ul><li></li><li>next</li></ul>'],
        ['1. \n2. next', '<ol><li></li><li>next</li></ol>'],
        ['-\n-', '<p>-<br>-</p>'],
        ['  - indented\n    * nested', '<ul><li>indented</li><li>nested</li></ul>'],
        [
          '> - quoted\n> - items',
          '<blockquote><ul><li>quoted</li><li>items</li></ul></blockquote>'
        ],
        ['```\n* code\n1. code\n```', '<pre><code>* code\n1. code</code></pre>']
      ]
      for (const [input, expected] of cases) {
        expect(renderMarkdownToHtml(input)).toBe(expected)
      }
    })

    it('renders fenced code blocks', () => {
      const html = renderMarkdownToHtml('```ts\nconst value = 1\n```')
      expect(html).toContain('<pre><code class="language-ts">')
      expect(html).toContain('const value = 1')
    })

    it('renders tables', () => {
      const html = renderMarkdownToHtml('| A | B |\n| --- | --- |\n| 1 | 2 |')
      expect(html).toContain('<table>')
      expect(html).toContain('<th>A</th>')
      expect(html).toContain('<td>2</td>')
    })

    it('renders single-column tables while keeping bare horizontal rules', () => {
      for (const divider of ['---', ':---', '---:', ':---:']) {
        const html = renderMarkdownToHtml(`| Header |\n| ${divider} |\n| **Row** |`)
        expect(html).toBe(
          '<table><thead><tr><th>Header</th></tr></thead><tbody><tr><td><strong>Row</strong></td></tr></tbody></table>'
        )
      }
      expect(renderMarkdownToHtml('foo | bar\n---')).toBe('<p>foo | bar</p>\n<hr>')
    })

    it('sanitizes custom renderer output', () => {
      const html = renderMarkdownToHtml('x', {
        render: () => '<p onclick="alert(1)">x</p><script>alert(1)</script>'
      })
      expect(html).toContain('<p>x</p>')
      expect(html).not.toContain('<script>')
      expect(html).not.toContain('onclick')
    })

    it('sanitizes bypass payloads from a custom renderer', () => {
      const html = renderMarkdownToHtml('x', {
        render: () =>
          '<a href=javascript:alert(1)>js</a><a href="java&#115;cript:alert(1)">ent</a><img src=x onerror=alert(1)>'
      })
      expect(html).not.toContain('javascript:')
      expect(html).not.toContain('onerror')
      expect(html).not.toContain('alert')
    })
  })

  describe('toolbar insertion', () => {
    it('wraps selected text with bold markers', () => {
      const result = applyMarkdownToolbarAction('bold', {
        value: 'hello',
        selectionStart: 0,
        selectionEnd: 5
      })
      expect(result.value).toBe('**hello**')
      expect(result.selectionStart).toBe(2)
      expect(result.selectionEnd).toBe(7)
    })

    it('inserts placeholder text without a selection', () => {
      const result = applyMarkdownToolbarAction('link', {
        value: '',
        selectionStart: 0,
        selectionEnd: 0
      })
      expect(result.value).toBe('[link text](https://example.com)')
    })

    it('prefixes selected lines for lists', () => {
      const result = applyMarkdownToolbarAction('orderedList', {
        value: 'a\nb',
        selectionStart: 0,
        selectionEnd: 3
      })
      expect(result.value).toBe('1. a\n2. b')
    })

    it('inserts block snippets', () => {
      const result = applyMarkdownToolbarAction('horizontalRule', {
        value: 'before',
        selectionStart: 6,
        selectionEnd: 6
      })
      expect(result.value).toBe('before\n\n---')
    })

    it('keeps a blank line before a table inserted after a newline', () => {
      const result = applyMarkdownToolbarAction('table', {
        value: 'hello\n',
        selectionStart: 6,
        selectionEnd: 6
      })
      expect(result.value.startsWith('hello\n\n|')).toBe(true)
    })

    it('runs custom toolbar actions', () => {
      const result = applyMarkdownToolbarAction(
        {
          name: 'custom',
          label: 'Custom',
          action: () => ({ value: 'custom', selectionStart: 0, selectionEnd: 6 })
        },
        { value: '', selectionStart: 0, selectionEnd: 0 }
      )
      expect(result.value).toBe('custom')
    })
  })

  describe('hotkeys', () => {
    it('matches modifier hotkeys', () => {
      expect(
        markdownHotkeyMatches(
          { ctrlKey: true, metaKey: false, shiftKey: false, altKey: false, key: 'b' },
          'Ctrl+B'
        )
      ).toBe(true)
    })

    it('finds matching toolbar button', () => {
      const match = findMarkdownHotkeyMatch(
        createDefaultMarkdownToolbar(getMarkdownEditorLabels()),
        {
          ctrlKey: true,
          metaKey: false,
          shiftKey: false,
          altKey: false,
          key: 'k'
        }
      )
      expect(match?.name).toBe('link')
    })
  })
})
describe('markdown HTML escaping and hotkey modifier strictness (O371)', () => {
  describe('escapeMarkdownHtml exact entities', () => {
    it('escapes each of the five HTML special characters to its exact entity', () => {
      expect(escapeMarkdownHtml('&')).toBe('&amp;')
      expect(escapeMarkdownHtml('<')).toBe('&lt;')
      expect(escapeMarkdownHtml('>')).toBe('&gt;')
      expect(escapeMarkdownHtml('"')).toBe('&quot;')
      expect(escapeMarkdownHtml("'")).toBe('&#39;')
      expect(escapeMarkdownHtml('&<>"\'')).toBe('&amp;&lt;&gt;&quot;&#39;')
      expect(escapeMarkdownHtml('&<>"\'&<>"\'')).toBe(
        '&amp;&lt;&gt;&quot;&#39;&amp;&lt;&gt;&quot;&#39;'
      )
    })

    it('escapes existing entities, quotes and apostrophes in text without leaving raw specials', () => {
      expect(escapeMarkdownHtml('&amp; &#39; &lt;')).toBe('&amp;amp; &amp;#39; &amp;lt;')
      expect(escapeMarkdownHtml('5 & 6 < 7 > 2, "a" \'b\'')).toBe(
        '5 &amp; 6 &lt; 7 &gt; 2, &quot;a&quot; &#39;b&#39;'
      )
      expect(escapeMarkdownHtml('\'"')).toBe('&#39;&quot;')
    })
  })

  describe('markdownHotkeyMatches modifier strictness', () => {
    interface KeyState {
      ctrl: boolean
      meta: boolean
      shift: boolean
      alt: boolean
    }

    const keyEvent = (key: string, state: KeyState) => ({
      ctrlKey: state.ctrl,
      metaKey: state.meta,
      shiftKey: state.shift,
      altKey: state.alt,
      key
    })

    const mainStates: Array<[string, KeyState]> = [
      ['no mod', { ctrl: false, meta: false, shift: false, alt: false }],
      ['ctrl only', { ctrl: true, meta: false, shift: false, alt: false }],
      ['meta only', { ctrl: false, meta: true, shift: false, alt: false }],
      ['ctrl+meta', { ctrl: true, meta: true, shift: false, alt: false }],
      ['ctrl+shift', { ctrl: true, meta: false, shift: true, alt: false }],
      ['meta+shift', { ctrl: false, meta: true, shift: true, alt: false }],
      ['ctrl+alt', { ctrl: true, meta: false, shift: false, alt: true }],
      ['meta+alt', { ctrl: false, meta: true, shift: false, alt: true }],
      ['ctrl+shift+alt', { ctrl: true, meta: false, shift: true, alt: true }],
      ['meta+shift+alt', { ctrl: false, meta: true, shift: true, alt: true }],
      ['shift only', { ctrl: false, meta: false, shift: true, alt: false }],
      ['alt only', { ctrl: false, meta: false, shift: false, alt: true }],
      ['shift+alt only', { ctrl: false, meta: false, shift: true, alt: true }]
    ]

    it.each(mainStates)('Ctrl+B with %s', (_label, state) => {
      const expected = (state.ctrl || state.meta) && !state.shift && !state.alt
      expect(markdownHotkeyMatches(keyEvent('b', state), 'Ctrl+B')).toBe(expected)
      expect(markdownHotkeyMatches(keyEvent('B', state), 'Ctrl+B')).toBe(expected)
    })

    it('applies main-modifier (ctrl or meta) interchange to Cmd/Meta hotkeys too, still strict on Shift/Alt', () => {
      expect(
        markdownHotkeyMatches(
          keyEvent('b', { ctrl: false, meta: true, shift: false, alt: false }),
          'Cmd+B'
        )
      ).toBe(true)
      expect(
        markdownHotkeyMatches(
          keyEvent('b', { ctrl: true, meta: false, shift: false, alt: false }),
          'Cmd+B'
        )
      ).toBe(true)
      expect(
        markdownHotkeyMatches(
          keyEvent('b', { ctrl: false, meta: false, shift: false, alt: false }),
          'Cmd+B'
        )
      ).toBe(false)
      expect(
        markdownHotkeyMatches(
          keyEvent('b', { ctrl: false, meta: true, shift: true, alt: false }),
          'Meta+B'
        )
      ).toBe(false)
      expect(
        markdownHotkeyMatches(
          keyEvent('b', { ctrl: true, meta: false, shift: false, alt: true }),
          'Meta+B'
        )
      ).toBe(false)
    })

    it.each(mainStates)('Ctrl+Shift+Z with %s', (_label, state) => {
      const expected = (state.ctrl || state.meta) && state.shift && !state.alt
      expect(markdownHotkeyMatches(keyEvent('z', state), 'Ctrl+Shift+Z')).toBe(expected)
      expect(markdownHotkeyMatches(keyEvent('Z', state), 'Ctrl+Shift+Z')).toBe(expected)
    })

    it('treats Mod+ literally per parseHotkey (no ctrl/meta modifier required)', () => {
      expect(
        markdownHotkeyMatches(
          keyEvent('b', { ctrl: false, meta: false, shift: false, alt: false }),
          'Mod+B'
        )
      ).toBe(true)
      for (const mod of [
        { ctrl: true, meta: false },
        { ctrl: false, meta: true }
      ]) {
        for (const extra of [
          { shift: false, alt: false },
          { shift: true, alt: false },
          { shift: false, alt: true },
          { shift: true, alt: true }
        ]) {
          expect(markdownHotkeyMatches(keyEvent('b', { ...mod, ...extra }), 'Mod+B')).toBe(false)
        }
      }
    })

    it('matches Alt+Enter only with Alt and without main modifier, Shift, or extra modifiers', () => {
      expect(
        markdownHotkeyMatches(
          keyEvent('Enter', { ctrl: false, meta: false, shift: false, alt: true }),
          'Alt+Enter'
        )
      ).toBe(true)
      const rejected: KeyState[] = [
        { ctrl: false, meta: false, shift: false, alt: false },
        { ctrl: true, meta: false, shift: false, alt: true },
        { ctrl: false, meta: true, shift: false, alt: true },
        { ctrl: false, meta: false, shift: true, alt: true },
        { ctrl: false, meta: false, shift: true, alt: false }
      ]
      for (const state of rejected) {
        expect(markdownHotkeyMatches(keyEvent('Enter', state), 'Alt+Enter')).toBe(false)
      }
    })

    it('matches Ctrl+Alt+B only when main modifier and Alt are pressed and Shift is not', () => {
      for (const main of [
        { ctrl: true, meta: false },
        { ctrl: false, meta: true }
      ]) {
        expect(
          markdownHotkeyMatches(keyEvent('b', { ...main, shift: false, alt: true }), 'Ctrl+Alt+B')
        ).toBe(true)
        expect(
          markdownHotkeyMatches(keyEvent('b', { ...main, shift: true, alt: true }), 'Ctrl+Alt+B')
        ).toBe(false)
        expect(
          markdownHotkeyMatches(keyEvent('b', { ...main, shift: false, alt: false }), 'Ctrl+Alt+B')
        ).toBe(false)
      }
      expect(
        markdownHotkeyMatches(
          keyEvent('b', { ctrl: false, meta: false, shift: false, alt: true }),
          'Ctrl+Alt+B'
        )
      ).toBe(false)
    })

    it('keeps default toolbar hotkeys from firing on extra Shift/Alt and preserves Shift hotkeys', () => {
      const toolbar = createDefaultMarkdownToolbar(getMarkdownEditorLabels())
      expect(
        findMarkdownHotkeyMatch(
          toolbar,
          keyEvent('b', { ctrl: true, meta: false, shift: false, alt: false })
        )?.name
      ).toBe('bold')
      expect(
        findMarkdownHotkeyMatch(
          toolbar,
          keyEvent('b', { ctrl: false, meta: true, shift: false, alt: false })
        )?.name
      ).toBe('bold')
      for (const state of [
        { ctrl: true, meta: false, shift: true, alt: false },
        { ctrl: false, meta: true, shift: true, alt: false },
        { ctrl: true, meta: false, shift: false, alt: true },
        { ctrl: false, meta: true, shift: false, alt: true },
        { ctrl: true, meta: false, shift: true, alt: true },
        { ctrl: false, meta: false, shift: false, alt: false }
      ]) {
        expect(findMarkdownHotkeyMatch(toolbar, keyEvent('b', state))).toBeNull()
        expect(findMarkdownHotkeyMatch(toolbar, keyEvent('i', state))).toBeNull()
        expect(findMarkdownHotkeyMatch(toolbar, keyEvent('k', state))).toBeNull()
      }

      const shiftToolbar = [
        { name: 'plainUndo', label: 'U', hotkey: 'Ctrl+Z' },
        { name: 'shiftUndo', label: 'R', hotkey: 'Ctrl+Shift+Z' },
        { name: 'altAction', label: 'A', hotkey: 'Alt+K' }
      ]
      expect(
        findMarkdownHotkeyMatch(
          shiftToolbar,
          keyEvent('z', { ctrl: true, meta: false, shift: false, alt: false })
        )?.name
      ).toBe('plainUndo')
      expect(
        findMarkdownHotkeyMatch(
          shiftToolbar,
          keyEvent('z', { ctrl: true, meta: false, shift: true, alt: false })
        )?.name
      ).toBe('shiftUndo')
      expect(
        findMarkdownHotkeyMatch(
          shiftToolbar,
          keyEvent('z', { ctrl: false, meta: true, shift: true, alt: false })
        )?.name
      ).toBe('shiftUndo')
      expect(
        findMarkdownHotkeyMatch(
          shiftToolbar,
          keyEvent('z', { ctrl: true, meta: false, shift: true, alt: true })
        )
      ).toBeNull()
      expect(
        findMarkdownHotkeyMatch(
          shiftToolbar,
          keyEvent('k', { ctrl: false, meta: false, shift: false, alt: true })
        )?.name
      ).toBe('altAction')
      expect(
        findMarkdownHotkeyMatch(
          shiftToolbar,
          keyEvent('k', { ctrl: true, meta: false, shift: false, alt: true })
        )
      ).toBeNull()
      expect(
        findMarkdownHotkeyMatch(
          shiftToolbar,
          keyEvent('k', { ctrl: false, meta: false, shift: true, alt: true })
        )
      ).toBeNull()
    })
  })
})

describe('U+2028/U+2029 separators do not trigger block starts (O374)', () => {
  it('keeps standard headings, quotes, lists, fences, tables and rules unchanged', () => {
    const cases: Array<[string, string]> = [
      ['段落\n# 中\n后', '<p>段落</p>\n<h1>中</h1>\n<p>后</p>'],
      ['段落\n###### 标题\n后', '<p>段落</p>\n<h6>标题</h6>\n<p>后</p>'],
      ['段落\n#\t中\n后', '<p>段落</p>\n<h1>中</h1>\n<p>后</p>'],
      ['段落\n#\u00a0中\n后', '<p>段落</p>\n<h1>中</h1>\n<p>后</p>'],
      ['段落\n>\t中\n后', '<p>段落</p>\n<blockquote><p>中</p></blockquote>\n<p>后</p>'],
      ['段落\n> 中\n> 下\n后', '<p>段落</p>\n<blockquote><p>中<br>下</p></blockquote>\n<p>后</p>'],
      ['段落\n>中\n后', '<p>段落</p>\n<blockquote><p>中</p></blockquote>\n<p>后</p>'],
      ['段落\n- 一\n- 二\n后', '<p>段落</p>\n<ul><li>一</li><li>二</li></ul>\n<p>后</p>'],
      ['段落\n1. 一\n2. 二', '<p>段落</p>\n<ol><li>一</li><li>二</li></ol>'],
      ['段落\n- \n- 空项前', '<p>段落</p>\n<ul><li></li><li>空项前</li></ul>'],
      [
        '段落\n```ts\n# 不是标题\n- 不是列表\n> 不是引用\n```\n后',
        '<p>段落</p>\n<pre><code class="language-ts"># 不是标题\n- 不是列表\n&gt; 不是引用</code></pre>\n<p>后</p>'
      ],
      ['段落\n```\n#\n```', '<p>段落</p>\n<pre><code>#</code></pre>'],
      [
        '| a | b |\n| --- | --- |\n| c | d |',
        '<table><thead><tr><th>a</th><th>b</th></tr></thead><tbody><tr><td>c</td><td>d</td></tr></tbody></table>'
      ],
      [
        '段落\n| Header |\n| :---: |\n| **Row** |\n后',
        '<p>段落</p>\n<table><thead><tr><th>Header</th></tr></thead><tbody><tr><td><strong>Row</strong></td></tr></tbody></table>\n<p>后</p>'
      ],
      ['段落\n---\n后', '<p>段落</p>\n<hr>\n<p>后</p>'],
      ['段落\n- - -\n后', '<p>段落</p>\n<hr>\n<p>后</p>'],
      [
        '段落\n\n# 空行后标题\n\n> 引用',
        '<p>段落</p>\n<h1>空行后标题</h1>\n<blockquote><p>引用</p></blockquote>'
      ],
      [
        '####### 七个井号不是标题\n# 末尾井号#',
        '<p>####### 七个井号不是标题</p>\n<h1>末尾井号#</h1>'
      ],
      [
        '# 标题 \n> 引用 \n- 列表 \n1. 有序 ',
        '<h1>标题</h1>\n<blockquote><p>引用 </p></blockquote>\n<ul><li>列表 </li></ul>\n<ol><li>有序 </li></ol>'
      ]
    ]
    for (const [input, expected] of cases) {
      expect(renderMarkdownToHtml(input)).toBe(expected)
    }
  })

  it('does not treat U+2028 or U+2029 as marker separator whitespace', () => {
    const cases: Array<[string, string]> = [
      ['段落\n#\u2028中\u2028', '<p>段落<br>#\u2028中\u2028</p>'],
      ['段落\n#\u2029中\u2029', '<p>段落<br>#\u2029中\u2029</p>'],
      ['#\u2028中', '<p>#\u2028中</p>'],
      ['#\u2029中', '<p>#\u2029中</p>'],
      ['##\u2028中', '<p>##\u2028中</p>'],
      ['段落\n#\u2028中\n后', '<p>段落<br>#\u2028中<br>后</p>'],
      ['段落\n# 中\u2028尾', '<p>段落<br># 中\u2028尾</p>'],
      ['段落\n>\u2028中\u2028', '<p>段落</p>\n<blockquote><p>\u2028中\u2028</p></blockquote>'],
      ['段落\n>\u2029中\u2029', '<p>段落</p>\n<blockquote><p>\u2029中\u2029</p></blockquote>'],
      ['段落\n>\u2028\n> 下', '<p>段落</p>\n<blockquote><p>下</p></blockquote>'],
      ['段落\n```\u2028js\n中\n```', '<p>段落<br>```\u2028js<br>中</p>\n<pre><code></code></pre>'],
      ['段落\n```\u2028\n中\n```', '<p>段落<br>```\u2028<br>中</p>\n<pre><code></code></pre>'],
      ['段落\n```\u2029\n中\n```', '<p>段落<br>```\u2029<br>中</p>\n<pre><code></code></pre>'],
      [
        '段落\n```js\n中\n```\u2028\n后',
        '<p>段落</p>\n<pre><code class="language-js">中\n```\u2028\n后</code></pre>'
      ],
      ['段落\n-\u2028-\u2028-', '<p>段落<br>-\u2028-\u2028-</p>'],
      ['段落\n-\u2029-\u2029-', '<p>段落<br>-\u2029-\u2029-</p>'],
      ['段落\n---\u2028', '<p>段落<br>---\u2028</p>'],
      ['段落\n\u2028---', '<p>段落<br>\u2028---</p>'],
      [
        '段落\n\u2028| a | b |\n| --- | --- |\n后',
        '<p>段落<br>\u2028| a | b |</p>\n<p>| --- | --- |<br>后</p>'
      ],
      [
        '段落\n| a | b |\n| \u2028--- | --- |\n| c | d |\n后',
        '<p>段落</p>\n<p>| a | b |</p>\n<p>| \u2028--- | --- |</p>\n<p>| c | d |<br>后</p>'
      ]
    ]
    for (const [input, expected] of cases) {
      expect(renderMarkdownToHtml(input)).toBe(expected)
      expect(renderMarkdownToHtml(input)).toBe(expected)
    }

    for (const sep of ['\u2028', '\u2029']) {
      expect(renderMarkdownToHtml(`段落\n> 引用${sep}中`)).toBe(
        `<p>段落</p>\n<blockquote><p>引用${sep}中</p></blockquote>`
      )
    }
  })
})

describe('O378 markdown code fence info string', () => {
  const fence = '```'

  it('O378 recognizes special-character language tags and keeps following paragraphs intact', () => {
    const cases: Array<[string, string, string, string]> = [
      [
        'c++',
        'int x;',
        'language-c++',
        '<p>段落</p>\n<pre><code class="language-c++">int x;</code></pre>\n<p>后</p>'
      ],
      [
        'c++',
        'a < b',
        'language-c++',
        '<p>段落</p>\n<pre><code class="language-c++">a &lt; b</code></pre>\n<p>后</p>'
      ],
      [
        'c#',
        'int x;',
        'language-c#',
        '<p>段落</p>\n<pre><code class="language-c#">int x;</code></pre>\n<p>后</p>'
      ],
      [
        'node.js',
        'console.log(1)',
        'language-node.js',
        '<p>段落</p>\n<pre><code class="language-node.js">console.log(1)</code></pre>\n<p>后</p>'
      ],
      [
        'objective-c',
        'int x;',
        'language-objective-c',
        '<p>段落</p>\n<pre><code class="language-objective-c">int x;</code></pre>\n<p>后</p>'
      ],
      [
        'js title="demo"',
        'x',
        'language-js',
        '<p>段落</p>\n<pre><code class="language-js">x</code></pre>\n<p>后</p>'
      ],
      [
        'ts\tfoo',
        'x',
        'language-ts',
        '<p>段落</p>\n<pre><code class="language-ts">x</code></pre>\n<p>后</p>'
      ]
    ]
    for (const [info, code, expectedClass, expectedHtml] of cases) {
      const input = '段落\n' + fence + info + '\n' + code + '\n' + fence + '\n后'
      const html = renderMarkdownToHtml(input)
      expect(html).toBe(expectedHtml)
      expect(html).toContain('class="' + expectedClass + '"')
      expect(html.endsWith('\n<p>后</p>')).toBe(true)
    }
  })

  it('O378 keeps bare and plain js fences byte-identical to base and handles trailing horizontal whitespace', () => {
    const cases: Array<[string, string]> = [
      [
        '段落\n' + fence + 'js\nlet a = 1\n' + fence + '\n后',
        '<p>段落</p>\n<pre><code class="language-js">let a = 1</code></pre>\n<p>后</p>'
      ],
      [fence + 'js\nlet a = 1\n' + fence, '<pre><code class="language-js">let a = 1</code></pre>'],
      [
        '段落\n' + fence + '\nx\n' + fence + '\n后',
        '<p>段落</p>\n<pre><code>x</code></pre>\n<p>后</p>'
      ],
      [fence + '\ncode\n' + fence, '<pre><code>code</code></pre>'],
      [
        '段落\n' + fence + '  \t\nx\n' + fence + '  \n后',
        '<p>段落</p>\n<pre><code>x</code></pre>\n<p>后</p>'
      ]
    ]
    for (const [input, expected] of cases) {
      expect(renderMarkdownToHtml(input)).toBe(expected)
    }
  })

  it('O378 escapes HTML special characters in the language class without attribute injection', () => {
    const input = '段落\n' + fence + 'a"><img\nx\n' + fence + '\n后'
    const html = renderMarkdownToHtml(input)
    expect(html).toBe(
      '<p>段落</p>\n<pre><code class="language-a&quot;&gt;&lt;img">x</code></pre>\n<p>后</p>'
    )
    expect(html).toMatch(/^<p>段落<\/p>\n<pre><code class="language-[^"]*">/)
    expect(html).not.toContain('<img')
    expect(html).not.toContain('onerror')
  })

  it('O378 does not open a fence when the info string contains a backtick', () => {
    const input = '段落\n' + fence + 'js' + '`' + 'foo\nbar\n后'
    const html = renderMarkdownToHtml(input)
    expect(html).toBe('<p>段落<br>``<code>js</code>foo<br>bar<br>后</p>')
    expect(html).not.toContain('<pre')
    expect(html).not.toContain('language-')
    expect(html).toContain('bar')
    expect(html).toContain('后')
  })

  it('O378 keeps block markers inside a c++ fence unparsed and HTML-escapes them', () => {
    const input =
      '前\n' + fence + 'c++\n# 注释\n- 列表\n> 引用\n| a | b |\na < b\n' + fence + '\n后'
    expect(renderMarkdownToHtml(input)).toBe(
      '<p>前</p>\n<pre><code class="language-c++"># 注释\n- 列表\n&gt; 引用\n| a | b |\na &lt; b</code></pre>\n<p>后</p>'
    )
  })

  it('O378 renders an unclosed special-language fence through EOF as code', () => {
    expect(renderMarkdownToHtml(fence + 'c#\nclass A {}\n后')).toBe(
      '<pre><code class="language-c#">class A {}\n后</code></pre>'
    )
  })

  it('O378 keeps fences touching U+2028 or U+2029 unparsed as fences', () => {
    const cases: Array<[string, string]> = [
      ['段落\n' + fence + '\u2028js\n中\n后', '<p>段落<br>```\u2028js<br>中<br>后</p>'],
      ['段落\n' + fence + 'c++\u2028\nint x;\n后', '<p>段落<br>```c++\u2028<br>int x;<br>后</p>'],
      ['段落\n' + fence + 'c#\u2029\nint x;\n后', '<p>段落<br>```c#\u2029<br>int x;<br>后</p>']
    ]
    for (const [input, expected] of cases) {
      const html = renderMarkdownToHtml(input)
      expect(html).toBe(expected)
      expect(html).not.toContain('<pre')
    }
  })

  it('keeps literal fence markers distinct from language classes, even in long documents', () => {
    const text = 'mdflang' + 'x'.repeat(50_000)
    const input = [
      text,
      fence + 'mdflang0x',
      'first',
      fence,
      '> ' + fence + 'c++',
      '> second',
      '> ' + fence,
      fence + '0',
      'third',
      fence
    ].join('\n')
    expect(renderMarkdownToHtml(input)).toBe(
      [
        '<p>' + text + '</p>',
        '<pre><code class="language-mdflang0x">first</code></pre>',
        '<blockquote><pre><code class="language-c++">second</code></pre></blockquote>',
        '<pre><code class="language-0">third</code></pre>'
      ].join('\n')
    )
  })

  it('O378 handles 50,000-character info strings in linear time without ReDoS', () => {
    const longInfo = 'a'.repeat(50_000)
    const validInput = fence + longInfo + '\nx'
    const backtickInput = fence + longInfo + ' ' + '`'

    const startValid = performance.now()
    const validHtml = renderMarkdownToHtml(validInput)
    const validMs = performance.now() - startValid

    const startBacktick = performance.now()
    const backtickHtml = renderMarkdownToHtml(backtickInput)
    const backtickMs = performance.now() - startBacktick

    expect(validHtml).toBe('<pre><code class="language-' + longInfo + '">x</code></pre>')
    expect(backtickHtml).toBe('<p>``<code>' + longInfo + ' </code></p>')
    expect(validMs).toBeLessThan(200)
    expect(backtickMs).toBeLessThan(200)
  })
})
