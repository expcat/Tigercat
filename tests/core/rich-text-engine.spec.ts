import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import {
  builtinRichTextEngine,
  createBuiltinRichTextEngine,
  createDefaultRichTextToolbar,
  getRichTextEditorLabels,
  richTextHtmlToMode,
  richTextModeToHtml,
  type RichTextEngineMountContext,
  type RichTextEngineInstance
} from '../../packages/core/src'

function makeContext(overrides: Partial<RichTextEngineMountContext> = {}): {
  ctx: RichTextEngineMountContext
  changes: string[]
  formats: Set<string>[]
} {
  const element = document.createElement('div')
  document.body.appendChild(element)
  const changes: string[] = []
  const formats: Set<string>[] = []
  const ctx: RichTextEngineMountContext = {
    element,
    initialValue: '',
    readOnly: false,
    disabled: false,
    placeholder: undefined,
    toolbar: createDefaultRichTextToolbar(getRichTextEditorLabels()),
    notifyChange(html) {
      changes.push(html)
    },
    notifyActiveFormats(set) {
      formats.push(set)
    },
    ...overrides
  }
  return { ctx, changes, formats }
}

describe('rich-text-engine', () => {
  let instance: RichTextEngineInstance | null = null

  // happy-dom does not implement document.execCommand or window.prompt;
  // install stubs so vi.spyOn() works in the exec() branches below.
  function installDomStubs(): () => void {
    const docAny = document as unknown as { execCommand?: unknown; queryCommandState?: unknown }
    const winAny = window as unknown as { prompt?: unknown }
    const restorers: Array<() => void> = []
    if (typeof docAny.execCommand !== 'function') {
      docAny.execCommand = () => true
      restorers.push(() => {
        delete docAny.execCommand
      })
    }
    if (typeof docAny.queryCommandState !== 'function') {
      docAny.queryCommandState = () => false
      restorers.push(() => {
        delete docAny.queryCommandState
      })
    }
    if (typeof winAny.prompt !== 'function') {
      winAny.prompt = () => null
      restorers.push(() => {
        delete winAny.prompt
      })
    }
    return () => restorers.forEach((fn) => fn())
  }
  let restoreStubs: (() => void) | null = null
  beforeEach(() => {
    restoreStubs = installDomStubs()
  })

  afterEach(() => {
    instance?.destroy()
    instance = null
    document.body.innerHTML = ''
    restoreStubs?.()
    restoreStubs = null
  })

  it('builtinRichTextEngine is the singleton instance', () => {
    expect(builtinRichTextEngine.name).toBe('builtin')
    expect(typeof builtinRichTextEngine.create).toBe('function')
  })

  it('createBuiltinRichTextEngine returns a fresh factory', () => {
    const a = createBuiltinRichTextEngine()
    const b = createBuiltinRichTextEngine()
    expect(a).not.toBe(b)
    expect(a.name).toBe('builtin')
  })

  it('mounts editor as contenteditable when not read-only', () => {
    const { ctx } = makeContext()
    instance = builtinRichTextEngine.create(ctx)
    expect(ctx.element.contentEditable).toBe('true')
  })

  it('mounts editor as non-editable when read-only', () => {
    const { ctx } = makeContext({ readOnly: true })
    instance = builtinRichTextEngine.create(ctx)
    expect(ctx.element.contentEditable).toBe('false')
  })

  it('writes initial sanitised value into the host element', () => {
    const { ctx } = makeContext({ initialValue: '<p>Hello <script>x</script></p>' })
    instance = builtinRichTextEngine.create(ctx)
    expect(ctx.element.innerHTML).toContain('<p>Hello')
    expect(ctx.element.innerHTML).not.toContain('<script>')
  })

  it('converts markdown initial value into editable HTML', () => {
    const { ctx } = makeContext({ mode: 'markdown', initialValue: '# Title\n\n- One' })
    instance = builtinRichTextEngine.create(ctx)
    expect(ctx.element.innerHTML).toContain('<h1>Title</h1>')
    expect(ctx.element.innerHTML).toContain('<li>One</li>')
  })

  it('serializes changes in plain mode as text', () => {
    const { ctx, changes } = makeContext({ mode: 'plain' })
    instance = builtinRichTextEngine.create(ctx)
    ctx.element.innerHTML = '<p>Hello <strong>world</strong></p>'
    ctx.element.dispatchEvent(new Event('input', { bubbles: true }))
    expect(changes).toContain('Hello world')
  })

  it('round-trips markdown helper boundaries', () => {
    const html = richTextModeToHtml('## Heading\n\n**Bold** text', 'markdown')
    expect(html).toContain('<h2>Heading</h2>')
    expect(html).toContain('<strong>Bold</strong>')
    expect(richTextHtmlToMode(html, 'markdown')).toContain('## Heading')
  })

  it('setValue replaces content', () => {
    const { ctx } = makeContext()
    instance = builtinRichTextEngine.create(ctx)
    instance.setValue('<p>Updated</p>')
    expect(ctx.element.innerHTML).toBe('<p>Updated</p>')
  })

  it('does not replace innerHTML when sanitizing only changes serialization', () => {
    const { ctx } = makeContext()
    instance = builtinRichTextEngine.create(ctx)
    ctx.element.innerHTML = '<p>Hello <span style="font-weight: bold">world</span></p>'
    const before = ctx.element.innerHTML
    instance.setValue(instance.getValue())
    expect(ctx.element.innerHTML).toBe(before)
  })

  it('setValue is a no-op when content already matches', () => {
    const { ctx } = makeContext({ initialValue: '<p>Same</p>' })
    instance = builtinRichTextEngine.create(ctx)
    const beforeRef = ctx.element.firstChild
    instance.setValue('<p>Same</p>')
    // DOM node identity preserved when content is already equal
    expect(ctx.element.firstChild).toBe(beforeRef)
  })

  it('rewrites a plain-mode editor when the text matches but formatting remains', () => {
    const { ctx } = makeContext({ mode: 'plain', initialValue: 'Hello world' })
    instance = builtinRichTextEngine.create(ctx)
    ctx.element.innerHTML = '<p>Hello <strong>world</strong></p>'
    instance.setValue('Hello world')
    expect(ctx.element.innerHTML.toLowerCase()).not.toContain('strong')
    expect(instance.getValue()).toBe('Hello world')
  })

  it('getValue returns sanitised current content', () => {
    const { ctx } = makeContext({ initialValue: '<b>x</b>' })
    instance = builtinRichTextEngine.create(ctx)
    expect(instance.getValue()).toBe('<b>x</b>')
  })

  it('emits notifyChange on input events', () => {
    const { ctx, changes } = makeContext()
    instance = builtinRichTextEngine.create(ctx)
    ctx.element.innerHTML = '<p>typed</p>'
    ctx.element.dispatchEvent(new Event('input', { bubbles: true }))
    expect(changes).toContain('<p>typed</p>')
  })

  it('setReadOnly toggles contenteditable without remount', () => {
    const { ctx } = makeContext()
    instance = builtinRichTextEngine.create(ctx)
    expect(ctx.element.contentEditable).toBe('true')
    instance.setReadOnly(true, false)
    expect(ctx.element.contentEditable).toBe('false')
    instance.setReadOnly(false, false)
    expect(ctx.element.contentEditable).toBe('true')
    instance.setReadOnly(false, true)
    expect(ctx.element.contentEditable).toBe('false')
  })

  it('exec is a no-op when read-only', () => {
    const { ctx, changes } = makeContext({ readOnly: true })
    instance = builtinRichTextEngine.create(ctx)
    instance.exec('bold')
    expect(changes).toHaveLength(0)
  })

  it('destroy removes input listener', () => {
    const { ctx, changes } = makeContext()
    instance = builtinRichTextEngine.create(ctx)
    instance.destroy()
    instance = null
    ctx.element.dispatchEvent(new Event('input', { bubbles: true }))
    expect(changes).toHaveLength(0)
  })

  it('refreshActiveFormats notifies subscribers (jsdom returns empty set)', () => {
    const { ctx, formats } = makeContext()
    instance = builtinRichTextEngine.create(ctx)
    formats.length = 0
    instance.refreshActiveFormats()
    expect(formats.length).toBeGreaterThanOrEqual(1)
    expect(formats[formats.length - 1]).toBeInstanceOf(Set)
  })

  it('refreshActiveFormats reports active inline formats when queryCommandState returns true', () => {
    const { ctx, formats } = makeContext()
    instance = builtinRichTextEngine.create(ctx)
    formats.length = 0
    const stateMap: Record<string, boolean> = {
      bold: true,
      italic: true,
      underline: true,
      strikeThrough: true,
      insertUnorderedList: true,
      insertOrderedList: true
    }
    const spy = vi
      .spyOn(document, 'queryCommandState')
      .mockImplementation((cmd: string) => stateMap[cmd] ?? false)
    instance.refreshActiveFormats()
    const last = formats[formats.length - 1]
    expect(last.has('bold')).toBe(true)
    expect(last.has('italic')).toBe(true)
    expect(last.has('underline')).toBe(true)
    expect(last.has('strikethrough')).toBe(true)
    expect(last.has('bulletList')).toBe(true)
    expect(last.has('orderedList')).toBe(true)
    spy.mockRestore()
  })

  it('exec dispatches mapped toolbar actions through document.execCommand', () => {
    const { ctx, changes } = makeContext()
    instance = builtinRichTextEngine.create(ctx)
    const exec = vi.spyOn(document, 'execCommand').mockReturnValue(true)
    instance.exec('bold')
    expect(exec).toHaveBeenCalledWith('bold', false, undefined)
    // mapped path also triggers handleInput → notifyChange
    expect(changes.length).toBeGreaterThanOrEqual(1)
    exec.mockRestore()
  })

  it('exec passes argument for formatBlock-style mappings', () => {
    const { ctx } = makeContext()
    instance = builtinRichTextEngine.create(ctx)
    const exec = vi.spyOn(document, 'execCommand').mockReturnValue(true)
    instance.exec('heading2')
    expect(exec).toHaveBeenCalledWith('formatBlock', false, '<h2>')
    exec.mockRestore()
  })

  it('exec handles codeBlock action via formatBlock pre', () => {
    const { ctx, changes } = makeContext()
    instance = builtinRichTextEngine.create(ctx)
    const exec = vi.spyOn(document, 'execCommand').mockReturnValue(true)
    instance.exec('codeBlock')
    expect(exec).toHaveBeenCalledWith('formatBlock', false, '<pre>')
    expect(changes.length).toBeGreaterThanOrEqual(1)
    exec.mockRestore()
  })

  it('exec link uses requestUrl and createLink with valid URL', () => {
    const requestUrl = vi.fn(() => 'https://example.com')
    const { ctx } = makeContext({ requestUrl })
    instance = builtinRichTextEngine.create(ctx)
    const exec = vi.spyOn(document, 'execCommand').mockReturnValue(true)
    instance.exec('link')
    expect(requestUrl).toHaveBeenCalledWith('link')
    expect(exec).toHaveBeenCalledWith('createLink', false, 'https://example.com')
    exec.mockRestore()
  })

  it('exec link without requestUrl is a no-op', () => {
    const { ctx } = makeContext()
    instance = builtinRichTextEngine.create(ctx)
    const exec = vi.spyOn(document, 'execCommand').mockReturnValue(true)
    const prompt = vi.spyOn(window, 'prompt')
    instance.exec('link')
    expect(prompt).not.toHaveBeenCalled()
    expect(exec).not.toHaveBeenCalled()
    exec.mockRestore()
    prompt.mockRestore()
  })

  it('exec link with invalid URL is a no-op', () => {
    const { ctx } = makeContext({ requestUrl: () => 'javascript:alert(1)' })
    instance = builtinRichTextEngine.create(ctx)
    const exec = vi.spyOn(document, 'execCommand').mockReturnValue(true)
    instance.exec('link')
    expect(exec).not.toHaveBeenCalled()
    exec.mockRestore()
  })

  it('exec image uses requestUrl and insertImage with valid URL', () => {
    const requestUrl = vi.fn(() => 'https://example.com/x.png')
    const { ctx } = makeContext({ requestUrl })
    instance = builtinRichTextEngine.create(ctx)
    const exec = vi.spyOn(document, 'execCommand').mockReturnValue(true)
    instance.exec('image')
    expect(requestUrl).toHaveBeenCalledWith('image')
    expect(exec).toHaveBeenCalledWith('insertImage', false, 'https://example.com/x.png')
    exec.mockRestore()
  })

  it('exec image without requestUrl is a no-op', () => {
    const { ctx } = makeContext()
    instance = builtinRichTextEngine.create(ctx)
    const exec = vi.spyOn(document, 'execCommand').mockReturnValue(true)
    instance.exec('image')
    expect(exec).not.toHaveBeenCalled()
    exec.mockRestore()
  })

  it('exec image with invalid URL is a no-op', () => {
    const { ctx } = makeContext({ requestUrl: () => 'javascript:alert(1)' })
    instance = builtinRichTextEngine.create(ctx)
    const exec = vi.spyOn(document, 'execCommand').mockReturnValue(true)
    instance.exec('image')
    expect(exec).not.toHaveBeenCalled()
    exec.mockRestore()
  })

  it('paste inserts sanitised HTML and never keeps onerror', () => {
    const { ctx, changes } = makeContext()
    instance = builtinRichTextEngine.create(ctx)
    const exec = vi.spyOn(document, 'execCommand').mockImplementation((command, _ui, value) => {
      if (command === 'insertHTML' && typeof value === 'string') {
        ctx.element.innerHTML = value
        return true
      }
      return true
    })
    const paste = new Event('paste', { bubbles: true, cancelable: true }) as ClipboardEvent
    Object.defineProperty(paste, 'clipboardData', {
      value: {
        getData: (type: string) => (type === 'text/html' ? '<img src=x onerror=alert(1)>' : '')
      }
    })
    ctx.element.dispatchEvent(paste)
    expect(ctx.element.innerHTML).not.toContain('onerror')
    expect(changes.at(-1) ?? '').not.toContain('onerror')
    exec.mockRestore()
  })

  describe('image paste lifecycle', () => {
    // FileReader.DONE is 2 (happy-dom does not expose the static DONE constant).
    const READER_DONE = 2
    const waitOptions = { timeout: 1000, interval: 10 }

    afterEach(() => {
      vi.restoreAllMocks()
    })

    // Spies without replacing the implementation so tests can observe the real
    // FileReader instance created by the engine.
    const trackReaders = () => vi.spyOn(FileReader.prototype, 'readAsDataURL')

    type ReaderSpy = ReturnType<typeof trackReaders>

    // Negative race guard: never vi.waitFor on `toHaveLength(0)` / `toBe(0)`
    // because those hold immediately at t=0 and would return before FileReader
    // finishes. Instead, first wait positively for the reader to reach DONE
    // (load or abort/loadend has terminated its async lifecycle), then keep a
    // 30 ms observation window (>= original 20 ms, do not shorten) so any
    // un-cancelled late load or queued timer still fires before we assert zero.
    const settleReadersForNegativeCheck = async (readers: ReaderSpy): Promise<void> => {
      await vi.waitFor(() => {
        expect(readers).toHaveBeenCalledTimes(1)
        const reader = readers.mock.contexts[0]
        expect(reader.readyState).toBe(READER_DONE)
      }, waitOptions)
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 30)
      })
    }

    function pasteBitmap(element: HTMLElement): void {
      const file = new File([new Uint8Array([137, 80, 78, 71])], 'tiny.png', {
        type: 'image/png'
      })
      const paste = new Event('paste', { bubbles: true, cancelable: true }) as ClipboardEvent
      Object.defineProperty(paste, 'clipboardData', {
        value: { files: [file], getData: () => '' }
      })
      element.dispatchEvent(paste)
    }

    it('inserts a pasted bitmap and reports one change', async () => {
      const { ctx, changes } = makeContext()
      instance = builtinRichTextEngine.create(ctx)
      pasteBitmap(ctx.element)
      await vi.waitFor(() => {
        expect(ctx.element.querySelectorAll('img')).toHaveLength(1)
        expect(changes).toHaveLength(1)
      }, waitOptions)
    })

    it('ignores a late load after destroy', async () => {
      const { ctx, changes } = makeContext()
      instance = builtinRichTextEngine.create(ctx)
      const readers = trackReaders()
      pasteBitmap(ctx.element)
      instance.destroy()
      instance = null
      await settleReadersForNegativeCheck(readers)
      expect(ctx.element.querySelectorAll('img')).toHaveLength(0)
      expect(changes).toHaveLength(0)
    })

    it('stays cancelled when read-only turns off again before the load', async () => {
      const { ctx, changes } = makeContext()
      instance = builtinRichTextEngine.create(ctx)
      const readers = trackReaders()
      pasteBitmap(ctx.element)
      instance.setReadOnly(true, false)
      instance.setReadOnly(false, false)
      await settleReadersForNegativeCheck(readers)
      expect(ctx.element.querySelectorAll('img')).toHaveLength(0)
      expect(changes).toHaveLength(0)
    })

    it('ignores a late load after setValue replaced the content', async () => {
      const { ctx, changes } = makeContext()
      instance = builtinRichTextEngine.create(ctx)
      const readers = trackReaders()
      pasteBitmap(ctx.element)
      instance.setValue('<p>Replaced</p>')
      await settleReadersForNegativeCheck(readers)
      expect(ctx.element.innerHTML).toBe('<p>Replaced</p>')
      expect(ctx.element.querySelectorAll('img')).toHaveLength(0)
      expect(changes).toHaveLength(0)
    })
  })

  it('setMode re-emits the current host HTML in the new public mode', () => {
    const { ctx, changes } = makeContext({
      mode: 'html',
      initialValue: '<h1>Title</h1>'
    })
    instance = builtinRichTextEngine.create(ctx)
    instance.setMode('markdown')
    expect(changes.at(-1)).toContain('# Title')
  })

  it('exec ignores unknown action names', () => {
    const { ctx, changes } = makeContext()
    instance = builtinRichTextEngine.create(ctx)
    const exec = vi.spyOn(document, 'execCommand').mockReturnValue(true)
    instance.exec('nope-not-a-real-action')
    expect(exec).not.toHaveBeenCalled()
    expect(changes).toHaveLength(0)
    exec.mockRestore()
  })

  it('exec is a no-op when disabled', () => {
    const { ctx, changes } = makeContext({ disabled: true })
    instance = builtinRichTextEngine.create(ctx)
    const exec = vi.spyOn(document, 'execCommand').mockReturnValue(true)
    instance.exec('bold')
    expect(exec).not.toHaveBeenCalled()
    expect(changes).toHaveLength(0)
    exec.mockRestore()
  })

  it('selectionchange only refreshes when the caret is inside this host', () => {
    const { ctx, formats } = makeContext({ initialValue: '<p>Hello</p>' })
    instance = builtinRichTextEngine.create(ctx)
    formats.length = 0
    document.dispatchEvent(new Event('selectionchange'))
    expect(formats).toHaveLength(0)

    const text = ctx.element.querySelector('p') ?? ctx.element
    const range = document.createRange()
    range.selectNodeContents(text)
    const selection = document.getSelection()
    selection?.removeAllRanges()
    selection?.addRange(range)
    formats.length = 0
    document.dispatchEvent(new Event('selectionchange'))
    expect(formats.length).toBeGreaterThanOrEqual(1)
  })

  it('destroy removes selectionchange listener', () => {
    const { ctx, formats } = makeContext()
    instance = builtinRichTextEngine.create(ctx)
    instance.destroy()
    instance = null
    formats.length = 0
    document.dispatchEvent(new Event('selectionchange'))
    expect(formats).toHaveLength(0)
  })

  it('createBuiltinRichTextEngine without initial value leaves element empty', () => {
    const { ctx } = makeContext({ initialValue: '' })
    instance = builtinRichTextEngine.create(ctx)
    expect(ctx.element.innerHTML).toBe('')
  })
})
