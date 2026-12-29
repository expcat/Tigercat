/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { render } from '@testing-library/react'
import { ChatWindow } from '@expcat/tigercat-react/ChatWindow'

describe('Modern theme — component class consumption stays token-stable', () => {
  it('component class strings keep referencing var(--tiger-radius-md)', () => {
    const { container } = render(createElement(ChatWindow, { messages: [] }))
    const root = container.querySelector('.tiger-chat-window') as HTMLElement
    expect(root).toBeTruthy()
    expect(root.className).toContain('rounded-[var(--tiger-radius-md)]')
    expect(root.className).not.toContain('data-tiger-style')
  })
})
