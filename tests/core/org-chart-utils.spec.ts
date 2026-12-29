import { describe, expect, it, vi } from 'vitest'
import {
  computeOrgChartLayout,
  getOrgChartNodeAriaLabel,
  getOrgChartNodeClipId,
  getOrgChartNodeMarkerGeometry,
  nextOrgChartNodeIndex,
  orgChartNodeLabelClasses,
  orgChartNodeRectClasses,
  orgChartNodeStrokeClasses,
  orgChartNodeSubtitleClasses,
  orgChartNodeTitleClasses
} from '@expcat/tigercat-core'
import type { OrgChartNode } from '@expcat/tigercat-core'

const orgData: OrgChartNode = {
  id: 'ceo',
  label: 'Ada',
  title: 'CEO',
  children: [
    { id: 'eng', label: 'Lin', title: 'Engineering' },
    {
      id: 'ops',
      label: 'Mira',
      title: 'Operations',
      children: [
        { id: 'support', label: 'Noor' },
        { id: 'finance', label: 'Iris' }
      ]
    }
  ]
}

describe('org-chart-utils', () => {
  it('lays out a single root and a one-element forest identically', () => {
    const tree = computeOrgChartLayout(orgData)
    const forest = computeOrgChartLayout([orgData])
    expect(tree.nodes[0].node).toBe(orgData)
    expect(forest.nodes[0].node).toBe(orgData)
    expect(forest).toEqual(tree)
  })

  it('lays out parent nodes centered over their descendants', () => {
    const layout = computeOrgChartLayout(orgData, {
      nodeWidth: 100,
      nodeHeight: 40,
      levelGap: 60,
      siblingGap: 20
    })

    const ceo = layout.nodes.find((node) => node.id === 'ceo')
    const eng = layout.nodes.find((node) => node.id === 'eng')
    const ops = layout.nodes.find((node) => node.id === 'ops')

    expect(eng?.x).toBe(0)
    expect(ops?.x).toBe(180)
    expect(ceo?.x).toBe(90)
    expect(layout.depth).toBe(3)
  })

  it('creates links between every parent and child', () => {
    const layout = computeOrgChartLayout(orgData)

    expect(layout.links.map((link) => `${link.sourceId}->${link.targetId}`)).toEqual([
      'ceo->eng',
      'ceo->ops',
      'ops->support',
      'ops->finance'
    ])
  })

  it('skips a disabled first child when moving down', () => {
    const layout = computeOrgChartLayout({
      ...orgData,
      children: orgData.children?.map((node, index) => ({ ...node, disabled: index === 0 }))
    })

    const next = nextOrgChartNodeIndex(
      0,
      'ArrowDown',
      layout.nodes,
      'vertical',
      'ltr',
      (node) => !node.node.disabled
    )

    expect(layout.nodes[next].id).toBe('ops')
  })

  it('returns empty layout for empty forests', () => {
    expect(computeOrgChartLayout([])).toEqual({
      nodes: [],
      links: [],
      width: 0,
      height: 0,
      depth: 0
    })
  })

  it('lays out multiple root nodes as siblings', () => {
    const layout = computeOrgChartLayout([orgData, { id: 'board', label: 'Board' }], {
      nodeWidth: 100,
      siblingGap: 20
    })

    expect(layout.nodes.find((node) => node.id === 'board')?.x).toBe(360)
    expect(layout.width).toBe(460)
  })

  it('lays out horizontal trees left to right without rotating cards', () => {
    const layout = computeOrgChartLayout(orgData, {
      nodeWidth: 100,
      nodeHeight: 40,
      levelGap: 60,
      siblingGap: 20,
      orientation: 'horizontal'
    })

    const ceo = layout.nodes.find((node) => node.id === 'ceo')!
    const eng = layout.nodes.find((node) => node.id === 'eng')!
    expect(ceo.width).toBe(100)
    expect(ceo.height).toBe(40)
    expect(eng.x - (ceo.x + ceo.width)).toBe(60)
    expect(layout.links[0].sourceX).toBe(ceo.x + ceo.width)
    expect(layout.links[0].targetX).toBe(eng.x)
  })

  it('keeps default nodeWidth x nodeHeight when orientation is horizontal', () => {
    const layout = computeOrgChartLayout(orgData, { orientation: 'horizontal' })

    expect(layout.nodes.every((node) => node.width === 160 && node.height === 72)).toBe(true)
    expect(layout.nodes.some((node) => node.width === 72 && node.height === 160)).toBe(false)
    const ceo = layout.nodes.find((node) => node.id === 'ceo')!
    const child = layout.nodes.find((node) => node.parentId === 'ceo')!
    expect(child.x - (ceo.x + ceo.width)).toBe(80)
  })

  it('keeps default nodeWidth x nodeHeight in vertical layout', () => {
    const layout = computeOrgChartLayout(orgData)

    expect(layout.nodes.every((node) => node.width === 160 && node.height === 72)).toBe(true)
  })

  it('indexes horizontal rtl link endpoints and keeps unmatched NaN links unchanged', () => {
    const star: OrgChartNode = {
      id: 'root',
      label: 'Root',
      children: [
        ...Array.from({ length: 2999 }, (_, i) => ({ id: `n${i + 1}`, label: `Node ${i + 1}` })),
        { id: NaN, label: 'Unmatched' }
      ]
    }
    const options = {
      orientation: 'horizontal' as const,
      nodeWidth: 100,
      nodeHeight: 40,
      levelGap: 60,
      siblingGap: 20
    }
    const ltr = computeOrgChartLayout(star, options)

    const findSpy = vi.spyOn(Array.prototype, 'find')
    let findCalls = -1
    let rtl: ReturnType<typeof computeOrgChartLayout>
    try {
      rtl = computeOrgChartLayout(star, { ...options, direction: 'rtl' })
      findCalls = findSpy.mock.calls.length
    } finally {
      findSpy.mockRestore()
    }

    expect(findCalls).toBe(0)
    const maxX = 160 + 100
    rtl.nodes.forEach((node, index) => {
      expect(node.id).toBe(ltr.nodes[index].id)
      expect(node.x).toBe(maxX - ltr.nodes[index].x - ltr.nodes[index].width)
      expect(node.y).toBe(ltr.nodes[index].y)
    })
    const rootY = rtl.nodes[0].y + 20
    const leafY = rtl.nodes[1].y + 20
    expect(rtl.links[0]).toMatchObject({ sourceX: 160, targetX: 100 })
    expect(rtl.links[0].path).toBe(`M 160 ${rootY} L 130 ${rootY} L 130 ${leafY} L 100 ${leafY}`)

    const lastLink = rtl.links[rtl.links.length - 1]
    const ltrLastLink = ltr.links[ltr.links.length - 1]
    expect(Number.isNaN(lastLink.targetId)).toBe(true)
    expect(lastLink.targetX).toBe(ltrLastLink.targetX)
    expect(lastLink.path).toBe(ltrLastLink.path)
  })

  it('builds stable curved link paths', () => {
    const { links } = computeOrgChartLayout(orgData, {
      nodeWidth: 100,
      nodeHeight: 40,
      levelGap: 60,
      siblingGap: 20
    })
    expect(links[0].path).toBe('M 140 40 C 140 70, 50 70, 50 100')
  })

  it('combines node text for accessible labels', () => {
    expect(
      getOrgChartNodeAriaLabel({ id: 'n', label: 'Ada', title: 'CEO', subtitle: 'Platform' })
    ).toBe('Ada, CEO, Platform')
  })

  it('uses registered surface and text tokens', () => {
    expect(orgChartNodeRectClasses).toContain('--tiger-surface')
    expect(orgChartNodeRectClasses).not.toContain('--tiger-org-node-bg')
    expect(orgChartNodeRectClasses).not.toContain('stroke')
    expect(orgChartNodeStrokeClasses).toContain('--tiger-border')
    expect(orgChartNodeStrokeClasses).toContain('fill-none')
    expect(orgChartNodeLabelClasses).toContain('--tiger-text')
    expect(orgChartNodeLabelClasses).not.toContain('--tiger-org-label')
    expect(orgChartNodeTitleClasses).toContain('--tiger-text-secondary')
    expect(orgChartNodeSubtitleClasses).toContain('--tiger-text-secondary')
  })

  it('insets the accent on the card corner center', () => {
    const geometry = getOrgChartNodeMarkerGeometry(160, 72)

    expect(geometry.radius).toBe(8)
    expect(geometry.strokeWidth).toBe(1)
    expect(geometry.selectedStrokeWidth).toBe(2)
    expect(geometry.marker).toEqual({ x: 2, y: 2, width: 4, height: 68 })
    expect(geometry.clip).toEqual({ x: 2, y: 2, width: 156, height: 68, rx: 6 })
    expect(geometry.clip.x + geometry.clip.rx).toBe(geometry.radius)
    expect(geometry.marker.x).toBeGreaterThan(geometry.selectedStrokeWidth / 2)
    expect(geometry.marker.y).toBe(geometry.clip.y)
    expect(geometry.marker.height).toBe(geometry.clip.height)
  })

  it('keeps the accent inside a shorter card', () => {
    const geometry = getOrgChartNodeMarkerGeometry(100, 40)

    expect(geometry.marker).toEqual({ x: 2, y: 2, width: 4, height: 36 })
    expect(geometry.clip.rx).toBe(6)
    expect(geometry.clip.x + geometry.clip.rx).toBe(geometry.radius)
  })

  it('clamps the accent when the card is smaller than the inset', () => {
    const geometry = getOrgChartNodeMarkerGeometry(2, 2)

    expect(geometry.marker.width).toBe(0)
    expect(geometry.marker.height).toBe(0)
    expect(geometry.clip.rx).toBe(0)
  })

  it('builds a clip id that is safe in a url reference', () => {
    expect(getOrgChartNodeClipId(':r1:')).toBe('tiger-org-node-r1')
    expect(getOrgChartNodeClipId('')).toBe('tiger-org-node-0')
  })
})
