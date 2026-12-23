"use client"

import React, { useRef, useState } from 'react'
import { DitherField } from '@/components/dither/DitherField'

interface DropzoneProps {
    /** Resolves to an error message, or null once the file is accepted. */
    onFile: (file: File) => Promise<string | null>
    title: string
    body: string
    /** Beside the main button. */
    action?: React.ReactNode
}

/** A field of pixels to drop an SVG on. It floods while a file is held over
 *  it; clicking the button browses for one instead. */
export function Dropzone({ onFile, title, body, action }: DropzoneProps) {
    const inputRef = useRef<HTMLInputElement>(null)
    const [over, setOver] = useState(false)
    const [error, setError] = useState<string | null>(null)

    const accept = async (file: File | undefined) => {
        if (file) setError(await onFile(file))
    }

    return (
        <div
            className="relative h-full w-full"
            onDragOver={(e) => { e.preventDefault(); setOver(true) }}
            onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false) }}
            onDrop={(e) => {
                e.preventDefault()
                setOver(false)
                accept(e.dataTransfer.files?.[0])
            }}
        >
            <DitherField full={over} className="absolute inset-0" />
            <input
                ref={inputRef}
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
            <div className="pointer-events-none absolute inset-0 grid place-items-center p-5">
                <div className="pointer-events-auto w-full max-w-[460px] bg-white p-8 sm:p-12">
                    <h1 className="text-[34px] font-medium leading-[1.05] tracking-[-0.035em]">{title}</h1>
                    <p className="mt-3 text-[16px] leading-relaxed text-neutral-600">{body}</p>
                    <div className="mt-7 flex flex-wrap gap-2">
                        <button type="button" onClick={() => inputRef.current?.click()} className="btn btn-lg btn-solid">Choose an SVG</button>
                        {action}
                    </div>
                    {error && <p role="alert" className="mt-4 border-l-2 border-[#FF4800] pl-3 text-[14px]">{error}</p>}
                </div>
            </div>
        </div>
    )
}

/** Reads a dropped file as SVG text, or explains why it can't be used. */
export async function readSvgFile(file: File): Promise<{ text: string } | { error: string }> {
    if (file.type !== 'image/svg+xml' && !/\.svg$/i.test(file.name)) {
        return { error: 'That’s not an SVG. Export your logo as .svg and drop it again.' }
    }
    return { text: await file.text() }
}
