"use client"

import React, { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { HexColorPicker } from 'react-colorful'
import { ArrowUpRight, Check, Plus, Upload, X } from 'lucide-react'
import { Brand, BrandType, MAX_COLORS, MOTION_PRESETS, accentOf, primaryOf } from '@/lib/brand'
import { isHex } from '@/lib/color'
import { PAIRINGS, loadFont } from '@/lib/fonts'
import { parseJustMyTypeLink } from '@/lib/justmytype'
import { MOTION_LABELS } from '@/lib/shaders'
import { logoUrl } from '@/lib/svg'
import type { DeckActions } from '@/lib/useDeck'
import { cn } from '@/lib/utils'
import type { Panel } from './DeckEditor'
import { MotionStill } from './ShaderCanvas'
import { EASE, IconButton, SPRING, useDismiss } from './ui'

interface DockProps {
    brand: Brand
    deck: DeckActions
    panel: Panel | null
    onPanel: (panel: Panel | null) => void
    onLogoFile: (file: File) => void
    onAddMotionPage: () => void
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

// ── Motion ────────────────────────────────────────────────

function MotionPanel({ brand, deck, onAddMotionPage }: Pick<DockProps, 'brand' | 'deck' | 'onAddMotionPage'>) {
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
                onClick={onAddMotionPage}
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
    { id: 'motion', label: 'Motion' },
]

function PanelBody({ panel, brand, deck, onLogoFile, onAddMotionPage }: Omit<DockProps, 'panel' | 'onPanel'> & { panel: Panel }) {
    switch (panel) {
        case 'logo': return <LogoPanel brand={brand} deck={deck} onLogoFile={onLogoFile} />
        case 'colors': return <ColorsPanel brand={brand} deck={deck} />
        case 'type': return <TypePanel brand={brand} deck={deck} />
        case 'motion': return <MotionPanel brand={brand} deck={deck} onAddMotionPage={onAddMotionPage} />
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

/** The brand controls: logo, colours, type, motion. Whatever changes here
 *  changes on every page. A fixed pane beside the deck. */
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
