/** OnYourMark's mark: eight circles of radius 16 on a ring of radius 32. */
const DOTS = Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4
    return [48 + 32 * Math.cos(a), 48 + 32 * Math.sin(a)].map((v) => +v.toFixed(2))
})

export const MARK_ORANGE = '#FF4800'

/** The mark as a file — the logo the site's own demo deck is built from.
 *  `data-f` tags what paints, as `prepareSvg` would. */
export const MARK_SVG =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96"><g>` +
    DOTS.map(([x, y]) => `<circle data-f="" cx="${x}" cy="${y}" r="16" fill="${MARK_ORANGE}"/>`).join('') +
    `</g></svg>`

export function Mark({ className }: { className?: string }) {
    return (
        <svg viewBox="0 0 96 96" aria-hidden fill={MARK_ORANGE} className={className}>
            {DOTS.map(([x, y]) => <circle key={`${x},${y}`} cx={x} cy={y} r="16" />)}
        </svg>
    )
}

/** Mark and name together. */
export function Wordmark({ className }: { className?: string }) {
    return (
        <span className={`inline-flex items-center gap-2 text-[15px] font-semibold tracking-[-0.02em] text-black ${className ?? ''}`}>
            <Mark className="size-[18px]" />
            OnYourMark
        </span>
    )
}
