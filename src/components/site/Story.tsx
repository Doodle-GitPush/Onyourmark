"use client"

import React, { useCallback, useRef, useState } from 'react'
import { motion, useInView, useMotionValueEvent, useScroll, useTransform } from 'motion/react'
import { DissolveSwitch } from '@/components/dither/Dissolve'
import { DitherMark, MarkFrame } from '@/components/dither/DitherMark'
import { ditherFill } from '@/lib/dither'
import { cn } from '@/lib/utils'
import { useLogoDrop } from './LogoDrop'
import { STAGES, StudioWindow } from './StudioWindow'

/** Scroll distances, in viewport heights: the window arriving, then each
 *  stage of its story. */
const INTRO = 0.9
const STAGE = 0.62
const TOTAL = INTRO + STAGE * STAGES.length

/** Beside each other, or stacked: only side by side can the mark fly to the
 *  window without crossing the headline. */
const isWide = () => window.innerWidth >= 1024

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (v: number) => { const t = clamp(v); return t * t * (3 - 2 * t) }

/** The stages by name. Each fills with pixels as you scroll through it, and
 *  takes you there when pressed. */
function StageNav({ stage, fill, onGo }: { stage: number; fill: number; onGo: (i: number) => void }) {
    return (
        <nav aria-label="What the studio does" className="grid grid-cols-7 gap-1.5 lg:gap-2">
            {STAGES.map((s, i) => (
                <button key={s.id} type="button" aria-current={i === stage ? 'step' : undefined} aria-label={s.name} onClick={() => onGo(i)} className="group text-left">
                    <span className="block h-2 outline outline-1 outline-black" style={ditherFill(i < stage ? 16 : i === stage ? fill : 0, '#000', 2)} />
                    <span className={cn('mt-2 hidden font-mono text-[12px] md:block', i === stage ? 'text-black' : 'text-neutral-500 group-hover:text-black')}>{s.name}</span>
                </button>
            ))}
        </nav>
    )
}

/**
 * The page's one long scene. It opens on the mark, one-bit and solid, next
 * to the headline. Scrolling brings the studio up from below; the mark
 * flies into it, flattens, and lands as the logo on a cover page. From
 * there the window stays put and the scroll walks through the product.
 */
export function Story() {
    const { choose, sample } = useLogoDrop()
    const section = useRef<HTMLElement>(null)
    const slot = useRef<HTMLDivElement>(null)
    const rest = useRef<HTMLDivElement>(null)
    const landing = useRef<HTMLDivElement>(null)
    const { scrollY } = useScroll()
    const [{ stage, fill, landed }, setAt] = useState({ stage: 0, fill: 0, landed: false })
    const live = useInView(rest, { amount: 0.2 })

    // The section is the first thing on the page, so page scroll is its own.
    const read = useCallback((y: number) => {
        const vh = window.innerHeight
        const p = clamp((y / vh - INTRO) / STAGE, 0, STAGES.length - 0.001)
        const stage = Math.floor(p)
        const next = { stage, fill: Math.round((p - stage) * 16), landed: y / vh >= INTRO * (isWide() ? 0.985 : 0.5) }
        setAt((s) => (s.stage === next.stage && s.fill === next.fill && s.landed === next.landed ? s : next))
    }, [])
    useMotionValueEvent(scrollY, 'change', read)

    // How far below its resting place the window still is. At the top of the
    // page, its title bar just shows at the bottom of the screen.
    const windowY = useCallback((y: number) => {
        const vh = window.innerHeight
        const from = vh * 0.9 - (rest.current?.offsetTop ?? 0)
        return from * (1 - clamp(y / (vh * INTRO)))
    }, [])
    const restY = useTransform(scrollY, (y) => (typeof window === 'undefined' ? 0 : windowY(y)))
    const introY = useTransform(scrollY, (y) => -y)

    const track = useCallback((): MarkFrame | null => {
        const a = slot.current?.getBoundingClientRect()
        const top = section.current?.firstElementChild?.getBoundingClientRect()
        if (!a || !top) return null
        const y = window.scrollY
        const t = clamp(y / (window.innerHeight * INTRO))
        const b = landing.current?.getBoundingClientRect()
        if (!isWide()) {
            // Stacked, it scrolls away with the rest of the opening.
            return { x: a.left + a.width / 2 - top.left, y: a.top + a.height / 2 - top.top - y, size: a.width, flat: 0, cell: 3, hidden: y > window.innerHeight }
        }
        if (!b || t >= 0.995) return { x: 0, y: 0, size: 1, flat: 1, cell: 1, hidden: true }
        const travel = smooth((t - 0.12) / 0.88)
        // The landing spot moves with the window; aim for where it will be.
        const by = b.top + b.height / 2 - windowY(y)
        return {
            x: lerp(a.left + a.width / 2, b.left + b.width / 2, travel) - top.left,
            y: lerp(a.top + a.height / 2, by, travel) - top.top,
            size: lerp(a.width, b.width, travel),
            flat: smooth((t - 0.45) / 0.5),
            cell: t < 0.5 ? 4 : t < 0.75 ? 3 : t < 0.9 ? 2 : 1,
        }
    }, [windowY])

    const go = (i: number) => window.scrollTo({ top: window.innerHeight * (INTRO + STAGE * (i + 0.5)), behavior: 'smooth' })

    return (
        <section ref={section} className="relative" style={{ height: `${(TOTAL + 1) * 100}vh` }}>
            <div className="sticky top-0 h-[100svh] overflow-hidden">
                {/* The mark's place in the opening. It isn't in the intro's
                    layer, because it leaves on its own path. */}
                <div className="pointer-events-none absolute inset-0 mx-auto grid max-w-[1280px] grid-rows-[45%_55%] px-5 pt-14 lg:grid-cols-[7fr_5fr] lg:grid-rows-1 lg:px-8 lg:pb-[10vh]">
                    <div className="grid place-items-center lg:col-start-2">
                        <div ref={slot} className="aspect-square w-[min(48vw,30vh)] lg:w-[min(31vw,56vh)]" />
                    </div>
                </div>

                <motion.div style={{ y: introY }} className="absolute inset-0 mx-auto grid max-w-[1280px] grid-rows-[45%_55%] px-5 pt-14 lg:grid-cols-[7fr_5fr] lg:grid-rows-1 lg:px-8 lg:pb-[10vh]">
                    <div className="row-start-2 lg:row-start-1 lg:self-center">
                        <h1 className="max-w-[11ch] text-[clamp(2.75rem,7.1vw,6.5rem)] font-medium leading-[0.98] tracking-[-0.045em] text-balance">
                            Brand decks, built from your logo
                        </h1>
                        <p className="mt-5 max-w-[42ch] text-[17px] leading-relaxed text-neutral-600 lg:mt-7 lg:text-[19px]">
                            OnYourMark reads one SVG and lays out twenty pages you can edit, present and export.
                        </p>
                        <div className="mt-6 flex flex-wrap gap-2 lg:mt-9">
                            <button type="button" onClick={choose} className="btn btn-lg btn-solid">Choose an SVG</button>
                            <button type="button" onClick={sample} className="btn btn-lg">Use a sample logo</button>
                        </div>
                    </div>
                </motion.div>

                {/* Lies over the opening, so only the window itself takes clicks. */}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 top-[68px] mx-auto max-w-[1280px] px-5 lg:px-8">
                    <motion.div ref={rest} style={{ y: restY }} className="pointer-events-auto flex h-full flex-col pb-6">
                        <div role="group" aria-label="The studio, with a demo deck open" className="min-h-0 flex-1">
                            <StudioWindow stage={stage} live={live} landed={landed} landing={landing} />
                        </div>
                        <div className="mt-5 shrink-0">
                            <StageNav stage={stage} fill={fill} onGo={go} />
                            <DissolveSwitch id={stage} cell={3} duration={0.3} className="relative mt-5 h-[124px] sm:h-[104px] lg:h-[60px]" layerClassName="absolute inset-0 grid content-start gap-x-8 gap-y-2 bg-white lg:grid-cols-[5fr_7fr]">
                                {(i) => (
                                    <>
                                        <p className="text-[26px] font-medium leading-[1.1] tracking-[-0.03em] lg:text-[30px]">{STAGES[i].title}</p>
                                        <p className="max-w-[62ch] text-pretty text-[16px] leading-relaxed text-neutral-600 lg:text-[17px]">{STAGES[i].body}</p>
                                    </>
                                )}
                            </DissolveSwitch>
                        </div>
                    </motion.div>
                </div>

                <DitherMark track={track} />
            </div>

            {/* The same story for anyone not watching it. */}
            <ol className="sr-only">
                {STAGES.map((s) => <li key={s.id}><h2>{s.title}</h2><p>{s.body}</p></li>)}
            </ol>
        </section>
    )
}
