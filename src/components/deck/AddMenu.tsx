"use client"

import React from 'react'
import { motion } from 'motion/react'
import {
    AlignLeft, Ban, Blocks, Box, BrickWall, Crop, Flag, Grid2x2, Grid3x3, Hexagon, LayoutGrid, Palette, PanelTop, Ruler, Scan, Share2, Shirt, Smartphone, Sparkles, Spline, Type, Wand2, Waves,
} from 'lucide-react'
import { PageTemplate, TEMPLATES } from '@/lib/deck'
import { cn } from '@/lib/utils'
import { SPRING, useDismiss } from './ui'

const ICONS: Record<PageTemplate, React.ComponentType<{ size?: number; strokeWidth?: number }>> = {
    cover: PanelTop,
    logo: Hexagon,
    construction: Spline,
    sizes: Ruler,
    misuse: Ban,
    crop: Crop,
    pattern: LayoutGrid,
    variations: Grid2x2,
    colorways: Grid3x3,
    inuse: Shirt,
    wall: BrickWall,
    app: Smartphone,
    social: Share2,
    closing: Flag,
    effect: Wand2,
    effects: Blocks,
    clearspace: Scan,
    palette: Palette,
    type: Type,
    motion: Waves,
    three: Box,
    story: Sparkles,
    text: AlignLeft,
}

const GROUPS = [...new Set(TEMPLATES.map((t) => t.group))]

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
                'z-40 max-h-[min(600px,72vh)] w-[min(420px,calc(100vw-2.5rem))] overflow-y-auto overscroll-contain rounded-lg bg-white p-2',
                'ring-1 ring-black',
                className,
            )}
        >
            {GROUPS.map((group) => (
                <div key={group} role="group" aria-label={group}>
                    <div className="px-2.5 pb-1 pt-3 text-[12px] text-neutral-600">{group}</div>
                    <div className="grid grid-cols-2 gap-0.5">
                        {TEMPLATES.filter((t) => t.group === group).map((t) => {
                            const Icon = ICONS[t.id]
                            return (
                                <button
                                    key={t.id}
                                    type="button"
                                    role="menuitem"
                                    onClick={() => onPick(t.id)}
                                    className="group flex items-center gap-3 rounded-md px-2.5 py-1.5 text-left hover:bg-black hover:text-white focus-visible:bg-black focus-visible:text-white focus-visible:outline-none"
                                >
                                    <Icon size={16} strokeWidth={1.6} />
                                    <span className="min-w-0">
                                        <span className="block text-[13px]">{t.label}</span>
                                        <span className="block truncate text-[12px] opacity-65">{t.hint}</span>
                                    </span>
                                </button>
                            )
                        })}
                    </div>
                </div>
            ))}
        </motion.div>
    )
}
