/**
 * Ordered dithering — the house texture. Every tone in the interface that
 * isn't solid black or white is one of these patterns: a Bayer matrix
 * switched on cell by cell. Level 0 is empty, `LEVELS` is solid.
 */

const BAYER_4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]

export const LEVELS = 16

const cache = new Map<string, string>()

/** A 4×4 tile as a CSS `url(…)`. An SVG rather than a canvas, so it can be
 *  server-rendered and stays sharp at any pixel ratio. */
export function ditherTile(level: number, color = '#000') {
    const n = Math.max(0, Math.min(LEVELS, Math.round(level)))
    const key = `${n}${color}`
    let url = cache.get(key)
    if (!url) {
        const d = BAYER_4.map((t, i) => (t < n ? `M${i % 4} ${i >> 2}h1v1h-1z` : '')).join('')
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4" shape-rendering="crispEdges"><path fill="${color}" d="${d}"/></svg>`
        url = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
        cache.set(key, url)
    }
    return url
}

/** A dithered fill for `style`. `cell` is the size of one pixel, in px. */
export const ditherFill = (level: number, color = '#000', cell = 2) => ({
    backgroundImage: ditherTile(level, color),
    backgroundSize: `${cell * 4}px ${cell * 4}px`,
})

/** The same pattern as a mask — how things dissolve in and out. */
export function ditherMask(level: number, cell = 4): { maskImage: string; WebkitMaskImage: string; maskSize: string; WebkitMaskSize: string } {
    const n = Math.round(level)
    const image = n >= LEVELS ? 'none' : ditherTile(n)
    const size = `${cell * 4}px ${cell * 4}px`
    return { maskImage: image, WebkitMaskImage: image, maskSize: size, WebkitMaskSize: size }
}

/** 8×8 Bayer threshold in GLSL, 0–1, for a whole-pixel coordinate. */
export const BAYER_GLSL = `
float bayer2(vec2 p){ p = floor(p); return fract(p.x * .5 + p.y * p.y * .75); }
float bayer4(vec2 p){ return bayer2(p * .5) * .25 + bayer2(p); }
float bayer8(vec2 p){ return bayer4(p * .5) * .25 + bayer2(p); }
`

/** The same 8×8 matrix for 2D canvases, row by row, 0–1. */
export const BAYER_8 = Array.from({ length: 64 }, (_, i) => {
    let v = 0
    for (let bit = 0; bit < 3; bit++) {
        const x = ((i % 8) >> bit) & 1
        const y = ((i >> 3) >> bit) & 1
        v += (((x ^ y) << 1) | y) << (2 * (2 - bit))
    }
    return (v + 0.5) / 64
})
