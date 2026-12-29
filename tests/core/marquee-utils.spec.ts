/**
 * @vitest-environment happy-dom
 */

import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_MARQUEE_DIRECTION,
  DEFAULT_MARQUEE_DURATION_MS,
  DEFAULT_MARQUEE_GAP_PX,
  DEFAULT_MARQUEE_REPEAT,
  MAX_MARQUEE_REPEAT,
  marqueeBaseStyles,
  getMarqueeCloneAttributes,
  getMarqueeContentClasses,
  getMarqueeContentStyle,
  getMarqueeLabels,
  getMarqueeRootClasses,
  getMarqueeTrackClasses,
  getMarqueeTrackStyle,
  isMarqueeFocusInside,
  isMarqueePaused,
  resolveMarqueeAriaLabel,
  resolveMarqueeDirection,
  resolveMarqueePauseOnFocus,
  resolveMarqueePauseOnHover,
  resolveMarqueeRegion,
  resolveMarqueeRepeat,
  syncMarqueeClones
} from '@expcat/tigercat-core'
import {
  MARQUEE_COPIES_VAR,
  MARQUEE_COPY_INDEX_VAR,
  MARQUEE_DURATION_VAR,
  MARQUEE_GAP_VAR,
  MARQUEE_INLINE_SIGN_VAR,
  isMarqueeReverse,
  isMarqueeVertical,
  marqueeCloneClasses,
  marqueePauseFocusClasses,
  marqueePauseHoverClasses,
  marqueeReverseClasses,
  marqueeStaticClasses,
  resolveMarqueeDuration,
  resolveMarqueeGap,
  shouldLoopMarquee
} from '../../packages/core/src/utils/marquee-utils'
import { enUS } from '@expcat/tigercat-core/locales/en-US'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'

describe('marquee-utils', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  describe('resolveMarqueeDirection', () => {
    it('accepts known directions and falls back otherwise', () => {
      expect(resolveMarqueeDirection('start')).toBe('start')
      expect(resolveMarqueeDirection('end')).toBe('end')
      expect(resolveMarqueeDirection('up')).toBe('up')
      expect(resolveMarqueeDirection('down')).toBe('down')
      expect(resolveMarqueeDirection()).toBe(DEFAULT_MARQUEE_DIRECTION)
      expect(resolveMarqueeDirection('diagonal' as never)).toBe(DEFAULT_MARQUEE_DIRECTION)
    })

    it('treats up/down as vertical and right/down as reverse', () => {
      expect(isMarqueeVertical('start')).toBe(false)
      expect(isMarqueeVertical('up')).toBe(true)
      expect(isMarqueeReverse('start')).toBe(false)
      expect(isMarqueeReverse('end')).toBe(true)
      expect(isMarqueeReverse('down')).toBe(true)
    })
  })

  describe('resolveMarqueeDuration / gap / repeat', () => {
    it('emits a CSS time and falls back for non-positive values', () => {
      expect(resolveMarqueeDuration(12000)).toBe('12000ms')
      expect(resolveMarqueeDuration()).toBe(`${DEFAULT_MARQUEE_DURATION_MS}ms`)
      expect(resolveMarqueeDuration(0)).toBe(`${DEFAULT_MARQUEE_DURATION_MS}ms`)
      expect(resolveMarqueeDuration(-1)).toBe(`${DEFAULT_MARQUEE_DURATION_MS}ms`)
      expect(resolveMarqueeDuration(Number.NaN)).toBe(`${DEFAULT_MARQUEE_DURATION_MS}ms`)
    })

    it('emits a CSS length for gap', () => {
      expect(resolveMarqueeGap(24)).toBe('24px')
      expect(resolveMarqueeGap(0)).toBe('0px')
      expect(resolveMarqueeGap('1.5rem')).toBe('1.5rem')
      expect(resolveMarqueeGap('  8px  ')).toBe('8px')
      expect(resolveMarqueeGap()).toBe(`${DEFAULT_MARQUEE_GAP_PX}px`)
      expect(resolveMarqueeGap('')).toBe(`${DEFAULT_MARQUEE_GAP_PX}px`)
      expect(resolveMarqueeGap(-4)).toBe(`${DEFAULT_MARQUEE_GAP_PX}px`)
    })

    it('floors and clamps repeat, and treats values below 2 as a static copy', () => {
      expect(resolveMarqueeRepeat()).toBe(DEFAULT_MARQUEE_REPEAT)
      expect(resolveMarqueeRepeat(4)).toBe(4)
      expect(resolveMarqueeRepeat(1.8)).toBe(1)
      expect(resolveMarqueeRepeat(0)).toBe(1)
      expect(resolveMarqueeRepeat(-3)).toBe(1)
      expect(resolveMarqueeRepeat(99)).toBe(MAX_MARQUEE_REPEAT)
      expect(shouldLoopMarquee(2)).toBe(true)
      expect(shouldLoopMarquee(1)).toBe(false)
      expect(shouldLoopMarquee(0)).toBe(false)
    })
  })

  describe('pause helpers', () => {
    it('pauses hover and focus independently, and honors controlled paused', () => {
      expect(isMarqueePaused({ pauseOnHover: true, hovered: true })).toBe(true)
      expect(isMarqueePaused({ pauseOnHover: false, pauseOnFocus: true, focused: true })).toBe(true)
      expect(isMarqueePaused({ pauseOnHover: false, hovered: true, focused: false })).toBe(false)
      expect(isMarqueePaused({ pauseOnFocus: false, focused: true })).toBe(false)
      expect(isMarqueePaused({ paused: true, pauseOnHover: false, hovered: false })).toBe(true)
      expect(isMarqueePaused({ paused: false, pauseOnHover: true, hovered: true })).toBe(false)
      expect(resolveMarqueePauseOnHover()).toBe(true)
      expect(resolveMarqueePauseOnHover(false)).toBe(false)
      expect(resolveMarqueePauseOnFocus()).toBe(true)
      expect(resolveMarqueePauseOnFocus(false)).toBe(false)
    })

    it('detects whether focus is still inside the root', () => {
      const root = document.createElement('div')
      const child = document.createElement('button')
      const outside = document.createElement('span')
      root.appendChild(child)
      expect(isMarqueeFocusInside(root, child)).toBe(true)
      expect(isMarqueeFocusInside(root, outside)).toBe(false)
      expect(isMarqueeFocusInside(root, null)).toBe(false)
    })
  })

  describe('aria label', () => {
    it('trims custom labels and does not invent a default name', () => {
      expect(resolveMarqueeAriaLabel('  News ticker  ')).toBe('News ticker')
      expect(resolveMarqueeAriaLabel('')).toBeUndefined()
      expect(resolveMarqueeAriaLabel('   ')).toBeUndefined()
      expect(resolveMarqueeAriaLabel()).toBeUndefined()
    })

    it('is a named region only with an explicit name or labelledby', () => {
      expect(resolveMarqueeRegion()).toEqual({})
      expect(resolveMarqueeRegion({ ariaLabel: '' })).toEqual({})
      expect(resolveMarqueeRegion({ ariaLabel: 'News' })).toEqual({
        role: 'region',
        ariaLabel: 'News'
      })
      expect(resolveMarqueeRegion({ labelledBy: 'ticker-title' })).toEqual({ role: 'region' })
    })

    it('reads marquee names from locale objects, not a component constant', () => {
      expect(getMarqueeLabels().ariaLabel).toBe(enUS.marquee?.ariaLabel)
      expect(getMarqueeLabels({ locale: 'zh-CN' }).ariaLabel).toBe(enUS.marquee?.ariaLabel)
      expect(getMarqueeLabels(zhCN).ariaLabel).toBe('滚动内容')
    })

    it('marks clones inert so they stay out of the tab order', () => {
      expect(getMarqueeCloneAttributes()).toEqual({
        'data-marquee-clone': '',
        'aria-hidden': true,
        inert: true
      })
    })
  })

  describe('class and style builders', () => {
    it('marks reverse, pause-on-hover, and static single-copy roots', () => {
      const root = getMarqueeRootClasses({
        direction: 'end',
        pauseOnHover: true,
        repeat: 2,
        className: 'extra'
      })
      expect(root).toContain('tiger-marquee')
      expect(root).toContain(marqueeReverseClasses)
      expect(root).toContain(marqueePauseHoverClasses)
      expect(root).toContain('extra')
      expect(root).not.toContain(marqueeStaticClasses)

      expect(getMarqueeRootClasses({ repeat: 1 })).toContain(marqueeStaticClasses)
      expect(getMarqueeRootClasses({ pauseOnHover: false })).not.toContain(marqueePauseHoverClasses)
      expect(getMarqueeRootClasses({ pauseOnHover: false })).toContain(marqueePauseFocusClasses)
      expect(getMarqueeRootClasses({ paused: true })).not.toContain(marqueePauseHoverClasses)
      expect(getMarqueeRootClasses({ paused: false })).not.toContain(marqueePauseFocusClasses)
    })

    it('switches track and content layout for vertical direction', () => {
      expect(getMarqueeTrackClasses('up')).toContain('flex-col')
      expect(getMarqueeContentClasses({ direction: 'up', clone: true })).toContain(
        marqueeCloneClasses
      )
      expect(getMarqueeContentClasses({ clone: false })).not.toContain(marqueeCloneClasses)
    })

    it('keeps reduced-motion overflow and clone hiding in the utilities layer', () => {
      expect(getMarqueeRootClasses()).toContain('motion-reduce:overflow-auto')
      expect(getMarqueeContentClasses({ clone: true })).toContain('motion-reduce:hidden')
      expect(getMarqueeContentClasses({ clone: false })).not.toContain('motion-reduce:hidden')
    })

    it('writes duration, copies, and gap as CSS variables', () => {
      const style = getMarqueeTrackStyle({ duration: 8000, gap: 12, repeat: 3 })
      expect(style[MARQUEE_DURATION_VAR]).toBe('8000ms')
      expect(style[MARQUEE_COPIES_VAR]).toBe('3')
      expect(style[MARQUEE_GAP_VAR]).toBe('12px')
    })

    it('writes a copy index only on clones', () => {
      expect(getMarqueeContentStyle({ clone: false, index: 0 })).toBeUndefined()
      expect(getMarqueeContentStyle({ clone: true, index: 1 })?.[MARQUEE_COPY_INDEX_VAR]).toBe('1')
      expect(getMarqueeContentStyle({ clone: true, index: 2 })?.[MARQUEE_COPY_INDEX_VAR]).toBe('2')
    })
  })

  describe('marqueeBaseStyles', () => {
    it('defines looping keyframes, hover pause, and reduced-motion freeze', () => {
      expect(marqueeBaseStyles['@keyframes tiger-marquee-x']).toBeDefined()
      expect(marqueeBaseStyles['@keyframes tiger-marquee-y']).toBeDefined()
      expect(
        marqueeBaseStyles[
          ".tiger-marquee[data-marquee-paused='true'] > .tiger-marquee-track, .tiger-marquee-pause-hover:hover > .tiger-marquee-track, .tiger-marquee-pause-focus:focus-within > .tiger-marquee-track"
        ].animationPlayState
      ).toBe('paused')
      const reduced = marqueeBaseStyles['@media (prefers-reduced-motion: reduce)']
      expect(reduced['.tiger-marquee > .tiger-marquee-track'].animation).toBe('none')
      expect(reduced['.tiger-marquee .tiger-marquee-clone'].display).toBe('none')
    })

    it('moves on the inline axis and takes vertical clones out of flow', () => {
      const horizontal = marqueeBaseStyles[
        '.tiger-marquee-horizontal:dir(rtl), [dir="rtl"] .tiger-marquee-horizontal, .tiger-marquee-horizontal[dir="rtl"]'
      ] as Record<string, string>
      expect(horizontal[MARQUEE_INLINE_SIGN_VAR]).toBe('-1')
      expect(
        marqueeBaseStyles[
          '.tiger-marquee-horizontal > .tiger-marquee-track > .tiger-marquee-content'
        ].paddingInlineEnd
      ).toContain(MARQUEE_GAP_VAR)
      expect(
        marqueeBaseStyles['.tiger-marquee-horizontal > .tiger-marquee-track'].flexDirection
      ).toBe('row')
      expect(
        marqueeBaseStyles['.tiger-marquee-vertical > .tiger-marquee-track > .tiger-marquee-clone']
          .position
      ).toBe('absolute')
      expect(marqueeBaseStyles['@keyframes tiger-marquee-y'].to.transform).toContain(
        'translate3d(0, -100%, 0)'
      )
    })

    it('does not install a style element', () => {
      expect(document.getElementById('tiger-ui-marquee-styles')).toBeNull()
    })
  })

  describe('syncMarqueeClones', () => {
    it('syncs only direct clones of a nested track and leaves inner clones to their own sync', async () => {
      const makeTrack = (text: string, id?: string) => {
        const track = document.createElement('div')
        track.setAttribute('data-marquee-track', '')
        const source = document.createElement('div')
        source.setAttribute('data-marquee-content', '')
        const button = document.createElement('button')
        if (id) button.id = id
        button.textContent = text
        source.appendChild(button)
        const clone = document.createElement('div')
        clone.setAttribute('data-marquee-content', '')
        clone.setAttribute('data-marquee-clone', '')
        clone.setAttribute('aria-hidden', 'true')
        track.append(source, clone)
        return { track, source, clone, button }
      }

      const inner = makeTrack('inner-A', 'marquee-live')
      const outer = makeTrack('outer')
      outer.source.appendChild(inner.track)
      document.body.appendChild(outer.track)
      const stopInner = syncMarqueeClones(inner.track)
      const stopOuter = syncMarqueeClones(outer.track)
      try {
        const directClones = (track: HTMLElement) =>
          Array.from(track.children).filter((el) => el.hasAttribute('data-marquee-clone'))
        expect(inner.clone.querySelectorAll('button')).toHaveLength(1)
        const outerClones = directClones(outer.track)
        expect(outerClones).toHaveLength(1)
        expect(outerClones[0].children).toHaveLength(outer.source.children.length)
        const innerTrackInOuterClone =
          outerClones[0].querySelector<HTMLElement>('[data-marquee-track]')
        expect(innerTrackInOuterClone).not.toBeNull()
        expect(
          innerTrackInOuterClone!.querySelectorAll<HTMLElement>('[data-marquee-clone]')[0].children
        ).toHaveLength(1)

        inner.button.firstChild!.textContent = 'inner-B'
        await new Promise((resolve) => setTimeout(resolve, 0))
        expect(inner.clone.textContent).toBe('inner-B')
        expect(outerClones[0].textContent).toContain('inner-B')
        expect(outer.track.querySelectorAll('#marquee-live')).toHaveLength(1)
        expect(outer.clone.querySelectorAll('#marquee-live')).toHaveLength(0)

        stopOuter()
        stopInner()
      } finally {
        stopOuter()
        stopInner()
        outer.track.remove()
      }
    })
  })
})
