# MarkPDF — Agent Project Guide

## Project Overview

**MarkPDF** is a self-hosted, browser-based Markdown → PDF converter. It is a Next.js 16 App Router application with no database, no authentication, and no external data transfer at export time. The only network calls during PDF generation are Google Fonts requests inside Puppeteer (unless blocked or overridden).

**Stack:** Next.js 16 (App Router), React 19, TypeScript 5, Tailwind CSS v4, Puppeteer, unified/remark/rehype pipeline, highlight.js, KaTeX, Mermaid, Node.js 22 (Docker & CI).

---

## Development & Verification Commands

- `npm run dev` — start the Next.js development server (`http://localhost:3000`)
- `npm run build` — build the production Next.js bundle
- `npm run start` — run the production server
- `npm run lint` — run ESLint (`eslint .`)
- `npm run typecheck` — run TypeScript type-checking (`tsc --noEmit`)
- `docker compose up --build` — build and run the containerized app on port `${PORT:-3000}`

CI (`.github/workflows/ci.yml`) runs on Node.js 22 with `PUPPETEER_SKIP_DOWNLOAD=true`: `npm ci`, `npm run lint`, `npm run typecheck`, `npm run build`, `npm audit --omit=dev --audit-level=high`, tracked-secret/artifact checks, and a Docker build check. Run `npm run lint`, `npm run typecheck`, and `npm run build` after code changes.

---

## Architecture

### PDF Generation (server-side)

- **Entry point:** `app/api/generate-pdf/route.ts` — Next.js Route Handler (`POST`, Node.js runtime). Accepts `{ markdown, font, customCss, paperSize, margin, showLineNumbers }` as JSON, enforces input size limits (`MAX_MARKDOWN_LENGTH = 2_000_000`, `MAX_CSS_LENGTH = 100_000`) and concurrency (`MAX_CONCURRENT_PDFS = 3`, returning `429` with `Retry-After: 5`), and returns `Content-Type: application/pdf`.
- **Paper sizes:** Puppeteer formats (`A3`, `A4`, `A5`, `Letter`, `Legal`, `Tabloid`) plus custom dimensions for `Executive` (`7.25in × 10.5in`).
- **Puppeteer & SSRF protection:** Launches Chromium using `process.env.PUPPETEER_EXECUTABLE_PATH || undefined` with `--no-sandbox`, `--disable-setuid-sandbox`, and `--disable-dev-shm-usage`. Uses `page.setRequestInterception(true)` (`isAllowedPuppeteerUrl`) to allow only `about:blank`, `data:`, KaTeX font files under `katex/dist/fonts/`, and public `https:` URLs (explicitly allowing `fonts.googleapis.com` and `fonts.gstatic.com`, while blocking private/loopback/link-local IPs and `.localhost`/`.local`/`.internal` hosts).
- **HTML builder:** `lib/pdf-html.ts` (`buildHtmlDocument`) assembles the self-contained HTML document for Puppeteer. It rewrites KaTeX CSS relative `url(fonts/...)` paths to `file://` paths (since `page.setContent()` has no base URL), transforms Mermaid blocks via `transformMermaid`, and strips dangerous constructs (`<`, `@import`, unsafe `url(...)` schemes, `expression()`) from user CSS via `sanitizeCustomCss`.
- **Markdown pipeline:** `lib/markdown.ts` runs: `remark-parse → remark-gfm → remark-math → remark-rehype (allowDangerousHtml: true) → rehype-raw → rehypeSanitizeHtml → rehype-highlight (plainText: ["mermaid"]) → rehype-katex → rehype-stringify`. `rehypeSanitizeHtml` strips dangerous tags (`script`, `style`, `iframe`, `svg`, `math`, form controls, etc.), `on*` handlers, unsafe URLs, and unsafe inline styles.
- **Next.js config:** `next.config.ts` declares `serverExternalPackages: ["puppeteer"]` (preventing bundling), sets `poweredByHeader: false`, and applies response security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`).

### Health Check

- `app/api/health/route.ts` (`GET`) returns `{ status: "ok", timestamp }` with `Cache-Control: no-store`. Used by Docker `HEALTHCHECK` and `docker-compose.yml`.

### Fonts

All font definitions live in `lib/fonts.ts`. Each entry has a `name`, a Google Fonts `url`, and a CSS `stack`. To add a new font, append an entry to the correct category in `FONT_CATEGORIES`. Do not hardcode font URLs anywhere else.

### Markdown → Preview (client-side)

- `lib/preview-styles.ts` exports `getPreviewStyles(font, customCss)`, which `components/Preview.tsx` injects into `<style id="markpdf-preview-styles">` in `document.head` (scoped to `.preview-content`) so the live preview matches PDF output.
- `components/Preview.tsx` runs `markdownToHtml` on the client, sets `innerHTML`, renders Mermaid diagrams, supports continuous and paginated preview modes with scroll sync, and optionally applies code line numbers.

### Mermaid

- **Preview (client):** `components/Preview.tsx` dynamically imports `mermaid`, rewrites `code.language-mermaid` `<pre>` blocks into `<div class="mermaid">`, and calls `mermaid.run()` with `securityLevel: "strict"`.
- **PDF export (server-side Chromium):** `lib/pdf-html.ts`'s `transformMermaid` converts `<pre><code class="...language-mermaid...">` blocks to `<div class="mermaid">`, and `app/api/generate-pdf/route.ts` injects `node_modules/mermaid/dist/mermaid.min.js` into the Puppeteer page via `page.addScriptTag` and runs `mermaid.run()` before calling `page.pdf()`.

### Theme

Dark/light theme preference is stored in `localStorage` under the key `markpdf-theme`. The toggle lives in `Toolbar.tsx`; the state owner is `app/page.tsx`. Theme affects editor and UI chrome only — PDF output is always light.

### Multi-tab State

All tab state lives in `app/page.tsx` as React state. Each `Tab` object carries:

```ts
{ id: string; name: string; markdown: string; history: string[]; historyIdx: number }
```

Undo/redo operates by moving `historyIdx`. History is capped at 200 entries per tab.

---

## Docker & Deployment

- **`Dockerfile`:** Multi-stage build on `node:22-bookworm-slim` (`builder` → `runner`).
  - Both stages set `PUPPETEER_SKIP_DOWNLOAD=true` and `NEXT_TELEMETRY_DISABLED=1`.
  - `builder` runs `npm ci` and `npm run build`, then runs `npm prune --omit=dev` while explicitly preserving `node_modules/typescript` (required at runtime by Next.js to load `next.config.ts`).
  - `runner` installs system `chromium`, `fonts-liberation`, `fonts-noto-color-emoji`, and `ca-certificates`, sets `PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium`, `PORT=3000`, `HOSTNAME=0.0.0.0`, copies `package.json`, `next.config.ts`, `node_modules`, `.next`, `public`, and `styles`, runs as non-root `USER node`, and configures `HEALTHCHECK` against `http://127.0.0.1:3000/api/health`.
- **`docker-compose.yml`:** Builds from `Dockerfile`, enables `init: true` (essential for reaping Chromium zombie processes), sets `restart: unless-stopped`, maps `${PORT:-3000}:3000`, sets `PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium`, enforces a `1536M` memory limit, and checks `/api/health`.
- **`.env.example`:** Documents optional runtime variables (`PORT`, `NODE_ENV`, `PUPPETEER_EXECUTABLE_PATH`).
- **`.dockerignore`:** Excludes `.git`, `.github`, `.next`, `node_modules`, `docs`, `.env*`, `start.sh`/`start.bat`, and repo markdown docs. If you add new runtime assets outside `app/`, `components/`, `lib/`, `public/`, or `styles/`, ensure they are copied into the `runner` stage of `Dockerfile`.
- **CD (`.github/workflows/deploy.yml`):** On pushes to `main` or `v*.*.*` tags, validates lint/typecheck/build and publishes the container image to `ghcr.io` (with optional `DEPLOY_WEBHOOK_URL` trigger).

---

## Component & File Map

| File | Responsibility |
|---|---|
| `app/page.tsx` | Root page; owns all tab, font, paper, margin, line-numbers, and theme state |
| `app/layout.tsx` | Root layout, metadata, and KaTeX stylesheet import |
| `app/api/generate-pdf/route.ts` | Puppeteer PDF generation endpoint (`POST`) |
| `app/api/health/route.ts` | Container/server healthcheck endpoint (`GET`) |
| `components/Toolbar.tsx` | Top bar: brand, settings chips, theme toggle, Export PDF button |
| `components/Editor.tsx` | Textarea-based Markdown editor; exposes `scrollTo(pct)` via `useImperativeHandle` |
| `components/Preview.tsx` | Live HTML preview; runs unified pipeline + Mermaid; exposes `scrollTo(pct)` |
| `components/SettingsModal.tsx` | Font picker, paper size, margins, line numbers, custom CSS editor |
| `lib/fonts.ts` | All font data and lookup helpers |
| `lib/markdown.ts` | unified pipeline with HTML sanitization (Markdown → HTML string) |
| `lib/pdf-html.ts` | Builds full self-contained HTML document for Puppeteer |
| `lib/preview-styles.ts` | CSS generator for the browser preview panel |
| `styles/globals.css` | Tailwind v4 base styles |
| `styles/pdf-base.css` | Base typography and layout for PDF output |
| `next.config.ts` | Next.js config (`serverExternalPackages`, security headers) |
| `Dockerfile` / `docker-compose.yml` | Container build, system Chromium runtime, and Compose service definition |
| `.env.example` / `.dockerignore` | Runtime env documentation and Docker build context exclusions |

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
- **Do NOT use the Edge runtime** (`export const runtime = 'edge'`) on `/api/generate-pdf`. Puppeteer requires the Node.js runtime.
- **Do NOT weaken sanitization or SSRF controls** in `lib/markdown.ts`, `lib/pdf-html.ts`, or `app/api/generate-pdf/route.ts` (`isAllowedPuppeteerUrl`).
- **Do NOT break Docker runtime assumptions:** keep `PUPPETEER_EXECUTABLE_PATH` support in `route.ts`, preserve `node_modules/typescript` in `Dockerfile` (needed for `next.config.ts`), keep `init: true` in `docker-compose.yml`, and keep `/api/health` responding `200 OK`.
- **Do NOT commit `.env*` files, `.next/`, `node_modules/`, or `*.tsbuildinfo`** (enforced by CI).

---

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
