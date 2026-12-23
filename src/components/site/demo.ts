"use client"

import { useEffect, useState } from 'react'
import { MARK_ORANGE, MARK_SVG } from '@/components/Mark'
import { Brand, MotionPreset, createBrand } from '@/lib/brand'
import { Page, PageTemplate, createPage } from '@/lib/deck'
import { PAIRINGS } from '@/lib/fonts'

/** Palettes the demo deck can wear — each a primary and an accent. */
export const PALETTES = [
    { name: 'Signal', colors: [MARK_ORANGE, '#141414'] },
    { name: 'Grove', colors: ['#0B7A75', '#F2A900'] },
    { name: 'Iris', colors: ['#5B2BE0', '#FF8AC4'] },
    { name: 'Tide', colors: ['#0057D9', '#FFB800'] },
] as const

/** The site's demo is OnYourMark's own deck, drawn with the studio's slide
 *  component — so what the site shows is the product. */
export function demoBrand({ palette = 0, pairing = 1, motion = 'flow' as MotionPreset } = {}): Brand {
    const brand = createBrand(MARK_SVG, 'onyourmark.svg', [...PALETTES[palette].colors])
    brand.name = 'OnYourMark'
    brand.type = PAIRINGS[pairing].type
    brand.motion = { preset: motion, speed: 1, texture: 'dither' }
    brand.insight = {
        brandName: 'OnYourMark',
        tagline: 'Eight dots, one starting line.',
        meaning: 'A ring of eight equal circles with the middle left open. It has no front and no first place, only a shared moment before things begin.',
        personality: ['Ready', 'Even', 'Open', 'Quick'],
        colorStory: '',
        industry: 'Design software',
    }
    return brand
}

/** A page for `brand`. Pages store colour *ids*, so a page made for one
 *  brand must be re-made, not reused, for another. */
export function demoPage(brand: Brand, template: PageTemplate, patch: Partial<Page> = {}): Page {
    return { ...createPage(template, brand), ...patch }
}

/** Every page the studio can make, in deck order. */
export const DECK_ORDER: PageTemplate[] = ['cover', 'logo', 'variations', 'clearspace', 'palette', 'type', 'motion', 'three', 'story']

/** Steps through `count` values every `ms` while `running`. */
export function useCycle(count: number, ms: number, running = true) {
    const [i, setI] = useState(0)
    useEffect(() => {
        if (!running || count < 2) return
        const id = setInterval(() => setI((v) => (v + 1) % count), ms)
        return () => clearInterval(id)
    }, [count, ms, running])
    return i
}
