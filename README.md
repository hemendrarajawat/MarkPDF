# MarkPDF

**A self-hosted Markdown → PDF converter with live preview**

[![Deploy](https://github.com/hemendrarajawat/MarkPDF/actions/workflows/deploy.yml/badge.svg)](https://github.com/hemendrarajawat/MarkPDF/actions/workflows/deploy.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Next.js](https://img.shields.io/badge/Next.js-15-black?logo=next.js)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?logo=typescript)](https://www.typescriptlang.org)
[![Node.js](https://img.shields.io/badge/Node.js-20%2B-green?logo=node.js)](https://nodejs.org)

MarkPDF is a self-hosted web application that converts Markdown to high-quality PDFs with a live split-pane preview. It runs entirely on your machine — no cloud, no sign-in, no data ever leaves your system. Write in the left pane, see the rendered result on the right, and export a pixel-perfect PDF in one click.

---

## Features

- **Live split-pane preview** — editor and preview scroll in sync as you type
- **Multi-tab editing** — open multiple documents simultaneously, each with its own undo/redo history
- **GitHub Flavored Markdown** — tables, task lists, strikethrough, and more
- **Syntax highlighting** — 180+ languages via highlight.js
- **KaTeX math** — inline (`$...$`) and display (`$$...$$`) math expressions
- **Mermaid diagrams** — flowcharts, sequence diagrams, Gantt charts, and more
- **25+ Google Fonts** — across six categories: Professional, Serif/Classic, Casual, Handwriting, Typewriter, Technical
- **Multiple paper sizes** — A3, A4, A5, Letter, Legal, Tabloid, Executive
- **Configurable margins** — 5 mm to 40 mm
- **Custom CSS** — inject your own styles to override any default
- **Dark / light theme** — toggle at any time; preference is persisted
- **Self-hosted** — no accounts, no telemetry, no network calls during export

## Screenshots

### Editor — live split-pane preview
![MarkPDF editor with live preview showing a Markdown document rendered on the right](docs/screenshots/editor.png)

### Empty state — drag-and-drop or type to begin
![MarkPDF empty state with drop zone on the left and live preview placeholder on the right](docs/screenshots/empty-state.png)

### Settings — typography, page layout, and custom CSS
<img width=450 src="docs/screenshots/settings.png" title="MarkPDF settings modal showing font picker, paper size, margin, and custom CSS editor"/>

### Sample PDF output
> See [`docs/sample_output.pdf`](docs/sample_output.pdf) for a real exported PDF — includes syntax-highlighted code, KaTeX math, a Mermaid flowchart, a GFM table, and a task list.

---

## Getting Started

### Quick Start (no setup required)

Clone or [download the ZIP](https://github.com/hemendrarajawat/MarkPDF/archive/refs/heads/main.zip), then run the launcher for your platform.

**macOS / Linux**
```bash
bash start.sh
```
Node.js is installed automatically if it isn't already. The browser opens at `http://localhost:3000` once the server is ready. Press `Ctrl+C` to stop.

**Windows**
Double-click `start.bat`.  
Node.js is installed via `winget` if missing (Windows 10 1809+ and Windows 11). The browser opens automatically.

> First run takes ~2 minutes (dependency install + build). Subsequent runs skip the build and start in a few seconds.

---

### Manual Setup

If you prefer full control:

#### Prerequisites

- [Node.js](https://nodejs.org) **20 or later**
- npm (bundled with Node.js)

#### Steps

```bash
# 1. Clone the repository
git clone https://github.com/hemendrarajawat/MarkPDF.git
cd MarkPDF

# 2. Install dependencies
npm ci

# 3. Build and start
npm run build
npm start
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

For development with hot-reload:
```bash
npm run dev
```

---

## Usage

1. **Write or open a file** — Type Markdown in the left editor pane, or drag-and-drop a `.md` file onto the editor.
2. **Preview in real time** — The right pane renders the HTML output as you type, with scroll sync keeping both panes aligned.
3. **Export to PDF** — Click **Export PDF** in the toolbar. Puppeteer renders the document server-side and streams the PDF back to your browser.
4. **Customize output** — Click the **Settings** (sliders) icon to adjust:
   - **Font** — choose from 25+ Google Fonts
   - **Paper size** — A4, Letter, and more
   - **Margins** — 5 mm to 40 mm
   - **Custom CSS** — override any built-in style

---

## Configuration

### Paper Sizes

| Value     | Dimensions        |
|-----------|-------------------|
| A3        | 297 × 420 mm      |
| A4        | 210 × 297 mm      |
| A5        | 148 × 210 mm      |
| Letter    | 8.5 × 11 in       |
| Legal     | 8.5 × 14 in       |
| Tabloid   | 11 × 17 in        |
| Executive | 7.25 × 10.5 in    |

### Fonts

Fonts are grouped into six categories and loaded on demand from Google Fonts:

| Category          | Examples                                        |
|-------------------|-------------------------------------------------|
| Professional      | Inter, DM Sans, Work Sans, IBM Plex Sans        |
| Serif / Classic   | Merriweather, Lora, Playfair Display, EB Garamond |
| Casual / Friendly | Poppins, Nunito, Quicksand                      |
| Handwriting       | Caveat, Dancing Script, Pacifico                |
| Typewriter        | Courier Prime, Special Elite, Cutive Mono       |
| Technical         | Roboto Mono, Orbitron, Exo 2                    |

### Custom CSS

The Settings modal exposes a **Custom CSS** editor. Styles are injected after all built-in styles, so you can override anything. The root element of the PDF body is `.preview-content`.

```css
/* Example: increase base font size and tighten headings */
.preview-content {
  font-size: 11pt;
}
.preview-content h1 {
  margin-bottom: 0.4em;
}
```

---

## Tech Stack

| Layer         | Technology                              |
|---------------|-----------------------------------------|
| Framework     | Next.js 15 (App Router)                 |
| UI            | React 19, Tailwind CSS v4               |
| Language      | TypeScript 5                            |
| PDF engine    | Puppeteer                               |
| Markdown      | unified, remark-parse, remark-gfm       |
| Math          | remark-math, rehype-katex, KaTeX        |
| Highlighting  | rehype-highlight, highlight.js          |
| Diagrams      | Mermaid (client-side)                   |

---

## Project Structure

```
markpdf/
├── app/
│   ├── api/generate-pdf/route.ts   # Server-side PDF generation (Puppeteer)
│   ├── layout.tsx                  # Root layout, metadata, global fonts
│   └── page.tsx                    # Main editor page (tabs, state)
├── components/
│   ├── Editor.tsx                  # Markdown textarea with scroll sync
│   ├── Preview.tsx                 # Live HTML preview + Mermaid rendering
│   ├── Toolbar.tsx                 # Top bar: brand, font/paper chips, actions
│   └── SettingsModal.tsx           # Font, paper size, margin, custom CSS
├── lib/
│   ├── fonts.ts                    # Font definitions and helpers
│   ├── markdown.ts                 # unified pipeline (MD → HTML string)
│   ├── pdf-html.ts                 # Builds full HTML document for Puppeteer
│   └── preview-styles.ts           # CSS injected into the browser preview
├── styles/
│   ├── globals.css                 # Tailwind base styles
│   └── pdf-base.css                # Base PDF typography and layout
├── public/
│   └── favicon.svg
├── next.config.ts
└── package.json
```

---

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request, and follow the [Code of Conduct](CODE_OF_CONDUCT.md).

---

## License

Distributed under the [MIT License](LICENSE). See `LICENSE` for details.
