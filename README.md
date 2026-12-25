# OnYourMark

Drop in an SVG logo and get a brand deck you can edit page by page, present
full screen, and export as a PDF.

- `/` — the product site: what the tool does and who it's for, with live
  demos drawn by the studio's own slide renderer.
- `/studio` — the tool. (`/?jmt=…` links from JustMyType redirect here.)

## What it does

- **Twenty pages from one file.** Uploading a logo builds a whole deck: the
  mark and its rules (construction with its real anchor points, clear space,
  sizes, misuse), colour (palette, variations, twelve colourways with contrast
  ratios) and type, a crop, a pattern, motion, 3D and a story, then the brand
  in use (photo mockups, a painted wall, an app icon, social posts). Decks
  saved with fewer pages can take the missing ones in one click.
- **Edit it like a document.** Add, remove, duplicate and reorder pages
  (drag the thumbnails in the rail). Click any text on a page to rewrite it.
  Each page picks its own background from the palette.
- **One brand, every page.** The inspector beside the deck holds the brand:
  logo, colours, typography and motion. Change one there and every page follows.
- **Typography.** Pick a starter pairing, or bring one from
  [JustMyType](https://github.com/Doodle-GitPush/justmytype) by pasting its
  share link (or arriving through its "Send to OnYourMark" button, which
  opens `/studio?jmt=<share link>`).
- **Effects.** Twelve live treatments of the logo (halftone, engraving,
  glitch, ASCII…) for cover, logo and crop pages, each with strength, size
  and speed. Any of them downloads as a transparent 4K PNG or a video.
- **Motion.** Ten shader backgrounds in the brand colours, dithered to
  flat ink or blended smooth; any
  cover, logo, story or text page can sit on one.
- **3D studio.** The logo extruded as an object, with materials, lighting and
  post-processing controls. The deck's 3D page shows what's set there.
- **Present and export.** Full-screen playback with live motion, or a
  1920×1080 PDF rendered from the same components as the editor.

Everything is saved in the browser (`localStorage`); there are no accounts.

## Development

```bash
npm install
npm run dev      # http://localhost:3000 (site), /studio (tool)
npm run lint
npm run build
```

Set `GEMINI_API_KEY` to enable the Story page's "Write with AI". Without it
the page keeps its starter copy and everything else works.

## How it's put together

| Path | What lives there |
|---|---|
| `src/lib/brand.ts` | The `Brand` record — logo, palette, type, motion — that every page renders from |
| `src/lib/deck.ts` | Page kinds, the "add page" templates and the default deck |
| `src/lib/useDeck.ts` | The reducer for brand + pages, and persistence |
| `src/lib/svg.ts` | Logo preparation: sanitising, colour extraction, one-colour variants |
| `src/lib/geometry.ts` | Reads outlines, anchor points and handles out of the SVG |
| `src/lib/mockups.ts` | Repaints white objects in photographs, keeping their light |
| `src/lib/effects.ts` | Logo effects (GLSL), their renderer, stills and downloads |
| `src/lib/shaders.ts` | The motion presets (GLSL) |
| `src/lib/justmytype.ts` | Reads JustMyType share links |
| `src/components/deck/Slide.tsx` | Draws any page. Sized entirely in `cqw`, so the same markup is a thumbnail, an editor page, a full-screen slide and a PDF page |
| `src/components/deck/logoPages.tsx` | The pages worked out from the logo alone |
| `src/components/deck/` | The editor: page column, page rail, inspector, present mode, PDF exporter |
| `src/lib/dither.ts` | Bayer patterns: fills, masks and the GLSL threshold |
| `src/components/dither/` | The pixel dissolve, the 3D one-bit mark and the drop field |
| `src/components/site/` | The product site; `Story.tsx` is the scroll scene, `StudioWindow.tsx` the demo app in it |
| `src/app/studio/page.tsx` | The studio |
| `src/components/Logo3DViewer.tsx` | The three.js scene |

## Look

White, black, and one-bit in between: a tone that isn't solid is a dither
pattern, never a grey fill, a gradient, a blur or a soft shadow. Views change
by dissolving in Bayer order rather than fading. Host Grotesk sets sentences;
Martian Mono sets what the software says — buttons, file names, values,
status. The mark's orange is the only colour outside a customer's own deck.

Stack: Next.js 16 · React 19 · Tailwind v4 · Motion · three.js (react-three-fiber).
