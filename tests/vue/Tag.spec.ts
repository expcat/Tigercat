/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { render, screen, fireEvent } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import { Tag } from '@expcat/tigercat-vue/Tag'
import { ConfigProvider } from '@expcat/tigercat-vue/ConfigProvider'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { zhTW } from '@expcat/tigercat-core/locales/zh-TW'
import { expectNoA11yViolations } from '../utils'

describe('Tag', () => {
  it('renders content without a live region', async () => {
    const { container } = render(Tag, {
      slots: {
        default: 'Test Tag'
      }
    })

    expect(screen.getByText('Test Tag')).toBeInTheDocument()
    expect(container.querySelector('[role="status"]')).not.toBeInTheDocument()
    await expectNoA11yViolations(container)
  })

  it('lets a user role override the root', () => {
    render(Tag, {
      attrs: { role: 'listitem' },
      slots: { default: 'Item' }
    })
    expect(screen.getByRole('listitem')).toBeInTheDocument()
    expect(screen.getByText('Item')).toBeInTheDocument()
  })

  it('merges attrs.class and props.className', () => {
    const { container } = render(Tag, {
      props: {
        className: 'from-props'
      },
      attrs: {
        class: 'from-attrs'
      },
      slots: {
        default: 'Tag'
      }
    })

    expect(container.firstElementChild).toHaveClass('from-props')
    expect(container.firstElementChild).toHaveClass('from-attrs')
  })

  it('does not render close button when closable=false', () => {
    const { container } = render(Tag, {
      props: {
        closable: false
      },
      slots: {
        default: 'Tag'
      }
    })

    expect(container.querySelector('button')).not.toBeInTheDocument()
  })

  it('emits close and stays visible unless the parent unmounts it', async () => {
    const onClose = vi.fn()

    render(Tag, {
      props: {
        closable: true,
        onClose
      },
      slots: {
        default: 'Closable Tag'
      }
    })

    await fireEvent.click(screen.getByRole('button', { name: 'Close Closable Tag' }))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Closable Tag')).toBeInTheDocument()
  })

  it('emits open-change once and preserves the onOpenChange listener contract', async () => {
    const onOpenChange = vi.fn()
    const wrapper = render(Tag, {
      props: {
        closable: true,
        onOpenChange
      },
      slots: {
        default: 'Closable Tag'
      }
    })

    await fireEvent.click(screen.getByRole('button', { name: 'Close Closable Tag' }))
    expect(wrapper.emitted('close')).toHaveLength(1)
    expect(wrapper.emitted('open-change')).toEqual([[false]])
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('hides when the parent removes the item after close', async () => {
    const Host = defineComponent({
      setup() {
        const items = ref(['Alpha', 'Beta'])
        return () =>
          items.value.map((item) =>
            h(
              Tag,
              {
                key: item,
                closable: true,
                onClose: () => {
                  items.value = items.value.filter((x) => x !== item)
                }
              },
              { default: () => item }
            )
          )
      }
    })

    render(Host)
    await fireEvent.click(screen.getByRole('button', { name: 'Close Alpha' }))
    expect(screen.queryByText('Alpha')).not.toBeInTheDocument()
    expect(screen.getByText('Beta')).toBeInTheDocument()
  })

  it.each(['{Enter}', ' '])('requests a controlled close once with %s', async (key) => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    const onOpenChange = vi.fn()
    const Host = defineComponent({
      setup() {
        const open = ref(true)
        return () =>
          h(
            Tag,
            {
              closable: true,
              open: open.value,
              onClose,
              onOpenChange: (next: boolean) => {
                onOpenChange(next)
                open.value = next
              }
            },
            { default: () => 'Alpha' }
          )
      }
    })

    render(Host)
    await user.tab()
    expect(screen.getByRole('button', { name: 'Close Alpha' })).toHaveFocus()
    await user.keyboard(key)
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(screen.queryByText('Alpha')).not.toBeInTheDocument()
  })

  it('stops propagation when close button is clicked', async () => {
    const onTagClick = vi.fn()

    render(Tag, {
      props: {
        closable: true
      },
      slots: {
        default: 'Closable Tag'
      },
      attrs: {
        onClick: onTagClick
      }
    })

    await fireEvent.click(screen.getByRole('button', { name: 'Close Closable Tag' }))
    expect(onTagClick).not.toHaveBeenCalled()
  })

  it('uses official locale objects for the close name', () => {
    const { unmount } = render({
      components: { ConfigProvider, Tag },
      setup: () => ({ zhCN }),
      template: '<ConfigProvider :locale="zhCN"><Tag closable>标签</Tag></ConfigProvider>'
    })
    expect(screen.getByRole('button', { name: '关闭标签' })).toBeInTheDocument()
    unmount()

    render({
      components: { ConfigProvider, Tag },
      setup: () => ({ zhTW }),
      template: '<ConfigProvider :locale="zhTW"><Tag closable>標籤</Tag></ConfigProvider>'
    })
    expect(screen.getByRole('button', { name: '關閉標籤' })).toBeInTheDocument()
  })

  it('renders custom closeAriaLabel for component content', () => {
    const Label = () => h('strong', 'Alpha')
    render(Tag, {
      props: { closable: true, closeAriaLabel: 'Remove Alpha' },
      slots: { default: () => h(Label) }
    })

    expect(screen.getByRole('button', { name: 'Remove Alpha' })).toBeInTheDocument()
  })
})
