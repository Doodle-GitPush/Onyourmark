"use client"

import React, { useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { useMotionValueEvent, useScroll } from 'motion/react'
import { Wordmark } from '@/components/Mark'
import { savedDeckName } from '@/lib/useDeck'
import { cn } from '@/lib/utils'

const LINKS = [
    { href: '#inside', label: 'What’s inside' },
    { href: '#who', label: 'Who it’s for' },
    { href: '#questions', label: 'Questions' },
]

// Another tab saving or clearing a deck updates the label here too.
const subscribe = (onChange: () => void) => {
    window.addEventListener('storage', onChange)
    return () => window.removeEventListener('storage', onChange)
}

export function Nav() {
    const { scrollY } = useScroll()
    const [scrolled, setScrolled] = useState(false)
    useMotionValueEvent(scrollY, 'change', (y) => setScrolled(y > 8))
    // Returning visitors are taken back to their deck by name.
    const deck = useSyncExternalStore(subscribe, savedDeckName, () => null)

    return (
        <header className={cn('fixed inset-x-0 top-0 z-50 border-b bg-white transition-[border-color] duration-200', scrolled ? 'border-black/15' : 'border-transparent')}>
            <div className="mx-auto flex h-14 max-w-[1280px] items-center justify-between px-5 lg:px-8">
                <Link href="/" className="rounded-sm"><Wordmark /></Link>
                <div className="flex items-center gap-7">
                    <nav aria-label="Page" className="hidden gap-7 font-mono text-[12.5px] md:flex">
                        {LINKS.map((l) => <a key={l.href} href={l.href} className="dlink">{l.label}</a>)}
                    </nav>
                    <Link href="/studio" className="btn btn-solid max-w-[46vw]">
                        <span className="truncate">{deck ? `Open ${deck}` : 'Open studio'}</span>
                    </Link>
                </div>
            </div>
        </header>
    )
}
