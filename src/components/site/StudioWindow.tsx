"use client"

import React, { useEffect, useMemo, useState } from 'react'
import { Check } from 'lucide-react'
import { Mark } from '@/components/Mark'
import { EffectStill, shotFor } from '@/components/deck/LogoEffect'
import { Slide } from '@/components/deck/Slide'
import { Dissolve, DissolveSwitch } from '@/components/dither/Dissolve'
import { BG_MOTION } from '@/lib/brand'
import { INK, cmykLabel, rgbLabel } from '@/lib/color'
import { PageTemplate, pageLabel } from '@/lib/deck'
import { ditherFill } from '@/lib/dither'
import { EFFECTS, EFFECT_INFO, newEffect } from '@/lib/effects'
import { PAIRINGS, loadFont } from '@/lib/fonts'
import { logoUrl } from '@/lib/svg'
import { cn } from '@/lib/utils'
import { DECK_ORDER, PALETTES, demoBrand, demoPage, useCycle } from './demo'

export const STAGES = [
    { id: 'import', name: 'Import', title: 'Drop in the logo', body: 'Any SVG export works. OnYourMark cleans up the file and reads the colours out of it.' },
    { id: 'pages', name: 'Pages', title: 'Get twenty pages back', body: 'Construction, colourways, misuse, patterns, mockups and more, all worked out from the logo. Keep the ones this client needs.' },
    { id: 'edit', name: 'Edit', title: 'Click a line to rewrite it', body: 'Text is edited on the page itself. Add, duplicate, reorder or remove pages, and undo when you change your mind.' },
    { id: 'colour', name: 'Colour', title: 'Change a colour once', body: 'The palette lives in one place. Every page, swatch and colour code follows it.' },
    { id: 'type', name: 'Type', title: 'Set the typefaces once, too', body: 'Start from six pairings, or bring one across from JustMyType.' },
    { id: 'motion', name: 'Effects', title: 'Treat the logo', body: 'Twelve live effects for the mark and ten moving backgrounds. Use them in the deck, or download a 4K image or a video.' },
    { id: 'present', name: 'Present', title: 'Present it, then send the PDF', body: 'Full screen from the browser, and a 1920 × 1080 PDF to leave behind.' },
] as const

type StageId = (typeof STAGES)[number]['id']
type Tab = 'Logo' | 'Colours' | 'Type' | 'Effects'

const TAB_FOR: Record<StageId, Tab> = { import: 'Logo', pages: 'Logo', edit: 'Logo', colour: 'Colours', type: 'Type', motion: 'Effects', present: 'Logo' }
const pageNo = (t: PageTemplate) => DECK_ORDER.indexOf(t)
/** Which page the rail and status bar point at. */
const PAGE_FOR: Record<StageId, number> = { import: 0, pages: 0, edit: pageNo('story'), colour: pageNo('palette'), type: pageNo('type'), motion: pageNo('motion'), present: 0 }
/** What gets shown while presenting. */
const SHOW = (['cover', 'construction', 'colorways', 'inuse', 'pattern', 'wall', 'app', 'closing'] as const).map(pageNo)

type View = 'cover' | 'grid' | 'edit' | 'type' | 'motion'
const VIEW_FOR: Record<StageId, View> = { import: 'cover', pages: 'grid', edit: 'edit', colour: 'grid', type: 'type', motion: 'motion', present: 'cover' }

const LINES = ['Eight dots, one starting line.', 'Everyone starts together.', 'Ready when you are.']

/** Types a line, holds it, deletes it, types the next. */
function useTypewriter(running: boolean) {
    const [text, setText] = useState(LINES[0])
    useEffect(() => {
        if (!running) return
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
        let line = 0
        let len = LINES[0].length
        let deleting = true
        let timer = 0
        const tick = () => {
            len += deleting ? -1 : 1
            let wait = deleting ? 24 : 58
            if (len <= 0) { deleting = false; line = (line + 1) % LINES.length; wait = 260 }
            else if (!deleting && len >= LINES[line].length) { deleting = true; wait = 1700 }
            setText(LINES[line].slice(0, len))
            timer = window.setTimeout(tick, wait)
        }
        timer = window.setTimeout(tick, 1300)
        return () => clearTimeout(timer)
    }, [running])
    return text
}

/** A 16:9 page as large as its container allows. */
function Fit({ children, inset = 32 }: { children: React.ReactNode; inset?: number }) {
    return (
        <div className="grid h-full w-full place-items-center [container-type:size]">
            <div style={{ width: `min(100cqw - ${inset}px, (100cqh - ${inset}px) * 16 / 9)` }}>{children}</div>
        </div>
    )
}

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
    <div className="flex justify-between gap-3 py-1.5">
        <span className="text-neutral-600">{label}</span>
        <span className="truncate font-mono text-[11px]">{children}</span>
    </div>
)

interface StudioWindowProps {
    stage: number
    /** Something is on screen to animate for. */
    live: boolean
    /** The mark has landed on the cover; until then its place is empty. */
    landed: boolean
    /** Where on the cover the mark lands. */
    landing: React.RefObject<HTMLDivElement | null>
}

/** The studio, running its own demo deck. The scroll says which part of it
 *  to show; the controls in it work. */
export function StudioWindow({ stage, live, landed, landing }: StudioWindowProps) {
    const { id } = STAGES[stage]
    const [picked, setPicked] = useState<{ palette?: number; pairing?: number; preset?: number }>({})
    // A tab someone opened stays open until the story moves on.
    const [opened, setOpened] = useState<{ stage: number; tab: Tab } | null>(null)
    const tab = opened?.stage === stage ? opened.tab : TAB_FOR[id]

    const autoPalette = useCycle(PALETTES.length, 2200, live && id === 'colour' && picked.palette === undefined)
    const autoPairing = useCycle(PAIRINGS.length, 2400, live && id === 'type' && picked.pairing === undefined)
    const autoPreset = useCycle(EFFECTS.length, 2600, live && id === 'motion' && picked.preset === undefined)
    const palette = picked.palette ?? autoPalette
    const pairing = picked.pairing ?? (autoPairing + 1) % PAIRINGS.length
    const effect = EFFECTS[picked.preset ?? autoPreset]

    const { brand, pages } = useMemo(() => {
        const brand = demoBrand({ palette, pairing })
        return {
            brand,
            pages: DECK_ORDER.map((t) => demoPage(brand, t, t === 'cover' ? { bg: 'paper', logoMode: 'original' } : t === 'motion' ? { bg: BG_MOTION } : {})),
        }
    }, [palette, pairing])
    const treated = useMemo(() => demoPage(brand, 'effect', { effect: newEffect(effect), title: EFFECT_INFO[effect].label }), [brand, effect])

    useEffect(() => {
        if (tab === 'Type') PAIRINGS.forEach((p) => loadFont(p.type.heading))
    }, [tab])

    const line = useTypewriter(live && id === 'edit')
    const presenting = id === 'present'
    const slide = SHOW[useCycle(SHOW.length, 1800, live && presenting)]
    const current = PAGE_FOR[id]
    const slideAt = (i: number, mode: 'thumb' | 'display' = 'thumb') => <Slide page={pages[i]} brand={brand} index={i} mode={mode} active={live} entered />

    return (
        <div className="relative flex h-full flex-col overflow-hidden rounded-lg border border-black bg-white text-[12px] text-black">
            <div className="flex h-10 shrink-0 items-center justify-between border-b border-black/15 px-3">
                <span className="flex min-w-0 items-center gap-2">
                    <Mark className="size-4 shrink-0" />
                    <span className="truncate font-mono text-[11px]">onyourmark.svg</span>
                </span>
                <span className="hidden rounded-md border border-black/15 p-0.5 font-mono text-[11px] sm:flex">
                    <span className="rounded bg-black px-2.5 py-0.5 text-white">Deck</span>
                    <span className="px-2.5 py-0.5 text-neutral-600">3D</span>
                </span>
                <span className="flex items-center gap-1 font-mono text-[11px]">
                    <span className={cn('rounded px-2 py-1', presenting && 'bg-black text-white')}>Present</span>
                    <span className="rounded px-2 py-1">Export</span>
                </span>
            </div>

            <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
                {/* Pages */}
                <div className="hidden w-[124px] shrink-0 overflow-hidden border-r border-black/15 p-3 lg:block">
                    {/* Scrolled so the current page sits near the top third. */}
                    <div className="flex flex-col gap-2 transition-transform duration-500 ease-out" style={{ transform: `translateY(${-Math.max(0, current - 2) * 64}px)` }}>
                    {pages.map((p, i) => (
                        <div key={p.kind + i} className="relative">
                            <span className="absolute inset-0 rounded-[3px] border border-dashed border-black/20" />
                            <Dissolve show={stage > 0 || (landed && i === 0)} delay={stage > 0 ? i * 0.05 : 0} duration={0.35} cell={2} className={cn('relative overflow-hidden rounded-[3px] outline outline-1', i === current ? 'outline-2 outline-black' : 'outline-black/15')}>
                                {slideAt(i)}
                            </Dissolve>
                        </div>
                    ))}
                    </div>
                </div>

                {/* Canvas */}
                <div className="relative min-h-0 min-w-0 flex-1" style={ditherFill(1, '#CFCFCF', 2)}>
                    <DissolveSwitch<View> id={VIEW_FOR[id]} className="absolute inset-0" layerClassName="absolute inset-0 bg-white">
                        {(view) => (
                            <div className="h-full w-full" style={ditherFill(1, '#CFCFCF', 2)}>
                                {view === 'cover' && (
                                    <Fit>
                                        <div className="relative overflow-hidden rounded-[3px] outline outline-1 outline-black/20">
                                            {slideAt(0)}
                                            {/* The slide sets the logo at 22.5% of its width, centred. */}
                                            <div ref={landing} className="absolute left-1/2 top-1/2 aspect-square w-[22.5%] -translate-x-1/2 -translate-y-1/2">
                                                {!landed && <span className="absolute -inset-1 bg-white" />}
                                            </div>
                                        </div>
                                    </Fit>
                                )}
                                {view === 'grid' && (
                                    <Fit inset={36}>
                                        <div className="grid grid-cols-5 gap-[1.2%]">
                                            {pages.map((p, i) => (
                                                <Dissolve key={p.kind + i} delay={0.1 + i * 0.035} duration={0.35} cell={3} className="overflow-hidden rounded-[3px] outline outline-1 outline-black/15">
                                                    {slideAt(i)}
                                                </Dissolve>
                                            ))}
                                        </div>
                                    </Fit>
                                )}
                                {view === 'edit' && (
                                    <Fit>
                                        <div className="relative overflow-hidden rounded-[3px] outline outline-1 outline-black/20">
                                            <Slide page={{ ...pages[current], title: `${line}▏` }} brand={brand} index={current} mode="display" active={live} entered />
                                        </div>
                                    </Fit>
                                )}
                                {view === 'type' && (
                                    <Fit>
                                        <DissolveSwitch id={pairing} duration={0.35} className="relative aspect-video overflow-hidden rounded-[3px] outline outline-1 outline-black/20" layerClassName="absolute inset-0 bg-white">
                                            {(i) => {
                                                const b = demoBrand({ palette, pairing: i })
                                                return <Slide page={demoPage(b, 'type')} brand={b} index={pageNo('type')} mode="display" active={live} entered />
                                            }}
                                        </DissolveSwitch>
                                    </Fit>
                                )}
                                {view === 'motion' && (
                                    <Fit>
                                        <div className="overflow-hidden rounded-[3px]"><Slide page={treated} brand={brand} index={pageNo('motion')} mode="display" active={live} entered /></div>
                                    </Fit>
                                )}
                            </div>
                        )}
                    </DissolveSwitch>
                </div>

                {/* Inspector */}
                <div className="flex h-[46%] shrink-0 flex-col border-t border-black/15 lg:h-auto lg:w-[232px] lg:border-l lg:border-t-0">
                    <div className="flex shrink-0 border-b border-black/15 font-mono text-[11px]">
                        {(['Logo', 'Colours', 'Type', 'Effects'] as Tab[]).map((t) => (
                            <button key={t} type="button" aria-pressed={t === tab} onClick={() => setOpened({ stage, tab: t })} className={cn('flex-1 py-2.5', t === tab ? 'bg-black text-white' : 'text-neutral-600 hover:text-black')}>
                                {t}
                            </button>
                        ))}
                    </div>
                    <DissolveSwitch<Tab> id={tab} duration={0.3} cell={3} className="relative min-h-0 flex-1" layerClassName="absolute inset-0 overflow-hidden bg-white p-4">
                        {(t) => (
                            <>
                                {t === 'Logo' && (
                                    <>
                                        <div className="grid h-28 place-items-center rounded border border-black/15">
                                            {/* eslint-disable-next-line @next/next/no-img-element -- inline SVG data URL */}
                                            <img src={logoUrl(brand.logo.svg)} alt="" className="size-14" />
                                        </div>
                                        <div className="mt-3 divide-y divide-black/10">
                                            <Row label="File">onyourmark.svg</Row>
                                            <Row label="Colour found">#FF4800</Row>
                                            <Row label="Shapes">8</Row>
                                        </div>
                                    </>
                                )}
                                {t === 'Colours' && (
                                    <>
                                        <div className="grid grid-cols-4 gap-1.5">
                                            {PALETTES.map((p, i) => (
                                                <button key={p.name} type="button" aria-label={`${p.name} palette`} aria-pressed={i === palette} onClick={() => setPicked((s) => ({ ...s, palette: i }))} className={cn('flex h-9 overflow-hidden rounded outline outline-offset-2 transition-[outline-color] active:scale-95', i === palette ? 'outline-2 outline-black' : 'outline-1 outline-transparent hover:outline-black/40')}>
                                                    {p.colors.map((c) => <span key={c} className="h-full flex-1" style={{ background: c }} />)}
                                                </button>
                                            ))}
                                        </div>
                                        {brand.colors.map((c) => (
                                            <div key={c.name} className="mt-4">
                                                <div className="flex items-center gap-2"><span className="size-4 rounded-sm" style={{ background: c.hex }} />{c.name}</div>
                                                <div className="mt-1.5 divide-y divide-black/10">
                                                    <Row label="HEX">{c.hex}</Row>
                                                    <Row label="RGB">{rgbLabel(c.hex)}</Row>
                                                    <Row label="CMYK">{cmykLabel(c.hex)}</Row>
                                                </div>
                                            </div>
                                        ))}
                                    </>
                                )}
                                {t === 'Type' && (
                                    <div className="-mx-1.5 flex flex-col">
                                        {PAIRINGS.map((p, i) => (
                                            <button key={p.mood} type="button" aria-pressed={i === pairing} onClick={() => setPicked((s) => ({ ...s, pairing: i }))} className={cn('flex items-center gap-3 rounded px-1.5 py-2 text-left', i === pairing ? 'bg-black text-white' : 'hover:bg-black/5')}>
                                                <span className="w-8 text-[20px] leading-none" style={{ fontFamily: `"${p.type.heading.family}"`, fontWeight: p.type.heading.weight }}>Aa</span>
                                                <span className="min-w-0 flex-1 truncate">{p.type.heading.family}</span>
                                                {i === pairing && <Check size={12} />}
                                            </button>
                                        ))}
                                    </div>
                                )}
                                {t === 'Effects' && (
                                    <div className="grid grid-cols-2 gap-x-2 gap-y-3">
                                        {EFFECTS.map((m, i) => (
                                            <button key={m} type="button" aria-pressed={m === effect} onClick={() => setPicked((s) => ({ ...s, preset: i }))} className="text-left active:scale-[0.97]">
                                                <EffectStill shot={{ ...shotFor(treated, brand, newEffect(m)), background: INK }} className={cn('aspect-video rounded-[3px] outline outline-offset-2', m === effect ? 'outline-2 outline-black' : 'outline-1 outline-transparent hover:outline-black/40')} />
                                                <span className="mt-1.5 block">{EFFECT_INFO[m].label}</span>
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </>
                        )}
                    </DissolveSwitch>
                </div>
            </div>

            <div className="flex h-7 shrink-0 items-center justify-between border-t border-black/15 px-3 font-mono text-[10.5px] text-neutral-600">
                <span>{stage === 0 && !landed ? 'Waiting for a file' : `Page ${current + 1} of ${pages.length}, ${pageLabel(pages[current]).toLowerCase()}`}</span>
                <span className="hidden sm:block">1920 × 1080</span>
            </div>

            {/* Presenting takes the window over, as it does the screen. */}
            <Dissolve show={presenting} cell={8} duration={0.6} className="absolute inset-0 z-10 bg-black">
                <Fit inset={0}>
                    <DissolveSwitch id={slide} cell={6} duration={0.4} className="relative aspect-video" layerClassName="absolute inset-0 bg-white">
                        {(i) => slideAt(i, 'display')}
                    </DissolveSwitch>
                </Fit>
                <span className="absolute bottom-3 right-3 rounded bg-black px-2 py-1 font-mono text-[11px] text-white">{slide + 1} / {pages.length}</span>
            </Dissolve>
        </div>
    )
}
