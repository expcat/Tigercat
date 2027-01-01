/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'
import { Collapse } from '@expcat/tigercat-react/Collapse'
import { CollapsePanel } from '@expcat/tigercat-react/CollapsePanel'
import { expectNoA11yViolations } from '../utils/react'

function getContentWrapper(text: string): HTMLElement {
  return screen.getByText(text).closest('[data-tiger-collapse-content]') as HTMLElement
}

describe('Collapse', () => {
  it('moves focus between enabled headers with arrows, Home, and End', () => {
    const onChange = vi.fn()
    render(
      <Collapse onChange={onChange}>
        <CollapsePanel panelKey="a" header="Alpha">
          A
        </CollapsePanel>
        <CollapsePanel panelKey="b" header="Beta" disabled>
          B
        </CollapsePanel>
        <CollapsePanel panelKey="c" header="Gamma">
          C
        </CollapsePanel>
      </Collapse>
    )

    const alpha = screen.getByRole('button', { name: 'Alpha' })
    const beta = screen.getByRole('button', { name: 'Beta' })
    const gamma = screen.getByRole('button', { name: 'Gamma' })
    expect(beta).toHaveAttribute('aria-disabled', 'true')
    alpha.focus()
    fireEvent.keyDown(alpha, { key: 'ArrowDown' })
    expect(gamma).toHaveFocus()
    fireEvent.keyDown(gamma, { key: 'ArrowDown' })
    expect(alpha).toHaveFocus()
    fireEvent.keyDown(alpha, { key: 'End' })
    expect(gamma).toHaveFocus()
    fireEvent.keyDown(gamma, { key: 'Home' })
    expect(alpha).toHaveFocus()
    fireEvent.keyDown(alpha, { key: 'ArrowUp' })
    expect(gamma).toHaveFocus()
    fireEvent.click(beta)
    expect(onChange).not.toHaveBeenCalled()
  })

  describe('Rendering', () => {
    it('should render with default props', () => {
      render(
        <Collapse>
          <CollapsePanel panelKey="1" header="Panel 1">
            Content 1
          </CollapsePanel>
          <CollapsePanel panelKey="2" header="Panel 2">
            Content 2
          </CollapsePanel>
        </Collapse>
      )

      expect(screen.getByText('Panel 1')).toBeInTheDocument()
      expect(screen.getByText('Panel 2')).toBeInTheDocument()
      expect(screen.queryByText('Content 1')).not.toBeInTheDocument()
      expect(screen.queryByText('Content 2')).not.toBeInTheDocument()
    })

    it('should render with bordered style by default', () => {
      const { container } = render(
        <Collapse>
          <CollapsePanel panelKey="1" header="Panel 1">
            Content 1
          </CollapsePanel>
        </Collapse>
      )

      const collapse = container.firstElementChild
      expect(collapse).toHaveClass('border')
    })

    it('should render without border when bordered is false', () => {
      const { container } = render(
        <Collapse bordered={false}>
          <CollapsePanel panelKey="1" header="Panel 1">
            Content 1
          </CollapsePanel>
        </Collapse>
      )

      const collapse = container.firstElementChild
      expect(collapse).toHaveClass('border-0')
    })

    it('should render with ghost mode', () => {
      const { container } = render(
        <Collapse ghost>
          <CollapsePanel panelKey="1" header="Panel 1">
            Content 1
          </CollapsePanel>
        </Collapse>
      )

      const collapse = container.firstElementChild
      expect(collapse).toHaveClass('bg-transparent')
    })
  })

  describe('Props - Controlled Mode', () => {
    it('should respect activeKey prop with single key', () => {
      render(
        <Collapse activeKey="2">
          <CollapsePanel panelKey="1" header="Panel 1">
            Content 1
          </CollapsePanel>
          <CollapsePanel panelKey="2" header="Panel 2">
            Content 2
          </CollapsePanel>
        </Collapse>
      )

      const panel1Header = screen.getByText('Panel 1').closest('button')
      const panel2Header = screen.getByText('Panel 2').closest('button')

      expect(panel1Header).toHaveAttribute('aria-expanded', 'false')
      expect(panel2Header).toHaveAttribute('aria-expanded', 'true')
    })

    it('should respect activeKey prop with multiple keys', () => {
      render(
        <Collapse activeKey={['1', '2']}>
          <CollapsePanel panelKey="1" header="Panel 1">
            Content 1
          </CollapsePanel>
          <CollapsePanel panelKey="2" header="Panel 2">
            Content 2
          </CollapsePanel>
          <CollapsePanel panelKey="3" header="Panel 3">
            Content 3
          </CollapsePanel>
        </Collapse>
      )

      const panel1Header = screen.getByText('Panel 1').closest('button')
      const panel2Header = screen.getByText('Panel 2').closest('button')
      const panel3Header = screen.getByText('Panel 3').closest('button')

      expect(panel1Header).toHaveAttribute('aria-expanded', 'true')
      expect(panel2Header).toHaveAttribute('aria-expanded', 'true')
      expect(panel3Header).toHaveAttribute('aria-expanded', 'false')
    })
  })

  describe('Props - Uncontrolled Mode', () => {
    it('should respect defaultActiveKey prop', () => {
      render(
        <Collapse defaultActiveKey="2">
          <CollapsePanel panelKey="1" header="Panel 1">
            Content 1
          </CollapsePanel>
          <CollapsePanel panelKey="2" header="Panel 2">
            Content 2
          </CollapsePanel>
        </Collapse>
      )

      const panel2Header = screen.getByText('Panel 2').closest('button')
      expect(panel2Header).toHaveAttribute('aria-expanded', 'true')
    })

    it('should respect defaultActiveKey prop with multiple keys', () => {
      render(
        <Collapse defaultActiveKey={['1', '3']}>
          <CollapsePanel panelKey="1" header="Panel 1">
            Content 1
          </CollapsePanel>
          <CollapsePanel panelKey="2" header="Panel 2">
            Content 2
          </CollapsePanel>
          <CollapsePanel panelKey="3" header="Panel 3">
            Content 3
          </CollapsePanel>
        </Collapse>
      )

      const panel1Header = screen.getByText('Panel 1').closest('button')
      const panel2Header = screen.getByText('Panel 2').closest('button')
      const panel3Header = screen.getByText('Panel 3').closest('button')

      expect(panel1Header).toHaveAttribute('aria-expanded', 'true')
      expect(panel2Header).toHaveAttribute('aria-expanded', 'false')
      expect(panel3Header).toHaveAttribute('aria-expanded', 'true')
    })
  })

  describe('Accordion Mode', () => {
    it('should only allow one panel to be expanded in accordion mode', async () => {
      render(
        <Collapse accordion defaultActiveKey="1">
          <CollapsePanel panelKey="1" header="Panel 1">
            Content 1
          </CollapsePanel>
          <CollapsePanel panelKey="2" header="Panel 2">
            Content 2
          </CollapsePanel>
        </Collapse>
      )

      const panel1Header = screen.getByText('Panel 1').closest('button')
      const panel2Header = screen.getByText('Panel 2').closest('button')

      expect(panel1Header).toHaveAttribute('aria-expanded', 'true')
      expect(panel2Header).toHaveAttribute('aria-expanded', 'false')

      // Click panel 2
      await fireEvent.click(panel2Header!)

      expect(panel1Header).toHaveAttribute('aria-expanded', 'false')
      expect(panel2Header).toHaveAttribute('aria-expanded', 'true')
    })

    it('should call onChange with [] when all panels are collapsed in accordion mode', async () => {
      const onChange = vi.fn()

      render(
        <Collapse accordion defaultActiveKey="1" onChange={onChange}>
          <CollapsePanel panelKey="1" header="Panel 1">
            Content 1
          </CollapsePanel>
          <CollapsePanel panelKey="2" header="Panel 2">
            Content 2
          </CollapsePanel>
        </Collapse>
      )

      const panel1Header = screen.getByText('Panel 1').closest('button')

      expect(panel1Header).toHaveAttribute('aria-expanded', 'true')

      await fireEvent.click(panel1Header!)

      expect(panel1Header).toHaveAttribute('aria-expanded', 'false')
      expect(onChange).toHaveBeenCalledWith([])
    })

    it('keeps accordion controlled when closing the last panel', async () => {
      function Harness() {
        const [activeKey, setActiveKey] = React.useState<(string | number)[]>(['faq-1'])
        return (
          <Collapse accordion activeKey={activeKey} onChange={setActiveKey}>
            <CollapsePanel panelKey="faq-1" header="FAQ 1">
              A
            </CollapsePanel>
            <CollapsePanel panelKey="faq-2" header="FAQ 2">
              B
            </CollapsePanel>
          </Collapse>
        )
      }

      render(<Harness />)

      const first = screen.getByRole('button', { name: 'FAQ 1' })
      await fireEvent.click(first)
      expect(first).toHaveAttribute('aria-expanded', 'false')

      await fireEvent.click(first)
      expect(first).toHaveAttribute('aria-expanded', 'true')

      await fireEvent.click(first)
      expect(first).toHaveAttribute('aria-expanded', 'false')
    })
  })

  describe('Interactions', () => {
    it('should toggle panel on header click', async () => {
      render(
        <Collapse>
          <CollapsePanel panelKey="1" header="Panel 1">
            Content 1
          </CollapsePanel>
        </Collapse>
      )

      const panelHeader = screen.getByText('Panel 1').closest('button')

      expect(panelHeader).toHaveAttribute('aria-expanded', 'false')

      await fireEvent.click(panelHeader!)
      expect(panelHeader).toHaveAttribute('aria-expanded', 'true')

      await fireEvent.click(panelHeader!)
      expect(panelHeader).toHaveAttribute('aria-expanded', 'false')
    })

    it('should not toggle disabled panel', async () => {
      render(
        <Collapse>
          <CollapsePanel panelKey="1" header="Panel 1" disabled>
            Content 1
          </CollapsePanel>
        </Collapse>
      )

      const panelHeader = screen.getByText('Panel 1').closest('button')

      expect(panelHeader).toHaveAttribute('aria-expanded', 'false')
      expect(panelHeader).toHaveAttribute('aria-disabled', 'true')

      await fireEvent.click(panelHeader!)
      expect(panelHeader).toHaveAttribute('aria-expanded', 'false')
    })

    it('should toggle on Enter key press', async () => {
      render(
        <Collapse>
          <CollapsePanel panelKey="1" header="Panel 1">
            Content 1
          </CollapsePanel>
        </Collapse>
      )

      const panelHeader = screen.getByText('Panel 1').closest('button')

      expect(panelHeader).toHaveAttribute('aria-expanded', 'false')

      panelHeader!.focus()
      await fireEvent.keyDown(panelHeader!, { key: 'Enter' })
      expect(panelHeader).toHaveAttribute('aria-expanded', 'true')
    })

    it('should toggle on Space key press', async () => {
      render(
        <Collapse>
          <CollapsePanel panelKey="1" header="Panel 1">
            Content 1
          </CollapsePanel>
        </Collapse>
      )

      const panelHeader = screen.getByText('Panel 1').closest('button')

      expect(panelHeader).toHaveAttribute('aria-expanded', 'false')

      panelHeader!.focus()
      await fireEvent.keyDown(panelHeader!, { key: ' ' })
      expect(panelHeader).toHaveAttribute('aria-expanded', 'true')
    })

    it('mounts panel content only while the panel is open', async () => {
      render(
        <Collapse>
          <CollapsePanel panelKey="1" header="Panel 1">
            Content 1
          </CollapsePanel>
        </Collapse>
      )

      expect(screen.queryByText('Content 1')).not.toBeInTheDocument()
      await fireEvent.click(screen.getByText('Panel 1').closest('button')!)
      expect(getContentWrapper('Content 1')).toBeInTheDocument()
      await fireEvent.click(screen.getByText('Panel 1').closest('button')!)
      expect(screen.queryByText('Content 1')).not.toBeInTheDocument()
    })
  })

  describe('Events', () => {
    it('should call onChange when panel is toggled', async () => {
      const onChange = vi.fn()

      render(
        <Collapse onChange={onChange}>
          <CollapsePanel panelKey="1" header="Panel 1">
            Content 1
          </CollapsePanel>
        </Collapse>
      )

      const panelHeader = screen.getByText('Panel 1').closest('button')
      await fireEvent.click(panelHeader!)

      expect(onChange).toHaveBeenCalledWith(['1'])
    })

    it('should call onChange with correct keys in accordion mode', async () => {
      const onChange = vi.fn()

      render(
        <Collapse accordion onChange={onChange}>
          <CollapsePanel panelKey="1" header="Panel 1">
            Content 1
          </CollapsePanel>
          <CollapsePanel panelKey="2" header="Panel 2">
            Content 2
          </CollapsePanel>
        </Collapse>
      )

      const panel1Header = screen.getByText('Panel 1').closest('button')
      await fireEvent.click(panel1Header!)

      expect(onChange).toHaveBeenCalledWith(['1'])
    })
  })

  describe('CollapsePanel', () => {
    it('should render arrow icon by default', () => {
      const { container } = render(
        <Collapse>
          <CollapsePanel panelKey="1" header="Panel 1">
            Content 1
          </CollapsePanel>
        </Collapse>
      )

      const arrow = container.querySelector('svg')
      expect(arrow).toBeInTheDocument()
    })

    it('should not render arrow icon when showArrow is false', () => {
      const { container } = render(
        <Collapse>
          <CollapsePanel panelKey="1" header="Panel 1" showArrow={false}>
            Content 1
          </CollapsePanel>
        </Collapse>
      )

      const arrow = container.querySelector('svg')
      expect(arrow).not.toBeInTheDocument()
    })

    it('should render arrow icon at end position', () => {
      const { container } = render(
        <Collapse expandIconPosition="end">
          <CollapsePanel panelKey="1" header="Panel 1">
            Content 1
          </CollapsePanel>
        </Collapse>
      )

      const arrow = container.querySelector('svg')
      expect(arrow).toHaveClass('ms-auto')
    })

    it('should render extra content', () => {
      render(
        <Collapse>
          <CollapsePanel panelKey="1" header="Panel 1" extra={<span>Extra Content</span>}>
            Content 1
          </CollapsePanel>
        </Collapse>
      )

      expect(screen.getByText('Extra Content')).toBeInTheDocument()
    })

    it('should not toggle the panel when extra content is clicked', async () => {
      const onChange = vi.fn()

      render(
        <Collapse defaultActiveKey="1" onChange={onChange}>
          <CollapsePanel panelKey="1" header="Panel 1" extra="已更新">
            Content 1
          </CollapsePanel>
        </Collapse>
      )

      const panelHeader = screen.getByText('Panel 1').closest('button')
      expect(panelHeader).toHaveAttribute('aria-expanded', 'true')

      await fireEvent.click(screen.getByText('已更新'))
      expect(panelHeader).toHaveAttribute('aria-expanded', 'true')
      expect(onChange).not.toHaveBeenCalled()

      await fireEvent.click(panelHeader!)
      expect(panelHeader).toHaveAttribute('aria-expanded', 'false')
      expect(onChange).toHaveBeenCalled()
    })

    it('should render custom header', () => {
      render(
        <Collapse>
          <CollapsePanel panelKey="1" header={<strong>Custom Header</strong>}>
            Content 1
          </CollapsePanel>
        </Collapse>
      )

      const customHeader = screen.getByText('Custom Header')
      expect(customHeader.tagName).toBe('STRONG')
    })
  })

  describe('Accessibility', () => {
    it('should have proper ARIA attributes', () => {
      render(
        <Collapse>
          <CollapsePanel panelKey="1" header="Panel 1">
            Content 1
          </CollapsePanel>
        </Collapse>
      )

      const panelHeader = screen.getByRole('button', { name: 'Panel 1' })
      expect(panelHeader.tagName).toBe('BUTTON')
      expect(panelHeader).toHaveAttribute('aria-expanded')
    })

    it('keeps header and content ids unique across multiple Collapse instances', () => {
      const { container } = render(
        <>
          <Collapse defaultActiveKey={['1', '2']}>
            <CollapsePanel panelKey="1" header="First Alpha">
              Alpha body
            </CollapsePanel>
            <CollapsePanel panelKey="2" header="First Beta">
              Beta body
            </CollapsePanel>
          </Collapse>
          <Collapse defaultActiveKey="1">
            <CollapsePanel panelKey="1" header="Second Alpha">
              Second body
            </CollapsePanel>
          </Collapse>
        </>
      )

      const identified = container.querySelectorAll('[id^="tiger-collapse"]')
      const ids = Array.from(identified, (element) => element.id)
      expect(ids.length).toBe(6)
      expect(new Set(ids).size).toBe(ids.length)

      for (const name of ['First Alpha', 'First Beta', 'Second Alpha']) {
        const header = screen.getByRole('button', { name })
        const region = screen.getByRole('region', { name })
        expect(header.getAttribute('aria-controls')).toBe(region.id)
        expect(region.getAttribute('aria-labelledby')).toBe(header.id)
      }
    })

    it('keeps a disabled header in the tab order', () => {
      render(
        <Collapse>
          <CollapsePanel panelKey="1" header="Panel 1" disabled>
            Content 1
          </CollapsePanel>
        </Collapse>
      )

      const panelHeader = screen.getByRole('button', { name: 'Panel 1' })
      expect(panelHeader).toHaveAttribute('aria-disabled', 'true')
      expect(panelHeader).not.toHaveAttribute('disabled')
      panelHeader.focus()
      expect(panelHeader).toHaveFocus()
    })

    it('does not mount a default-collapsed panel', () => {
      render(
        <Collapse>
          <CollapsePanel panelKey="1" header="Panel 1">
            Content 1
          </CollapsePanel>
        </Collapse>
      )

      expect(screen.queryByText('Content 1')).not.toBeInTheDocument()
    })

    it('should not mark a default-expanded panel content wrapper as inert or aria-hidden', () => {
      render(
        <Collapse defaultActiveKey="1">
          <CollapsePanel panelKey="1" header="Panel 1">
            Content 1
          </CollapsePanel>
        </Collapse>
      )

      const wrapper = getContentWrapper('Content 1')
      expect(wrapper).not.toHaveAttribute('inert')
      expect(wrapper.getAttribute('aria-hidden')).not.toBe('true')
    })

    it('should update inert and aria-hidden when a panel is toggled', async () => {
      render(
        <Collapse defaultActiveKey="1">
          <CollapsePanel panelKey="1" header="Panel 1">
            Content 1
          </CollapsePanel>
        </Collapse>
      )

      const panelHeader = screen.getByText('Panel 1').closest('button')
      expect(getContentWrapper('Content 1')).toBeInTheDocument()

      await fireEvent.click(panelHeader!)
      expect(screen.queryByText('Content 1')).not.toBeInTheDocument()

      await fireEvent.click(panelHeader!)
      expect(getContentWrapper('Content 1')).toBeInTheDocument()
    })

    it('should have no accessibility violations', async () => {
      const { container } = render(
        <Collapse>
          <CollapsePanel
            panelKey="1"
            header="Panel 1"
            extra={<button type="button">已更新</button>}>
            Content 1
          </CollapsePanel>
          <CollapsePanel panelKey="2" header="Panel 2">
            Content 2
          </CollapsePanel>
        </Collapse>
      )
      await expectNoA11yViolations(container)
    })

    it('names the header from the title only and points aria-controls at the region', () => {
      render(
        <Collapse defaultActiveKey="1">
          <CollapsePanel panelKey="1" header="Panel 1" extra="已更新">
            Content 1
          </CollapsePanel>
        </Collapse>
      )

      const header = screen.getByRole('button', { name: 'Panel 1' })
      expect(header).not.toHaveAccessibleName('已更新')
      const region = screen.getByRole('region', { name: 'Panel 1' })
      expect(header).toHaveAttribute('aria-controls', region.id)
    })

    it('treats numeric and string panel keys as the same panel', () => {
      render(
        <Collapse activeKey="1">
          <CollapsePanel panelKey={1} header="Panel 1">
            Content 1
          </CollapsePanel>
        </Collapse>
      )

      expect(screen.getByRole('button', { name: 'Panel 1' })).toHaveAttribute(
        'aria-expanded',
        'true'
      )
    })

    it('keeps the first panel expanded when a sibling opens', async () => {
      render(
        <Collapse>
          <CollapsePanel panelKey="1" header="Panel 1">
            Content 1
          </CollapsePanel>
          <CollapsePanel panelKey="2" header="Panel 2">
            Content 2
          </CollapsePanel>
        </Collapse>
      )

      await fireEvent.click(screen.getByRole('button', { name: 'Panel 1' }))
      expect(screen.getByText('Content 1')).toBeInTheDocument()

      await fireEvent.click(screen.getByRole('button', { name: 'Panel 2' }))
      expect(screen.getByRole('button', { name: 'Panel 1' })).toHaveAttribute(
        'aria-expanded',
        'true'
      )
      expect(screen.getByText('Content 1')).toBeInTheDocument()
      expect(screen.getByText('Content 2')).toBeInTheDocument()
    })
  })
})
