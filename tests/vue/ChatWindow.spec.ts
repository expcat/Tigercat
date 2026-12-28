/**
 * @vitest-environment happy-dom
 */

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, it, expect, vi } from 'vitest'
import { render, fireEvent, screen } from '@testing-library/vue'
import { defineComponent, h, nextTick } from 'vue'
import { ChatWindow } from '@expcat/tigercat-vue/ChatWindow'
import { ConfigProvider } from '@expcat/tigercat-vue/ConfigProvider'
import type { ChatMessage } from '@expcat/tigercat-core'
import { enUS } from '@expcat/tigercat-core/locales/en-US'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { expectNoA11yViolationsIsolated } from '../utils'

function createMessages(count: number): ChatMessage[] {
  return Array.from({ length: count }, (_, i) => ({
    id: String(i + 1),
    content: `msg-${i + 1}`
  }))
}

function getChatScroller(container: HTMLElement): HTMLElement {
  return container.querySelector('[data-tiger-chat-scroller]') as HTMLElement
}

function mockScrollerMetrics(
  el: HTMLElement,
  metrics: { scrollHeight: number; clientHeight: number }
): { setScrollHeight: (next: number) => void } {
  let scrollHeight = metrics.scrollHeight
  Object.defineProperty(el, 'scrollHeight', {
    configurable: true,
    get: () => scrollHeight
  })
  Object.defineProperty(el, 'clientHeight', {
    configurable: true,
    get: () => metrics.clientHeight
  })
  return {
    setScrollHeight(next: number) {
      scrollHeight = next
    }
  }
}

async function flushScrollFrames(): Promise<void> {
  await nextTick()
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve())
  })
}

describe('ChatWindow (Vue)', () => {
  it('renders empty state and emits send', async () => {
    const onSend = vi.fn()
    render(ChatWindow, {
      props: { messages: [] },
      attrs: { onSend }
    })

    expect(screen.getByText('No messages')).toBeInTheDocument()

    const textarea = screen.getByPlaceholderText('Type a message') as HTMLTextAreaElement
    await fireEvent.update(textarea, 'Hello')
    await fireEvent.keyDown(textarea, { key: 'Enter' })

    expect(onSend).toHaveBeenCalledWith('Hello')
  })

  it('allows sending empty message when allowEmpty is true', async () => {
    const onSend = vi.fn()
    render(ChatWindow, {
      props: { allowEmpty: true },
      attrs: { onSend }
    })

    const sendButton = screen.getByRole('button', { name: 'Send' })
    await fireEvent.click(sendButton)

    expect(onSend).toHaveBeenCalledWith('')
  })

  it('does not send when disabled', async () => {
    const { emitted } = render(ChatWindow, {
      props: { disabled: true }
    })

    const sendButton = screen.getByRole('button', { name: 'Send' })
    await fireEvent.click(sendButton)

    expect(emitted().send).toBeFalsy()
  })

  it('handles shift+enter in textarea without sending', async () => {
    const onSend = vi.fn()
    render(ChatWindow, { attrs: { onSend } })

    const textarea = screen.getByPlaceholderText('Type a message') as HTMLTextAreaElement
    await fireEvent.update(textarea, 'Hello')
    await fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: true })

    expect(onSend).not.toHaveBeenCalled()

    await fireEvent.keyDown(textarea, { key: 'Enter' })
    expect(onSend).toHaveBeenCalledWith('Hello')
  })

  it('renders status and time metadata', () => {
    const messages: ChatMessage[] = [
      {
        id: '1',
        content: 'Hi',
        direction: 'other',
        status: 'failed',
        time: '10:00'
      }
    ]

    render(ChatWindow, {
      props: { messages, showTime: true }
    })

    expect(screen.getByText('Failed to send')).toBeInTheDocument()
    expect(screen.getByText('10:00')).toBeInTheDocument()
  })

  it('renders slot message content', () => {
    const messages: ChatMessage[] = [
      {
        id: '1',
        content: 'Hi',
        direction: 'other',
        user: { name: 'A' }
      }
    ]

    render(ChatWindow, {
      props: { messages },
      slots: {
        message: ({ message }: { message: ChatMessage }) => `Custom: ${message.content}`
      }
    })

    expect(screen.getByText('Custom: Hi')).toBeInTheDocument()
  })

  it('keeps input value when clearOnSend is false', async () => {
    const onSend = vi.fn()
    render(ChatWindow, {
      props: { inputType: 'input', clearOnSend: false },
      attrs: { onSend }
    })

    const input = screen.getByPlaceholderText('Type a message') as HTMLInputElement
    await fireEvent.update(input, 'Ping')
    await fireEvent.keyDown(input, { key: 'Enter' })

    expect(onSend).toHaveBeenCalledWith('Ping')
    expect(input.value).toBe('Ping')
  })

  it('does not send on enter when sendOnEnter is false', async () => {
    const { emitted } = render(ChatWindow, {
      props: { sendOnEnter: false }
    })

    const textarea = screen.getByPlaceholderText('Type a message') as HTMLTextAreaElement
    await fireEvent.update(textarea, 'Hello')
    await fireEvent.keyDown(textarea, { key: 'Enter' })

    expect(emitted().send).toBeFalsy()
  })

  it('renders messages through VirtualList when virtual is enabled', () => {
    const messages: ChatMessage[] = Array.from({ length: 200 }, (_, i) => ({
      id: i,
      content: `msg-${i}`
    }))

    const { container } = render(ChatWindow, {
      props: {
        messages,
        virtual: true,
        virtualHeight: 200,
        virtualItemHeight: 40
      }
    })

    const bubbles = container.querySelectorAll('[data-tiger-chat-bubble]')
    // VirtualList must keep the rendered window much smaller than 200 rows.
    expect(bubbles.length).toBeGreaterThan(0)
    expect(bubbles.length).toBeLessThan(40)
  })

  it('opens the virtual window at 40 messages unless virtual is false', () => {
    const forty = createMessages(40)
    const opened = render(ChatWindow, { props: { messages: forty } })
    expect(getChatScroller(opened.container)).toHaveAttribute('role', 'presentation')
    opened.unmount()

    const short = render(ChatWindow, { props: { messages: createMessages(39) } })
    expect(getChatScroller(short.container)).toHaveAttribute('role', 'log')
    short.unmount()

    const forced = render(ChatWindow, { props: { messages: forty, virtual: false } })
    expect(getChatScroller(forced.container)).toHaveAttribute('role', 'log')
  })

  it('documents automatic virtualization once a thread reaches 40 messages', () => {
    const source = readFileSync(resolve(process.cwd(), 'packages/core/src/types/chat.ts'), 'utf8')
    const marker = 'virtual?: boolean'
    const block = source.slice(
      source.lastIndexOf('/**', source.indexOf(marker)),
      source.indexOf(marker)
    )
    expect(block).toContain('40')
    expect(block).not.toContain('@default false')
    expect(block).toContain('@default auto (>=40)')

    const props = readFileSync(
      resolve(process.cwd(), 'skills/tigercat/references/shared/props/chat-window.md'),
      'utf8'
    )
    expect(props).toContain('auto (>=40)')
  })

  it('announces a virtual message content edit in the polite log', async () => {
    const { rerender } = render(ChatWindow, {
      props: { virtual: true, messages: [{ id: 1, content: 'hello' }] }
    })
    await flushScrollFrames()
    expect(screen.getByRole('log')).not.toHaveTextContent('hello')

    await rerender({ virtual: true, messages: [{ id: 1, content: 'hello world' }] })
    await flushScrollFrames()
    expect(screen.getByRole('log')).toHaveTextContent('hello world')
  })

  it('announces appended virtual messages when autoScrollToBottom is false without moving the viewport', async () => {
    const messages = createMessages(4)
    const { container, rerender } = render(ChatWindow, {
      props: {
        messages,
        virtual: true,
        virtualHeight: 200,
        virtualItemHeight: 40,
        autoScrollToBottom: false
      }
    })
    const scroller = getChatScroller(container)
    mockScrollerMetrics(scroller, { scrollHeight: 1000, clientHeight: 200 })
    await flushScrollFrames()
    scroller.scrollTop = 120
    await fireEvent.scroll(scroller)

    const politeLog = screen.getByRole('log')
    expect(politeLog).toHaveAttribute('aria-live', 'polite')
    expect(politeLog.textContent).toBe('')

    await rerender({
      messages: [...messages, { id: '5', content: 'Appended row' }],
      virtual: true,
      virtualHeight: 200,
      virtualItemHeight: 40,
      autoScrollToBottom: false
    })
    await flushScrollFrames()

    expect(politeLog.textContent).toBe('Appended row')
    expect(scroller.scrollTop).toBe(120)

    await rerender({
      messages: [],
      virtual: true,
      virtualHeight: 200,
      virtualItemHeight: 40,
      autoScrollToBottom: false
    })
    await flushScrollFrames()
    expect(politeLog.textContent).toBe('')
  })

  describe('locale', () => {
    it('uses ConfigProvider zh-CN for empty, send, placeholder, and failed status', () => {
      const Wrapper = defineComponent({
        setup() {
          return () =>
            h(ConfigProvider, { locale: zhCN }, () =>
              h(ChatWindow, {
                messages: [{ id: '1', content: 'Hi', status: 'failed' }]
              })
            )
        }
      })
      render(Wrapper)
      expect(screen.getByRole('button', { name: '发送' })).toBeInTheDocument()
      expect(screen.getByPlaceholderText('请输入消息')).toBeInTheDocument()
      expect(screen.getByText('发送失败')).toBeInTheDocument()
    })

    it('uses ConfigProvider en-US for empty, send, and delivered status', () => {
      const Wrapper = defineComponent({
        setup() {
          return () =>
            h(ConfigProvider, { locale: enUS }, () =>
              h(ChatWindow, {
                messages: [{ id: '1', content: 'Hi', status: 'sent' }]
              })
            )
        }
      })
      render(Wrapper)
      expect(screen.getByRole('button', { name: 'Send' })).toBeInTheDocument()
      expect(screen.getByText('Delivered')).toBeInTheDocument()
    })

    it('lets explicit sendText win under en-US', () => {
      const Wrapper = defineComponent({
        setup() {
          return () => h(ConfigProvider, { locale: enUS }, () => h(ChatWindow, { sendText: 'Go' }))
        }
      })
      render(Wrapper)
      expect(screen.getByRole('button', { name: 'Go' })).toBeInTheDocument()
      expect(screen.getByText('No messages')).toBeInTheDocument()
    })

    it('shows Chinese empty text under ConfigProvider zh-CN', () => {
      const Wrapper = defineComponent({
        setup() {
          return () => h(ConfigProvider, { locale: zhCN }, () => h(ChatWindow, { messages: [] }))
        }
      })
      render(Wrapper)
      expect(screen.getByText('暂无消息')).toBeInTheDocument()
    })
  })

  describe('auto-scroll', () => {
    it('does not call onUpdated for scroll-to-bottom', () => {
      const source = readFileSync(
        resolve(process.cwd(), 'packages/vue/src/components/ChatWindow.ts'),
        'utf8'
      )
      expect(source).not.toContain('onUpdated(')
    })

    it('does not reset scrollTop when a controlled v-model keystroke re-renders', async () => {
      const messages = createMessages(8)
      const { container, rerender } = render(ChatWindow, {
        props: { messages, modelValue: '' }
      })
      const scroller = getChatScroller(container)
      mockScrollerMetrics(scroller, { scrollHeight: 2000, clientHeight: 400 })
      await flushScrollFrames()

      scroller.scrollTop = 600
      const textarea = screen.getByPlaceholderText('Type a message')
      await fireEvent.update(textarea, 'reading history')
      await rerender({ messages, modelValue: 'reading history' })
      await flushScrollFrames()

      expect(scroller.scrollTop).toBe(600)
    })

    it('does not reset virtual log scrollTop when a controlled v-model keystroke re-renders', async () => {
      const messages = createMessages(120)
      const { container, rerender } = render(ChatWindow, {
        props: {
          messages,
          modelValue: '',
          virtual: true,
          virtualHeight: 200,
          virtualItemHeight: 40
        }
      })
      const scroller = getChatScroller(container)
      mockScrollerMetrics(scroller, { scrollHeight: 4800, clientHeight: 200 })
      await flushScrollFrames()

      scroller.scrollTop = 800
      const textarea = screen.getByPlaceholderText('Type a message')
      await fireEvent.update(textarea, 'reading history')
      await rerender({
        messages,
        modelValue: 'reading history',
        virtual: true,
        virtualHeight: 200,
        virtualItemHeight: 40
      })
      await flushScrollFrames()

      expect(scroller.scrollTop).toBe(800)
    })

    it('scrolls to bottom when a new message arrives while pinned', async () => {
      const messages = createMessages(8)
      const { container, rerender } = render(ChatWindow, {
        props: { messages }
      })
      const scroller = getChatScroller(container)
      const metrics = mockScrollerMetrics(scroller, { scrollHeight: 1000, clientHeight: 400 })
      await flushScrollFrames()

      expect(scroller.scrollTop).toBe(1000)

      metrics.setScrollHeight(1300)
      await rerender({
        messages: [...messages, { id: '9', content: 'msg-9' }]
      })
      await flushScrollFrames()

      expect(scroller.scrollTop).toBe(1300)
    })

    it('does not scroll to bottom when a new message arrives after the user left the bottom', async () => {
      const messages = createMessages(8)
      const { container, rerender } = render(ChatWindow, {
        props: { messages }
      })
      const scroller = getChatScroller(container)
      const metrics = mockScrollerMetrics(scroller, { scrollHeight: 1000, clientHeight: 400 })
      await flushScrollFrames()

      scroller.scrollTop = 400
      await fireEvent.scroll(scroller)
      metrics.setScrollHeight(1300)
      await rerender({
        messages: [...messages, { id: '9', content: 'msg-9' }]
      })
      await flushScrollFrames()

      expect(scroller.scrollTop).toBe(400)
    })

    it('does not assign scrollTop on messages.length change when autoScrollToBottom is false', async () => {
      const messages = createMessages(8)
      const { container, rerender } = render(ChatWindow, {
        props: { messages, autoScrollToBottom: false }
      })
      const scroller = getChatScroller(container)
      mockScrollerMetrics(scroller, { scrollHeight: 1000, clientHeight: 400 })
      await flushScrollFrames()

      scroller.scrollTop = 400
      await rerender({
        messages: [...messages, { id: '9', content: 'msg-9' }],
        autoScrollToBottom: false
      })
      await flushScrollFrames()

      expect(scroller.scrollTop).toBe(400)
    })

    it('stays at the top on mount when autoScrollToBottom is false', async () => {
      const messages = createMessages(8)
      const { container } = render(ChatWindow, {
        props: { messages, autoScrollToBottom: false }
      })
      const scroller = getChatScroller(container)
      mockScrollerMetrics(scroller, { scrollHeight: 1000, clientHeight: 400 })
      await flushScrollFrames()
      expect(scroller.scrollTop).toBe(0)
    })

    it('shows appended equal-height virtual messages immediately when autoScrollToBottom is false', async () => {
      const originalOffsetHeight = Object.getOwnPropertyDescriptor(
        HTMLElement.prototype,
        'offsetHeight'
      )
      Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
        configurable: true,
        get() {
          return this.getAttribute('role') === 'listitem' ? 40 : 0
        }
      })
      try {
        const messages = createMessages(4)
        const { container, rerender } = render(ChatWindow, {
          props: {
            messages,
            virtual: true,
            virtualHeight: 200,
            virtualItemHeight: 40,
            autoScrollToBottom: false
          }
        })
        await nextTick()
        const scroller = getChatScroller(container)
        mockScrollerMetrics(scroller, { scrollHeight: 200, clientHeight: 200 })
        expect(container.querySelectorAll('[data-tiger-chat-message]')).toHaveLength(4)

        await rerender({
          messages: [...messages, { id: '5', content: 'msg-5' }],
          autoScrollToBottom: false
        })
        await nextTick()
        const rendered = Array.from(container.querySelectorAll('[data-tiger-chat-message]')).map(
          (el) => el.textContent
        )
        expect(rendered.some((text) => text?.includes('msg-5'))).toBe(true)
        expect(container.querySelectorAll('[data-tiger-chat-message]')).toHaveLength(5)
        expect(scroller.scrollTop).toBe(0)
      } finally {
        if (originalOffsetHeight) {
          Object.defineProperty(HTMLElement.prototype, 'offsetHeight', originalOffsetHeight)
        }
      }
    })
  })

  it('does not send composing Enter', async () => {
    const { emitted } = render(ChatWindow, { attrs: { onSend: () => undefined } })
    const textarea = screen.getByPlaceholderText('Type a message') as HTMLTextAreaElement
    await fireEvent.update(textarea, 'nihao')
    await fireEvent.keyDown(textarea, { key: 'Enter', isComposing: true, keyCode: 229 })
    expect(emitted().send).toBeFalsy()
  })

  it('disables send when no send listener is bound', () => {
    render(ChatWindow, { props: { allowEmpty: true } })
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled()
  })

  it('does not put listitem inside the log', () => {
    render(ChatWindow, {
      props: {
        messages: [
          { id: '1', content: 'Hi', direction: 'other' },
          { id: '2', content: 'Hello', direction: 'self', status: 'failed' }
        ]
      }
    })
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument()
    expect(screen.getByRole('log', { name: 'Message list' })).toBeInTheDocument()
  })

  describe('Accessibility', () => {
    it('should have no accessibility violations', async () => {
      const { container } = render(ChatWindow)
      await expectNoA11yViolationsIsolated(container)
    })

    it('has no accessibility violations with messages and a failed bubble', async () => {
      const { container } = render(ChatWindow, {
        props: {
          messages: [
            { id: '1', content: 'Hi', direction: 'other' },
            { id: '2', content: 'Hello', direction: 'self', status: 'failed' }
          ],
          statusText: 'typing'
        },
        attrs: { onSend: () => undefined }
      })
      await expectNoA11yViolationsIsolated(container)
    })
  })
})
