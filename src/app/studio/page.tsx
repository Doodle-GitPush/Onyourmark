"use client"

import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { AnimatePresence, MotionConfig, motion } from "motion/react"
import { useDialKit, DialRoot } from "dialkit"
import { Play } from "lucide-react"
import { readSvgFile } from "@/components/Dropzone"
import { StudioStart } from "@/components/StudioStart"
import { DeckEditor, Panel, scrollToPage } from "@/components/deck/DeckEditor"
import { Dock, Inspector } from "@/components/deck/Dock"
import { PageRail } from "@/components/deck/PageRail"
import { PdfExporter } from "@/components/deck/PdfExporter"
import { Present } from "@/components/deck/Present"
import { SceneEnvContext } from "@/components/deck/Slide"
import { SPRING } from "@/components/deck/ui"
import { Wordmark } from "@/components/Mark"
import { LogoInsight, LogoMaterial, primaryOf } from "@/lib/brand"
import { Page, PageTemplate, completeDeck, isPresentable, missingTemplates, pageLabel } from "@/lib/deck"
import { SAMPLE_SVG, prepareSvg, rasterize } from "@/lib/svg"
import { ditherFill } from "@/lib/dither"
import { useDeck } from "@/lib/useDeck"
import { cn } from "@/lib/utils"

const Logo3DViewer = dynamic(() => import("@/components/Logo3DViewer").then((m) => m.Logo3DViewer), { ssr: false })

const MATERIALS: LogoMaterial[] = ['chrome', 'glass', 'gold', 'matte', 'holo']

const WIDE = '(min-width: 1024px)'
const onWide = (onChange: () => void) => {
  const query = matchMedia(WIDE)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

type View = 'deck' | 'studio'

interface Toast {
  id: number
  message: string
  action?: { label: string; run: () => void }
}

export default function Home() {
  const { hydrated, brand, pages, pendingType, actions } = useDeck()
  const [view, setView] = useState<View>('deck')
  const [panel, setPanel] = useState<Panel | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [presenting, setPresenting] = useState(false)
  const [exporting, setExporting] = useState<{ done: number; total: number } | null>(null)
  const [rewriting, setRewriting] = useState(false)
  const [toast, setToast] = useState<Toast | null>(null)

  // 3D scene controls — a DialKit panel instead of hand-rolled sliders,
  // shown inline in the 3D studio's sidebar (see `mode="inline"` below).
  // Nested objects become collapsible folders in the panel.
  const env = useDialKit('Environment', {
    autoRotate: true,
    rotateSpeed: [2.2, 0.5, 6, 0.1],
    camera: {
      fov: [35, 20, 60, 1],
    },
    lighting: {
      key: [1.6, 0, 4, 0.1],
      fill: [0.6, 0, 4, 0.1],
      rim: [0.8, 0, 4, 0.1],
      rimColor: '#FF4800',
      ambient: [0.5, 0, 2, 0.05],
    },
    floor: {
      visible: true,
      color: '#050505',
      reflectivity: [12, 0, 40, 1],
      roughness: [1, 0, 1, 0.05],
    },
    object: {
      depth: [6, 2, 14, 0.5],
      bevel: [0.8, 0, 2, 0.1],
    },
    postfx: {
      bloom: [0.5, 0, 2, 0.05],
      ao: [1.5, 0, 4, 0.1],
      vignette: [0.6, 0, 1, 0.05],
    },
  })

  // A pane where there's room for one, a bar along the bottom otherwise.
  const wide = useSyncExternalStore(onWide, () => matchMedia(WIDE).matches, () => true)
  const Controls = wide ? Inspector : Dock

  const notify = useCallback((message: string, action?: Toast['action']) => {
    setToast({ id: Date.now(), message, action })
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), toast.action ? 6000 : 3500)
    return () => clearTimeout(timer)
  }, [toast])

  // ── Logo in ─────────────────────────────────────────────
  const loadSvg = useCallback((text: string, fileName: string) => {
    const prepared = prepareSvg(text)
    if (!prepared) return 'That file couldn’t be read as an SVG — try exporting it again.'
    actions.setLogo(prepared, fileName)
    return null
  }, [actions])

  const handleFile = useCallback(async (file: File) => {
    const read = await readSvgFile(file)
    return 'error' in read ? read.error : loadSvg(read.text, file.name)
  }, [loadSvg])

  const replaceLogo = useCallback(async (file: File) => {
    const error = await handleFile(file)
    notify(error ?? 'Logo replaced')
  }, [handleFile, notify])

  // ── AI insight ──────────────────────────────────────────
  // Runs once per logo on its own; the Story page's button runs it again.
  const analyze = useCallback(async (svg: string, manual: boolean) => {
    setRewriting(true)
    try {
      const res = await fetch('/api/analyze-logo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: await rasterize(svg) }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      actions.setInsight(data as LogoInsight)
    } catch (err) {
      // Unprompted, a failure is silent — the Story page keeps its starter
      // copy. Asked for, it's explained.
      if (manual) {
        notify(err instanceof Error && err.message === 'no_key'
          ? 'AI writing isn’t set up — add a GEMINI_API_KEY to enable it.'
          : 'The AI couldn’t write that just now. Try again in a moment.')
      }
    } finally {
      setRewriting(false)
    }
  }, [actions, notify])

  const analyzed = useRef<string | null>(null)
  const logoSvg = brand?.logo.svg
  const hasInsight = !!brand?.insight
  useEffect(() => {
    if (!logoSvg || hasInsight || analyzed.current === logoSvg) return
    analyzed.current = logoSvg
    analyze(logoSvg, false)
  }, [logoSvg, hasInsight, analyze])

  const rewrite = useCallback(() => {
    if (!brand) return
    // Asking for a rewrite hands every story page back to the AI.
    pages.filter((p) => p.kind === 'story').forEach((p) => actions.patchPage(p.id, { auto: true }))
    analyze(brand.logo.svg, true)
  }, [brand, pages, actions, analyze])

  // ── Pages ───────────────────────────────────────────────
  const addPage = useCallback((template: PageTemplate, index: number, patch?: Partial<Page>) => {
    const id = actions.addPage(template, index)
    if (patch) actions.patchPage(id, patch)
    setView('deck')
    // After the new page has been laid out.
    setTimeout(() => scrollToPage(id), 80)
  }, [actions])

  const complete = useCallback(() => {
    if (!brand) return
    const added = missingTemplates(pages).length
    actions.setPages(completeDeck(pages, brand))
    notify(`${added} ${added === 1 ? 'page' : 'pages'} added`, { label: 'Undo', run: () => actions.setPages(pages) })
  }, [brand, pages, actions, notify])

  const removePage = useCallback((page: Page) => {
    const index = pages.findIndex((p) => p.id === page.id)
    actions.removePage(page.id)
    notify(`${pageLabel(page)} page removed`, { label: 'Undo', run: () => actions.insertPage(page, index) })
  }, [pages, actions, notify])

  const openPanel = useCallback((target: Panel | 'studio') => {
    if (target === 'studio') {
      setPanel(null)
      setView('studio')
    } else {
      setPanel(target)
    }
  }, [])

  const activeIndex = Math.max(0, pages.findIndex((p) => p.id === activeId))
  const playable = brand ? pages.filter((p) => isPresentable(p, brand)) : []

  const present = () => {
    if (!playable.length) return
    setPanel(null)
    setPresenting(true)
  }

  const exportPdf = () => {
    if (!playable.length || exporting) return
    setPanel(null)
    setExporting({ done: 0, total: playable.length })
  }

  return (
    <SceneEnvContext.Provider value={env}>
      {/* Honour the OS "reduce motion" setting across every animation. */}
      <MotionConfig reducedMotion="user">
      <div className="h-screen flex flex-col bg-white text-black font-sans overflow-hidden">
        {/* Header */}
        <header className="relative z-40 shrink-0 flex items-center justify-between gap-4 px-4 h-12 border-b border-black/15">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/" className="shrink-0 rounded-sm"><Wordmark /></Link>
            {brand && (
              <>
                <span aria-hidden className="hidden md:block w-px h-4 bg-black/15" />
                <input
                  aria-label="Brand name"
                  value={brand.name}
                  onChange={(e) => actions.patchBrand({ name: e.target.value })}
                  placeholder="Brand name"
                  spellCheck={false}
                  style={{ width: `${Math.max(brand.name.length, 6) + 2}ch` }}
                  className="hidden md:block min-w-0 max-w-[24vw] bg-transparent font-mono text-[12px] text-neutral-600 rounded px-1 -mx-1 py-0.5 hover:text-black hover:bg-black/5 focus:text-black focus:bg-black/5 focus:outline-none transition-colors"
                />
              </>
            )}
          </div>

          {brand && (
            <>
              <nav aria-label="View" className="absolute left-1/2 flex -translate-x-1/2 rounded-md border border-black/15 p-0.5 font-mono text-[12px]">
                {(['deck', 'studio'] as View[]).map((v) => (
                  <button
                    key={v}
                    onClick={() => setView(v)}
                    aria-pressed={view === v}
                    className={cn('h-6 rounded px-3', view === v ? 'bg-black text-white' : 'text-neutral-600 hover:text-black')}
                  >
                    {v === 'deck' ? 'Deck' : '3D'}
                  </button>
                ))}
              </nav>

              <div className="flex items-center gap-1.5">
                <button onClick={present} disabled={!playable.length} className="btn !h-8">
                  <Play size={12} className="sm:hidden" />
                  <span className="hidden sm:inline">Present</span>
                </button>
                <button onClick={exportPdf} disabled={!playable.length || !!exporting} className="btn btn-solid !h-8">
                  Export<span className="hidden sm:inline"> PDF</span>
                </button>
              </div>
            </>
          )}
        </header>

        {!hydrated ? (
          <main className="flex-1" />
        ) : !brand ? (
          <StudioStart onFile={handleFile} onSample={() => loadSvg(SAMPLE_SVG, 'Northpoint.svg')} pendingType={pendingType} />
        ) : view === 'deck' ? (
          <main className="relative flex min-h-0 flex-1">
            <PageRail
              brand={brand}
              pages={pages}
              activeId={activeId}
              onSelect={scrollToPage}
              onReorder={actions.reorder}
              onAdd={(t) => addPage(t, activeIndex + 1)}
            />
            <DeckEditor
              brand={brand}
              pages={pages}
              deck={actions}
              activeId={activeId}
              onActive={setActiveId}
              onOpen={openPanel}
              onRemove={removePage}
              onAdd={addPage}
              onComplete={complete}
              onRewrite={rewrite}
              rewriting={rewriting}
            />
            <Controls
              brand={brand}
              deck={actions}
              panel={panel}
              onPanel={setPanel}
              onLogoFile={replaceLogo}
              page={pages[activeIndex]}
              onAddPage={(t, patch) => addPage(t, activeIndex + 1, patch)}
              onError={notify}
            />
          </main>
        ) : (
          /* 3D studio — full-bleed viewport on the left, controls on the right. */
          <main className="flex min-h-0 flex-1">
            <div className="relative min-w-0 flex-1 bg-[#0A0A0A]">
              <Logo3DViewer svgContent={brand.logo.svg} color={primaryOf(brand)} material={brand.material} env={env} />
              <p className="absolute bottom-4 left-4 rounded bg-black px-2 py-1 font-mono text-[11px] text-white">
                Drag to orbit, scroll to zoom
              </p>
            </div>

            <aside className="w-[300px] shrink-0 space-y-6 overflow-y-auto border-l border-black/15 bg-white p-5">
              <div>
                <div role="radiogroup" aria-label="Material" className="grid grid-cols-2 gap-1.5 font-mono text-[12px]">
                  {MATERIALS.map((m) => (
                    <button
                      key={m}
                      role="radio"
                      aria-checked={brand.material === m}
                      onClick={() => actions.patchBrand({ material: m })}
                      className={cn('h-9 rounded-md border px-3 text-left capitalize', brand.material === m ? 'border-black bg-black text-white' : 'border-black/15 hover:border-black')}
                    >
                      {m}
                    </button>
                  ))}
                </div>
                <p className="mt-4 text-[13px] leading-relaxed text-neutral-600">
                  Takes your primary colour. What you set here is what the deck’s 3D page shows.
                </p>
              </div>

              <div className="rounded-md overflow-hidden border border-black/15 h-[560px]">
                {/* DialKit hides itself in production builds by default (it's
                    meant as a dev-time tweaking tool) — these are real
                    user-facing controls, so it needs to stay visible. Tall
                    enough for the folders below to be visible without opening
                    each one; it scrolls internally past that. */}
                <DialRoot mode="inline" theme="light" productionEnabled />
              </div>
            </aside>
          </main>
        )}

        {brand && (
          <footer className="hidden h-7 shrink-0 items-center justify-between gap-6 border-t border-black/15 bg-white px-4 font-mono text-[11px] text-neutral-600 lg:flex">
            <span>{pages.length ? `Page ${activeIndex + 1} of ${pages.length}` : 'No pages'}{pages[activeIndex] && `, ${pageLabel(pages[activeIndex]).toLowerCase()}`}</span>
            <span className="flex gap-6">
              {brand.type && <span>{brand.type.heading.family} + {brand.type.body.family}</span>}
              <span>1920 × 1080</span>
              <span>Saves in this browser</span>
            </span>
          </footer>
        )}

        {/* Toast */}
        <AnimatePresence>
          {toast && (
            <motion.div
              key={toast.id}
              role="status"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8, transition: { duration: 0.15 } }}
              transition={SPRING}
              className="fixed bottom-14 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 h-10 pl-4 pr-1.5 rounded-md bg-black text-[13px] text-white"
            >
              <span className="pr-2.5">{toast.message}</span>
              {toast.action && (
                <button
                  onClick={() => {
                    toast.action?.run()
                    setToast(null)
                  }}
                  className="h-7 px-3 rounded bg-white font-mono text-[12px] text-black active:translate-y-px"
                >
                  {toast.action.label}
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Present */}
        <AnimatePresence>
          {presenting && brand && playable.length > 0 && (
            <Present
              brand={brand}
              pages={playable}
              startIndex={Math.max(0, playable.findIndex((p) => p.id === activeId))}
              onClose={() => setPresenting(false)}
            />
          )}
        </AnimatePresence>

        {/* Export */}
        <AnimatePresence>
          {exporting && (
            <motion.div
              role="status"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 grid place-items-center bg-white"
            >
              <div className="w-72">
                <div className="text-[20px] font-medium tracking-[-0.02em]">Exporting your deck</div>
                <div className="mt-4 flex gap-1">
                  {Array.from({ length: exporting.total }, (_, i) => (
                    <span key={i} className="h-3 flex-1 outline outline-1 outline-black" style={ditherFill(i < exporting.done ? 16 : i === exporting.done ? 7 : 0)} />
                  ))}
                </div>
                <div className="mt-3 font-mono text-[12px] text-neutral-600">
                  Page {Math.min(exporting.done + 1, exporting.total)} of {exporting.total}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        {exporting && brand && (
          <PdfExporter
            brand={brand}
            pages={playable}
            onProgress={(done, total) => setExporting({ done, total })}
            onDone={(error) => {
              setExporting(null)
              if (error) {
                console.error('Export failed', error)
                notify('The export didn’t finish. Try again.')
              } else {
                notify('Deck exported')
              }
            }}
          />
        )}
      </div>
      </MotionConfig>
    </SceneEnvContext.Provider>
  )
}
