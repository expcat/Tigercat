/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import { h } from 'vue'
import { Steps, StepsItem } from '@expcat/tigercat-vue/Steps'
import { expectNoA11yViolations } from '../utils'

describe('Steps', () => {
  describe('Rendering', () => {
    it('should render with default props', () => {
      render(Steps, {
        slots: {
          default: () => [
            h(StepsItem, { title: 'Step 1' }),
            h(StepsItem, { title: 'Step 2' }),
            h(StepsItem, { title: 'Step 3' })
          ]
        }
      })

      expect(screen.getByText('Step 1')).toBeInTheDocument()
      expect(screen.getByText('Step 2')).toBeInTheDocument()
      expect(screen.getByText('Step 3')).toBeInTheDocument()
    })

    it('should render with descriptions', () => {
      render(Steps, {
        slots: {
          default: () => [
            h(StepsItem, { title: 'Step 1', description: 'Description 1' }),
            h(StepsItem, { title: 'Step 2', description: 'Description 2' })
          ]
        }
      })

      expect(screen.getByText('Description 1')).toBeInTheDocument()
      expect(screen.getByText('Description 2')).toBeInTheDocument()
    })

    it('should render horizontal layout by default', () => {
      const { container } = render(Steps, {
        slots: {
          default: () => [h(StepsItem, { title: 'Step 1' })]
        }
      })

      const stepsContainer = container.querySelector('.tiger-steps')
      expect(stepsContainer).toHaveClass('flex-row')
    })

    it('should render vertical layout', () => {
      const { container } = render(Steps, {
        props: { orientation: 'vertical' },
        slots: {
          default: () => [h(StepsItem, { title: 'Step 1' })]
        }
      })

      const stepsContainer = container.querySelector('.tiger-steps')
      expect(stepsContainer).toHaveClass('flex-col')
      expect(stepsContainer).toHaveAttribute('data-orientation', 'vertical')
    })

    it('should render a centered vertical tail with plugin class tokens', () => {
      const { container } = render(Steps, {
        props: { orientation: 'vertical', size: 'sm' },
        slots: {
          default: () => [h(StepsItem, { title: 'Step 1' }), h(StepsItem, { title: 'Step 2' })]
        }
      })

      const tail = container.querySelector('.tiger-step-tail')
      expect(tail).toHaveClass('tiger-step-tail--vertical')
      expect(tail).toHaveClass('tiger-step-tail--sm')
      expect(tail?.className).not.toMatch(/inset-inline-start/)
      expect(container.querySelector('.tiger-step-icon-col')).toHaveClass('tiger-step-icon-col--sm')
      expect(container.querySelector('.tiger-steps')).toHaveAttribute('data-tiger-step-size', 'sm')
    })
  })

  describe('Props', () => {
    it('should respect current prop', () => {
      render(Steps, {
        props: { current: 1 },
        slots: {
          default: () => [
            h(StepsItem, { title: 'Step 1' }),
            h(StepsItem, { title: 'Step 2' }),
            h(StepsItem, { title: 'Step 3' })
          ]
        }
      })

      const items = screen.getAllByRole('listitem')
      expect(items[1]).toHaveAttribute('aria-current', 'step')
    })

    it('should render simple mode without descriptions', () => {
      render(Steps, {
        props: { simple: true },
        slots: {
          default: () => [
            h(StepsItem, { title: 'Step 1', description: 'Description 1' }),
            h(StepsItem, { title: 'Step 2', description: 'Description 2' })
          ]
        }
      })

      // Titles should be visible
      expect(screen.getByText('Step 1')).toBeInTheDocument()
      expect(screen.getByText('Step 2')).toBeInTheDocument()

      // Descriptions should not be rendered
      expect(screen.queryByText('Description 1')).not.toBeInTheDocument()
      expect(screen.queryByText('Description 2')).not.toBeInTheDocument()
    })

    it('should render small size', () => {
      const { container } = render(Steps, {
        props: { size: 'sm' },
        slots: {
          default: () => [h(StepsItem, { title: 'Step 1' })]
        }
      })

      const icon = container.querySelector('.tiger-step-icon')
      expect(icon).toHaveClass('w-8')
      expect(icon).toHaveClass('h-8')
    })

    it('should render default size', () => {
      const { container } = render(Steps, {
        props: { size: 'md' },
        slots: {
          default: () => [h(StepsItem, { title: 'Step 1' })]
        }
      })

      const icon = container.querySelector('.tiger-step-icon')
      expect(icon).toHaveClass('w-10')
      expect(icon).toHaveClass('h-10')
    })
  })

  describe('Step Status', () => {
    it('should show step numbers for wait and process status', () => {
      render(Steps, {
        props: { current: 0 },
        slots: {
          default: () => [
            h(StepsItem, { title: 'Step 1' }),
            h(StepsItem, { title: 'Step 2' }),
            h(StepsItem, { title: 'Step 3' })
          ]
        }
      })

      // Current step should show number 1
      expect(screen.getByText('1')).toBeInTheDocument()
      // Waiting steps should show numbers 2 and 3
      expect(screen.getByText('2')).toBeInTheDocument()
      expect(screen.getByText('3')).toBeInTheDocument()
    })

    it('renders progress dots without status glyphs', () => {
      const { container } = render(Steps, {
        props: { progressDot: true, current: 1, status: 'error' },
        slots: {
          default: () => [
            h(StepsItem, { title: 'Draft' }),
            h(StepsItem, { title: 'Check' }),
            h(StepsItem, { title: 'Ship' })
          ]
        }
      })

      const icons = container.querySelectorAll('.tiger-step-icon--dot')
      expect(icons).toHaveLength(3)
      icons.forEach((icon) => {
        expect(icon.querySelector('svg')).toBeNull()
        expect(icon.textContent).toBe('')
      })
      expect(container.querySelector('.tiger-step-tail--dot')).toBeTruthy()
    })

    it('should show checkmark for finished steps', () => {
      const { container } = render(Steps, {
        props: { current: 2 },
        slots: {
          default: () => [
            h(StepsItem, { title: 'Step 1' }),
            h(StepsItem, { title: 'Step 2' }),
            h(StepsItem, { title: 'Step 3' })
          ]
        }
      })

      // Finished steps should show checkmark SVG
      const svgs = container.querySelectorAll('.tiger-step-icon svg')
      expect(svgs).toHaveLength(2)
    })

    it('should allow custom status override', () => {
      const { container } = render(Steps, {
        props: { current: 0 },
        slots: {
          default: () => [
            h(StepsItem, { title: 'Step 1' }),
            h(StepsItem, { title: 'Step 2', status: 'error' })
          ]
        }
      })

      const icons = container.querySelectorAll('.tiger-step-icon')
      expect(icons[1]).toHaveClass('text-[var(--tiger-error)]')
    })
  })

  describe('Events', () => {
    it('should emit change event when clickable and step is clicked', async () => {
      const user = userEvent.setup()
      const onUpdate = vi.fn()
      const onChange = vi.fn()

      render(Steps, {
        props: {
          current: 0,
          clickable: true,
          'onUpdate:current': onUpdate,
          onChange
        },
        slots: {
          default: () => [
            h(StepsItem, { title: 'Step 1' }),
            h(StepsItem, { title: 'Step 2' }),
            h(StepsItem, { title: 'Step 3' })
          ]
        }
      })

      const step2Button = screen.getByRole('button', { name: /Step 2/ })
      await user.click(step2Button)

      expect(onUpdate).toHaveBeenCalledExactlyOnceWith(1)
      expect(onChange).toHaveBeenCalledExactlyOnceWith(1)
      expect(onUpdate.mock.invocationCallOrder[0]).toBeLessThan(
        onChange.mock.invocationCallOrder[0]
      )
    })

    it('should support keyboard activation when clickable', async () => {
      const user = userEvent.setup()
      const onUpdate = vi.fn()
      const onChange = vi.fn()

      render(Steps, {
        props: {
          current: 0,
          clickable: true,
          'onUpdate:current': onUpdate,
          onChange
        },
        slots: {
          default: () => [h(StepsItem, { title: 'Step 1' }), h(StepsItem, { title: 'Step 2' })]
        }
      })

      const step2Button = screen.getByRole('button', { name: /Step 2/ })
      step2Button.focus()
      await user.keyboard('{Enter}')

      expect(onUpdate).toHaveBeenCalledExactlyOnceWith(1)
      expect(onChange).toHaveBeenCalledExactlyOnceWith(1)
      expect(onUpdate.mock.invocationCallOrder[0]).toBeLessThan(
        onChange.mock.invocationCallOrder[0]
      )
    })

    it('should not emit change event when not clickable', async () => {
      const user = userEvent.setup()
      const onUpdate = vi.fn()
      const onChange = vi.fn()

      render(Steps, {
        props: {
          current: 0,
          clickable: false,
          'onUpdate:current': onUpdate,
          onChange
        },
        slots: {
          default: () => [h(StepsItem, { title: 'Step 1' }), h(StepsItem, { title: 'Step 2' })]
        }
      })

      const step2Title = screen.getByText('Step 2')
      await user.click(step2Title)

      expect(onUpdate).not.toHaveBeenCalled()
      expect(onChange).not.toHaveBeenCalled()
    })

    it('should not emit change event when step is disabled', async () => {
      const user = userEvent.setup()
      const onUpdate = vi.fn()
      const onChange = vi.fn()

      render(Steps, {
        props: {
          current: 0,
          clickable: true,
          'onUpdate:current': onUpdate,
          onChange
        },
        slots: {
          default: () => [
            h(StepsItem, { title: 'Step 1' }),
            h(StepsItem, { title: 'Step 2', disabled: true })
          ]
        }
      })

      await user.click(screen.getByText('Step 2'))
      expect(screen.queryByRole('button', { name: /Step 2/ })).toBeNull()
      expect(onUpdate).not.toHaveBeenCalled()
      expect(onChange).not.toHaveBeenCalled()
    })
  })

  describe('Custom Icons', () => {
    it('should render custom icon from slot', () => {
      const { container } = render(Steps, {
        slots: {
          default: () => [
            h(
              StepsItem,
              { title: 'Step 1' },
              {
                icon: () => h('span', { class: 'custom-icon' }, '★')
              }
            )
          ]
        }
      })

      expect(container.querySelector('.custom-icon')).toBeInTheDocument()
      expect(screen.getByText('★')).toBeInTheDocument()
    })
  })

  describe('Accessibility', () => {
    it('should render a list and listitems', () => {
      render(Steps, {
        slots: {
          default: () => [h(StepsItem, { title: 'Step 1' }), h(StepsItem, { title: 'Step 2' })]
        }
      })

      expect(screen.getByRole('list')).toBeInTheDocument()
      expect(screen.getAllByRole('listitem')).toHaveLength(2)
    })

    it('should show title text for all steps', () => {
      render(Steps, {
        slots: {
          default: () => [
            h(StepsItem, { title: 'Login' }),
            h(StepsItem, { title: 'Verify' }),
            h(StepsItem, { title: 'Complete' })
          ]
        }
      })

      expect(screen.getByText('Login')).toBeInTheDocument()
      expect(screen.getByText('Verify')).toBeInTheDocument()
      expect(screen.getByText('Complete')).toBeInTheDocument()
    })

    it('should have no accessibility violations', async () => {
      const { container } = render(Steps, {
        props: { current: 1, clickable: true },
        slots: {
          default: () => [
            h(StepsItem, { title: 'Login', description: 'Account' }),
            h(StepsItem, { title: 'Verify', status: 'error' }),
            h(StepsItem, { title: 'Done', disabled: true })
          ]
        }
      })
      await expectNoA11yViolations(container)
    })
  })
})
