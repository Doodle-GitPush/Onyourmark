/**
 * Reads the drawing out of a logo: outlines, anchor points and curve
 * handles, all in the SVG's own viewBox units. It's what the construction
 * page shows, so it has to be the real geometry, not an impression of it.
 * Browser-only — transforms are resolved by the browser.
 */

export type Point = [number, number]
export interface LogoGeometry {
    outlines: string[]
    anchors: Point[]
    /** Anchor to control point. */
    handles: [Point, Point][]
    /** Full circles found in the artwork. */
    circles: { x: number; y: number; r: number }[]
    /** What the artwork covers, tighter than the viewBox. */
    box: { x: number; y: number; w: number; h: number }
    curves: number
}

type Segment = { c1?: Point; c2?: Point; to: Point }
interface SubPath { from: Point; segments: Segment[]; closed: boolean }

const ARGS: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 }

/** An SVG arc as cubic segments (at most a quarter turn each). */
function arc(from: Point, rx: number, ry: number, turn: number, large: boolean, sweep: boolean, to: Point): Segment[] {
    if (!rx || !ry || (from[0] === to[0] && from[1] === to[1])) return [{ to }]
    const phi = (turn * Math.PI) / 180
    const [cos, sin] = [Math.cos(phi), Math.sin(phi)]
    const dx = (from[0] - to[0]) / 2
    const dy = (from[1] - to[1]) / 2
    const x = cos * dx + sin * dy
    const y = -sin * dx + cos * dy
    rx = Math.abs(rx)
    ry = Math.abs(ry)
    // Radii too small to reach are scaled up, as the spec asks.
    const grow = Math.sqrt((x * x) / (rx * rx) + (y * y) / (ry * ry))
    if (grow > 1) { rx *= grow; ry *= grow }
    const k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, (rx * rx * ry * ry - rx * rx * y * y - ry * ry * x * x) / (rx * rx * y * y + ry * ry * x * x)))
    const [ux, uy] = [(k * rx * y) / ry, (-k * ry * x) / rx]
    const cx = cos * ux - sin * uy + (from[0] + to[0]) / 2
    const cy = sin * ux + cos * uy + (from[1] + to[1]) / 2
    const start = Math.atan2((y - uy) / ry, (x - ux) / rx)
    let delta = Math.atan2((-y - uy) / ry, (-x - ux) / rx) - start
    if (sweep && delta < 0) delta += 2 * Math.PI
    if (!sweep && delta > 0) delta -= 2 * Math.PI

    const n = Math.max(1, Math.ceil(Math.abs(delta) / (Math.PI / 2) - 1e-6))
    const step = delta / n
    const t = (4 / 3) * Math.tan(step / 4)
    const at = (a: number, b: number): Point => [cx + cos * rx * a - sin * ry * b, cy + sin * rx * a + cos * ry * b]
    return Array.from({ length: n }, (_, i) => {
        const a = start + i * step
        const b = a + step
        return {
            c1: at(Math.cos(a) - t * Math.sin(a), Math.sin(a) + t * Math.cos(a)),
            c2: at(Math.cos(b) + t * Math.sin(b), Math.sin(b) - t * Math.cos(b)),
            to: i === n - 1 ? to : at(Math.cos(b), Math.sin(b)),
        }
    })
}

/** Path data as absolute cubic and straight segments. */
export function parsePath(d: string): SubPath[] {
    const paths: SubPath[] = []
    let pen: Point = [0, 0]
    let current: SubPath | null = null
    // The previous curve's last handle, which S and T mirror.
    let last: { cmd: string; handle: Point } | null = null

    for (const [, letter, rest] of d.matchAll(/([a-z])([^a-z]*(?:e[-+]?\d[^a-z]*)*)/gi)) {
        const cmd = letter.toUpperCase()
        const size = ARGS[cmd]
        if (size === undefined) continue
        const relative = letter !== cmd
        // Arc flags may be written with nothing between them: "0 01.5".
        const numbers = cmd === 'A'
            ? [...rest.matchAll(/([-+]?[\d.]+(?:e[-+]?\d+)?)[\s,]*([-+]?[\d.]+(?:e[-+]?\d+)?)[\s,]*([-+]?[\d.]+(?:e[-+]?\d+)?)[\s,]*([01])[\s,]*([01])[\s,]*([-+]?\d*\.?\d+(?:e[-+]?\d+)?)[\s,]*([-+]?\d*\.?\d+(?:e[-+]?\d+)?)/gi)].flatMap((m) => m.slice(1).map(Number))
            : (rest.match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) ?? []).map(Number)

        if (cmd === 'Z') {
            if (current) { current.closed = true; pen = current.from }
            last = null
            continue
        }
        for (let i = 0; i + size <= numbers.length; i += size) {
            const a = numbers.slice(i, i + size)
            const [ox, oy] = relative ? pen : [0, 0]
            const pt = (k: number): Point => [a[k] + ox, a[k + 1] + oy]
            // Numbers after the first pair of a moveto are linetos.
            if (cmd === 'M' && i === 0) {
                pen = pt(0)
                current = { from: pen, segments: [], closed: false }
                paths.push(current)
                last = null
                continue
            }
            if (!current || current.closed) {
                current = { from: pen, segments: [], closed: false }
                paths.push(current)
            }
            const mirror: Point = last ? [2 * pen[0] - last.handle[0], 2 * pen[1] - last.handle[1]] : pen
            const quad = (q: Point, to: Point): Segment => ({
                c1: [pen[0] + (2 / 3) * (q[0] - pen[0]), pen[1] + (2 / 3) * (q[1] - pen[1])],
                c2: [to[0] + (2 / 3) * (q[0] - to[0]), to[1] + (2 / 3) * (q[1] - to[1])],
                to,
            })
            let next: Segment[]
            let handle: Point | null = null
            if (cmd === 'C') { next = [{ c1: pt(0), c2: pt(2), to: pt(4) }]; handle = pt(2) }
            else if (cmd === 'S') { next = [{ c1: last && 'CS'.includes(last.cmd) ? mirror : pen, c2: pt(0), to: pt(2) }]; handle = pt(0) }
            else if (cmd === 'Q') { next = [quad(pt(0), pt(2))]; handle = pt(0) }
            else if (cmd === 'T') { const q: Point = last && 'QT'.includes(last.cmd) ? mirror : pen; next = [quad(q, pt(0))]; handle = q }
            else if (cmd === 'A') next = arc(pen, a[0], a[1], a[2], !!a[3], !!a[4], pt(5))
            else if (cmd === 'H') next = [{ to: [a[0] + ox, pen[1]] }]
            else if (cmd === 'V') next = [{ to: [pen[0], a[0] + oy] }]
            else next = [{ to: pt(0) }]
            current.segments.push(...next)
            pen = next[next.length - 1].to
            last = handle && { cmd, handle }
        }
    }
    return paths
}

const num = (el: Element, name: string) => parseFloat(el.getAttribute(name) ?? '') || 0

/** Any basic shape as path data. */
function pathData(el: Element): string {
    switch (el.nodeName.toLowerCase()) {
        case 'path': return el.getAttribute('d') ?? ''
        case 'line': return `M${num(el, 'x1')} ${num(el, 'y1')}L${num(el, 'x2')} ${num(el, 'y2')}`
        case 'polyline': return `M${el.getAttribute('points') ?? ''}`
        case 'polygon': return `M${el.getAttribute('points') ?? ''}Z`
        case 'circle':
        case 'ellipse': {
            const [cx, cy] = [num(el, 'cx'), num(el, 'cy')]
            const rx = num(el, 'r') || num(el, 'rx')
            const ry = num(el, 'r') || num(el, 'ry')
            return rx && ry ? `M${cx + rx} ${cy}A${rx} ${ry} 0 0 1 ${cx - rx} ${cy}A${rx} ${ry} 0 0 1 ${cx + rx} ${cy}Z` : ''
        }
        case 'rect': {
            const [x, y, w, h] = ['x', 'y', 'width', 'height'].map((n) => num(el, n))
            const rx = Math.min(num(el, 'rx') || num(el, 'ry'), w / 2)
            const ry = Math.min(num(el, 'ry') || num(el, 'rx'), h / 2)
            return rx && ry
                ? `M${x + rx} ${y}H${x + w - rx}A${rx} ${ry} 0 0 1 ${x + w} ${y + ry}V${y + h - ry}A${rx} ${ry} 0 0 1 ${x + w - rx} ${y + h}H${x + rx}A${rx} ${ry} 0 0 1 ${x} ${y + h - ry}V${y + ry}A${rx} ${ry} 0 0 1 ${x + rx} ${y}Z`
                : `M${x} ${y}H${x + w}V${y + h}H${x}Z`
        }
        default: return ''
    }
}

/** Past this the drawing is a texture of dots, and slow to boot. */
const MAX_ANCHORS = 900

const cache = new Map<string, LogoGeometry | null>()

/** The geometry of a prepared logo. Null when there's none to read — a
 *  logo that's live text or an embedded picture. */
export function logoGeometry(svg: string): LogoGeometry | null {
    const hit = cache.get(svg)
    if (hit !== undefined) return hit
    const host = document.createElement('div')
    host.style.cssText = 'position:absolute;left:-99999px;top:0;visibility:hidden;pointer-events:none'
    document.body.appendChild(host)
    let result: LogoGeometry | null = null
    try {
        const doc = new DOMParser().parseFromString(svg, 'image/svg+xml')
        const root = document.importNode(doc.documentElement, true) as unknown as SVGSVGElement
        host.attachShadow({ mode: 'open' }).appendChild(root)
        const toView = root.getScreenCTM()?.inverse()
        const g: LogoGeometry = { outlines: [], anchors: [], handles: [], circles: [], box: { x: 0, y: 0, w: 0, h: 0 }, curves: 0 }
        const seen = new Set<string>()
        let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]

        for (const el of root.querySelectorAll<SVGGraphicsElement>('[data-f], [data-s]')) {
            if (el.closest('defs, clipPath, mask, symbol')) continue
            const ctm = el.getScreenCTM()
            const d = pathData(el)
            if (!d || !ctm || !toView) continue
            const m = toView.multiply(ctm)
            const map = ([x, y]: Point): Point => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]
            const text = ([x, y]: Point) => `${+x.toFixed(3)} ${+y.toFixed(3)}`

            let out = ''
            for (const sub of parsePath(d)) {
                const anchor = (p: Point) => {
                    const key = text(p)
                    x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0])
                    y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1])
                    if (seen.has(key) || g.anchors.length >= MAX_ANCHORS) return
                    seen.add(key)
                    g.anchors.push(p)
                }
                let pen = map(sub.from)
                anchor(pen)
                out += `M${text(pen)}`
                for (const s of sub.segments) {
                    const to = map(s.to)
                    if (s.c1 && s.c2) {
                        const [c1, c2] = [map(s.c1), map(s.c2)]
                        out += `C${text(c1)} ${text(c2)} ${text(to)}`
                        g.curves += 1
                        if (g.handles.length < MAX_ANCHORS * 2) g.handles.push([pen, c1], [to, c2])
                    } else {
                        out += `L${text(to)}`
                    }
                    anchor(to)
                    pen = to
                }
                if (sub.closed) out += 'Z'
            }
            g.outlines.push(out)
            if (el.nodeName.toLowerCase() === 'circle') {
                const [x, y] = map([num(el, 'cx'), num(el, 'cy')])
                g.circles.push({ x, y, r: num(el, 'r') * Math.hypot(m.a, m.b) })
            }
        }
        if (g.anchors.length > 1) {
            // Curves bulge past their anchors; the browser knows how far.
            const probe = document.createElementNS('http://www.w3.org/2000/svg', 'path')
            probe.setAttribute('d', g.outlines.join(''))
            root.appendChild(probe)
            const b = probe.getBBox()
            g.box = b.width && b.height ? { x: b.x, y: b.y, w: b.width, h: b.height } : { x: x0, y: y0, w: x1 - x0 || 1, h: y1 - y0 || 1 }
            result = g
        }
    } catch {
        // Something the browser won't measure — the page falls back.
    } finally {
        host.remove()
    }
    if (cache.size > 12) cache.clear()
    cache.set(svg, result)
    return result
}
