"use client"

import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { BrandMotion, MotionPreset } from '@/lib/brand'
import { INK, hexToRgb, mix } from '@/lib/color'
import { VERTEX, fragmentFor } from '@/lib/shaders'

type Texture = NonNullable<BrandMotion['texture']>

interface ShaderCanvasProps {
    preset: MotionPreset
    /** The brand's two lead colours. */
    a: string
    b: string
    speed?: number
    texture?: Texture
    /** Dither cells across the width. */
    cells?: number
    /** Draw one frame and stop — exports, reduced motion. */
    still?: boolean
    className?: string
}

const vec = (hex: string) => hexToRgb(hex).map((v) => v / 255)

/** The base every preset paints over: ink with a breath of the primary. */
export const motionBase = (a: string) => mix(INK, a, 0.1)

/** Cells across a full-size slide, and across a thumbnail of one. */
const CELLS = 240
const THUMB_CELLS = 84

/** Shader time to start from — mid-flow, so even a single still frame
 *  shows the preset developed. */
const START = 40

function compile(gl: WebGLRenderingContext, type: number, source: string) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    return shader
}

interface Frame { a: string; b: string; texture: Texture; time: number }

/** Builds a preset's program and returns a function that draws one frame at
 *  the canvas's current size. Null if WebGL won't have it. */
function painter(gl: WebGLRenderingContext, preset: MotionPreset) {
    const program = gl.createProgram()!
    gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX))
    gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, fragmentFor(preset)))
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null

    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const loc = gl.getAttribLocation(program, 'p')
    const u = (name: string) => gl.getUniformLocation(program, name)
    const uRes = u('u_res'), uTime = u('u_time'), uA = u('u_a'), uB = u('u_b'), uBg = u('u_bg'), uDither = u('u_dither')

    return ({ a, b, texture, time }: Frame) => {
        gl.useProgram(program)
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
        gl.enableVertexAttribArray(loc)
        gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
        gl.viewport(0, 0, gl.canvas.width, gl.canvas.height)
        gl.uniform2f(uRes, gl.canvas.width, gl.canvas.height)
        gl.uniform1f(uTime, time)
        gl.uniform1f(uDither, texture === 'dither' ? 1 : 0)
        gl.uniform3fv(uA, vec(a))
        gl.uniform3fv(uB, vec(b))
        gl.uniform3fv(uBg, vec(motionBase(a)))
        gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
}

// ── Stills ────────────────────────────────────────────────

let shared: { gl: WebGLRenderingContext; painters: Map<MotionPreset, ReturnType<typeof painter>> } | null | undefined
const stills = new Map<string, string>()

/** One small frame of a motion background as a data URL. All of them share
 *  a single off-screen context — thumbnails are many, contexts are few. */
function still(preset: MotionPreset, a: string, b: string, texture: Texture): string | null {
    const key = [preset, a, b, texture].join()
    const hit = stills.get(key)
    if (hit) return hit
    if (shared === undefined) {
        const canvas = document.createElement('canvas')
        canvas.width = THUMB_CELLS
        canvas.height = Math.round((THUMB_CELLS * 9) / 16)
        const gl = canvas.getContext('webgl', { antialias: false, preserveDrawingBuffer: true })
        shared = gl && { gl, painters: new Map() }
    }
    if (!shared) return null
    if (!shared.painters.has(preset)) shared.painters.set(preset, painter(shared.gl, preset))
    const paint = shared.painters.get(preset)
    if (!paint) return null
    paint({ a, b, texture, time: START })
    const url = (shared.gl.canvas as HTMLCanvasElement).toDataURL()
    // Dragging through a colour picker asks for a new one at every step.
    if (stills.size > 80) stills.clear()
    stills.set(key, url)
    return url
}

const never = () => () => {}

/** A motion background standing still, for thumbnails and swatches. */
export function MotionStill({ preset, a, b, texture = 'dither', className }: Pick<ShaderCanvasProps, 'preset' | 'a' | 'b' | 'texture' | 'className'>) {
    const url = useSyncExternalStore(never, () => still(preset, a, b, texture), () => null)
    return (
        <span
            className={`block ${className ?? ''}`}
            style={{
                backgroundColor: motionBase(a),
                backgroundImage: url ? `url(${url})` : undefined,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
                imageRendering: texture === 'dither' ? 'pixelated' : undefined,
            }}
        />
    )
}

// ── Live ──────────────────────────────────────────────────

export function ShaderCanvas({ preset, a, b, speed = 1, texture = 'dither', cells = CELLS, still = false, className }: ShaderCanvasProps) {
    const canvasRef = useRef<HTMLCanvasElement>(null)
    const [ready, setReady] = useState(false)
    // Read by the frame loop — colour and speed changes shouldn't rebuild
    // the GL program, only the next frame.
    const live = useRef({ a, b, speed, texture, cells, still })
    useEffect(() => {
        live.current = { a, b, speed, texture, cells, still }
    }, [a, b, speed, texture, cells, still])

    useEffect(() => {
        const canvas = canvasRef.current
        if (!canvas) return
        // preserveDrawingBuffer so a PDF export can read the frame back.
        const gl = canvas.getContext('webgl', { antialias: false, preserveDrawingBuffer: true, powerPreference: 'low-power' })
        const paint = gl && painter(gl, preset)
        if (!gl || !paint) return

        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        // Advanced by speed each frame, so a speed change bends the motion
        // instead of jumping it.
        let time = START
        let last = performance.now()
        let raf = 0
        let timer = 0
        let stopped = false

        const draw = () => {
            const s = live.current
            // Dithered, a canvas pixel *is* a dither cell and the browser
            // scales it up. Smooth, soft blends don't need retina pixels.
            const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
            const w = Math.max(1, Math.round(s.texture === 'dither' ? s.cells : canvas.clientWidth * dpr))
            const h = Math.max(1, Math.round((w * canvas.clientHeight) / (canvas.clientWidth || 1)))
            if (canvas.width !== w || canvas.height !== h) {
                canvas.width = w
                canvas.height = h
            }
            paint({ ...s, time })
        }

        const frame = (now: number) => {
            if (stopped) return
            const s = live.current
            const frozen = s.still || reduced
            if (!frozen) time += Math.min(0.1, (now - last) / 1000) * s.speed
            last = now
            draw()
            // A frozen canvas still repaints, slowly, so colour edits show.
            if (frozen) timer = window.setTimeout(() => { raf = requestAnimationFrame(frame) }, 250)
            else raf = requestAnimationFrame(frame)
        }
        raf = requestAnimationFrame((now) => {
            frame(now)
            setReady(true)
        })

        return () => {
            stopped = true
            cancelAnimationFrame(raf)
            clearTimeout(timer)
            // Browsers cap live WebGL contexts; hand this one back now
            // rather than waiting for garbage collection.
            gl.getExtension('WEBGL_lose_context')?.loseContext()
        }
    }, [preset])

    return (
        <div className={className} style={{ background: motionBase(a) }}>
            {/* Keyed by preset: a context that's been handed back can't be
                reused, so each preset gets a fresh canvas. */}
            <canvas
                key={preset}
                ref={canvasRef}
                className="w-full h-full block"
                style={{ visibility: ready ? 'visible' : 'hidden', imageRendering: texture === 'dither' ? 'pixelated' : undefined }}
            />
        </div>
    )
}
