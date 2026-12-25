"use client"

import React, { useEffect, useRef, useSyncExternalStore } from 'react'
import { Brand, accentOf, primaryOf } from '@/lib/brand'
import { INK, PAPER, alpha, contrast, contrastOn, luminance, mix } from '@/lib/color'
import { EFFECTS, EFFECT_INFO, newEffect } from '@/lib/effects'
import { LogoGeometry, logoGeometry } from '@/lib/geometry'
import { Scene, mockupFor, mockupKey, onMockup, requestMockup } from '@/lib/mockups'
import { logoUrl, svgAspect } from '@/lib/svg'
import { Editable } from './Editable'
import { EffectStill, LogoEffect, logoBox, shotFor } from './LogoEffect'
import { Ctx, Label, Logo, SLIDE_H, UI_FONT, logoIn, rise, secondInk, u } from './slideKit'

/**
 * Pages worked out from the logo alone. Nothing here asks the user for
 * anything: the file and its colours are enough.
 */

const MONO = 'var(--font-ui-mono), monospace'
const never = () => () => {}

/** `color` if it can be seen on `bg`, else the page's plain contrast. */
const visible = (color: string, bg: string, least = 1.6) => (contrast(color, bg) >= least ? color : contrastOn(bg))

// ── Construction ──────────────────────────────────────────

/** Page units: the slide is 100 wide. */
const ART = { w: 62, h: 33, cx: 50, cy: 27.5 }

function Blueprint({ g, guide }: { g: LogoGeometry; guide: string }) {
    const k = Math.min(ART.w / g.box.w, ART.h / g.box.h)
    const [ox, oy] = [ART.cx - (g.box.x + g.box.w / 2) * k, ART.cy - (g.box.y + g.box.h / 2) * k]
    const at = ([x, y]: [number, number]) => [x * k + ox, y * k + oy] as const
    const [x0, y0] = at([g.box.x, g.box.y])
    const [x1, y1] = at([g.box.x + g.box.w, g.box.y + g.box.h])
    // A point is as large as its nearest neighbour allows, so crowded
    // corners stay readable.
    const spots = g.anchors.map(at)
    const dots = spots.map(([x, y], i) => {
        let near = Infinity
        spots.forEach(([a, b], j) => { if (i !== j) near = Math.min(near, Math.hypot(a - x, b - y)) })
        return Math.max(0.09, Math.min(0.4, near * 0.24))
    })
    const showHandles = g.anchors.length <= 320
    const circles = g.circles.length <= 24 ? g.circles : []

    return (
        <svg viewBox={`0 0 100 ${SLIDE_H}`} className="absolute inset-0 h-full w-full" fill="none">
            {/* Keylines: the edges and centres of the drawing, run across the page. */}
            <g stroke={alpha(guide, 0.35)} strokeWidth={0.06}>
                {[y0, (y0 + y1) / 2, y1].map((y) => <line key={y} x1={0} x2={100} y1={y} y2={y} strokeDasharray={y === y0 || y === y1 ? undefined : '0.5 0.5'} />)}
                {[x0, (x0 + x1) / 2, x1].map((x) => <line key={x} y1={0} y2={SLIDE_H} x1={x} x2={x} strokeDasharray={x === x0 || x === x1 ? undefined : '0.5 0.5'} />)}
                <line x1={x0} y1={y0} x2={x1} y2={y1} />
                <line x1={x1} y1={y0} x2={x0} y2={y1} />
            </g>
            <g transform={`translate(${ox} ${oy}) scale(${k})`}>
                {g.outlines.map((d, i) => <path key={i} d={d} fill={alpha(guide, 0.07)} />)}
                {g.outlines.map((d, i) => <path key={i} d={d} pathLength={1} className="trace" stroke={guide} strokeWidth={0.16 / k} />)}
            </g>
            <g stroke={alpha(guide, 0.3)} strokeWidth={0.06}>
                {circles.map((c, i) => {
                    const [x, y] = at([c.x, c.y])
                    return <g key={i}><path d={`M${x - 0.6} ${y}h1.2M${x} ${y - 0.6}v1.2`} /></g>
                })}
            </g>
            <g className="points" stroke={guide} strokeWidth={0.07}>
                {showHandles && g.handles.map(([a, b], i) => {
                    const [ax, ay] = at(a)
                    const [bx, by] = at(b)
                    const reach = Math.hypot(ax - bx, ay - by)
                    return reach < 0.12 ? null : (
                        <g key={i}>
                            <line x1={ax} y1={ay} x2={bx} y2={by} stroke={alpha(guide, 0.6)} />
                            <circle cx={bx} cy={by} r={Math.min(0.22, reach * 0.18)} fill={guide} stroke="none" />
                        </g>
                    )
                })}
                {spots.map(([x, y], i) => (
                    <rect key={i} x={x - dots[i]} y={y - dots[i]} width={dots[i] * 2} height={dots[i] * 2} fill={PAPER} strokeWidth={Math.min(0.12, dots[i] * 0.4)} />
                ))}
            </g>
        </svg>
    )
}

/** Proportion as people write it: 1 : 1, 16 : 9, 3.4 : 1. */
function proportion(aspect: number) {
    for (let b = 1; b <= 9; b++) {
        const a = aspect * b
        if (Math.abs(a - Math.round(a)) < 0.02) return `${Math.round(a)} : ${b}`
    }
    const round = (n: number) => +n.toFixed(1)
    return aspect >= 1 ? `${round(aspect)} : 1` : `1 : ${round(1 / aspect)}`
}

export function Construction({ brand, bgHex, fg, index }: Ctx) {
    const svg = brand.logo.svg
    const g = useSyncExternalStore(never, () => logoGeometry(svg), () => null)
    const guide = visible(primaryOf(brand), bgHex, 2)
    const facts = g
        ? [[g.anchors.length, 'anchor points'], [g.curves, 'curves'], [g.outlines.length, g.outlines.length === 1 ? 'shape' : 'shapes'], [proportion(g.box.w / g.box.h), 'proportion']]
        : [[proportion(svgAspect(svg)), 'proportion']]
    return (
        <>
            {g ? <Blueprint g={g} guide={guide} /> : (
                <div className="absolute inset-0 grid place-items-center">
                    <div style={{ outline: `${u(0.1)} solid ${alpha(guide, 0.5)}` }}><Logo svg={svg} mono={fg} style={logoIn(brand, ART.w, ART.h)} /></div>
                </div>
            )}
            <Label index={index} color={fg}>Construction</Label>
            <div className="absolute flex" style={{ left: u(5), bottom: u(4), gap: u(3.4), fontFamily: MONO, fontSize: u(0.95) }}>
                {facts.map(([n, what], i) => (
                    <span key={what} className="rise" style={{ background: bgHex, padding: `0 ${u(0.3)}`, ...rise(i + 3) }}>
                        {n} <span style={{ color: alpha(fg, 0.55) }}>{what}</span>
                    </span>
                ))}
            </div>
        </>
    )
}

// ── Colourways ────────────────────────────────────────────

interface Combo { bg: string; fg: string; on: string; mark: string }

/** Every way to set one brand colour on another that can actually be seen,
 *  spread across backgrounds so no colour hogs the page. */
function combos(brand: Brand, count: number): Combo[] {
    const [primary, accent] = [primaryOf(brand), accentOf(brand)]
    const pool = [
        ...brand.colors.map((c) => ({ name: c.name, hex: c.hex.toUpperCase() })),
        { name: 'White', hex: PAPER },
        { name: 'Black', hex: INK },
        // A small palette is filled out with its own tints and shades.
        { name: `Light ${brand.colors[0].name.toLowerCase()}`, hex: mix(primary, PAPER, 0.84) },
        { name: `Deep ${brand.colors[0].name.toLowerCase()}`, hex: mix(primary, INK, 0.62) },
        ...(accent !== primary ? [{ name: `Light ${brand.colors[1].name.toLowerCase()}`, hex: mix(accent, PAPER, 0.8) }] : []),
    ].filter((c, i, all) => all.findIndex((o) => o.hex === c.hex) === i)

    const byBg = pool.map((bg) => pool
        .filter((fg) => contrast(bg.hex, fg.hex) >= 3)
        // Colour on colour first; black and white are the safe ending.
        .sort((a, b) => Number(luminance(a.hex) < 0.02 || luminance(a.hex) > 0.98) - Number(luminance(b.hex) < 0.02 || luminance(b.hex) > 0.98))
        .map((fg) => ({ bg: bg.hex, fg: fg.hex, on: bg.name, mark: fg.name })))
    const out: Combo[] = []
    for (let round = 0; out.length < count && byBg.some((l) => l.length > round); round++) {
        for (const list of byBg) if (list[round] && out.length < count) out.push(list[round])
    }
    return out
}

export function Colorways({ brand, editable, onOpen }: Ctx) {
    const cells = combos(brand, 12)
    const size = logoIn(brand, 13, SLIDE_H / 3 * 0.46)
    return (
        <div
            className="absolute inset-0 grid grid-cols-4 grid-rows-3"
            role={editable ? 'button' : undefined}
            tabIndex={editable ? 0 : undefined}
            aria-label={editable ? 'Edit colours' : undefined}
            onClick={editable ? () => onOpen?.('colors') : undefined}
            onKeyDown={editable ? (e) => { if (e.key === 'Enter') onOpen?.('colors') } : undefined}
        >
            {cells.map((c, i) => (
                <div key={i} className="relative grid place-items-center" style={{ background: c.bg, color: c.fg }}>
                    <Logo svg={brand.logo.svg} mono={c.fg} className="rise" style={{ width: size.width, height: size.height, marginBottom: u(1), ...rise(i * 0.6) }} />
                    <div className="absolute flex justify-between" style={{ left: u(1.4), right: u(1.4), bottom: u(1.2), fontFamily: MONO, fontSize: u(0.68) }}>
                        <span className="truncate">{c.mark} on {c.on.toLowerCase()}</span>
                        <span className="shrink-0">{contrast(c.bg, c.fg).toFixed(1)}</span>
                    </div>
                </div>
            ))}
        </div>
    )
}

// ── Sizes ─────────────────────────────────────────────────

const STEPS = [320, 192, 96, 48, 32, 16]
const px = (n: number) => (n / 1920) * 100

export function Sizes({ brand, bgHex, fg, index }: Ctx) {
    const svg = brand.logo.svg
    const aspect = svgAspect(svg)
    // Sizes are heights for a tall or square mark, and get narrower steps
    // for a wide one so the row still fits.
    const squeeze = Math.min(1, 1.9 / aspect)
    const mono = bgHex === PAPER ? undefined : fg
    const line = alpha(fg, 0.14)
    return (
        <>
            <Label index={index} color={fg}>Sizes</Label>
            <div className="absolute flex items-end justify-between" style={{ left: u(5), right: u(5), top: u(9), height: u(20) }}>
                {STEPS.map((s, i) => {
                    const h = px(s) * squeeze
                    return (
                        <div key={s} className="rise flex flex-col items-start" style={{ gap: u(1.6), ...rise(i + 1) }}>
                            <Logo svg={svg} mono={mono} style={{ height: u(h), width: u(h * aspect) }} />
                            <span style={{ fontFamily: MONO, fontSize: u(0.85), color: alpha(fg, 0.6) }}>{Math.round(s * squeeze)} px</span>
                        </div>
                    )
                })}
            </div>
            {/* The two places it will be smallest: a browser tab and an avatar. */}
            <div className="absolute flex items-end" style={{ left: u(5), right: u(5), bottom: u(5), height: u(15), gap: u(3) }}>
                <div className="rise h-full flex-1 overflow-hidden" style={{ border: `${u(0.08)} solid ${line}`, borderRadius: u(0.9), background: alpha(fg, 0.05), ...rise(7) }}>
                    <div className="flex items-end" style={{ height: u(5), paddingLeft: u(1.4), gap: u(0.5) }}>
                        <div className="flex items-center" style={{ height: u(4), width: u(24), gap: u(1), padding: `0 ${u(1.4)}`, background: bgHex, borderRadius: `${u(0.8)} ${u(0.8)} 0 0`, fontSize: u(1.25) }}>
                            <Logo svg={svg} mono={mono} style={{ width: u(1.8), height: u(1.8) }} />
                            <span className="truncate" style={{ fontFamily: UI_FONT }}>{brand.name}</span>
                        </div>
                    </div>
                    <div className="flex items-center" style={{ height: '100%', background: bgHex, paddingLeft: u(1.6), gap: u(1.4) }}>
                        <span style={{ marginBottom: u(5), height: u(3.2), width: '92%', borderRadius: u(2), background: alpha(fg, 0.06) }} />
                    </div>
                </div>
                <div className="flex items-center" style={{ height: '100%', gap: u(1.6) }}>
                    {[15, 9, 5].map((d, i) => {
                        const p = i === 2 ? accentOf(brand) : primaryOf(brand)
                        const s = logoIn(brand, d * 0.58, d * 0.5)
                        return (
                            <div key={d} className="rise grid place-items-center rounded-full" style={{ width: u(d), height: u(d), background: p, ...rise(8 + i) }}>
                                <Logo svg={svg} mono={contrastOn(p)} style={{ width: s.width, height: s.height }} />
                            </div>
                        )
                    })}
                </div>
            </div>
        </>
    )
}

// ── Misuse ────────────────────────────────────────────────

export function Misuse({ brand, index }: Ctx) {
    const svg = brand.logo.svg
    const primary = primaryOf(brand)
    const s = logoIn(brand, 11.5, 8.6)
    const plain = (style: React.CSSProperties = {}, mono?: string) => <Logo svg={svg} mono={mono} style={{ width: s.width, height: s.height, ...style }} />
    const faint = mix(primary, contrastOn(primary), 0.14)
    const wrong = [
        { rule: 'Don’t stretch it', node: plain({ transform: 'scale(1.45, 0.72)' }) },
        { rule: 'Don’t tilt it', node: plain({ transform: 'rotate(-18deg)' }) },
        { rule: 'Don’t invent colours', node: plain({}, '#39D353') },
        { rule: 'Don’t lose the contrast', bg: primary, node: plain({}, faint) },
        { rule: 'Don’t add a shadow', node: plain({ filter: `drop-shadow(${u(0.7)} ${u(0.8)} ${u(0.6)} rgba(0,0,0,.55))` }) },
        { rule: 'Don’t fade it', node: plain({ opacity: 0.22 }) },
        {
            rule: 'Don’t set it on a busy background',
            bg: `repeating-linear-gradient(45deg, ${INK} 0 ${u(0.7)}, ${PAPER} ${u(0.7)} ${u(1.4)})`,
            node: plain(),
        },
        {
            rule: 'Don’t crowd it',
            node: (
                <div className="flex items-center" style={{ fontFamily: UI_FONT, fontWeight: 700, fontSize: u(2.5), letterSpacing: '-0.04em' }}>
                    <span>NEW!</span>{plain({ margin: `0 ${u(-0.5)}`, transform: 'scale(.9)' })}<span>SALE</span>
                </div>
            ),
        },
    ]
    return (
        <>
            <Label index={index} color={INK}>Misuse</Label>
            <div className="absolute grid grid-cols-4 grid-rows-2" style={{ left: u(5), right: u(5), top: u(8.5), bottom: u(4), columnGap: u(1.6), rowGap: u(1.4) }}>
                {wrong.map((w, i) => (
                    <div key={w.rule} className="rise flex min-h-0 flex-col" style={{ gap: u(0.9), ...rise(i + 1) }}>
                        <div className="grid min-h-0 flex-1 place-items-center overflow-hidden" style={{ background: w.bg ?? '#F2F2F3' }}>{w.node}</div>
                        <div className="flex items-center" style={{ fontSize: u(1.05), gap: u(0.7), fontFamily: UI_FONT }}>
                            <svg viewBox="0 0 10 10" style={{ width: u(0.85), height: u(0.85) }} stroke="#E5251B" strokeWidth="2"><path d="M1 1l8 8M9 1l-8 8" /></svg>
                            {w.rule}
                        </div>
                    </div>
                ))}
            </div>
        </>
    )
}

// ── Crop and pattern ──────────────────────────────────────

export function Crop({ page, brand, bgHex, fg, mode, active }: Ctx) {
    const svg = brand.logo.svg
    const { left, top, w, h } = logoBox(page, brand)
    const small = logoIn(brand, 9, 5)
    return (
        <>
            {page.effect ? (
                <LogoEffect mode={mode} active={active} shot={shotFor(page, brand, page.effect)} />
            ) : (
                <Logo svg={svg} mono={secondInk(brand, bgHex)} className="rise absolute max-w-none" style={{ height: u(h), width: u(w), left: u(left), top: u(top), ...rise(0) }} />
            )}
            <Logo svg={svg} mono={fg} className="rise absolute" style={{ left: u(5), top: u(5), width: small.width, height: small.height, ...rise(2) }} />
            <span className="absolute" style={{ left: u(5), bottom: u(4), fontSize: u(1.05), fontFamily: UI_FONT }}>{brand.name}</span>
        </>
    )
}

export function Pattern({ page, brand, bgHex, fg }: Ctx) {
    const svg = brand.logo.svg
    const aspect = svgAspect(svg)
    const h = 7.2 * ((page.logoSize ?? 40) / 40) / Math.max(1, Math.sqrt(aspect) * 0.8)
    const [cw, ch] = [h * aspect + h * 0.75, h * 1.75]
    // Every other row steps half a tile across; every third mark changes
    // colour, so the eye finds diagonals.
    const cols = Math.ceil(100 / cw) + 2
    const rows = Math.ceil(SLIDE_H / ch) + 2
    const [a, b] = [fg, secondInk(brand, bgHex)].map((c) => `url("${logoUrl(svg, c)}")`)
    return (
        <div className="absolute inset-0 overflow-hidden">
            {Array.from({ length: Math.min(rows, 40) }, (_, r) => (
                <div key={r} className="absolute flex" style={{ top: u((r - 0.6) * ch), left: u((r % 2 ? -cw / 2 : 0) - cw * 0.4) }}>
                    {Array.from({ length: Math.min(cols, 60) }, (_, c) => (
                        <span
                            key={c}
                            style={{
                                width: u(h * aspect),
                                height: u(h),
                                marginRight: u(cw - h * aspect),
                                backgroundImage: (c + (r >> 1)) % 3 === 0 ? b : a,
                                backgroundSize: '100% 100%',
                                flexShrink: 0,
                            }}
                        />
                    ))}
                </div>
            ))}
        </div>
    )
}

/** Every effect on one page. */
export function EffectSheet({ brand, bgHex, fg }: Ctx) {
    const size = logoIn(brand, 46, 27)
    const box = { x: 0.5, y: 0.26, w: size.w / 100, h: size.h / 100 }
    const second = secondInk(brand, bgHex, fg)
    return (
        <div className="absolute inset-0 grid grid-cols-4 grid-rows-3">
            {EFFECTS.map((id, i) => (
                <div key={id} className="rise relative overflow-hidden" style={{ boxShadow: `0 0 0 ${u(0.04)} ${alpha(fg, 0.16)}`, ...rise(i * 0.6) }}>
                    <EffectStill className="absolute inset-0" shot={{ svg: brand.logo.svg, effect: newEffect(id), ink: fg, second, box }} />
                    <span className="absolute" style={{ left: u(1.2), bottom: u(0.9), fontFamily: MONO, fontSize: u(0.72), color: alpha(fg, 0.7) }}>{EFFECT_INFO[id].label}</span>
                </div>
            ))}
        </div>
    )
}

// ── In use ────────────────────────────────────────────────

/** One painted photograph, filling its box. */
function Photo({ scene, brand, className, position = '50% 50%' }: { scene: Scene; brand: Brand; className?: string; position?: string }) {
    const key = mockupKey(scene, brand)
    const picture = useSyncExternalStore(onMockup, () => mockupFor(key), () => null)
    const ref = useRef<HTMLCanvasElement>(null)
    const shown = useRef(false)
    useEffect(() => {
        // The first picture straight away; after that, once edits settle —
        // a colour being dragged would otherwise repaint at every step.
        const timer = setTimeout(() => requestMockup(scene, brand), shown.current ? 180 : 0)
        return () => clearTimeout(timer)
    }, [key, scene, brand])
    useEffect(() => {
        const canvas = ref.current
        // The last picture stays up while a new one is painted.
        if (!canvas || !picture) return
        shown.current = true
        canvas.width = picture.width
        canvas.height = picture.height
        canvas.getContext('2d')?.drawImage(picture, 0, 0)
    }, [picture])
    return <canvas ref={ref} className={`block h-full w-full object-cover ${className ?? ''}`} style={{ objectPosition: position }} />
}

export function InUse({ brand }: Ctx) {
    const scenes: [Scene, string][] = [['card', '50% 50%'], ['tee', '50% 20%'], ['laptop', '50% 50%'], ['mug', '50% 60%'], ['letterhead', '50% 50%'], ['phone', '50% 45%']]
    return (
        <div className="absolute inset-0 grid grid-cols-3 grid-rows-2">
            {scenes.map(([scene, position], i) => (
                <div key={scene} className="rise min-h-0 overflow-hidden" style={rise(i)}><Photo scene={scene} brand={brand} position={position} /></div>
            ))}
        </div>
    )
}

export function Wall({ brand }: Ctx) {
    return <div className="absolute inset-0"><Photo scene="wall" brand={brand} /></div>
}

/** A rounded app tile with the mark in it. */
function Tile({ brand, size, bg, fg, className, style }: { brand: Brand; size: number; bg: string; fg?: string; className?: string; style?: React.CSSProperties }) {
    const s = logoIn(brand, size * 0.64, size * 0.52)
    return (
        <div className={`grid shrink-0 place-items-center ${className ?? ''}`} style={{ width: u(size), height: u(size), borderRadius: u(size * 0.225), background: bg, ...style }}>
            <Logo svg={brand.logo.svg} mono={fg} style={{ width: s.width, height: s.height }} />
        </div>
    )
}

export function AppIcon({ brand, bgHex, fg, index }: Ctx) {
    const [primary, accent] = [primaryOf(brand), accentOf(brand)]
    const wallpaper = mix(primary, INK, 0.72)
    const glass = alpha(PAPER, 0.16)
    const edge = (c: string) => (contrast(c, bgHex) < 1.12 ? { boxShadow: `inset 0 0 0 ${u(0.08)} ${alpha(fg, 0.16)}` } : undefined)
    return (
        <>
            <Label index={index} color={fg}>App icon</Label>
            <div className="absolute flex flex-col justify-center" style={{ left: u(5), top: u(7), bottom: u(5), gap: u(2.4) }}>
                <Tile brand={brand} size={24} bg={primary} fg={contrastOn(primary)} className="rise" style={{ ...edge(primary), ...rise(1) }} />
                <div className="flex" style={{ gap: u(1.5) }}>
                    {[[PAPER, undefined], [INK, PAPER], [accent, contrastOn(accent)]].map(([bg, on], i) => (
                        <Tile key={i} brand={brand} size={7} bg={bg!} fg={on} className="rise" style={{ ...edge(bg!), ...rise(i + 2) }} />
                    ))}
                </div>
            </div>
            {/* A phone, running off the bottom of the page. */}
            <div className="rise absolute overflow-hidden" style={{ right: u(12), top: u(8), width: u(31), height: u(64), borderRadius: u(4.6), background: '#050505', padding: u(0.8), boxShadow: `0 0 0 ${u(0.12)} ${alpha(fg, 0.25)}`, ...rise(2) }}>
                <div className="relative h-full w-full overflow-hidden" style={{ borderRadius: u(3.9), background: wallpaper, color: PAPER, fontFamily: UI_FONT }}>
                    <div className="absolute left-1/2 -translate-x-1/2 rounded-full" style={{ top: u(1), width: u(8), height: u(2.1), background: '#050505' }} />
                    <div className="absolute flex justify-between" style={{ left: u(2.6), right: u(2.6), top: u(1.2), fontSize: u(1.1), fontWeight: 600 }}><span>9:41</span><span style={{ width: u(2.2), height: u(1), marginTop: u(0.3), borderRadius: u(0.3), background: alpha(PAPER, 0.9) }} /></div>
                    <div className="absolute flex items-center" style={{ left: u(1.4), right: u(1.4), top: u(5), padding: u(1), gap: u(1), borderRadius: u(1.8), background: alpha(PAPER, 0.92), color: INK }}>
                        <Tile brand={brand} size={3.6} bg={primary} fg={contrastOn(primary)} />
                        <div className="min-w-0" style={{ fontSize: u(1.05), lineHeight: 1.35 }}>
                            <div className="truncate" style={{ fontWeight: 600 }}>{brand.name}</div>
                            <div className="truncate" style={{ color: alpha(INK, 0.65) }}>Your order is on its way.</div>
                        </div>
                    </div>
                    <div className="absolute grid grid-cols-4 justify-items-center" style={{ left: u(1.6), right: u(1.6), top: u(14), rowGap: u(2.1) }}>
                        {Array.from({ length: 24 }, (_, i) => (
                            <div key={i} className="flex flex-col items-center" style={{ gap: u(0.6), fontSize: u(0.86), width: u(6) }}>
                                {i === 5 ? <Tile brand={brand} size={5.2} bg={primary} fg={contrastOn(primary)} /> : <span style={{ width: u(5.2), height: u(5.2), borderRadius: u(1.17), background: glass }} />}
                                {i === 5 ? <span className="max-w-full truncate">{brand.name}</span> : <span style={{ width: u(3), height: u(0.6), marginTop: u(0.25), borderRadius: u(1), background: glass }} />}
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </>
    )
}

export function Social({ brand, bgHex, fg, index, heading }: Ctx) {
    const [primary, accent] = [primaryOf(brand), accentOf(brand)]
    const svg = brand.logo.svg
    const aspect = svgAspect(svg)
    const handle = '@' + (brand.name.toLowerCase().replace(/[^a-z0-9]+/g, '') || 'brand')
    const avatar = logoIn(brand, 5.4, 4.6)
    const card = { background: PAPER, color: INK, border: `${u(0.08)} solid ${alpha(INK, 0.12)}` }
    const mark = (color: string | undefined, w: number, h: number) => { const s = logoIn(brand, w, h); return <Logo svg={svg} mono={color} style={{ width: s.width, height: s.height }} /> }
    const giant = (color: string, h: number, left: number, top: number) => (
        <Logo svg={svg} mono={color} className="absolute max-w-none" style={{ height: u(h), width: u(h * aspect), left: u(left), top: u(top) }} />
    )
    const line = brand.insight?.tagline || brand.name
    const posts: { bg: string; node: React.ReactNode }[] = [
        { bg: primary, node: mark(contrastOn(primary), 9, 7.4) },
        { bg: PAPER, node: giant(primary, 26, 5, -6) },
        { bg: accent, node: <div style={{ ...heading, color: contrastOn(accent), fontSize: u(2.1), lineHeight: 1.1, letterSpacing: '-0.02em', padding: u(1.5), alignSelf: 'end', justifySelf: 'start' }}>{line}</div> },
        { bg: mix(primary, INK, 0.62), node: giant(mix(primary, PAPER, 0.1), 20, -5, 3) },
        { bg: mix(primary, PAPER, 0.84), node: mark(undefined, 9, 7.4) },
        { bg: PAPER, node: <div className="flex h-full w-full">{brand.colors.map((c) => <span key={c.id} className="h-full flex-1" style={{ background: c.hex }} />)}</div> },
    ]
    return (
        <>
            <Label index={index} color={fg}>Social</Label>
            <div className="rise absolute overflow-hidden" style={{ left: u(5), top: u(8.5), bottom: u(5), width: u(34), borderRadius: u(1.2), ...card, ...rise(1) }}>
                <div className="relative overflow-hidden" style={{ height: u(13), background: primary }}>{giant(mix(primary, contrastOn(primary), 0.18), 34, 8, -9)}</div>
                <div className="relative grid place-items-center rounded-full" style={{ width: u(9), height: u(9), marginTop: u(-4.6), marginLeft: u(2), background: accent === primary ? INK : accent, boxShadow: `0 0 0 ${u(0.5)} ${PAPER}` }}>
                    <Logo svg={svg} mono={contrastOn(accent === primary ? INK : accent)} style={{ width: avatar.width, height: avatar.height }} />
                </div>
                <div style={{ padding: `${u(1.4)} ${u(2.2)}`, fontFamily: UI_FONT }}>
                    <div className="truncate" style={{ ...heading, fontSize: u(2.2), lineHeight: 1.2 }}>{brand.name}</div>
                    <div style={{ fontSize: u(1.1), color: alpha(INK, 0.55), marginTop: u(0.3) }}>{handle}</div>
                    <div style={{ fontSize: u(1.2), lineHeight: 1.5, marginTop: u(1.3) }}>{brand.insight?.tagline || `The official account of ${brand.name}.`}</div>
                    <div className="inline-grid place-items-center rounded-full" style={{ background: INK, color: PAPER, fontSize: u(1.05), fontWeight: 600, height: u(3), padding: `0 ${u(1.8)}`, marginTop: u(1.6) }}>Follow</div>
                </div>
            </div>
            <div className="absolute grid grid-cols-3 grid-rows-2" style={{ left: u(41), right: u(5), top: u(8.5), bottom: u(5), gap: u(1) }}>
                {posts.map((p, i) => (
                    <div key={i} className="rise relative grid min-h-0 place-items-center overflow-hidden" style={{ background: p.bg, boxShadow: contrast(p.bg, bgHex) < 1.12 ? `inset 0 0 0 ${u(0.08)} ${alpha(fg, 0.14)}` : undefined, ...rise(i + 2) }}>{p.node}</div>
                ))}
            </div>
        </>
    )
}

// ── Closing ───────────────────────────────────────────────

export function Closing({ page, brand, fg, heading, editable, onPage }: Ctx) {
    const s = logoIn(brand, 12, 7)
    return (
        <>
            <Logo svg={brand.logo.svg} mono={fg} className="rise absolute" style={{ left: u(5), top: u(5), width: s.width, height: s.height, ...rise(0) }} />
            <div className="absolute" style={{ left: u(5), right: u(5), bottom: u(4.6) }}>
                <Editable
                    value={page.title}
                    onChange={editable ? (title) => onPage?.({ title }) : undefined}
                    placeholder="A last word"
                    multiline
                    className="rise"
                    style={{ ...heading, fontSize: u(9), lineHeight: 1, letterSpacing: '-0.035em', ...rise(1) }}
                />
                <Editable
                    value={page.subtitle}
                    onChange={editable ? (subtitle) => onPage?.({ subtitle }) : undefined}
                    placeholder="Who to contact"
                    className="rise"
                    style={{ fontSize: u(1.4), marginTop: u(2.4), opacity: 0.75, ...rise(2) }}
                />
            </div>
        </>
    )
}
