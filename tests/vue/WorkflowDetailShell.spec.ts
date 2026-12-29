/**
 * @vitest-environment happy-dom
 */

import { describe, expect, it } from 'vitest'
import { Comment, h, Text } from 'vue'
import { render, screen } from '@testing-library/vue'
import { WorkflowDetailShell } from '@expcat/tigercat-vue/WorkflowDetailShell'
import { expectNoA11yViolations } from '../utils'

describe('WorkflowDetailShell (Vue)', () => {
  it('renders header, form, tabs, and sticky action slots', () => {
    render(WorkflowDetailShell, {
      slots: {
        header: () => h('h2', 'Leave request'),
        form: () => h('p', 'Form body'),
        tabs: () => h('p', 'Timeline tab'),
        action: () => h('button', 'Approve')
      }
    })

    const root = screen.getByRole('region', { name: 'Workflow detail' })
    expect(root).toHaveAttribute('data-tiger-workflow-detail-shell')
    expect(root.querySelector('[data-slot="header"]')).toHaveTextContent('Leave request')
    expect(root.querySelector('[data-slot="form"]')).toHaveTextContent('Form body')
    expect(root.querySelector('[data-slot="tabs"]')).toHaveTextContent('Timeline tab')
    expect(root.querySelector('[data-slot="action"]')?.tagName).toBe('DIV')
    expect(screen.getByRole('button', { name: 'Approve' })).toBeInTheDocument()
    expect(root.querySelector('[data-slot="body"]')?.nextElementSibling).toBe(
      root.querySelector('[data-slot="action"]')
    )
  })

  it('uses the caller native aria-label as the region name', () => {
    render(WorkflowDetailShell, {
      attrs: { 'aria-label': 'Request detail' }
    })

    expect(screen.getByRole('region', { name: 'Request detail' })).toBeInTheDocument()
  })

  it('keeps the action footer inside a bounded-height host', () => {
    const { container } = render({
      render: () =>
        h('div', { style: { height: '320px', display: 'flex', flexDirection: 'column' } }, [
          h(
            WorkflowDetailShell,
            {},
            {
              header: () => h('h2', 'Leave request'),
              form: () => h('p', { style: { minHeight: '480px' } }, 'Tall form'),
              action: () => h('button', 'Approve')
            }
          )
        ])
    })

    const host = container.firstElementChild as HTMLElement
    const root = screen.getByRole('region', { name: 'Workflow detail' })
    const action = root.querySelector('[data-slot="action"]') as HTMLElement
    expect(action).toBeTruthy()
    expect(root.parentElement).toBe(host)
    expect(action.tagName).toBe('DIV')
    expect(root.querySelector('[data-slot="body"]')?.contains(action)).toBe(false)
  })

  it('omits empty regions and hides the action slot when showActions is false', () => {
    const { container } = render(WorkflowDetailShell, {
      props: { showActions: false, ariaLabel: 'Request detail' },
      slots: {
        form: () => h('p', 'Only form'),
        action: () => h('button', 'Hidden approve')
      }
    })

    expect(screen.getByRole('region', { name: 'Request detail' })).toBeInTheDocument()
    expect(container.querySelector('[data-slot="header"]')).toHaveTextContent('Approval')
    expect(container.querySelector('[data-slot="tabs"]')).toBeNull()
    expect(container.querySelector('[data-slot="action"]')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Hidden approve' })).not.toBeInTheDocument()
    expect(screen.getByText('Only form')).toBeInTheDocument()
  })

  it('treats comments and whitespace as empty slots', () => {
    const { container } = render(WorkflowDetailShell, {
      slots: {
        header: () => [h(Comment, 'note')],
        form: () => [h(Comment, 'note')],
        tabs: () => [h(Comment, 'note')],
        action: () => [h(Text, '   ')],
        default: () => 0
      }
    })

    expect(container.querySelector('[data-slot="form"]')).toBeNull()
    expect(container.querySelector('[data-slot="tabs"]')).toBeNull()
    expect(container.querySelector('[data-slot="action"]')).toBeNull()
    expect(container.querySelector('[data-slot="header"]')).toHaveTextContent('Approval')
    expect(container.querySelector('[data-slot="body"]')).toHaveTextContent('0')
  })

  it('renders native slot elements that have no children', () => {
    const cases = [
      {
        slot: 'header',
        node: h('button', { type: 'button', 'aria-label': '编辑标题' }),
        selector: 'button[aria-label="编辑标题"]'
      },
      {
        slot: 'form',
        node: h('input', { type: 'checkbox', 'aria-label': '同意条款' }),
        selector: 'input[type="checkbox"]'
      },
      {
        slot: 'tabs',
        node: h('img', { src: 'https://example.com/flow.png', alt: '流程图' }),
        selector: 'img[alt="流程图"]'
      },
      {
        slot: 'action',
        node: h('hr'),
        selector: 'hr'
      }
    ]

    for (const { slot, node, selector } of cases) {
      const { container, unmount } = render(WorkflowDetailShell, {
        props: { title: 'Fallback title' },
        slots: { [slot]: () => node }
      })

      expect(container.querySelector(selector)).toBeInTheDocument()
      if (slot === 'header') {
        expect(container.querySelector('[data-slot="header"] h1')).toBeNull()
      } else {
        expect(container.querySelector(`[data-slot="${slot}"]`)).toContainElement(
          container.querySelector(selector)
        )
      }
      unmount()
    }
  })

  it('has no accessibility violations', async () => {
    const { container } = render(WorkflowDetailShell, {
      slots: {
        header: () => h('h2', 'Detail'),
        form: () => h('p', 'Fields'),
        action: () => h('button', 'Approve')
      }
    })
    await expectNoA11yViolations(container)
  })
})
