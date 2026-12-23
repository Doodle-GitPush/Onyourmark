"use client"

import React, { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, Reorder } from 'motion/react'
import { Plus } from 'lucide-react'
import type { Brand } from '@/lib/brand'
import { Page, PageTemplate, pageLabel } from '@/lib/deck'
import { cn } from '@/lib/utils'
import { AddMenu } from './AddMenu'
import { Slide } from './Slide'

interface PageRailProps {
    brand: Brand
    pages: Page[]
    activeId: string | null
    onSelect: (id: string) => void
    onReorder: (ids: string[]) => void
    onAdd: (template: PageTemplate) => void
}

/** The deck at a glance: live thumbnails you click to jump to and drag to
 *  reorder. Hidden on narrow screens, where the deck itself is the list. */
export function PageRail({ brand, pages, activeId, onSelect, onReorder, onAdd }: PageRailProps) {
    const [adding, setAdding] = useState(false)
    const closeAdd = useCallback(() => setAdding(false), [])
    const listRef = useRef<HTMLDivElement>(null)
    // A drag ends with a click on the same element — don't treat it as one.
    const dragged = useRef(false)

    // Keep the active thumbnail in sight as the deck scrolls.
    useEffect(() => {
        if (!activeId) return
        listRef.current?.querySelector(`[data-thumb="${activeId}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    }, [activeId])

    return (
        <nav aria-label="Pages" className="relative z-20 hidden w-[156px] shrink-0 flex-col border-r border-black/15 bg-white lg:flex">
            <div ref={listRef} className="hidden-scrollbar flex-1 min-h-0 overflow-y-auto py-4 pl-3 pr-4">
                <Reorder.Group axis="y" values={pages.map((p) => p.id)} onReorder={onReorder} layoutScroll className="flex flex-col gap-2.5">
                    {pages.map((page, i) => {
                        const active = page.id === activeId
                        return (
                            <Reorder.Item
                                key={page.id}
                                value={page.id}
                                data-thumb={page.id}
                                onDragStart={() => { dragged.current = true }}
                                onDragEnd={() => { requestAnimationFrame(() => { dragged.current = false }) }}
                                whileDrag={{ scale: 1.06, zIndex: 10, cursor: 'grabbing' }}
                                initial={{ opacity: 0, x: -12 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -12 }}
                                className="group/thumb relative flex items-center gap-2 cursor-grab"
                            >
                                <span className={cn('w-4 text-right font-mono text-[10px] transition-colors duration-300', active ? 'text-black' : 'text-neutral-400')}>
                                    {i + 1}
                                </span>
                                <button
                                    type="button"
                                    aria-label={`Go to page ${i + 1}, ${pageLabel(page)}`}
                                    aria-current={active || undefined}
                                    onClick={() => { if (!dragged.current) onSelect(page.id) }}
                                    className={cn(
                                        'block w-[104px] rounded-[3px] overflow-hidden ring-1 transition-all duration-300 pointer-events-auto',
                                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black',
                                        active
                                            ? 'ring-2 ring-black'
                                            : 'ring-black/15 group-hover/thumb:ring-black',
                                    )}
                                >
                                    <span className="block pointer-events-none">
                                        <Slide page={page} brand={brand} index={i} mode="thumb" />
                                    </span>
                                </button>
                            </Reorder.Item>
                        )
                    })}
                </Reorder.Group>

                <div className="relative mt-3 ml-6">
                    <button
                        type="button"
                        aria-label="Add a page"
                        aria-expanded={adding}
                        onClick={() => setAdding((v) => !v)}
                        className="grid place-items-center w-[104px] aspect-video rounded-[3px] text-neutral-600 ring-1 ring-dashed ring-black/15 hover:text-black hover:ring-black/15 active:scale-95 transition-all duration-200"
                    >
                        <Plus size={14} className={cn('transition-transform duration-300', adding && 'rotate-45')} />
                    </button>
                </div>
            </div>
            <AnimatePresence>
                {adding && (
                    <AddMenu
                        className="absolute left-[calc(100%+0.5rem)] bottom-4 origin-bottom-left"
                        onClose={closeAdd}
                        onPick={(t) => {
                            setAdding(false)
                            onAdd(t)
                        }}
                    />
                )}
            </AnimatePresence>
        </nav>
    )
}
