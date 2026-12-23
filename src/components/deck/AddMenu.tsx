"use client"

import React from 'react'
import { motion } from 'motion/react'
import { AlignLeft, Box, Hexagon, LayoutGrid, Palette, PanelTop, Scan, Sparkles, Type, Waves } from 'lucide-react'
import { PageTemplate, TEMPLATES } from '@/lib/deck'
import { cn } from '@/lib/utils'
import { SPRING, useDismiss } from './ui'

const ICONS: Record<PageTemplate, React.ComponentType<{ size?: number; strokeWidth?: number }>> = {
    cover: PanelTop,
    logo: Hexagon,
    variations: LayoutGrid,
    clearspace: Scan,
    palette: Palette,
    type: Type,
    motion: Waves,
    three: Box,
    story: Sparkles,
    text: AlignLeft,
}

interface AddMenuProps {
    onPick: (template: PageTemplate) => void
    onClose: () => void
    className?: string
}

/** The "what kind of page?" popover. */
export function AddMenu({ onPick, onClose, className }: AddMenuProps) {
    const ref = useDismiss<HTMLDivElement>(true, onClose)
    return (
        <motion.div
            ref={ref}
            role="menu"
            initial={{ opacity: 0, scale: 0.94, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -4, transition: { duration: 0.12 } }}
            transition={SPRING}
            className={cn(
                'z-40 w-[340px] grid grid-cols-2 gap-0.5 p-1.5 rounded-lg bg-white',
                'ring-1 ring-black',
                className,
            )}
        >
            {TEMPLATES.map((t, i) => {
                const Icon = ICONS[t.id]
                return (
                    <motion.button
                        key={t.id}
                        role="menuitem"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.02 * i, duration: 0.25 }}
                        onClick={() => onPick(t.id)}
                        className="group flex items-center gap-3 px-2.5 py-2 rounded-md text-left hover:bg-black/5 focus-visible:bg-black/5 focus-visible:outline-none transition-colors"
                    >
                        <span className="grid place-items-center size-8 shrink-0 rounded-md bg-black/5 text-black group-hover:text-white group-hover:bg-black transition-colors">
                            <Icon size={15} strokeWidth={1.6} />
                        </span>
                        <span className="min-w-0">
                            <span className="block text-[13px] text-black">{t.label}</span>
                            <span className="block text-[12px] text-neutral-600 truncate">{t.hint}</span>
                        </span>
                    </motion.button>
                )
            })}
        </motion.div>
    )
}
