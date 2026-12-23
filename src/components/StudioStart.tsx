"use client"

import React from 'react'
import type { BrandType } from '@/lib/brand'
import { Dropzone } from '@/components/Dropzone'

interface StudioStartProps {
    onFile: (file: File) => Promise<string | null>
    onSample: () => void
    /** A pairing already handed over from JustMyType. */
    pendingType: BrandType | null
}

/** The studio with no deck yet: one job — bring a logo. */
export function StudioStart({ onFile, onSample, pendingType }: StudioStartProps) {
    return (
        <main className="min-h-0 flex-1">
            <Dropzone
                onFile={onFile}
                title="Drop your logo here"
                body={pendingType
                    ? `${pendingType.heading.family} + ${pendingType.body.family} is ready. Add your logo to continue.`
                    : 'An SVG export from Illustrator, Figma or Affinity. The deck is saved in this browser as you work.'}
                action={<button type="button" onClick={onSample} className="btn btn-lg">Use a sample logo</button>}
            />
        </main>
    )
}
