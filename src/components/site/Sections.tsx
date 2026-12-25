"use client"

import React, { useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion, useInView } from 'motion/react'
import { Wordmark } from '@/components/Mark'
import { Slide } from '@/components/deck/Slide'
import { EASE } from '@/components/deck/ui'
import { DissolveSwitch } from '@/components/dither/Dissolve'
import { DitherField } from '@/components/dither/DitherField'
import { BG_MOTION } from '@/lib/brand'
import type { PageTemplate } from '@/lib/deck'
import { ditherFill } from '@/lib/dither'
import { cn } from '@/lib/utils'
import { demoBrand, demoPage } from './demo'
import { useLogoDrop } from './LogoDrop'

const H2 = 'text-[clamp(2.25rem,4.6vw,4rem)] font-medium leading-[1] tracking-[-0.04em] text-balance'
const JMT = 'https://github.com/Doodle-GitPush/justmytype'

// ── What's inside ──────────────────────────────────────────

const INSIDE: { name: string; body: React.ReactNode; page: PageTemplate }[] = [
    { name: 'Construction', page: 'construction', body: 'The real anchor points, handles and keylines, read out of your SVG. Clear space, sizes and misuse follow from it.' },
    { name: 'Colourways', page: 'colorways', body: 'Twelve combinations of your colours, each with its contrast ratio. Pairs nobody could see are left out.' },
    { name: 'Mockups', page: 'inuse', body: 'A business card, a shirt, screens, a mug and a letterhead, painted in your colours with the light kept as it was. Then a whole wall.' },
    { name: 'Colour', page: 'palette', body: 'Up to six colours, listed in HEX, RGB and CMYK. Change one and the shirt changes too.' },
    { name: 'Typography', page: 'type', body: <>Six pairings to start from, or any of about 1,900 Google Fonts through <a href={JMT} target="_blank" rel="noopener noreferrer" className="dlink text-black">JustMyType</a>.</> },
    { name: 'Effects', page: 'effects', body: 'Halftone, engraving, glitch, ASCII and eight more, drawn live from the shape of your logo. Save one as a 4K image or a video.' },
    { name: 'Motion', page: 'motion', body: 'Ten moving backgrounds in your colours, dithered or smooth. More are coming from SkidLab.' },
    { name: '3D', page: 'three', body: 'Your logo as an object in chrome, glass, gold, matte or holographic, with its own lighting desk.' },
    { name: 'Story', page: 'story', body: 'A tagline and a short text about the mark. AI writes the draft and you have the last word.' },
]

/** The feature list, set like a spec sheet. Pointing at a line brings its
 *  page up beside it. */
export function Inside() {
    const [at, setAt] = useState(0)
    const ref = useRef<HTMLDivElement>(null)
    const live = useInView(ref, { amount: 0.3 })
    const { brand, pages } = useMemo(() => {
        const brand = demoBrand()
        return { brand, pages: INSIDE.map((i) => demoPage(brand, i.page, i.page === 'motion' ? { bg: BG_MOTION } : {})) }
    }, [])

    return (
        <section id="inside" className="mx-auto max-w-[1280px] scroll-mt-14 px-5 py-28 lg:px-8 lg:py-40">
            <h2 className={cn(H2, 'max-w-[16ch]')}>A guidelines deck, already laid out</h2>
            <div className="mt-14 grid gap-10 lg:mt-20 lg:grid-cols-[5fr_7fr] lg:gap-16">
                <ul className="order-2 border-t border-black/15 lg:order-1">
                    {INSIDE.map((row, i) => (
                        <li key={row.name} onPointerEnter={() => setAt(i)} className="relative border-b border-black/15">
                            <button type="button" aria-expanded={i === at} onClick={() => setAt(i)} onFocus={() => setAt(i)} className="flex w-full items-center justify-between py-4 text-left text-[20px] font-medium tracking-[-0.02em]">
                                {row.name}
                                <span aria-hidden className={cn('size-3 outline outline-1 outline-black transition-[background-size] duration-200')} style={ditherFill(i === at ? 16 : 0)} />
                            </button>
                            <AnimatePresence initial={false}>
                                {i === at && (
                                    <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} transition={{ duration: 0.3, ease: EASE }} className="overflow-hidden">
                                        <p className="max-w-[46ch] pb-5 text-[16px] leading-relaxed text-neutral-600">{row.body}</p>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </li>
                    ))}
                </ul>
                <div ref={ref} className="order-1 lg:order-2">
                    <div className="sticky top-24 aspect-video outline outline-1 outline-black">
                        <DissolveSwitch id={at} cell={8} duration={0.5} className="absolute inset-0" layerClassName="absolute inset-0 bg-white">
                            {(i) => <Slide page={pages[i]} brand={brand} index={i} mode="display" active={live} entered />}
                        </DissolveSwitch>
                    </div>
                </div>
            </div>
        </section>
    )
}

// ── Who it's for ───────────────────────────────────────────

const WHO = [
    { who: 'Freelance designers', body: 'End the project with a deck that shows the logo at work, in place of a zip file and an email.' },
    { who: 'Studios and agencies', body: 'Start every identity from the same structure, then spend the afternoon on the work and not the layout.' },
    { who: 'In-house brand teams', body: 'Give everyone one place to check the mark, the colour codes and the type before they use them.' },
]

export function Who() {
    return (
        <section id="who" className="scroll-mt-14 border-y border-black/15">
            <div className="mx-auto grid max-w-[1280px] divide-y divide-black/15 px-5 md:grid-cols-3 md:divide-x md:divide-y-0 lg:px-8">
                {WHO.map((w) => (
                    <div key={w.who} className="py-12 md:px-8 md:py-20 md:first:pl-0 md:last:pr-0">
                        <h2 className="text-[24px] font-medium leading-tight tracking-[-0.03em]">{w.who}</h2>
                        <p className="mt-3 max-w-[36ch] text-[16px] leading-relaxed text-neutral-600">{w.body}</p>
                    </div>
                ))}
            </div>
        </section>
    )
}

// ── Questions ──────────────────────────────────────────────

const FAQS = [
    { q: 'What file do I need?', a: 'An SVG of your logo, exported from Illustrator, Figma, Affinity or Inkscape. Multi-colour logos, gradients and outlines all work.' },
    { q: 'Where is my work saved?', a: 'In this browser, on this device. There’s no account, and your deck isn’t stored on a server. One thing does leave the browser: to draft the Story page, a small image of your logo is sent to an AI model.' },
    { q: 'What do I get when I export?', a: 'A PDF with one 1920 × 1080 page per slide, matching what you see on screen. Moving backgrounds are captured as stills.' },
    { q: 'Will it change my logo?', a: 'No. Pages set to original colours show your artwork untouched. One-colour pages recolour the shapes for contrast, as a mono version would.' },
    { q: 'Can I use my own fonts?', a: 'Any Google Fonts pairing, through JustMyType. Uploading font files isn’t supported yet.' },
    { q: 'Does it work on a phone?', a: 'You can view, edit and present on one. The studio is designed for a laptop or a desktop screen.' },
]

export function Questions() {
    const [open, setOpen] = useState<number | null>(null)
    return (
        <section id="questions" className="mx-auto grid max-w-[1280px] scroll-mt-14 gap-10 px-5 py-28 lg:grid-cols-[5fr_7fr] lg:gap-16 lg:px-8 lg:py-40">
            <h2 className={H2}>Questions</h2>
            <div className="border-t border-black/15">
                {FAQS.map((f, i) => (
                    <div key={f.q} className="border-b border-black/15">
                        <button type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)} className="group flex w-full items-center justify-between gap-6 py-5 text-left text-[18px] font-medium tracking-[-0.015em]">
                            {f.q}
                            <span aria-hidden className="relative size-3 shrink-0">
                                <span className="absolute left-0 top-[5px] h-[2px] w-3 bg-black" />
                                <span className={cn('absolute left-[5px] top-0 h-3 w-[2px] bg-black transition-transform duration-200', open === i && 'scale-y-0')} />
                            </span>
                        </button>
                        <AnimatePresence initial={false}>
                            {open === i && (
                                <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} transition={{ duration: 0.3, ease: EASE }} className="overflow-hidden">
                                    <p className="max-w-[62ch] pb-6 text-[16px] leading-relaxed text-neutral-600">{f.a}</p>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                ))}
            </div>
        </section>
    )
}

// ── Close ──────────────────────────────────────────────────

/** The last thing on the page is somewhere to put your logo. */
export function Close() {
    const { choose, dragging } = useLogoDrop()
    return (
        <section className="relative h-[min(86vh,760px)] border-t border-black">
            <DitherField full={dragging} className="absolute inset-0" />
            <div className="pointer-events-none absolute inset-0 grid place-items-center px-5">
                <div className="pointer-events-auto bg-white px-8 py-10 text-center sm:px-14 sm:py-12">
                    <h2 className={H2}>Drop your logo here</h2>
                    <p className="mt-4 text-[17px] text-neutral-600">Or anywhere else on this page.</p>
                    <button type="button" onClick={choose} className="btn btn-lg btn-solid mt-8">Choose an SVG</button>
                </div>
            </div>
        </section>
    )
}

export function Footer() {
    return (
        <footer className="border-t border-black">
            <div className="mx-auto flex max-w-[1280px] flex-col gap-6 px-5 py-8 sm:flex-row sm:items-center sm:justify-between lg:px-8">
                <Wordmark />
                <nav aria-label="Footer" className="flex gap-6 font-mono text-[12.5px]">
                    <Link href="/studio" className="dlink">Studio</Link>
                    <a href={JMT} target="_blank" rel="noopener noreferrer" className="dlink">JustMyType</a>
                </nav>
            </div>
        </footer>
    )
}
