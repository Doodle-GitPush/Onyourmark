"use client"

import React, { useEffect, useRef } from 'react'
import { BAYER_8 } from '@/lib/dither'

const CELL = 5

/** Rings of black pixels spreading from the middle, like a starting signal.
 *  The pointer presses a wave of its own into them; `full` floods the
 *  field, which is how it says a file can be let go. */
export function DitherField({ full, className }: { full?: boolean; className?: string }) {
    const ref = useRef<HTMLCanvasElement>(null)
    const target = useRef(0)
    useEffect(() => {
        target.current = full ? 1 : 0
    }, [full])

    useEffect(() => {
        const canvas = ref.current
        const ctx = canvas?.getContext('2d')
        if (!canvas || !ctx) return
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        const pointer = { x: -1e4, y: -1e4, force: 0 }
        let flood = 0
        let image: ImageData | null = null
        let raf = 0
        let last = 0
        let visible = false

        const draw = (now: number) => {
            const w = Math.ceil(canvas.clientWidth / CELL)
            const h = Math.ceil(canvas.clientHeight / CELL)
            if (!w || !h) return
            if (!image || image.width !== w || image.height !== h) {
                canvas.width = w
                canvas.height = h
                image = ctx.createImageData(w, h)
            }
            flood += (target.current - flood) * 0.16
            pointer.force *= 0.965
            const px = new Uint32Array(image.data.buffer)
            const t = reduced ? 2 : now / 1000
            for (let y = 0; y < h; y++) {
                for (let x = 0; x < w; x++) {
                    const dx = x - w / 2
                    const dy = y - h / 2
                    const r = Math.sqrt(dx * dx + dy * dy)
                    let v = (0.5 + 0.5 * Math.sin(r * 0.11 - t * 1.1)) * Math.min(0.62, r / 170)
                    const mx = x - pointer.x
                    const my = y - pointer.y
                    const m = mx * mx + my * my
                    if (m < 900) v += pointer.force * (1 - m / 900) * 0.8
                    px[y * w + x] = v + flood > BAYER_8[(y % 8) * 8 + (x % 8)] ? 0xff000000 : 0
                }
            }
            ctx.putImageData(image, 0, 0)
        }

        const loop = (now: number) => {
            if (!visible) return
            raf = requestAnimationFrame(loop)
            // Thirty steps a second is plenty for something this coarse.
            if (now - last < 32) return
            last = now
            draw(now)
        }

        const io = new IntersectionObserver(([e]) => {
            visible = e.isIntersecting
            cancelAnimationFrame(raf)
            if (visible) raf = requestAnimationFrame(loop)
        })
        io.observe(canvas)

        const onMove = (e: PointerEvent) => {
            const r = canvas.getBoundingClientRect()
            pointer.x = (e.clientX - r.left) / CELL
            pointer.y = (e.clientY - r.top) / CELL
            pointer.force = Math.min(1, pointer.force + 0.18)
        }
        window.addEventListener('pointermove', onMove, { passive: true })
        return () => {
            io.disconnect()
            cancelAnimationFrame(raf)
            window.removeEventListener('pointermove', onMove)
        }
    }, [])

    return <canvas ref={ref} aria-hidden className={`block h-full w-full [image-rendering:pixelated] ${className ?? ''}`} />
}
