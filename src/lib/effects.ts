import { hexToRgb } from './color'
import { BAYER_GLSL } from './dither'
import { track } from './pending'
import { logoUrl, svgAspect } from './svg'

/**
 * Live treatments of a logo. Each is a fragment shader that's given the
 * artwork, how far every pixel is from its edge, and two flat inks — so an
 * effect follows the real shape of whatever was uploaded, and stays in the
 * brand's colours. Nothing here blends or blurs.
 */

export const EFFECTS = [
    'halftone', 'engrave', 'dither', 'echo', 'ascii', 'glitch',
    'liquid', 'mosaic', 'slices', 'ribs', 'trail', 'twist',
] as const
export type EffectId = (typeof EFFECTS)[number]

export interface Effect {
    id: EffectId
    /** 0–1: how far it departs from the plain logo. */
    amount: number
    /** 0–1: fine to coarse. */
    scale: number
    /** Multiplies time; 0 holds it still. */
    speed: number
}

/** What each is called, and the settings it looks best at. */
export const EFFECT_INFO: Record<EffectId, { label: string; amount: number; scale: number; speed: number }> = {
    halftone: { label: 'Halftone', amount: 0.7, scale: 0.4, speed: 1 },
    engrave: { label: 'Engraving', amount: 0.5, scale: 0.5, speed: 1 },
    dither: { label: 'Dither', amount: 0.7, scale: 0.3, speed: 1 },
    echo: { label: 'Echo', amount: 0.7, scale: 0.4, speed: 1 },
    ascii: { label: 'ASCII', amount: 0.7, scale: 0.4, speed: 1 },
    glitch: { label: 'Glitch', amount: 0.5, scale: 0.4, speed: 1 },
    liquid: { label: 'Liquid', amount: 0.5, scale: 0.5, speed: 1 },
    mosaic: { label: 'Mosaic', amount: 0.5, scale: 0.4, speed: 1 },
    slices: { label: 'Slices', amount: 0.5, scale: 0.4, speed: 1 },
    ribs: { label: 'Fluted', amount: 0.35, scale: 0.35, speed: 1 },
    trail: { label: 'Trail', amount: 0.5, scale: 0.4, speed: 1 },
    twist: { label: 'Twist', amount: 0.5, scale: 0.5, speed: 1 },
}

export const newEffect = (id: EffectId): Effect => {
    const { amount, scale, speed } = EFFECT_INFO[id]
    return { id, amount, scale, speed }
}

// ── Shaders ───────────────────────────────────────────────

const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`

/** Darkest to lightest is by how much of its cell each one covers. */
const GLYPHS = '·-+x*o#@'

const HEAD = `#version 300 es
precision highp float;
uniform sampler2D u_art;   // the logo, premultiplied so its edges average cleanly
uniform sampler2D u_edge;  // distance to its edge, negative inside
uniform sampler2D u_glyphs;
uniform vec2 u_res;
uniform vec4 u_box;        // centre and size, px from the top left
uniform vec3 u_ink;
uniform vec3 u_second;
uniform float u_own;       // 1: the artwork's own colours
uniform float u_time;
uniform float u_amount;
uniform float u_scale;
out vec4 o;
${BAYER_GLSL}
#define PI 3.14159265
float U;                   // the logo's size: every measure is a share of it
float hash(float n){ return fract(sin(n * 127.1) * 43758.5453); }
float hash2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec2 toUv(vec2 p){ return (p - u_box.xy) / u_box.zw + .5; }
// Set by hand: most effects jump between neighbouring pixels, which the
// automatic choice reads as distance and answers with blur.
float lod(){ return max(0., log2(float(textureSize(u_art, 0).x) / u_box.z)); }
float cover(vec2 p){
  vec2 uv = toUv(p);
  if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) return 0.;
  return textureLod(u_art, uv, lod()).a;
}
vec3 paint(vec2 p){
  vec4 c = textureLod(u_art, clamp(toUv(p), .002, .998), lod());
  return u_own > .5 && c.a > .01 ? c.rgb / c.a : u_ink;
}
// The edge map reaches a whole logo beyond it on every side; further out,
// the rest of the way is added on.
float edge(vec2 p){
  vec2 pad = vec2(max(u_box.z, u_box.w));
  vec2 half_ = u_box.zw * .5 + pad;
  vec2 q = p - u_box.xy;
  vec2 c = clamp(q, -half_ * .995, half_ * .995);
  return texture(u_edge, c / (half_ * 2.) + .5).r * U + length(q - c);
}
float aa(float d){ return clamp(.5 - d, 0., 1.); }   // d in px, negative inside
void put(vec3 c, float a){ o = vec4(mix(o.rgb, c, a), a + o.a * (1. - a)); }
mat2 rot(float a){ float s = sin(a), c = cos(a); return mat2(c, -s, s, c); }
// Treats the logo as a pillow under a moving lamp: 0 in shade, 1 lit.
float light(vec2 p){
  float e = U * .03;
  vec2 g = vec2(edge(p + vec2(e, 0.)) - edge(p - vec2(e, 0.)), edge(p + vec2(0., e)) - edge(p - vec2(0., e))) / (2. * e);
  float depth = clamp(-edge(p) / (U * .16), 0., 1.);
  vec3 n = normalize(vec3(g * (1. - depth) * 1.6, 1.));
  float a = u_time * .7;
  vec3 l = normalize(vec3(cos(a) * .8, sin(a) * .5 - .5, .75));
  float sweep = .5 + .5 * sin(dot(p - u_box.xy, vec2(.8, .6)) / U * 4. - u_time * 1.4);
  return clamp(dot(n, l) * .75 + sweep * .4, 0., 1.);
}
float cell(float lo, float hi){ return max(3., U * mix(lo, hi, u_scale)); }
vec2 P(){ return vec2(gl_FragCoord.x, u_res.y - gl_FragCoord.y); }
`

const BODY: Record<EffectId, string> = {
    halftone: `
  float s = cell(.012, .075);
  mat2 r = rot(.5236);
  vec2 g = r * (p - u_box.xy) / s;
  // Neighbours can be big enough to reach into this cell.
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 id = floor(g) + vec2(i, j) + .5;
    vec2 at = transpose(r) * id * s + u_box.xy;
    if (cover(at) < .3) continue;
    float tone = mix(1., .12 + .8 * light(at), u_amount);
    put(paint(at), aa(length((g - id) * s) - s * .72 * sqrt(tone)));
  }`,
    engrave: `
  // Lines across the whole page that swell where they cross the logo.
  float s = cell(.018, .08);
  float y = p.y + sin(p.x / U * 5. + u_time) * s * u_amount * 1.6;
  float row = floor(y / s) + .5;
  float in_ = smoothstep(s * .35, -s * .35, edge(p));
  float fat = mix(.05, .36, in_ * mix(1., .45 + .55 * light(p), u_amount));
  put(mix(u_second, paint(p), step(.12, in_)), aa(abs(y - row * s) - max(.5, s * fat)));`,
    dither: `
  float s = max(2., floor(cell(.006, .04)));
  vec2 id = floor(p / s);
  vec2 at = (id + .5) * s;
  if (cover(at) > .5) {
    float v = mix(1., light(at) * 1.15, u_amount);
    o = vec4(v > bayer8(id) ? paint(at) : u_second, 1.);
  }`,
    echo: `
  // Ripples leave the outline and thin out as they go.
  float s = cell(.05, .22);
  float d = edge(p);
  float far = d / (U * mix(.25, 1.8, u_amount));
  float v = d / s - u_time * .5;
  float ring = abs(fract(v) - .5) * s;
  float fat = s * .3 * (1. - far);
  if (far < 1.) put(mod(floor(v), 2.) < 1. ? u_second : u_ink, aa(ring - fat) * step(-U * .012, d));   // tucked under the logo, so no seam shows
  put(paint(p), cover(p));`,
    ascii: `
  float s = cell(.03, .11);
  vec2 box = vec2(s * .62, s);
  vec2 id = floor((p - u_box.xy) / box);
  vec2 at = (id + .5) * box + u_box.xy;
  float in_ = cover(at);
  if (in_ > .3) {
    float v = mix(.99, .25 + light(at) * .6 + hash2(id + floor(u_time * 2.)) * .2, u_amount);
    float n = floor(clamp(v, 0., .999) * 8.);
    vec2 f = fract((p - u_box.xy) / box);
    float a = texture(u_glyphs, vec2((n + f.x) / 8., f.y)).a;
    put(paint(at), smoothstep(.2, .45, a));
  }`,
    glitch: `
  float s = cell(.02, .14);
  float beat = floor(u_time * 5.);
  // Mostly calm, with bursts.
  float burst = step(.45, hash(floor(u_time * 1.3))) * .75 + .25;
  float band = floor((p.y - u_box.y) / s + hash(beat) * 3.);
  float hit = step(1. - .55 * u_amount * burst, hash(band * 1.7 + beat));
  float dx = (hash(band + beat * 3.1) - .5) * U * u_amount * hit * 1.1;
  float split = U * .035 * u_amount * (.4 + burst + hit);
  vec2 q = vec2(p.x - dx, p.y);
  put(u_second, cover(q + vec2(split, 0.)));
  put(u_ink, cover(q - vec2(split, 0.)) * step(.5, u_own));
  put(paint(q), cover(q));
  // Stray blocks torn off the edge.
  vec2 b = floor((p - u_box.xy) / vec2(s * 2.6, s * .5));
  if (hash2(b + beat) > 1. - .06 * u_amount * burst && abs(edge(p)) < U * .28) o = vec4(u_second, 1.);`,
    liquid: `
  float k = mix(9., 2.2, u_scale) / U;
  float a = U * .11 * u_amount;
  vec2 q = p - u_box.xy, w;
  w.x = sin(q.y * k + u_time) + .5 * sin(q.y * k * 2.3 - u_time * 1.4 + q.x * k);
  w.y = cos(q.x * k - u_time * .8) + .5 * cos(q.x * k * 1.9 + u_time * 1.2 + q.y * k);
  put(u_second, cover(p + w.yx * a * 1.5));
  put(paint(p + w * a), cover(p + w * a));`,
    mosaic: `
  float step_ = floor(u_time * 1.6);
  float base = cell(.03, .16);
  // Cells split into quarters, a different few on every beat.
  vec2 id = floor((p - u_box.xy) / base);
  float s = base;
  for (int i = 0; i < 2; i++) {
    if (hash2(id + float(i) * 9. + step_ * .37) > .55) { s *= .5; id = floor((p - u_box.xy) / s); }
  }
  vec2 at = (id + .5) * s + u_box.xy;
  float in_ = (cover(at) + cover(at + s * .25) + cover(at - s * .25) + cover(at + vec2(s, -s) * .25) + cover(at + vec2(-s, s) * .25)) / 5.;
  if (in_ > .42) o = vec4(hash2(id * 1.3 + step_) < u_amount * .4 ? u_second : paint(at), 1.);`,
    slices: `
  float s = cell(.04, .2);
  float n = floor((p.x - u_box.x) / s);
  float dy = sin(n * .9 + u_time * 1.2) * U * .45 * u_amount;
  float gap = (fract((p.x - u_box.x) / s) - .5) * s;
  vec2 q = vec2(p.x, p.y + dy);
  float in_ = cover(q) * aa(abs(gap) - s * .5 + U * .004);
  put(mod(n, 3.) < 1. && u_amount > .02 ? u_second : paint(q), in_);`,
    ribs: `
  // Fluted glass: every rib is a lens on the logo behind it.
  float s = cell(.04, .2);
  float x = (p.x - u_box.x) / s;
  float f = fract(x) - .5;
  // Squeezed sideways by the lens, so sampled finely across.
  float in_ = 0.;
  vec2 q;
  for (int i = 0; i < 6; i++) {
    float g = f + ((float(i) + .5) / 6. - .5) / s;
    float bend = g * (1. + u_amount * 5.) + sin(u_time * .6) * u_amount * .8;
    q = vec2((floor(x) + .5 + bend) * s + u_box.x, p.y);
    in_ += cover(q) / 6.;
  }
  put(mix(paint(q), u_second, step(.5 - .16 * u_amount, f)), in_);`,
    trail: `
  const int N = 14;
  float reach = U * mix(.02, .11, u_scale) * (.35 + u_amount);
  vec2 dir = vec2(cos(u_time * .5 - .7), sin(u_time * .5 - .7));
  for (int i = N; i >= 1; i--) {
    float n = float(i);
    if (n / float(N) > .25 + u_amount) continue;
    vec2 q = p - dir * reach * n;
    put(i % 2 == 0 ? u_ink : u_second, cover(q));
  }
  put(paint(p), cover(p));`,
    twist: `
  vec2 q = p - u_box.xy;
  float r = length(q) / (U * mix(.35, 1.1, u_scale));
  float a = sin(u_time * .7) * u_amount * 5. * exp(-r * r * 1.4);
  vec2 back = rot(a * .72) * q + u_box.xy;
  q = rot(a) * q + u_box.xy;
  put(u_second, cover(back));
  put(paint(q), cover(q));`,
}

const fragment = (id: EffectId) => `${HEAD}
void main(){
  U = sqrt(u_box.z * u_box.w);
  o = vec4(0.);
  vec2 p = P();
  ${BODY[id]}
  o.rgb *= o.a;
}`

// ── Artwork ───────────────────────────────────────────────

interface Artwork {
    art: HTMLCanvasElement
    edge: Float32Array
    ew: number
    eh: number
}

const FAR = 1e12

/** Squared distance to the nearest zero, along one line (Felzenszwalb). */
function sweep(f: Float64Array, n: number, d: Float64Array, v: Int32Array, z: Float64Array) {
    let k = 0
    v[0] = 0
    z[0] = -FAR
    z[1] = FAR
    for (let q = 1; q < n; q++) {
        let s: number
        do {
            const r = v[k]
            s = (f[q] + q * q - f[r] - r * r) / (2 * q - 2 * r)
        } while (s <= z[k] && --k > -1)
        k++
        v[k] = q
        z[k] = s
        z[k + 1] = FAR
    }
    k = 0
    for (let q = 0; q < n; q++) {
        while (z[k + 1] < q) k++
        d[q] = (q - v[k]) ** 2 + f[v[k]]
    }
}

function distances(inside: (i: number) => boolean, w: number, h: number) {
    const grid = Float64Array.from({ length: w * h }, (_, i) => (inside(i) ? 0 : FAR))
    const n = Math.max(w, h)
    const [f, d, v, z] = [new Float64Array(n), new Float64Array(n), new Int32Array(n), new Float64Array(n + 1)]
    for (let x = 0; x < w; x++) {
        for (let y = 0; y < h; y++) f[y] = grid[y * w + x]
        sweep(f, h, d, v, z)
        for (let y = 0; y < h; y++) grid[y * w + x] = d[y]
    }
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) f[x] = grid[y * w + x]
        sweep(f, w, d, v, z)
        for (let x = 0; x < w; x++) grid[y * w + x] = Math.sqrt(d[x])
    }
    return grid
}

const sheet = (w: number, h: number) => {
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(w))
    canvas.height = Math.max(1, Math.round(h))
    return [canvas, canvas.getContext('2d', { willReadFrequently: true })!] as const
}

const artworks = new Map<string, Promise<Artwork>>()

/** The logo as pixels, plus the map of distances to its edge. */
function artwork(svg: string): Promise<Artwork> {
    let hit = artworks.get(svg)
    if (!hit) {
        hit = track((async () => {
            const img = new Image()
            img.src = logoUrl(svg)
            await img.decode()
            const aspect = svgAspect(svg)
            const [w, h] = aspect >= 1 ? [2048, 2048 / aspect] : [2048 * aspect, 2048]
            const [art, actx] = sheet(w, h)
            actx.drawImage(img, 0, 0, art.width, art.height)

            // Distances don't need much resolution; they're smooth.
            const k = 180 / Math.max(w, h)
            const pad = Math.max(w, h) * k
            const [small, sctx] = sheet(w * k + pad * 2, h * k + pad * 2)
            sctx.imageSmoothingQuality = 'high'
            sctx.drawImage(img, pad, pad, w * k, h * k)
            const { data } = sctx.getImageData(0, 0, small.width, small.height)
            const solid = (i: number) => data[i * 4 + 3] > 127
            const out = distances(solid, small.width, small.height)
            const within = distances((i) => !solid(i), small.width, small.height)
            const unit = Math.sqrt(w * h) * k
            const edge = Float32Array.from(out, (d, i) => (Math.min(d, 1e4) - Math.min(within[i], 1e4)) / unit)
            return { art, edge, ew: small.width, eh: small.height }
        })())
        if (artworks.size > 6) artworks.clear()
        artworks.set(svg, hit)
        hit.catch(() => artworks.delete(svg))
    }
    return hit
}

let glyphSheet: HTMLCanvasElement | null = null
function glyphs() {
    if (glyphSheet) return glyphSheet
    const [canvas, ctx] = sheet(8 * 40, 64)
    ctx.font = '700 60px ui-monospace, Menlo, Consolas, monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ;[...GLYPHS].forEach((g, i) => ctx.fillText(g, i * 40 + 20, 34))
    return (glyphSheet = canvas)
}

// ── Renderer ──────────────────────────────────────────────

export interface Shot {
    svg: string
    effect: Effect
    /** Logo colour — or its lead colour, when `own` keeps the artwork's. */
    ink: string
    own?: boolean
    second: string
    /** Fills behind the logo. Left out, transparent. */
    background?: string
    /** Centre and size of the logo as fractions of the canvas's width. */
    box: { x: number; y: number; w: number; h: number }
}

export interface Renderer {
    /** False until the artwork is ready. */
    draw: (shot: Shot, time: number) => boolean
    lost: () => boolean
    dispose: () => void
}

const rgb = (hex: string) => hexToRgb(hex).map((v) => v / 255)

/** Where every effect starts from — far enough in that a still frame shows
 *  it at work. */
export const START = 2.4

/** Draws shots onto a canvas. Null where WebGL 2 isn't available. */
export function createRenderer(canvas: HTMLCanvasElement, onReady?: () => void): Renderer | null {
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true, powerPreference: 'low-power' })
    if (!gl) return null
    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)

    const programs = new Map<EffectId, { program: WebGLProgram; at: (name: string) => WebGLUniformLocation | null } | null>()
    const build = (id: EffectId) => {
        if (programs.has(id)) return programs.get(id)!
        const program = gl.createProgram()!
        for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, fragment(id)]] as const) {
            const shader = gl.createShader(type)!
            gl.shaderSource(shader, src)
            gl.compileShader(shader)
            if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(`Effect "${id}":`, gl.getShaderInfoLog(shader))
            gl.attachShader(program, shader)
        }
        gl.bindAttribLocation(program, 0, 'p')
        gl.linkProgram(program)
        const cache = new Map<string, WebGLUniformLocation | null>()
        const built = gl.getProgramParameter(program, gl.LINK_STATUS)
            ? { program, at: (name: string) => { if (!cache.has(name)) cache.set(name, gl.getUniformLocation(program, name)); return cache.get(name)! } }
            : null
        programs.set(id, built)
        return built
    }

    const texture = (unit: number, fill: () => void, mip: boolean) => {
        const tex = gl.createTexture()
        gl.activeTexture(gl.TEXTURE0 + unit)
        gl.bindTexture(gl.TEXTURE_2D, tex)
        fill()
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
        if (mip) gl.generateMipmap(gl.TEXTURE_2D)
        return tex
    }
    texture(2, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, glyphs()), true)

    let loaded: string | null = null
    let wanted: string | null = null
    let own: (WebGLTexture | null)[] = []
    let disposed = false
    const load = (svg: string) => {
        if (wanted === svg) return
        wanted = svg
        artwork(svg).then(({ art, edge, ew, eh }) => {
            if (disposed || wanted !== svg) return
            own.forEach((t) => gl.deleteTexture(t))
            own = [
                texture(0, () => {
                    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
                    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, art)
                    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
                }, true),
                texture(1, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, ew, eh, 0, gl.RED, gl.FLOAT, edge), false),
            ]
            loaded = svg
            onReady?.()
        }, () => {})
    }

    return {
        draw: ({ svg, effect, ink, own: kept, second, background, box }, time) => {
            load(svg)
            const built = build(effect.id)
            if (loaded !== svg || !built) return false
            const { program, at } = built
            const [w, h] = [canvas.width, canvas.height]
            gl.viewport(0, 0, w, h)
            const [r, g, b] = background ? rgb(background) : [0, 0, 0]
            gl.clearColor(r, g, b, background ? 1 : 0)
            gl.clear(gl.COLOR_BUFFER_BIT)
            gl.enable(gl.BLEND)
            gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
            gl.useProgram(program)
            gl.enableVertexAttribArray(0)
            gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
            gl.uniform1i(at('u_art'), 0)
            gl.uniform1i(at('u_edge'), 1)
            gl.uniform1i(at('u_glyphs'), 2)
            gl.uniform2f(at('u_res'), w, h)
            gl.uniform4f(at('u_box'), box.x * w, box.y * w, box.w * w, box.h * w)
            gl.uniform3fv(at('u_ink'), rgb(ink))
            gl.uniform3fv(at('u_second'), rgb(second))
            gl.uniform1f(at('u_own'), kept ? 1 : 0)
            gl.uniform1f(at('u_time'), time)
            gl.uniform1f(at('u_amount'), effect.amount)
            gl.uniform1f(at('u_scale'), effect.scale)
            gl.drawArrays(gl.TRIANGLES, 0, 3)
            return true
        },
        lost: () => gl.isContextLost(),
        // Browsers cap live WebGL contexts; hand this one back at once.
        dispose: () => {
            disposed = true
            gl.getExtension('WEBGL_lose_context')?.loseContext()
        },
    }
}

// ── Stills ────────────────────────────────────────────────

const STILL_W = 640
let shared: { canvas: HTMLCanvasElement; renderer: Renderer | null } | null = null
const stills = new Map<string, string>()
const listeners = new Set<() => void>()

export const onStill = (listener: () => void) => {
    listeners.add(listener)
    return () => { listeners.delete(listener) }
}

export const stillKey = (shot: Shot) => JSON.stringify([shot.effect, shot.ink, !!shot.own, shot.second, shot.box, shot.svg])
export const stillFor = (key: string) => stills.get(key) ?? null

/** Queues a small frame of a shot. They're all drawn on one shared canvas,
 *  because thumbnails are many and contexts are few. */
export function requestStill(shot: Shot) {
    const key = stillKey(shot)
    if (stills.has(key)) return
    track(drawStill(key, shot)).catch(() => {})
}

async function drawStill(key: string, shot: Shot) {
    await artwork(shot.svg)
    // Browsers drop the oldest context once a page has too many.
    if (shared?.renderer?.lost()) shared = null
    if (!shared) {
        const canvas = document.createElement('canvas')
        canvas.width = STILL_W
        canvas.height = (STILL_W * 9) / 16
        shared = { canvas, renderer: createRenderer(canvas) }
    }
    // The renderer picks the artwork up a tick or two after it resolves.
    for (let i = 0; i < 8 && !stills.has(key); i++) {
        if (shared.renderer?.draw({ ...shot, background: undefined }, START)) {
            if (stills.size > 150) stills.clear()
            stills.set(key, shared.canvas.toDataURL())
            listeners.forEach((l) => l())
        } else {
            await Promise.resolve()
        }
    }
}

// ── Downloads ─────────────────────────────────────────────

export function save(blob: Blob, name: string) {
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = name
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 10000)
}

async function stage(shot: Shot, w: number, h: number) {
    await artwork(shot.svg)
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const renderer = createRenderer(canvas)
    if (!renderer) throw new Error('WebGL 2 is not available')
    for (let i = 0; i < 20 && !renderer.draw(shot, START); i++) await new Promise((r) => setTimeout(r, 10))
    return { canvas, renderer }
}

/** One frame at 3840 × 2160, transparent unless the shot has a background. */
export async function effectPng(shot: Shot): Promise<Blob> {
    const { canvas, renderer } = await stage(shot, 3840, 2160)
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r))
    renderer.dispose()
    if (!blob) throw new Error('No image')
    return blob
}

const FORMATS = ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm']

/** Records a few seconds at 1920 × 1080. MP4 where the browser can write
 *  it, WebM elsewhere. */
export async function effectVideo(shot: Shot, seconds: number, onProgress: (done: number) => void): Promise<{ blob: Blob; ext: string }> {
    const type = typeof MediaRecorder === 'undefined' ? undefined : FORMATS.find((f) => MediaRecorder.isTypeSupported(f))
    if (!type) throw new Error('This browser can’t record video')
    const { canvas, renderer } = await stage(shot, 1920, 1080)
    const recorder = new MediaRecorder(canvas.captureStream(30), { mimeType: type, videoBitsPerSecond: 16_000_000 })
    const parts: Blob[] = []
    recorder.ondataavailable = (e) => { if (e.data.size) parts.push(e.data) }
    const stopped = new Promise<void>((r) => { recorder.onstop = () => r() })
    recorder.start()
    const t0 = performance.now()
    await new Promise<void>((resolve) => {
        const frame = () => {
            const t = (performance.now() - t0) / 1000
            renderer.draw(shot, START + t * shot.effect.speed)
            onProgress(Math.min(1, t / seconds))
            if (t < seconds) requestAnimationFrame(frame)
            else resolve()
        }
        frame()
    })
    recorder.stop()
    await stopped
    renderer.dispose()
    return { blob: new Blob(parts, { type: type.split(';')[0] }), ext: type.startsWith('video/mp4') ? 'mp4' : 'webm' }
}
