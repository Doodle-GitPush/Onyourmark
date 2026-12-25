"use client"

import React, { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { HexColorPicker } from 'react-colorful'
import { ArrowUpRight, Check, Plus, Shuffle, Upload, X } from 'lucide-react'
import { Brand, BrandType, MAX_COLORS, MOTION_PRESETS, accentOf, primaryOf, resolveBg } from '@/lib/brand'
import { INK, contrastOn, isHex } from '@/lib/color'
import { Page, PageTemplate, hasEffect, pageLabel } from '@/lib/deck'
import { EFFECTS, EFFECT_INFO, Effect, effectPng, effectVideo, newEffect, save } from '@/lib/effects'
import { PAIRINGS, loadFont } from '@/lib/fonts'
import { parseJustMyTypeLink } from '@/lib/justmytype'
import { MOTION_LABELS } from '@/lib/shaders'
import { logoUrl } from '@/lib/svg'
import type { DeckActions } from '@/lib/useDeck'
import { cn } from '@/lib/utils'
import type { Panel } from './DeckEditor'
import { EffectStill, shotFor } from './LogoEffect'
import { MotionStill } from './ShaderCanvas'
import { logoIn, secondInk } from './slideKit'
import { EASE, IconButton, SPRING, useDismiss } from './ui'

interface DockProps {
    brand: Brand
    deck: DeckActions
    panel: Panel | null
    onPanel: (panel: Panel | null) => void
    onLogoFile: (file: File) => void
    /** The page being looked at: logo effects go on it. */
    page: Page | undefined
    onAddPage: (template: PageTemplate, patch?: Partial<Page>) => void
    onError: (message: string) => void
}

// ── Colours ───────────────────────────────────────────────

function ColorsPanel({ brand, deck }: Pick<DockProps, 'brand' | 'deck'>) {
    const [openId, setOpenId] = useState<string | null>(null)
    // What's being typed in the hex field, until it parses as a colour.
    const [draft, setDraft] = useState<{ id: string; text: string } | null>(null)

    return (
        <div>
            <p className="text-[13px] leading-relaxed text-neutral-600">The first is your primary. Every page updates as you change them.</p>
            <div className="mt-3 flex flex-col">
                {brand.colors.map((c) => {
                    const open = openId === c.id
                    return (
                        <div key={c.id}>
                            <div className="group/row flex items-center gap-2.5 h-10">
                                <button
                                    type="button"
                                    aria-label={`Edit ${c.name}`}
                                    aria-expanded={open}
                                    onClick={() => setOpenId(open ? null : c.id)}
                                    className={cn(
                                        'size-6 shrink-0 rounded-full ring-1 ring-black/15 transition-transform duration-200 hover:scale-110 active:scale-90',
                                        open && 'outline outline-[1.5px] outline-offset-2 outline-black',
                                    )}
                                    style={{ background: c.hex }}
                                />
                                <input
                                    aria-label="Colour name"
                                    value={c.name}
                                    onChange={(e) => deck.patchColor(c.id, { name: e.target.value })}
                                    className="flex-1 min-w-0 bg-transparent text-[13px] text-black focus:outline-none"
                                />
                                <input
                                    aria-label={`${c.name} hex code`}
                                    value={draft?.id === c.id ? draft.text : c.hex.toUpperCase()}
                                    maxLength={7}
                                    spellCheck={false}
                                    onChange={(e) => {
                                        const text = e.target.value.toUpperCase()
                                        setDraft({ id: c.id, text })
                                        if (isHex(text)) deck.patchColor(c.id, { hex: text })
                                    }}
                                    onBlur={() => setDraft(null)}
                                    className="w-[68px] bg-transparent text-[12px] font-mono text-neutral-600 focus:text-black focus:outline-none transition-colors"
                                />
                                <IconButton
                                    label={`Remove ${c.name}`}
                                    disabled={brand.colors.length <= 1}
                                    onClick={() => deck.removeColor(c.id)}
                                    className="size-6 opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100"
                                >
                                    <X size={12} />
                                </IconButton>
                            </div>
                            <AnimatePresence initial={false}>
                                {open && (
                                    <motion.div
                                        initial={{ height: 0, opacity: 0 }}
                                        animate={{ height: 'auto', opacity: 1 }}
                                        exit={{ height: 0, opacity: 0 }}
                                        transition={{ duration: 0.3, ease: EASE }}
                                        className="overflow-hidden"
                                    >
                                        <div className="color-picker-apple pt-1 pb-3">
                                            <HexColorPicker color={c.hex} onChange={(hex) => deck.patchColor(c.id, { hex: hex.toUpperCase() })} />
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    )
                })}
            </div>
            {brand.colors.length < MAX_COLORS && (
                <button
                    type="button"
                    onClick={deck.addColor}
                    className="mt-1 flex items-center gap-2.5 h-10 text-[13px] text-neutral-600 hover:text-black transition-colors"
                >
                    <span className="grid place-items-center size-6 rounded-full ring-1 ring-dashed ring-black/15"><Plus size={12} /></span>
                    Add a colour
                </button>
            )}
        </div>
    )
}

// ── Typography ────────────────────────────────────────────

const samePairing = (a: BrandType | undefined, b: BrandType) =>
    !!a && a.heading.family === b.heading.family && a.body.family === b.body.family

function TypePanel({ brand, deck }: Pick<DockProps, 'brand' | 'deck'>) {
    const [link, setLink] = useState('')
    const [error, setError] = useState(false)

    useEffect(() => {
        PAIRINGS.forEach((p) => loadFont(p.type.heading))
    }, [])

    const importLink = () => {
        const parsed = parseJustMyTypeLink(link)
        if (!parsed) return setError(true)
        deck.patchBrand({ type: parsed })
        setLink('')
        setError(false)
    }

    const custom = brand.type && !PAIRINGS.some((p) => samePairing(brand.type, p.type))

    return (
        <div>
            <div className="flex items-baseline justify-between gap-3">
                <p className="text-[13px] leading-relaxed text-neutral-600">A heading and a body face, used on every page.</p>
                {brand.type && (
                    <button type="button" onClick={() => deck.patchBrand({ type: undefined })} className="text-[12px] text-neutral-600 hover:text-neutral-600 transition-colors">
                        Remove
                    </button>
                )}
            </div>

            {custom && brand.type && (
                <div className="mt-3 flex items-center justify-between gap-3 rounded-md bg-black/5 ring-1 ring-black px-3 py-2.5">
                    <div className="min-w-0">
                        <div className="text-[13px] text-black truncate">{brand.type.heading.family} + {brand.type.body.family}</div>
                        <div className="text-[12px] text-neutral-600">From JustMyType</div>
                    </div>
                    {brand.type.sourceUrl && (
                        <a href={brand.type.sourceUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-[12px] text-neutral-600 hover:text-black transition-colors shrink-0">
                            Open <ArrowUpRight size={12} />
                        </a>
                    )}
                </div>
            )}

            <div className="mt-3 grid grid-cols-2 gap-1.5">
                {PAIRINGS.map((p) => {
                    const selected = samePairing(brand.type, p.type)
                    return (
                        <button
                            key={p.mood}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => deck.patchBrand({ type: p.type })}
                            className={cn(
                                'relative text-left rounded-md px-3 pt-2.5 pb-2 ring-1 transition-all duration-200 active:scale-[0.97]',
                                selected ? 'bg-white ring-2 ring-black' : 'bg-white ring-black/15 hover:ring-black',
                            )}
                        >
                            <span className="block text-[26px] leading-none text-black" style={{ fontFamily: `"${p.type.heading.family}", serif`, fontWeight: p.type.heading.weight }}>Aa</span>
                            <span className="mt-2 block text-[12px] text-neutral-600">{p.mood}</span>
                            <span className="block text-[12px] text-neutral-600 truncate">{p.type.heading.family} + {p.type.body.family}</span>
                            <AnimatePresence>
                                {selected && (
                                    <motion.span
                                        initial={{ scale: 0 }}
                                        animate={{ scale: 1 }}
                                        exit={{ scale: 0 }}
                                        transition={SPRING}
                                        className="absolute top-2.5 right-2.5 grid place-items-center size-4 rounded-full bg-black text-white"
                                    >
                                        <Check size={10} strokeWidth={3} />
                                    </motion.span>
                                )}
                            </AnimatePresence>
                        </button>
                    )
                })}
            </div>

            <form className="mt-4 flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); importLink() }}>
                <input
                    type="url"
                    value={link}
                    onChange={(e) => { setLink(e.target.value); setError(false) }}
                    placeholder="…or paste a JustMyType link"
                    className="flex-1 min-w-0 bg-transparent text-[12px] text-black border-b border-black/15 py-1.5 placeholder:text-neutral-600 focus:outline-none focus:border-black transition-colors"
                />
                <button type="submit" disabled={!link.trim()} className="text-[12px] text-neutral-600 hover:text-black disabled:opacity-30 transition-colors">Import</button>
            </form>
            {error && <p className="mt-2 border-l-2 border-[#FF4800] pl-2 text-[12px]">That isn’t a JustMyType share link — use Share there to copy one.</p>}
        </div>
    )
}

// ── Effects ───────────────────────────────────────────────

/** What a downloaded video runs for. */
const SECONDS = 6

const SLIDERS = [
    { key: 'amount', label: 'Strength', min: 0, max: 1, step: 0.01, show: (v: number) => `${Math.round(v * 100)}%` },
    { key: 'scale', label: 'Size', min: 0, max: 1, step: 0.01, show: (v: number) => `${Math.round(v * 100)}%` },
    { key: 'speed', label: 'Speed', min: 0, max: 3, step: 0.1, show: (v: number) => (v ? `${v.toFixed(1)}×` : 'Still') },
] as const

const LABELS = new Set(EFFECTS.map((id) => EFFECT_INFO[id].label))

function LogoEffectsPanel({ brand, deck, page, onAddPage, onError }: Pick<DockProps, 'brand' | 'deck' | 'page' | 'onAddPage' | 'onError'>) {
    const [saving, setSaving] = useState<{ what: 'png' | 'video'; done: number } | null>(null)
    const target = page && hasEffect(page.kind) ? page : null
    const effect = target?.effect
    const ink = contrastOn(INK)
    const size = logoIn(brand, 74, 42)
    const swatch = { svg: brand.logo.svg, ink, second: secondInk(brand, INK, ink), background: INK, box: { x: 0.5, y: 0.28, w: size.w / 100, h: size.h / 100 } }

    const apply = (next: Effect | undefined) => {
        if (!target) {
            if (next) onAddPage('effect', { effect: next, title: EFFECT_INFO[next.id].label })
            return
        }
        // A caption that names the effect keeps naming it.
        const named = next && target.title && LABELS.has(target.title)
        deck.patchPage(target.id, { effect: next, ...(named && { title: EFFECT_INFO[next.id].label }) })
    }

    const shuffle = () => {
        const others = EFFECTS.filter((id) => id !== effect?.id)
        const id = others[Math.floor(Math.random() * others.length)]
        const near = (v: number) => Math.min(1, Math.max(0.15, v + (Math.random() - 0.5) * 0.6))
        const base = newEffect(id)
        apply({ ...base, amount: near(base.amount), scale: near(base.scale) })
    }

    const download = async (what: 'png' | 'video') => {
        if (!target || !effect || saving) return
        setSaving({ what, done: 0 })
        const shot = shotFor(target, brand, effect)
        const name = `${brand.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'logo'}-${effect.id}`
        try {
            if (what === 'png') {
                save(await effectPng(shot), `${name}.png`)
            } else {
                const { blob, ext } = await effectVideo({ ...shot, background: resolveBg(brand, target.bg) }, SECONDS, (done) => setSaving({ what, done }))
                save(blob, `${name}.${ext}`)
            }
        } catch {
            onError(what === 'png' ? 'That image couldn’t be made. Try again.' : 'This browser can’t record video. Try Chrome or Safari.')
        } finally {
            setSaving(null)
        }
    }

    return (
        <div>
            <p className="text-[13px] leading-relaxed text-neutral-600">
                {target ? <>On page {'“'}{pageLabel(target)}{'”'}. Pick one, then tune it.</> : 'This page can’t carry an effect. Pick one to add a page with it.'}
            </p>
            <div className="mt-3 grid grid-cols-3 gap-x-1.5 gap-y-2.5">
                {EFFECTS.map((id) => {
                    const selected = effect?.id === id
                    return (
                        <button
                            key={id}
                            type="button"
                            aria-pressed={selected}
                            // Pressing the one that's on takes it off.
                            onClick={() => apply(selected ? undefined : newEffect(id))}
                            className="group/fx text-left active:scale-[0.97] transition-transform duration-200"
                        >
                            <EffectStill
                                className={cn('aspect-video rounded-[3px] ring-1', selected ? 'ring-2 ring-black ring-offset-2' : 'ring-black/15 group-hover/fx:ring-black')}
                                shot={{ ...swatch, effect: { ...newEffect(id), scale: Math.min(1, newEffect(id).scale + 0.2) } }}
                            />
                            <span className={cn('mt-1.5 block text-[12px]', selected ? 'text-black' : 'text-neutral-600')}>{EFFECT_INFO[id].label}</span>
                        </button>
                    )
                })}
            </div>
            <div className="mt-4 flex gap-1.5">
                <button type="button" onClick={shuffle} className="btn flex-1"><Shuffle size={13} /> Shuffle</button>
                {effect && <button type="button" onClick={() => apply(undefined)} className="btn flex-1">Remove</button>}
            </div>

            {effect && (
                <>
                    <div className="mt-5 space-y-3">
                        {SLIDERS.map(({ key, label, min, max, step, show }) => (
                            <label key={key} className="flex items-center gap-4 text-[13px]">
                                <span className="w-14">{label}</span>
                                <input
                                    type="range"
                                    min={min}
                                    max={max}
                                    step={step}
                                    value={effect[key]}
                                    onChange={(e) => apply({ ...effect, [key]: Number(e.target.value) })}
                                    className="thin-range min-w-0 flex-1"
                                />
                                <span className="w-10 text-right font-mono text-[12px]">{show(effect[key])}</span>
                            </label>
                        ))}
                    </div>
                    <div className="mt-6 border-t border-black/15 pt-4">
                        <p className="text-[13px] leading-relaxed text-neutral-600">Use it anywhere: a transparent 4K image, or {SECONDS} seconds of video.</p>
                        <div className="mt-3 flex gap-1.5">
                            <button type="button" disabled={!!saving} onClick={() => download('png')} className="btn flex-1">{saving?.what === 'png' ? 'Saving' : 'PNG'}</button>
                            <button type="button" disabled={!!saving} onClick={() => download('video')} className="btn flex-1">{saving?.what === 'video' ? `${Math.round(saving.done * 100)}%` : 'Video'}</button>
                        </div>
                    </div>
                </>
            )}
        </div>
    )
}

function EffectsPanel(props: Pick<DockProps, 'brand' | 'deck' | 'page' | 'onAddPage' | 'onError'>) {
    const [side, setSide] = useState<'logo' | 'background'>('logo')
    return (
        <div>
            <div role="radiogroup" aria-label="What to put effects on" className="mb-4 flex rounded-md border border-black/15 p-0.5 font-mono text-[12px]">
                {(['logo', 'background'] as const).map((s) => (
                    <button key={s} type="button" role="radio" aria-checked={s === side} onClick={() => setSide(s)} className={cn('flex-1 rounded py-1.5', s === side ? 'bg-black text-white' : 'text-neutral-600 hover:text-black')}>
                        {s === 'logo' ? 'On the logo' : 'Behind it'}
                    </button>
                ))}
            </div>
            {side === 'logo' ? <LogoEffectsPanel {...props} /> : <MotionPanel {...props} />}
        </div>
    )
}

function MotionPanel({ brand, deck, onAddPage }: Pick<DockProps, 'brand' | 'deck' | 'onAddPage'>) {
    const a = primaryOf(brand)
    const b = accentOf(brand)
    const texture = brand.motion.texture ?? 'smooth'
    return (
        <div>
            <p className="text-[13px] leading-relaxed text-neutral-600">A living background in your colours. Use it on any page from that page’s background dots.</p>
            <div className="mt-3 grid grid-cols-3 gap-1.5">
                {MOTION_PRESETS.map((preset) => {
                    const selected = brand.motion.preset === preset
                    return (
                        <button
                            key={preset}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => deck.patchBrand({ motion: { ...brand.motion, preset } })}
                            className="group/preset text-left active:scale-[0.97] transition-transform duration-200"
                        >
                            <span className={cn('block aspect-video rounded-[3px] overflow-hidden ring-1 transition-all duration-200', selected ? 'ring-2 ring-black' : 'ring-black/15 group-hover/preset:ring-black')}>
                                <MotionStill className="w-full h-full" preset={preset} a={a} b={b} texture={texture} />
                            </span>
                            <span className={cn('mt-1.5 block text-[12px] transition-colors', selected ? 'text-black' : 'text-neutral-600')}>{MOTION_LABELS[preset]}</span>
                        </button>
                    )
                })}
            </div>
            <div className="mt-5 flex items-center justify-between text-[13px]">
                Texture
                <div role="radiogroup" aria-label="Texture" className="flex rounded-md border border-black/15 p-0.5 font-mono text-[12px]">
                    {(['dither', 'smooth'] as const).map((t) => (
                        <button
                            key={t}
                            type="button"
                            role="radio"
                            aria-checked={t === texture}
                            onClick={() => deck.patchBrand({ motion: { ...brand.motion, texture: t } })}
                            className={cn('rounded px-2.5 py-1', t === texture ? 'bg-black text-white' : 'text-neutral-600 hover:text-black')}
                        >
                            {t === 'dither' ? 'Dither' : 'Smooth'}
                        </button>
                    ))}
                </div>
            </div>
            <label className="mt-4 flex items-center gap-4 text-[13px]">
                Speed
                <input
                    type="range"
                    min={0.2}
                    max={3}
                    step={0.1}
                    value={brand.motion.speed}
                    onChange={(e) => deck.patchBrand({ motion: { ...brand.motion, speed: Number(e.target.value) } })}
                    className="thin-range flex-1"
                />
                <span className="w-9 text-right font-mono text-[12px]">{brand.motion.speed.toFixed(1)}×</span>
            </label>
            <button
                type="button"
                onClick={() => onAddPage('motion')}
                className="btn mt-5 w-full"
            >
                Add a motion page
            </button>
        </div>
    )
}

// ── Logo ──────────────────────────────────────────────────

function LogoPanel({ brand, deck, onLogoFile }: Pick<DockProps, 'brand' | 'deck' | 'onLogoFile'>) {
    const inputRef = useRef<HTMLInputElement>(null)
    const [confirming, setConfirming] = useState(false)
    return (
        <div>
            <div className="grid place-items-center h-36 rounded border border-black/15 bg-white">
                {/* eslint-disable-next-line @next/next/no-img-element -- inline SVG data URL */}
                <img src={logoUrl(brand.logo.svg)} alt="Your logo" className="max-w-[60%] max-h-20 object-contain" />
            </div>
            <div className="mt-2 text-[12px] text-neutral-600 truncate">{brand.logo.fileName}</div>
            <input
                ref={inputRef}
                type="file"
                accept=".svg,image/svg+xml"
                className="hidden"
                onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) onLogoFile(file)
                    e.target.value = ''
                }}
            />
            <div className="mt-3 flex gap-1.5">
                <button
                    type="button"
                    onClick={() => inputRef.current?.click()}
                    className="btn flex-1"
                >
                    <Upload size={13} /> Replace SVG
                </button>
                <button
                    type="button"
                    onClick={() => (confirming ? deck.reset() : setConfirming(true))}
                    onBlur={() => setConfirming(false)}
                    className={cn(
                        'h-9 px-3 rounded-md font-mono text-[12px]',
                        confirming ? 'bg-red-600 text-white' : 'text-neutral-600 hover:text-black hover:bg-black/5',
                    )}
                >
                    {confirming ? 'Clear everything?' : 'Start over'}
                </button>
            </div>
            <p className="mt-3 text-[13px] leading-relaxed text-neutral-600">Replacing the logo keeps your pages, colours and fonts.</p>
        </div>
    )
}

// ── Where they live ───────────────────────────────────────

const TABS: { id: Panel; label: string }[] = [
    { id: 'logo', label: 'Logo' },
    { id: 'colors', label: 'Colours' },
    { id: 'type', label: 'Type' },
    { id: 'effects', label: 'Effects' },
]

function PanelBody({ panel, brand, deck, page, onLogoFile, onAddPage, onError }: Omit<DockProps, 'panel' | 'onPanel'> & { panel: Panel }) {
    switch (panel) {
        case 'logo': return <LogoPanel brand={brand} deck={deck} onLogoFile={onLogoFile} />
        case 'colors': return <ColorsPanel brand={brand} deck={deck} />
        case 'type': return <TypePanel brand={brand} deck={deck} />
        case 'effects': return <EffectsPanel brand={brand} deck={deck} page={page} onAddPage={onAddPage} onError={onError} />
    }
}

function Tabs({ panel, onPick }: { panel: Panel | null; onPick: (panel: Panel) => void }) {
    return (
        <div className="flex shrink-0 font-mono text-[12px]">
            {TABS.map((t) => (
                <button
                    key={t.id}
                    type="button"
                    aria-label={t.label}
                    aria-pressed={panel === t.id}
                    onClick={() => onPick(t.id)}
                    className={cn('h-10 flex-1 px-2 outline-offset-[-3px]', panel === t.id ? 'bg-black text-white' : 'text-neutral-600 hover:text-black')}
                >
                    {t.label}
                </button>
            ))}
        </div>
    )
}

/** The brand controls: logo, colours, type, effects. Whatever changes here
 *  changes on every page, bar logo effects, which go on one. A fixed pane beside the deck. */
export function Inspector({ panel, onPanel, ...rest }: DockProps) {
    const at = panel ?? 'colors'
    return (
        <aside aria-label="Brand" className="flex w-[300px] shrink-0 flex-col border-l border-black/15 bg-white">
            <div className="border-b border-black/15"><Tabs panel={at} onPick={onPanel} /></div>
            <div className="min-h-0 flex-1 overflow-y-auto p-5"><PanelBody panel={at} {...rest} /></div>
        </aside>
    )
}

/** The same controls where there's no room for a pane: a bar along the
 *  bottom, each opening above it. */
export function Dock({ panel, onPanel, ...rest }: DockProps) {
    const close = useCallback(() => onPanel(null), [onPanel])
    const ref = useDismiss<HTMLDivElement>(panel !== null, close)
    return (
        <div ref={ref} className="absolute inset-x-0 bottom-0 z-30 border-t border-black bg-white">
            <AnimatePresence initial={false}>
                {panel && (
                    <motion.div
                        initial={{ height: 0 }}
                        animate={{ height: 'auto' }}
                        exit={{ height: 0 }}
                        transition={{ duration: 0.25, ease: EASE }}
                        className="overflow-hidden"
                    >
                        <div className="max-h-[52vh] overflow-y-auto border-b border-black/15 p-5"><PanelBody panel={panel} {...rest} /></div>
                    </motion.div>
                )}
            </AnimatePresence>
            <Tabs panel={panel} onPick={(p) => onPanel(panel === p ? null : p)} />
        </div>
    )
}
