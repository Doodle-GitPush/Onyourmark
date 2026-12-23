"use client"

import React, { useEffect, useRef } from 'react'
import { BAYER_GLSL } from '@/lib/dither'

const VERT = `attribute vec2 p; varying vec2 v; void main(){ v = p; gl_Position = vec4(p, 0., 1.); }`

/** The mark as eight overlapping spheres, hit-tested exactly — no marching,
 *  so it's cheap enough to draw every frame anywhere. Three flat inks:
 *  black in the shade, orange, white where the light lands. */
const FRAG = `
precision highp float;
varying vec2 v;
uniform mat3 u_rot;
uniform float u_flat;
uniform float u_view;
${BAYER_GLSL}
vec3 centre(int i){ float a = float(i) * .785398163; return u_rot * vec3(cos(a) * .6667, sin(a) * .6667, 0.); }
float hit(vec3 o, vec3 d, vec3 c){
  vec3 m = o - c; float b = dot(m, d); float q = b * b - dot(m, m) + .1111;
  return q < 0. ? 1e3 : -b - sqrt(q);
}
void main(){
  vec3 o = vec3(v * u_view, 3.), d = vec3(0., 0., -1.);
  vec3 L = normalize(vec3(-.55, .75, .7));
  float t = 1e3; vec3 c;
  for (int i = 0; i < 8; i++) { vec3 k = centre(i); float h = hit(o, d, k); if (h < t) { t = h; c = k; } }
  float th = bayer8(gl_FragCoord.xy);
  if (t > 999.) {
    // The page behind catches a shadow, in black pixels only.
    vec3 w = vec3(v * u_view, -.9); float s = 0.;
    for (int i = 0; i < 8; i++) if (hit(w, L, centre(i)) < 900.) s = 1.;
    float a = s * .3 * (1. - u_flat) * smoothstep(1.75, .7, length(v * u_view)) > th ? 1. : 0.;
    gl_FragColor = vec4(0., 0., 0., a);
    return;
  }
  vec3 p = o + d * t, n = normalize(p - c);
  float lit = max(dot(n, L), 0.);
  for (int i = 0; i < 8; i++) { float h = hit(p + n * .01, L, centre(i)); if (h > 0. && h < 900.) lit *= .15; }
  float tone = .16 + lit * .84 + .12 * max(n.y, 0.);
  tone = mix(tone, .62, u_flat);
  float spec = pow(max(dot(reflect(-L, n), vec3(0., 0., 1.)), 0.), 14.) * (1. - u_flat);
  vec3 ink = tone / .62 > th ? vec3(1., .2824, 0.) : vec3(0.);
  if (spec * .95 > th) ink = vec3(1.);
  gl_FragColor = vec4(ink, 1.);
}`

export interface MarkFrame {
    /** Centre, in px from the canvas's positioned parent. */
    x: number
    y: number
    /** Width of the mark itself, in px. */
    size: number
    /** 0 is a lit solid turning in space, 1 the plain flat logo. */
    flat: number
    /** Size of one dither pixel. */
    cell: number
    hidden?: boolean
}

/** Empty space around the mark in the canvas, for the shadow and the tilt. */
const MARGIN = 1.7

/** How the first moments look: coarse, then finer, then done. */
const RESOLVE: [ms: number, cell: number][] = [[140, 40], [260, 28], [380, 20], [500, 14], [620, 10], [760, 7]]

/** OnYourMark's mark as a one-bit solid. `track` is asked where it should
 *  be on every frame, so the caller can fly it around with the scroll. */
export function DitherMark({ track, className }: { track: () => MarkFrame | null; className?: string }) {
    const ref = useRef<HTMLCanvasElement>(null)
    const ask = useRef(track)
    useEffect(() => {
        ask.current = track
    })

    useEffect(() => {
        const canvas = ref.current
        const gl = canvas?.getContext('webgl', { antialias: false, premultipliedAlpha: false })
        if (!canvas || !gl) return
        const program = gl.createProgram()!
        for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
            const shader = gl.createShader(type)!
            gl.shaderSource(shader, src)
            gl.compileShader(shader)
            gl.attachShader(program, shader)
        }
        gl.linkProgram(program)
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return
        gl.useProgram(program)
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
        const loc = gl.getAttribLocation(program, 'p')
        gl.enableVertexAttribArray(loc)
        gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
        const uRot = gl.getUniformLocation(program, 'u_rot')
        const uFlat = gl.getUniformLocation(program, 'u_flat')
        const uView = gl.getUniformLocation(program, 'u_view')

        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        // Where the pointer is, −1…1 across the window; eased toward.
        const aim = { x: 0, y: 0 }
        const lean = { x: 0, y: 0 }
        const onMove = (e: PointerEvent) => {
            if (e.pointerType !== 'mouse') return
            aim.x = (e.clientX / innerWidth) * 2 - 1
            aim.y = (e.clientY / innerHeight) * 2 - 1
        }
        window.addEventListener('pointermove', onMove, { passive: true })

        const born = performance.now()
        let raf = 0
        const frame = (now: number) => {
            raf = requestAnimationFrame(frame)
            const f = ask.current()
            canvas.style.visibility = !f || f.hidden ? 'hidden' : 'visible'
            if (!f || f.hidden) return

            const age = now - born
            const cell = reduced ? f.cell : Math.max(f.cell, RESOLVE.find(([ms]) => age < ms)?.[1] ?? 0)
            // A whole number of cells, at whole-pixel positions, so the
            // pattern never shimmers.
            const res = Math.max(8, Math.round((f.size * MARGIN) / cell))
            if (canvas.width !== res) canvas.width = canvas.height = res
            const px = res * cell
            canvas.style.width = canvas.style.height = `${px}px`
            canvas.style.transform = `translate(${Math.round(f.x - px / 2)}px, ${Math.round(f.y - px / 2)}px)`

            lean.x += (aim.x - lean.x) * 0.07
            lean.y += (aim.y - lean.y) * 0.07
            const s = reduced ? 0 : age / 1000
            const free = 1 - f.flat
            const ry = (0.55 + Math.sin(s * 0.45) * 0.3 + lean.x * 0.7) * free
            const rx = (-0.5 + Math.cos(s * 0.37) * 0.16 + lean.y * 0.5) * free
            // Rolling an eighth of a turn brings the ring back onto itself.
            const rz = ((s * 0.22) % (Math.PI / 4)) * free
            const [cx, sx, cy, sy, cz, sz] = [Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry), Math.cos(rz), Math.sin(rz)]
            gl.viewport(0, 0, res, res)
            gl.uniformMatrix3fv(uRot, false, [
                cy * cz, sx * sy * cz + cx * sz, -cx * sy * cz + sx * sz,
                -cy * sz, -sx * sy * sz + cx * cz, cx * sy * sz + sx * cz,
                sy, -sx * cy, cx * cy,
            ])
            gl.uniform1f(uFlat, f.flat)
            gl.uniform1f(uView, px / f.size)
            gl.clear(gl.COLOR_BUFFER_BIT)
            gl.drawArrays(gl.TRIANGLES, 0, 3)
        }
        raf = requestAnimationFrame(frame)
        return () => {
            cancelAnimationFrame(raf)
            window.removeEventListener('pointermove', onMove)
        }
    }, [])

    return <canvas ref={ref} aria-hidden className={`pointer-events-none absolute left-0 top-0 [image-rendering:pixelated] ${className ?? ''}`} style={{ visibility: 'hidden' }} />
}
