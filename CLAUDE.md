# MarkPDF — Claude Code Project Guide

## Project Overview

**MarkPDF** is a self-hosted, browser-based Markdown → PDF converter. It is a Next.js 15 App Router application with no database, no authentication, and no external data transfer at export time. The only network calls during PDF generation are Google Fonts requests inside Puppeteer.

**Stack:** Next.js 15, React 19, TypeScript 5, Tailwind CSS v4, Puppeteer, unified/remark/rehype pipeline, highlight.js, KaTeX, Mermaid.

---

## Architecture

### PDF Generation (server-side)

- **Entry point:** `app/api/generate-pdf/route.ts` — a Next.js Route Handler (`POST`). It receives `{ markdown, font, customCss, paperSize, margin, showLineNumbers }` as JSON, renders to PDF bytes via Puppeteer, and streams the response with `Content-Type: application/pdf`.
- **HTML builder:** `lib/pdf-html.ts` assembles the full self-contained HTML document that Puppeteer loads. KaTeX CSS font paths are rewritten from relative `url(fonts/...)` to absolute `file://` paths because `page.setContent()` has no base URL and fonts would otherwise fail to load.
- **Markdown pipeline:** `lib/markdown.ts` runs: `remark-parse → remark-gfm → remark-math → remark-rehype → rehype-raw → rehype-highlight → rehype-katex → rehype-stringify`. The result is an HTML string passed to `buildHtmlDocument`.
- **Puppeteer config:** Puppeteer is declared in `serverExternalPackages` in `next.config.ts`. **Do not remove this.** It prevents Next.js from bundling Puppeteer, which would break it.

### Fonts

All font definitions live in `lib/fonts.ts`. Each entry has a `name`, a Google Fonts `url`, and a CSS `stack`. To add a new font, append an entry to the correct category in `FONT_CATEGORIES`. Do not hardcode font URLs anywhere else.

### Markdown → Preview (client-side)

- `lib/preview-styles.ts` exports a CSS string that is injected into the preview iframe/div via a `<style>` tag. It mirrors the PDF base styles so the preview looks like the output.
- `components/Preview.tsx` receives the Markdown string, runs it through the same unified pipeline (called on the client), sets the HTML via `innerHTML`, then dynamically imports `mermaid` and calls `mermaid.run()` to render any diagram blocks.

### Mermaid

Mermaid is **always rendered client-side**. `rehype-highlight` tags `mermaid` code blocks with the class `language-mermaid`; `lib/pdf-html.ts`'s `transformMermaid` function rewrites those `<pre><code>` blocks to `<div class="mermaid">` before Puppeteer loads the page, so Mermaid's browser-side renderer picks them up.

### Theme

Dark/light theme preference is stored in `localStorage` under the key `markpdf-theme`. The toggle lives in `Toolbar.tsx`; the state owner is `app/page.tsx`. Theme affects editor and UI chrome only — PDF output is always light.

### Multi-tab State

All tab state lives in `app/page.tsx` as React state. Each `Tab` object carries:

```ts
{ id: string; name: string; markdown: string; history: string[]; historyIdx: number }
```

Undo/redo operates by moving `historyIdx`. History is capped at 200 entries per tab.

---

## Component Map

| File | Responsibility |
|---|---|
| `app/page.tsx` | Root page; owns all tab, font, paper, theme state |
| `components/Toolbar.tsx` | Top bar: brand, settings chips, theme toggle, Export PDF button |
| `components/Editor.tsx` | Textarea-based Markdown editor; exposes `scrollTo(pct)` via `useImperativeHandle` |
| `components/Preview.tsx` | Live HTML preview; runs unified pipeline + Mermaid; exposes `scrollTo(pct)` |
| `components/SettingsModal.tsx` | Font picker, paper size, margins, custom CSS editor |
| `lib/fonts.ts` | All font data and lookup helpers |
| `lib/markdown.ts` | unified pipeline (Markdown → HTML string) |
| `lib/pdf-html.ts` | Assembles the full HTML document for Puppeteer |
| `lib/preview-styles.ts` | CSS for the browser preview panel |
| `styles/pdf-base.css` | Base typography and layout for PDF output |
| `app/api/generate-pdf/route.ts` | Puppeteer PDF generation endpoint |

---

## Conventions

- **App Router only** — all pages and API routes live under `app/`. No `pages/` directory.
- **`"use client"` directive** — required on any component that uses hooks, browser APIs, or event handlers. `Editor.tsx`, `Preview.tsx`, `Toolbar.tsx`, `SettingsModal.tsx`, and `app/page.tsx` are all client components.
- **Tailwind v4** — utility classes are available, but the config is driven by `postcss.config.mjs`. There is no `tailwind.config.js`. Avoid extending the config unnecessarily.
- **No inline `style` for static values** — prefer Tailwind classes. Inline styles are acceptable for dynamic values (computed colors, theme-dependent values).

---

## Hard Constraints

- **Do NOT add authentication, remote storage, or a database.** MarkPDF is intentionally stateless and self-contained.
- **Do NOT remove `serverExternalPackages: ["puppeteer"]` from `next.config.ts`.** Puppeteer must not be bundled.
- **Do NOT move font definitions out of `lib/fonts.ts`** or hardcode Google Fonts URLs elsewhere.
- **Do NOT use the Edge runtime** (`export const runtime = 'edge'`) on the PDF route. Puppeteer requires the Node.js runtime.
