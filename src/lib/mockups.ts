import { Brand, accentOf, primaryOf } from './brand'
import { INK, PAPER, contrastOn, mix } from './color'
import { whenFontReady } from './fonts'
import { logoUrl, svgAspect } from './svg'

/**
 * Photographs of blank things, painted with the brand. Every object in them
 * is white, so its pixels *are* its shading: lay down flat colour and
 * artwork, multiply the photo back over it, and the folds, grain and
 * shadows fall across the print as they would in life.
 */

export type Scene = 'card' | 'letterhead' | 'mug' | 'tee' | 'laptop' | 'phone' | 'wall'

interface Look {
    svg: string
    aspect: number
    name: string
    primary: string
    accent: string
    font: string
}
type Point = [number, number]
type Ctx2D = CanvasRenderingContext2D

interface SceneSpec {
    size: Point
    /** Which part of the photo is the object: a cut-out image or an outline. */
    mask?: string | Point[]
    /** The object's own colour. White if left out. */
    tint?: (l: Look) => string
    /** The flat artwork, drawn on a sheet of this size… */
    sheet: Point
    draw: (ctx: Ctx2D, l: Look, logo: LogoSource) => void
    /** …and where on the photo a point of it lands, given 0–1 across it. */
    place: (u: number, v: number) => Point
}

/** The logo as an image in one colour, or its own colours. */
type LogoSource = (mono?: string) => HTMLImageElement

const box = (x0: number, y0: number, x1: number, y1: number) => (u: number, v: number): Point => [x0 + (x1 - x0) * u, y0 + (y1 - y0) * v]

/** Perspective: the unit square mapped onto four corners, clockwise from
 *  the top left. */
function quad([x0, y0]: Point, [x1, y1]: Point, [x2, y2]: Point, [x3, y3]: Point) {
    const [dx1, dx2, sx] = [x1 - x2, x3 - x2, x0 - x1 + x2 - x3]
    const [dy1, dy2, sy] = [y1 - y2, y3 - y2, y0 - y1 + y2 - y3]
    const den = dx1 * dy2 - dx2 * dy1
    const g = (sx * dy2 - dx2 * sy) / den
    const h = (dx1 * sy - sx * dy1) / den
    return (u: number, v: number): Point => {
        const w = g * u + h * v + 1
        return [((x1 - x0 + g * x1) * u + (x3 - x0 + h * x3) * v + x0) / w, ((y1 - y0 + g * y1) * u + (y3 - y0 + h * y3) * v + y0) / w]
    }
}

/** The logo as big as fits a box, centred on a point. */
function put(ctx: Ctx2D, img: HTMLImageElement, aspect: number, cx: number, cy: number, maxW: number, maxH: number) {
    const w = Math.min(maxW, maxH * aspect)
    ctx.drawImage(img, cx - w / 2, cy - w / aspect / 2, w, w / aspect)
}

const bar = (ctx: Ctx2D, x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
}

const SCENES: Record<Scene, SceneSpec> = {
    card: {
        size: [640, 640],
        mask: [[182, 241], [456, 241], [457, 399], [181, 399]],
        tint: (l) => l.primary,
        sheet: [1100, 632],
        draw: (ctx, l, logo) => put(ctx, logo(contrastOn(l.primary)), l.aspect, 550, 316, 560, 270),
        place: box(182, 241, 456, 399),
    },
    letterhead: {
        size: [640, 640],
        mask: [[151.5, 86], [487, 86], [487, 558], [151.5, 558]],
        sheet: [1000, 1406],
        draw: (ctx, l, logo) => {
            const h = Math.min(110, 420 / l.aspect)
            ctx.drawImage(logo(), 100, 100, h * l.aspect, h)
            const lines = [560, 0, 780, 740, 790, 690, 0, 770, 800, 730, 520, 0, 260]
            lines.forEach((w, i) => { if (w) bar(ctx, 100, 420 + i * 46, w, 9, '#C9C9CE') })
            ctx.fillStyle = INK
            ctx.font = `600 26px ${l.font}`
            ctx.fillText(l.name, 100, 1300)
            bar(ctx, 0, 1378, 1000, 28, l.primary)
        },
        place: box(151.5, 86, 487, 558),
    },
    mug: {
        size: [640, 640],
        sheet: [900, 760],
        draw: (ctx, l, logo) => put(ctx, logo(), l.aspect, 450, 380, 470, 400),
        // Round the front of the cylinder, dipping with the rim.
        place: (u, v) => {
            const a = (u - 0.5) * 2.4
            return [312 + 124 * Math.sin(a), 200 + 262 * v + 11 * Math.cos(a)]
        },
    },
    tee: {
        size: [640, 640],
        mask: '/mockups/scenes/tee-mask.webp',
        tint: (l) => l.accent,
        sheet: [800, 640],
        draw: (ctx, l, logo) => put(ctx, logo(contrastOn(l.accent)), l.aspect, 400, 320, 760, 600),
        place: box(236, 188, 404, 322.4),
    },
    laptop: {
        size: [640, 640],
        mask: '/mockups/scenes/laptop-mask.webp',
        sheet: [1440, 900],
        draw: (ctx, l, logo) => {
            const on = contrastOn(l.primary)
            bar(ctx, 0, 0, 1440, 900, PAPER)
            bar(ctx, 0, 116, 1440, 784, l.primary)
            const h = Math.min(56, 300 / l.aspect)
            ctx.drawImage(logo(), 60, 58 - h / 2, h * l.aspect, h)
            ;[880, 1010, 1140].forEach((x) => bar(ctx, x, 53, 84, 10, '#BDBDC2'))
            ctx.fillStyle = INK
            ctx.beginPath()
            ctx.roundRect(1264, 34, 116, 48, 24)
            ctx.fill()
            // A crop of the mark fills the page's right side.
            ctx.save()
            ctx.beginPath()
            ctx.rect(0, 116, 1440, 784)
            ctx.clip()
            put(ctx, logo(mix(l.primary, on, 0.2)), l.aspect, 1120, 560, 1300, 1000)
            ctx.restore()
            ctx.fillStyle = on
            let size = 128
            do { ctx.font = `600 ${size}px ${l.font}`; size -= 6 } while (ctx.measureText(l.name).width > 900 && size > 40)
            ctx.fillText(l.name, 60, 560)
            bar(ctx, 64, 620, 470, 14, mix(l.primary, on, 0.7))
            bar(ctx, 64, 656, 390, 14, mix(l.primary, on, 0.7))
            ctx.fillStyle = on
            ctx.beginPath()
            ctx.roundRect(60, 726, 220, 72, 36)
            ctx.fill()
        },
        place: quad([259, 160], [564, 172], [534, 409], [232, 366]),
    },
    phone: {
        size: [640, 640],
        mask: '/mockups/scenes/phone-mask.webp',
        sheet: [1560, 720],
        draw: (ctx, l, logo) => {
            bar(ctx, 0, 0, 1560, 720, l.primary)
            put(ctx, logo(contrastOn(l.primary)), l.aspect, 800, 360, 700, 330)
        },
        place: quad([134, 245], [506, 245], [523, 388], [117, 388]),
    },
    wall: {
        size: [1536, 864],
        mask: [[349, 44], [1536, 44], [1536, 828], [221, 828], [221, 133], [349, 133]],
        tint: (l) => l.primary,
        sheet: [1000, 640],
        draw: (ctx, l, logo) => put(ctx, logo(contrastOn(l.primary)), l.aspect, 500, 320, 960, 620),
        place: box(700, 210, 1360, 632.4),
    },
}

export const SCENE_ASPECT = (scene: Scene) => SCENES[scene].size[0] / SCENES[scene].size[1]

const images = new Map<string, Promise<HTMLImageElement>>()
function load(src: string) {
    let hit = images.get(src)
    if (!hit) {
        const img = new Image()
        img.src = src
        hit = img.decode().then(() => img)
        // Photos are kept; logos come and go with every colour edit.
        if (images.size > 60) for (const key of images.keys()) if (key.startsWith('data:')) images.delete(key)
        images.set(src, hit)
        hit.catch(() => images.delete(src))
    }
    return hit
}

/** Draws a triangle of `sheet` onto a triangle of the photo. */
function triangle(ctx: Ctx2D, sheet: HTMLCanvasElement, s: Point[], d: Point[]) {
    const [[u0, v0], [u1, v1], [u2, v2]] = s
    const den = (u1 - u0) * (v2 - v0) - (u2 - u0) * (v1 - v0)
    const solve = (k: 0 | 1) => {
        const a = ((d[1][k] - d[0][k]) * (v2 - v0) - (d[2][k] - d[0][k]) * (v1 - v0)) / den
        const b = ((d[2][k] - d[0][k]) * (u1 - u0) - (d[1][k] - d[0][k]) * (u2 - u0)) / den
        return [a, b, d[0][k] - a * u0 - b * v0]
    }
    const [a, c, e] = solve(0)
    const [b, dd, f] = solve(1)
    // Grown by a hair, so neighbours overlap instead of leaving a seam.
    const [mx, my] = [(d[0][0] + d[1][0] + d[2][0]) / 3, (d[0][1] + d[1][1] + d[2][1]) / 3]
    ctx.save()
    ctx.beginPath()
    for (const [x, y] of d) {
        const len = Math.hypot(x - mx, y - my) || 1
        ctx.lineTo(x + (x - mx) / len, y + (y - my) / len)
    }
    ctx.clip()
    ctx.transform(a, b, c, dd, e, f)
    ctx.drawImage(sheet, 0, 0)
    ctx.restore()
}

const layer = (w: number, h: number) => {
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')!
    // Artwork is drawn large and shrunk onto small objects.
    ctx.imageSmoothingQuality = 'high'
    return [canvas, ctx] as const
}

const GRID = 14

async function paint(scene: Scene, l: Look, brand: Brand): Promise<HTMLCanvasElement> {
    const spec = SCENES[scene]
    // Photos of small things are drawn half again as large as they were
    // shot, so the artwork on them stays sharp.
    const scale = scene === 'wall' ? 1.25 : 1.5
    const [w, h] = spec.size.map((v) => Math.round(v * scale))
    const wanted = [undefined, PAPER, INK, mix(l.primary, contrastOn(l.primary), 0.2)]
    if (brand.type) await whenFontReady(brand.type.heading)
    const [photo, mask, logos] = await Promise.all([
        load(`/mockups/scenes/${scene}.webp`),
        typeof spec.mask === 'string' ? load(spec.mask) : null,
        Promise.all(wanted.map((mono) => load(logoUrl(l.svg, mono)))),
    ])
    const logo: LogoSource = (mono) => logos[Math.max(0, wanted.indexOf(mono))]

    const [sheet, sctx] = layer(...spec.sheet)
    spec.draw(sctx, l, logo)

    // The object: its colour, its artwork…
    const [object, ctx] = layer(w, h)
    ctx.scale(scale, scale)
    if (spec.mask) {
        ctx.fillStyle = spec.tint?.(l) ?? PAPER
        ctx.fillRect(0, 0, ...spec.size)
    }
    const [sw, sh] = spec.sheet
    for (let i = 0; i < GRID; i++) {
        for (let j = 0; j < GRID; j++) {
            const [u0, u1, v0, v1] = [i / GRID, (i + 1) / GRID, j / GRID, (j + 1) / GRID]
            const s: Point[] = [[u0 * sw, v0 * sh], [u1 * sw, v0 * sh], [u1 * sw, v1 * sh], [u0 * sw, v1 * sh]]
            const d = [spec.place(u0, v0), spec.place(u1, v0), spec.place(u1, v1), spec.place(u0, v1)]
            triangle(ctx, sheet, [s[0], s[1], s[2]], [d[0], d[1], d[2]])
            triangle(ctx, sheet, [s[0], s[2], s[3]], [d[0], d[2], d[3]])
        }
    }

    // …then its light. Where only artwork was drawn, it is its own mask.
    let cut: CanvasImageSource | null = mask
    if (!spec.mask) {
        const [copy, cctx] = layer(w, h)
        cctx.drawImage(object, 0, 0)
        cut = copy
    }
    ctx.globalCompositeOperation = 'multiply'
    ctx.drawImage(photo, 0, 0, ...spec.size)
    ctx.globalCompositeOperation = 'destination-in'
    if (Array.isArray(spec.mask)) {
        ctx.beginPath()
        spec.mask.forEach(([x, y]) => ctx.lineTo(x, y))
        ctx.fill()
    } else if (cut) {
        ctx.drawImage(cut, 0, 0, ...spec.size)
    }

    const [out, octx] = layer(w, h)
    octx.drawImage(photo, 0, 0, w, h)
    octx.drawImage(object, 0, 0)
    return out
}

const done = new Map<string, HTMLCanvasElement>()
const pending = new Map<string, Promise<void>>()
/** Tried and couldn't — not worth asking for again on every render. */
const failed = new Set<string>()
const listeners = new Set<() => void>()

export const onMockup = (listener: () => void) => {
    listeners.add(listener)
    return () => { listeners.delete(listener) }
}

/** What a scene's picture depends on, and nothing more. */
export function mockupKey(scene: Scene, brand: Brand) {
    return [scene, primaryOf(brand), accentOf(brand), brand.name, brand.type?.heading.family, brand.type?.heading.weight, brand.logo.svg].join('|')
}

/** The finished picture for a key, if there is one yet. */
export const mockupFor = (key: string) => done.get(key) ?? null

/** Starts a picture unless it's finished, under way or hopeless. */
export function requestMockup(scene: Scene, brand: Brand) {
    const key = mockupKey(scene, brand)
    if (done.has(key) || pending.has(key) || failed.has(key)) return
    const look: Look = {
        svg: brand.logo.svg,
        aspect: svgAspect(brand.logo.svg),
        name: brand.name,
        primary: primaryOf(brand),
        accent: accentOf(brand),
        font: `"${brand.type?.heading.family ?? 'Host Grotesk'}", system-ui, sans-serif`,
    }
    pending.set(key, paint(scene, look, brand).then(
        (canvas) => {
            // Dragging through a colour picker leaves a trail of these.
            if (done.size > 40) for (const old of [...done.keys()].slice(0, 20)) done.delete(old)
            done.set(key, canvas)
        },
        (err) => {
            failed.add(key)
            console.error(`Mockup "${scene}" failed`, err)
        },
    ).finally(() => {
        pending.delete(key)
        listeners.forEach((l) => l())
    }))
}

/** Resolves once nothing is being painted — an export waits for this. */
export async function mockupsSettled() {
    while (pending.size) await Promise.all(pending.values())
}
