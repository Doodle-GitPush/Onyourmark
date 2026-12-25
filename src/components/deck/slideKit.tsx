"use client"

import React from 'react'
import { Brand, FontSpec, accentOf, featureSettings, primaryOf, variationSettings } from '@/lib/brand'
import { alpha, contrast, contrastOn, mix } from '@/lib/color'
import type { Page } from '@/lib/deck'
import { logoUrl, svgAspect } from '@/lib/svg'

/**
 * - `edit`: in the deck editor — text is editable, entrances play.
 * - `present`: full screen — live, not editable; the 3D mark can be orbited.
 * - `display`: a showcase on the website — live, but hands-off, so it
 *   never captures the page's scroll.
 * - `thumb`: tiny and static — no WebGL, no transitions.
 * - `export`: static at full resolution, with one real shader/3D frame.
 */
export type SlideMode = 'edit' | 'present' | 'display' | 'thumb' | 'export'

/** Shaders and the 3D mark run in an export, and on screen in any mode but
 *  a thumbnail. */
export const isLive = (mode: SlideMode, active: boolean) => mode === 'export' || (mode !== 'thumb' && active)

export interface SlideProps {
    page: Page
    brand: Brand
    /** Position in the deck, for the page number. */
    index: number
    mode: SlideMode
    /** On screen: run anything live (shaders, 3D). */
    active?: boolean
    /** Has been on screen: play the entrance. Defaults to `active`. */
    entered?: boolean
    /** The story is being rewritten by the AI. */
    busy?: boolean
    onPage?: (patch: Partial<Page>) => void
    onBrand?: (patch: Partial<Brand>) => void
    /** Jump to the control that edits what was clicked. */
    onOpen?: (panel: 'colors' | 'type' | 'studio') => void
    /** Export only: the page's WebGL content has finished drawing. */
    onReady?: () => void
}

/** Everything on a slide is sized in `cqw` — percent of the slide's own
 *  width — so the same markup is a thumbnail, an editor page, a
 *  full-screen slide and a 1920px export without any scaling maths. */
export const u = (n: number) => `${n}cqw`

export const SLIDE_H = 56.25

export const UI_FONT = 'var(--font-ui-sans), system-ui, sans-serif'

export function face(spec: FontSpec | undefined, fallbackWeight: number): React.CSSProperties {
    if (!spec) return { fontFamily: UI_FONT, fontWeight: fallbackWeight }
    return {
        fontFamily: `"${spec.family}", ${UI_FONT}`,
        fontWeight: spec.weight,
        fontVariationSettings: variationSettings(spec),
        fontFeatureSettings: featureSettings(spec),
    }
}

export const rise = (i: number): React.CSSProperties => ({ ['--i' as string]: i })

/** Width/height (in cqw) for the logo fitted inside a box. */
export function fitLogo(aspect: number, maxW: number, maxH: number) {
    const w = Math.min(maxW, maxH * aspect)
    return { width: u(w), height: u(w / aspect), w, h: w / aspect }
}

export function Logo({ svg, mono, style, className }: { svg: string; mono?: string; style?: React.CSSProperties; className?: string }) {
    return (
        // eslint-disable-next-line @next/next/no-img-element -- an inline SVG data URL; nothing for next/image to optimise
        <img src={logoUrl(svg, mono)} alt="" draggable={false} className={className} style={{ objectFit: 'contain', display: 'block', ...style }} />
    )
}

/** The quiet header most content pages share: section name, page number. */
export function Label({ children, index, color }: { children: React.ReactNode; index: number; color: string }) {
    return (
        <div
            className="absolute flex justify-between uppercase rise"
            style={{ left: u(5), right: u(5), top: u(4), fontSize: u(0.85), letterSpacing: '0.14em', color: alpha(color, 0.5), fontFamily: UI_FONT, fontWeight: 500, ...rise(0) }}
        >
            <span>{children}</span>
            <span style={{ fontVariantNumeric: 'tabular-nums' }}>{String(index + 1).padStart(2, '0')}</span>
        </div>
    )
}

/** What every page renderer is handed. */
export type Ctx = SlideProps & { fg: string; bgHex: string; heading: React.CSSProperties; body: React.CSSProperties; editable: boolean; active: boolean }

/** The size a brand's logo comes out at inside a box. */
export const logoIn = (brand: Brand, maxW: number, maxH: number) => fitLogo(svgAspect(brand.logo.svg), maxW, maxH)

/** A second colour for a page: the accent if it shows, else a shift of the
 *  page's own colour. Beside an `ink`, it's also one that can be told from it. */
export function secondInk(brand: Brand, bg: string, ink?: string) {
    const options = [accentOf(brand), primaryOf(brand)].filter((c) => contrast(c, bg) >= 1.35 && (!ink || contrast(c, ink) >= 1.15))
    if (options[0]) return options[0]
    const strong = contrastOn(bg)
    return ink && contrast(strong, ink) >= 1.35 ? strong : mix(bg, strong, ink ? 0.4 : 0.16)
}
