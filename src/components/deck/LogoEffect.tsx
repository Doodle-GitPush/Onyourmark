"use client"

import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Brand, fgFor, primaryOf, resolveBg } from '@/lib/brand'
import type { Page } from '@/lib/deck'
import { Effect, START, Shot, createRenderer, onStill, requestStill, stillFor, stillKey } from '@/lib/effects'
import { svgAspect } from '@/lib/svg'
import { Logo, SLIDE_H, SlideMode, isLive, logoIn, secondInk, u } from './slideKit'

/** Where a page puts its logo, in cqw. */
export function logoBox(page: Page, brand: Brand) {
    if (page.kind === 'crop') {
        const aspect = svgAspect(brand.logo.svg)
        // Sized by its shorter side, so a wordmark fills the page like a symbol.
        const h = ((aspect >= 1 ? 92 / Math.sqrt(aspect) : 92) * (page.logoSize ?? 40)) / 40
        return { left: aspect > 2 ? 12 : 34, top: SLIDE_H / 2 - h * 0.42, w: h * aspect, h }
    }
    const { w, h } = page.kind === 'cover' ? logoIn(brand, 26, SLIDE_H * 0.4) : logoIn(brand, page.logoSize ?? 30, SLIDE_H * 0.62)
    return { left: 50 - w / 2, top: (SLIDE_H - h) / 2, w, h }
}

/** A page's logo with an effect on it — the one description its slide, its
 *  thumbnail and its downloads are all drawn from. */
export function shotFor(page: Page, brand: Brand, effect: Effect): Shot {
    const [bg, fg] = [resolveBg(brand, page.bg), fgFor(brand, page.bg)]
    const crop = page.kind === 'crop'
    const own = !crop && page.logoMode === 'original'
    const ink = crop ? secondInk(brand, bg) : own ? primaryOf(brand) : fg
    const { left, top, w, h } = logoBox(page, brand)
    return {
        svg: brand.logo.svg,
        effect,
        ink,
        own,
        second: crop ? fg : secondInk(brand, bg, ink),
        box: { x: (left + w / 2) / 100, y: (top + h / 2) / 100, w: w / 100, h: h / 100 },
    }
}

/** A shot standing still: thumbnails and the effect picker. */
export function EffectStill({ shot, className }: { shot: Shot; className?: string }) {
    const key = stillKey(shot)
    const url = useSyncExternalStore(onStill, () => stillFor(key), () => null)
    const latest = useRef(shot)
    const asked = useRef(false)
    useEffect(() => {
        latest.current = shot
    })
    useEffect(() => {
        // The first straight away; after that, once a slider settles.
        const timer = setTimeout(() => { asked.current = true; requestStill(latest.current) }, asked.current ? 90 : 0)
        return () => clearTimeout(timer)
    }, [key])
    return <span className={`block ${className ?? ''}`} style={{ backgroundImage: url ? `url(${url})` : undefined, backgroundSize: '100% 100%', backgroundColor: shot.background }} />
}

/** A logo with an effect on it, filling the slide so the effect can spill
 *  past the logo's own edges. */
export function LogoEffect({ shot, mode, active }: { shot: Shot; mode: SlideMode; active: boolean }) {
    const live = isLive(mode, active)
    return live ? <Live shot={shot} still={mode === 'export'} /> : <EffectStill shot={shot} className="absolute inset-0" />
}

function Live({ shot, still }: { shot: Shot; still: boolean }) {
    const ref = useRef<HTMLCanvasElement>(null)
    // The plain logo holds its place until the first frame — and for good
    // where there's no WebGL 2.
    const [ready, setReady] = useState(false)
    const latest = useRef(shot)
    useEffect(() => {
        latest.current = shot
    }, [shot])

    useEffect(() => {
        const canvas = ref.current
        const renderer = canvas && createRenderer(canvas)
        if (!canvas || !renderer) return
        const frozen = still || window.matchMedia('(prefers-reduced-motion: reduce)').matches
        let time = START
        let last = performance.now()
        let raf = 0
        let shown = false
        const frame = (now: number) => {
            raf = requestAnimationFrame(frame)
            // Advanced by speed, so moving the slider bends the motion
            // rather than jumping it.
            if (!frozen) time += Math.min(0.1, (now - last) / 1000) * latest.current.effect.speed
            last = now
            const w = still ? 1920 : Math.min(1920, Math.round(canvas.clientWidth * Math.min(2, window.devicePixelRatio || 1)))
            const h = Math.round((w * 9) / 16)
            if (w && (canvas.width !== w || canvas.height !== h)) {
                canvas.width = w
                canvas.height = h
            }
            if (renderer.draw(latest.current, time) && !shown) {
                shown = true
                setReady(true)
            }
        }
        raf = requestAnimationFrame(frame)
        return () => {
            cancelAnimationFrame(raf)
            renderer.dispose()
        }
    }, [still])

    const { x, y, w, h } = shot.box
    return (
        <div className="absolute inset-0">
            {!ready && <Logo svg={shot.svg} mono={shot.own ? undefined : shot.ink} className="absolute" style={{ left: u((x - w / 2) * 100), top: u((y - h / 2) * 100), width: u(w * 100), height: u(h * 100) }} />}
            <canvas ref={ref} className="block h-full w-full" style={{ visibility: ready ? 'visible' : 'hidden' }} />
        </div>
    )
}
