import { describe, it, expect, vi } from 'vitest'
import { TreeMapChart } from '@expcat/tigercat-react/TreeMapChart'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { renderWithProps, expectNoA11yViolations } from '../utils/render-helpers-react'
import { act, fireEvent } from '@testing-library/react'

const defaultSize = { width: 400, height: 300 }
const sampleData = [
  { label: 'A', value: 40 },
  { label: 'B', value: 30 },
  { label: 'C', value: 20 },
  { label: 'D', value: 10 }
]

describe('TreeMapChart (React)', () => {
  it.each([{ showTooltip: false }, { selectedIndex: 0 }])(
    'moves the tab stop independently of tooltip and selection: %j',
    (options) => {
      const { container } = renderWithProps(TreeMapChart, {
        ...defaultSize,
        data: sampleData.slice(0, 2),
        selectable: true,
        ...options
      })
      const [first, second] = container.querySelectorAll<SVGElement>('[data-treemap-node]')
      act(() => first.focus())
      fireEvent.keyDown(first, { key: 'ArrowRight' })
      expect(document.activeElement).toBe(second)
      expect(first).toHaveAttribute('tabindex', '-1')
      expect(second).toHaveAttribute('tabindex', '0')
    }
  )

  it('renders SVG with rect nodes', () => {
    const { container } = renderWithProps(TreeMapChart, { data: sampleData, ...defaultSize })
    expect(container.querySelectorAll('[data-treemap-node]')).toHaveLength(4)
  })

  it('only creates clip paths referenced by rendered labels across label and legend updates', () => {
    const data = Array.from({ length: 144 }, (_, i) => ({ label: `Leaf ${i}`, value: 1 }))
    const { container, rerender } = renderWithProps(TreeMapChart, {
      data,
      width: 640,
      height: 360,
      responsive: false,
      gradient: false,
      showLegend: true,
      selectable: true,
      showLabels: false
    })
    const assertClipsMatchLabels = () => {
      const clips = Array.from(container.querySelectorAll('clipPath'))
      const ids = new Set(clips.map((clip) => clip.id))
      const texts = Array.from(container.querySelectorAll('text'))
      const refs = texts.map((text) => (text.getAttribute('clip-path') ?? '').slice(5, -1))
      expect(clips.length).toBe(refs.length)
      expect(new Set(refs)).toEqual(ids)
      for (const id of refs) expect(container.querySelector(`#${CSS.escape(id)}`)).not.toBeNull()
      return clips
    }

    expect(assertClipsMatchLabels()).toHaveLength(0)
    expect(container.querySelectorAll('[data-treemap-node]')).toHaveLength(144)

    rerender(
      <TreeMapChart data={data} width={640} height={360} responsive={false} showLegend selectable />
    )
    const onClips = assertClipsMatchLabels()
    expect(onClips).toHaveLength(9)
    expect(container.querySelectorAll('text')).toHaveLength(9)

    fireEvent.click(container.querySelector('[data-legend-item]')!)
    const hiddenRefs = Array.from(container.querySelectorAll('text')).map((text) =>
      (text.getAttribute('clip-path') ?? '').slice(5, -1)
    )
    for (const id of hiddenRefs)
      expect(container.querySelector(`#${CSS.escape(id)}`)).not.toBeNull()

    rerender(
      <TreeMapChart data={data} width={640} height={360} responsive={false} minLabelSize={100} />
    )
    expect(assertClipsMatchLabels()).toHaveLength(0)
    expect(container.querySelectorAll('text')).toHaveLength(0)
  })

  it('renders empty state with no data', () => {
    const { container } = renderWithProps(TreeMapChart, { data: [], ...defaultSize })
    expect(container.querySelectorAll('[data-treemap-node]')).toHaveLength(0)
  })

  it('fires node click for the drawn cell without selectable', () => {
    const onNodeClick = vi.fn()
    const data = [
      { label: 'A', value: 10 },
      { label: 'B', value: 90 }
    ]
    const { container } = renderWithProps(TreeMapChart, { data, onNodeClick, ...defaultSize })
    const nodes = container.querySelectorAll('[data-treemap-node]')
    fireEvent.click(nodes[1])
    const index = Number(nodes[1].getAttribute('data-index'))
    const datum = onNodeClick.mock.calls[0][1]
    expect(onNodeClick).toHaveBeenCalledWith(index, datum)
    expect(data.some((item) => item.label === datum.label && item.value === datum.value)).toBe(true)
  })

  it('draws nested parents', () => {
    const { container } = renderWithProps(TreeMapChart, {
      data: [
        {
          label: 'Parent',
          value: 100,
          children: [
            { label: 'Child1', value: 60 },
            { label: 'Child2', value: 40 }
          ]
        }
      ],
      ...defaultSize
    })
    expect(container.querySelectorAll('[data-treemap-node]').length).toBeGreaterThanOrEqual(3)
  })

  it('keeps nodeRadius on the SVG attribute', () => {
    const { container } = renderWithProps(TreeMapChart, {
      data: sampleData,
      nodeRadius: 8,
      ...defaultSize
    })
    expect(container.querySelector('[data-treemap-node]')).toHaveAttribute('rx', '8')
  })

  it('applies className on the outer wrapper', () => {
    const { container } = renderWithProps(TreeMapChart, {
      data: sampleData,
      className: 'my-treemap',
      ...defaultSize
    })
    expect(container.firstElementChild).toHaveClass('my-treemap')
  })

  it('paints gradient fills in chart user space', () => {
    const { container } = renderWithProps(TreeMapChart, {
      data: sampleData,
      gradient: true,
      ...defaultSize
    })
    expect(container.querySelector('linearGradient')).toHaveAttribute(
      'gradientUnits',
      'userSpaceOnUse'
    )
  })

  it('passes basic a11y checks', async () => {
    const { container } = renderWithProps(TreeMapChart, {
      data: sampleData,
      title: 'Share',
      ...defaultSize
    })
    await expectNoA11yViolations(container)
  })

  it('hides decorative nodes from the accessibility tree by default', () => {
    const { container } = renderWithProps(TreeMapChart, { data: sampleData, ...defaultSize })
    const node = container.querySelector('[data-treemap-node]')
    expect(node).toHaveAttribute('aria-hidden', 'true')
    expect(node).not.toHaveAttribute('role')
  })
  it('ignores hover and click on legend-hidden marks', async () => {
    const onHover = vi.fn()
    const onClick = vi.fn()
    const { container } = renderWithProps(TreeMapChart, {
      data: [
        { label: 'Hidden', children: [{ label: 'Child', value: 40 }] },
        { label: 'Visible', value: 20 }
      ],
      showLegend: true,
      hoverable: true,
      selectable: true,
      onHoveredIndexChange: onHover,
      onNodeClick: onClick
    })
    fireEvent.click(container.querySelector('[data-legend-item]')!)
    onHover.mockClear()
    const hidden = container.querySelector('[data-treemap-node][data-index="1"]')!
    fireEvent.mouseEnter(hidden)
    fireEvent.click(hidden)
    expect(onHover).not.toHaveBeenCalled()
    expect(onClick).not.toHaveBeenCalled()
    expect(hidden).toHaveAttribute('pointer-events', 'none')
    expect(hidden).not.toHaveAttribute('tabindex')
  })

  it('names the svg from the title or the zh-CN treemap label', () => {
    const untitled = renderWithProps(TreeMapChart, {
      data: sampleData,
      locale: zhCN,
      ...defaultSize
    })
    expect(untitled.container.querySelector('svg')).toHaveAttribute('aria-label', '矩形树图')
    untitled.unmount()

    const titled = renderWithProps(TreeMapChart, {
      data: sampleData,
      locale: zhCN,
      title: '份额',
      ...defaultSize
    })
    expect(titled.container.querySelector('svg')).toHaveAttribute('aria-label', '份额')
  })

  it('keeps focus on the first side-by-side leaf for ArrowDown', () => {
    const { container } = renderWithProps(TreeMapChart, {
      ...defaultSize,
      data: [
        { label: 'A', value: 40 },
        { label: 'B', value: 30 }
      ],
      onNodeClick: vi.fn()
    })
    const [first, second] = container.querySelectorAll<SVGElement>('[data-treemap-node]')
    expect(Number(second.getAttribute('x'))).toBeGreaterThan(Number(first.getAttribute('x')))
    expect(second.getAttribute('y')).toBe(first.getAttribute('y'))
    act(() => first.focus())
    fireEvent.keyDown(first, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(first)
    fireEvent.keyDown(first, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(second)
  })
})
