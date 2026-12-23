"use client"

import React, { useEffect, useRef, useState } from 'react'
import { animate } from 'motion/react'
import { LEVELS, ditherMask } from '@/lib/dither'

interface DissolveProps {
    children: React.ReactNode
    /** Dissolves in while true, out while false. */
    show?: boolean
    /** Size of one pixel of the pattern. */
    cell?: number
    duration?: number
    delay?: number
    onDone?: () => void
    className?: string
    style?: React.CSSProperties
}

/**
 * The house transition. Where another interface would fade, this one
 * switches pixels on in Bayer order — so nothing is ever half-transparent,
 * and things look unfinished until they're finished.
 */
export function Dissolve({ children, show = true, cell = 4, duration = 0.45, delay = 0, onDone, className, style }: DissolveProps) {
    const ref = useRef<HTMLDivElement>(null)
    const level = useRef(0)
    const done = useRef(onDone)
    useEffect(() => {
        done.current = onDone
    })

    useEffect(() => {
        const el = ref.current
        if (!el) return
        const to = show ? LEVELS : 0
        const set = (v: number) => {
            const n = Math.round(v)
            level.current = v
            Object.assign(el.style, ditherMask(n, cell))
            // Not `visibility`: a visible child would show through it.
            el.style.opacity = n === 0 ? '0' : '1'
            el.style.pointerEvents = n === 0 ? 'none' : ''
        }
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        const anim = animate(level.current, to, {
            duration: reduced ? 0 : duration * (Math.abs(to - level.current) / LEVELS),
            delay: reduced ? 0 : delay,
            ease: 'linear',
            onUpdate: set,
            onComplete: () => {
                set(to)
                done.current?.()
            },
        })
        return () => anim.stop()
    }, [show, cell, duration, delay])

    return (
        <div ref={ref} className={className} style={{ ...style, opacity: 0 }}>
            {children}
        </div>
    )
}

interface DissolveSwitchProps<T extends string | number> {
    /** Which view to show. A change dissolves the new one in over the old. */
    id: T
    children: (id: T) => React.ReactNode
    cell?: number
    duration?: number
    className?: string
    /** For each layer — they're stacked, so give them an opaque background. */
    layerClassName?: string
}

/** Swaps one view for another, pixel by pixel. */
export function DissolveSwitch<T extends string | number>({ id, children, cell, duration, className, layerClassName }: DissolveSwitchProps<T>) {
    const [stack, setStack] = useState([{ id, key: 0 }])
    const top = stack[stack.length - 1]
    if (top.id !== id) setStack([top, { id, key: top.key + 1 }])

    return (
        <div className={className}>
            {stack.map((layer, i) => (
                <Dissolve
                    key={layer.key}
                    cell={cell}
                    duration={duration}
                    className={layerClassName}
                    onDone={() => {
                        if (i > 0) setStack((s) => s.filter((l) => l.key >= layer.key))
                    }}
                >
                    {children(layer.id)}
                </Dissolve>
            ))}
        </div>
    )
}
