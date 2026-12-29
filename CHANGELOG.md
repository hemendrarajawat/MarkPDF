# Changelog

All notable changes to MarkPDF will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

---

## [1.0.0] - 2026-12-03

### Added

- **Live split-pane editor and preview** with bi-directional scroll synchronisation.
- **Multi-tab editing** — open and switch between multiple Markdown documents simultaneously, each with independent undo/redo history (up to 200 states per tab).
- **GitHub Flavored Markdown** support — tables, task lists, strikethrough, autolinks.
- **Syntax highlighting** for 180+ programming languages via highlight.js and rehype-highlight.
- **KaTeX math rendering** — inline (`$...$`) and display (`$$...$$`) expressions.
- **Mermaid diagram support** — flowcharts, sequence diagrams, Gantt charts, class diagrams, and more; rendered client-side.
- **25+ Google Fonts** organised into six categories: Professional, Serif/Classic, Casual/Friendly, Handwriting, Typewriter, and Technical/Robotic.
- **Multiple paper sizes** — A3, A4, A5, Letter, Legal, Tabloid, Executive.
- **Configurable page margins** — 5 mm, 10 mm, 15 mm, 20 mm, 25 mm, 30 mm, 40 mm.
- **Custom CSS injection** — per-session override of any built-in PDF style.
- **Dark / light theme toggle** with preference persisted to `localStorage`.
- **Server-side PDF generation** via Puppeteer at `/api/generate-pdf`.
- **File open support** — drag-and-drop or open a `.md` file directly into a new tab.
- **Toast notifications** for user-facing feedback (e.g. empty document warning).
- **Self-hosted, stateless design** — no authentication, no database, no external data transfer during export.

[Unreleased]: https://github.com/hemendrarajawat/MarkPDF/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/hemendrarajawat/MarkPDF/releases/tag/v1.0.0
