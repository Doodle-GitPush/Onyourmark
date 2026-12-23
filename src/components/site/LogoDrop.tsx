"use client"

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { readSvgFile } from '@/components/Dropzone'
import { Dissolve } from '@/components/dither/Dissolve'
import { ditherFill } from '@/lib/dither'
import { PreparedSvg, SAMPLE_SVG, logoUrl, prepareSvg } from '@/lib/svg'
import { savedDeckName, startNewDeck } from '@/lib/useDeck'

interface LogoDrop {
    /** Opens the file picker. */
    choose: () => void
    /** Starts a deck from the sample logo. */
    sample: () => void
    /** A file is being held over the page. */
    dragging: boolean
}

const Context = createContext<LogoDrop>({ choose: () => {}, sample: () => {}, dragging: false })
export const useLogoDrop = () => useContext(Context)

type Incoming = { prepared: PreparedSvg; fileName: string }
type State =
    | { at: 'idle' }
    | { at: 'error'; message: string }
    | { at: 'confirm'; incoming: Incoming; existing: string }
    | { at: 'building'; incoming: Incoming }

const baseName = (fileName: string) => fileName.replace(/\.svg$/i, '')

/** Makes the whole page a place to drop a logo. From there it's one path:
 *  read the file, ask before replacing a saved deck, show the logo coming
 *  into focus, and open the studio on the finished deck. */
export function LogoDropProvider({ children }: { children: React.ReactNode }) {
    const router = useRouter()
    const input = useRef<HTMLInputElement>(null)
    const [state, setState] = useState<State>({ at: 'idle' })
    const [dragging, setDragging] = useState(false)

    const build = useCallback((incoming: Incoming) => {
        // Even if the browser won't store it, the studio is where to go next.
        startNewDeck(incoming.prepared, incoming.fileName)
        router.prefetch('/studio')
        setState({ at: 'building', incoming })
    }, [router])

    const take = useCallback((text: string, fileName: string) => {
        const prepared = prepareSvg(text)
        if (!prepared) return setState({ at: 'error', message: 'That file couldn’t be read as an SVG. Try exporting it again.' })
        const existing = savedDeckName()
        if (existing) setState({ at: 'confirm', incoming: { prepared, fileName }, existing })
        else build({ prepared, fileName })
    }, [build])

    const accept = useCallback(async (file: File | undefined) => {
        if (!file) return
        const read = await readSvgFile(file)
        if ('error' in read) setState({ at: 'error', message: read.error })
        else take(read.text, file.name)
    }, [take])

    useEffect(() => {
        // Children fire their own enter/leave as the pointer crosses them;
        // the file has only left once every enter has been matched.
        let depth = 0
        const hasFile = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files')
        const enter = (e: DragEvent) => { if (hasFile(e)) { depth += 1; setDragging(true) } }
        const leave = (e: DragEvent) => { if (hasFile(e)) { depth = Math.max(0, depth - 1); if (!depth) setDragging(false) } }
        const over = (e: DragEvent) => { if (hasFile(e)) e.preventDefault() }
        const drop = (e: DragEvent) => {
            if (!hasFile(e)) return
            e.preventDefault()
            depth = 0
            setDragging(false)
            accept(e.dataTransfer?.files[0])
        }
        window.addEventListener('dragenter', enter)
        window.addEventListener('dragleave', leave)
        window.addEventListener('dragover', over)
        window.addEventListener('drop', drop)
        return () => {
            window.removeEventListener('dragenter', enter)
            window.removeEventListener('dragleave', leave)
            window.removeEventListener('dragover', over)
            window.removeEventListener('drop', drop)
        }
    }, [accept])

    const close = useCallback(() => setState({ at: 'idle' }), [])
    useEffect(() => {
        if (state.at !== 'error' && state.at !== 'confirm') return
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [state.at, close])

    const value = useMemo(() => ({
        choose: () => input.current?.click(),
        sample: () => take(SAMPLE_SVG, 'Northpoint.svg'),
        dragging,
    }), [take, dragging])

    return (
        <Context.Provider value={value}>
            {children}

            <input
                ref={input}
                type="file"
                accept=".svg,image/svg+xml"
                aria-label="Choose an SVG logo"
                tabIndex={-1}
                className="sr-only"
                onChange={(e) => {
                    accept(e.target.files?.[0])
                    e.target.value = ''
                }}
            />

            {dragging && (
                <div aria-hidden className="pointer-events-none fixed inset-0 z-[80]" style={ditherFill(3, '#000', 3)}>
                    <div className="absolute inset-x-0 bottom-10 flex justify-center">
                        <span className="rounded-md bg-black px-4 py-2.5 font-mono text-[13px] text-white">Let go to build the deck</span>
                    </div>
                </div>
            )}

            {(state.at === 'error' || state.at === 'confirm') && (
                <div className="fixed inset-0 z-[80] grid place-items-center p-5" style={ditherFill(8, '#000', 2)} onClick={close}>
                    <div role="dialog" aria-modal="true" aria-labelledby="drop-title" onClick={(e) => e.stopPropagation()} className="w-full max-w-sm rounded-lg border border-black bg-white p-6">
                        {state.at === 'error' ? (
                            <>
                                <h2 id="drop-title" className="text-[17px] font-medium tracking-[-0.01em]">{state.message}</h2>
                                <div className="mt-6 flex gap-2">
                                    <button type="button" autoFocus onClick={() => { close(); input.current?.click() }} className="btn btn-solid">Choose another file</button>
                                    <button type="button" onClick={close} className="btn">Cancel</button>
                                </div>
                            </>
                        ) : (
                            <>
                                <h2 id="drop-title" className="text-[17px] font-medium tracking-[-0.01em]">You already have a deck for {state.existing}.</h2>
                                <p className="mt-1.5 text-[14px] text-neutral-600">Starting one for {baseName(state.incoming.fileName)} replaces it.</p>
                                <div className="mt-6 flex flex-wrap gap-2">
                                    <button type="button" autoFocus onClick={() => router.push('/studio')} className="btn btn-solid">Keep {state.existing}</button>
                                    <button type="button" onClick={() => build(state.incoming)} className="btn">Replace it</button>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            )}

            {state.at === 'building' && (
                <div role="status" className="fixed inset-0 z-[90] grid place-items-center bg-white">
                    <div className="flex flex-col items-center gap-10">
                        <Dissolve cell={10} duration={0.9} onDone={() => router.push('/studio')}>
                            {/* eslint-disable-next-line @next/next/no-img-element -- inline SVG data URL */}
                            <img src={logoUrl(state.incoming.prepared.svg)} alt="" className="h-[min(40vh,320px)] w-[min(70vw,420px)] object-contain" />
                        </Dissolve>
                        <span className="font-mono text-[13px]">Building the deck for {baseName(state.incoming.fileName)}</span>
                    </div>
                </div>
            )}
        </Context.Provider>
    )
}
