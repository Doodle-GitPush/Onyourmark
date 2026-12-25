import { BG_INK, BG_MOTION, BG_PAPER, Bg, Brand, uid } from './brand'
import { Effect, newEffect } from './effects'

export type PageKind =
    | 'cover'
    | 'logo'
    | 'variations'
    | 'clearspace'
    | 'palette'
    | 'type'
    | 'three'
    | 'story'
    | 'text'
    | 'construction'
    | 'colorways'
    | 'sizes'
    | 'misuse'
    | 'crop'
    | 'pattern'
    | 'inuse'
    | 'wall'
    | 'app'
    | 'social'
    | 'closing'
    | 'effects'

/** One page of a deck. Deliberately flat: every kind reads the few fields
 *  it cares about, so a patch never has to know which kind it's patching. */
export interface Page {
    id: string
    kind: PageKind
    bg?: Bg
    /** Logo pages: one flat contrasting colour, or the artwork's own. */
    logoMode?: 'mono' | 'original'
    /** Logo pages: width as a percentage of the page. Crop and pattern pages
     *  use it as their scale, with 40 as the size they start at. */
    logoSize?: number
    /** A live treatment of the logo, on pages that can carry one. */
    effect?: Effect
    title?: string
    subtitle?: string
    body?: string
    traits?: string[]
    /** Story pages: still mirroring the AI insight, not yet hand-edited. */
    auto?: boolean
}

/** What the "add page" menu offers. `motion` is a logo page on the brand's
 *  moving background rather than a kind of its own. */
export type PageTemplate = PageKind | 'motion' | 'effect'

export type TemplateGroup = 'The mark' | 'Colour and type' | 'In motion' | 'In use' | 'Words'

export const TEMPLATES: { id: PageTemplate; label: string; hint: string; group: TemplateGroup }[] = [
    { id: 'logo', label: 'Logo', hint: 'The mark, large', group: 'The mark' },
    { id: 'construction', label: 'Construction', hint: 'Anchor points and guides', group: 'The mark' },
    { id: 'clearspace', label: 'Clear space', hint: 'The margin around it', group: 'The mark' },
    { id: 'sizes', label: 'Sizes', hint: 'From 320 px to a tab icon', group: 'The mark' },
    { id: 'misuse', label: 'Misuse', hint: 'Eight things not to do', group: 'The mark' },
    { id: 'crop', label: 'Crop', hint: 'Huge, off the page', group: 'The mark' },
    { id: 'pattern', label: 'Pattern', hint: 'Repeated edge to edge', group: 'The mark' },
    { id: 'palette', label: 'Colours', hint: 'Palette with codes', group: 'Colour and type' },
    { id: 'variations', label: 'Variations', hint: 'Four main versions', group: 'Colour and type' },
    { id: 'colorways', label: 'Colourways', hint: 'Twelve combinations', group: 'Colour and type' },
    { id: 'type', label: 'Typography', hint: 'Heading and body', group: 'Colour and type' },
    { id: 'motion', label: 'Motion', hint: 'A live background', group: 'In motion' },
    { id: 'effect', label: 'Effect', hint: 'The mark, treated', group: 'In motion' },
    { id: 'effects', label: 'Effect sheet', hint: 'Twelve at a glance', group: 'In motion' },
    { id: 'three', label: '3D', hint: 'As an object', group: 'In motion' },
    { id: 'inuse', label: 'Mockups', hint: 'Card, shirt, screens, mug', group: 'In use' },
    { id: 'wall', label: 'Wall', hint: 'Painted on a building', group: 'In use' },
    { id: 'app', label: 'App icon', hint: 'On a phone', group: 'In use' },
    { id: 'social', label: 'Social', hint: 'Profile and posts', group: 'In use' },
    { id: 'cover', label: 'Cover', hint: 'Title page', group: 'Words' },
    { id: 'story', label: 'Story', hint: 'Tagline and meaning', group: 'Words' },
    { id: 'text', label: 'Text', hint: 'Title and paragraph', group: 'Words' },
    { id: 'closing', label: 'Closing', hint: 'Sign-off and contact', group: 'Words' },
]

const STORY_DEFAULTS = {
    title: 'A line that says what you stand for.',
    body: 'Use this page for the idea behind the mark — what its shapes suggest, how it should feel, and why it looks the way it does.',
    traits: ['Confident', 'Clear', 'Human'],
}

export const CLEARSPACE_BODY =
    'Keep a margin of at least x — a quarter of the logo’s height — clear on every side. Nothing else sits inside it.'

export function createPage(template: PageTemplate, brand: Brand): Page {
    const id = uid()
    const primary = brand.colors[0]?.id
    switch (template) {
        case 'cover':
            return { id, kind: 'cover', bg: primary, logoMode: 'mono', subtitle: `Brand guidelines — ${new Date().getFullYear()}` }
        case 'logo':
            return { id, kind: 'logo', bg: BG_PAPER, logoMode: 'original', logoSize: 30, title: 'Primary mark' }
        case 'motion':
            return { id, kind: 'logo', bg: BG_MOTION, logoMode: 'mono', logoSize: 26, title: 'In motion' }
        case 'effect':
            return { id, kind: 'logo', bg: BG_INK, logoMode: 'mono', logoSize: 34, title: 'Halftone', effect: newEffect('halftone') }
        case 'effects':
            return { id, kind: 'effects', bg: BG_INK }
        case 'clearspace':
            return { id, kind: 'clearspace', bg: BG_PAPER, body: CLEARSPACE_BODY }
        case 'type':
            return { id, kind: 'type', bg: BG_PAPER }
        case 'story': {
            const insight = brand.insight
            return {
                id, kind: 'story', bg: BG_INK, auto: true,
                title: insight?.tagline ?? STORY_DEFAULTS.title,
                body: insight?.meaning ?? STORY_DEFAULTS.body,
                traits: insight?.personality?.length ? insight.personality : STORY_DEFAULTS.traits,
            }
        }
        case 'text':
            return { id, kind: 'text', bg: BG_INK, title: 'A new section', body: 'Click any text on a page to rewrite it.' }
        case 'construction':
        case 'sizes':
        case 'app':
        case 'social':
            return { id, kind: template, bg: BG_PAPER }
        case 'crop':
            return { id, kind: 'crop', bg: primary, logoSize: 40 }
        case 'pattern':
            return { id, kind: 'pattern', bg: primary, logoSize: 40 }
        case 'closing':
            return { id, kind: 'closing', bg: primary, title: 'Thank you', subtitle: 'Questions about using the brand? Ask before you improvise.' }
        default:
            return { id, kind: template }
    }
}

/** A full deck, told in order: the mark and its rules, colour and type,
 *  the brand in motion and in words, then out in the world. */
export const DEFAULT_ORDER: PageTemplate[] = [
    'cover', 'logo', 'construction', 'clearspace', 'sizes',
    'variations', 'colorways', 'misuse', 'palette', 'type',
    'crop', 'pattern', 'motion', 'three', 'story',
    'inuse', 'wall', 'app', 'social', 'closing',
]

/** The deck a fresh upload starts with — a complete first draft the user
 *  trims, rather than a blank they have to fill. */
export const defaultDeck = (brand: Brand): Page[] => DEFAULT_ORDER.map((t) => createPage(t, brand))

/** The template a page came from. */
export const templateOf = (page: Page): PageTemplate => (page.kind !== 'logo' ? page.kind : page.effect ? 'effect' : page.bg === BG_MOTION ? 'motion' : 'logo')

/** Which page of a full deck this one stands for. An effect is something
 *  done to a page: the Logo page with one on is still the Logo page. */
const slotOf = (page: Page) => templateOf({ ...page, effect: undefined })

/** What a full deck has and this one doesn't. */
export function missingTemplates(pages: Page[]) {
    const have = new Set(pages.map(slotOf))
    return DEFAULT_ORDER.filter((t) => !have.has(t))
}

/** The deck with every missing page added where it would normally go: after
 *  the nearest page that usually comes before it. */
export function completeDeck(pages: Page[], brand: Brand): Page[] {
    const out = [...pages]
    for (const t of missingTemplates(pages)) {
        const before = DEFAULT_ORDER.slice(0, DEFAULT_ORDER.indexOf(t))
        const at = out.findLastIndex((p) => before.includes(slotOf(p)))
        out.splice(at + 1, 0, createPage(t, brand))
    }
    return out
}

/** Short name for a page in the rail and above the slide. */
export function pageLabel(page: Page) {
    return TEMPLATES.find((t) => t.id === templateOf(page))?.label ?? page.kind
}

/** Kinds whose background the user can choose. */
export const hasBg = (kind: PageKind) => !['variations', 'palette', 'three', 'colorways', 'misuse', 'inuse', 'wall'].includes(kind)

/** Kinds whose logo can carry an effect. */
export const hasEffect = (kind: PageKind) => kind === 'cover' || kind === 'logo' || kind === 'crop'

/** Kinds with a size slider. */
export const hasSize = (kind: PageKind) => kind === 'logo' || kind === 'crop' || kind === 'pattern'

/** Kinds that can sit on the moving background. */
export const allowsMotion = (kind: PageKind) => kind === 'cover' || kind === 'logo' || kind === 'text' || kind === 'story' || kind === 'closing'

/** A typography page with no pairing chosen has nothing to show an
 *  audience — it's left out of presentations and exports. */
export const isPresentable = (page: Page, brand: Brand) => page.kind !== 'type' || !!brand.type
