/**
 * Scopes custom CSS to .preview-content to prevent styles from leaking into
 * the app UI. Replaces `body` and `:root` selectors with `.preview-content`,
 * and prefixes all other top-level selectors with `.preview-content `.
 */
function scopeCustomCss(css: string): string {
  if (!css.trim()) return "";

  return css
    .replace(/</g, "\\3c ")
    .replace(/@import\b[^;]*;?/gi, "/* @import blocked */")
    .replace(/url\s*\(\s*['"]?\s*(?:file|javascript|vbscript):[^)]*\)/gi, "none")
    .replace(/expression\s*\(/gi, "blocked(")
    // Replace body/html/:root selectors with .preview-content
    .replace(/\bbody\b/g, ".preview-content")
    .replace(/\bhtml\b/g, ".preview-content")
    .replace(/\b:root\b/g, ".preview-content");
}

import { getFontUrl, getFontStack } from "./fonts";

export function getPreviewStyles(font: string, customCss: string): string {
  const fontUrl = getFontUrl(font);
  const fontStack = getFontStack(font);

  return `
@import url('${fontUrl}');

.preview-content {
  font-family: ${fontStack};
  font-size: 15px;
  line-height: 1.75;
  color: #1a1a2e;
}

.preview-content h1,
.preview-content h2,
.preview-content h3,
.preview-content h4,
.preview-content h5,
.preview-content h6 {
  font-weight: 700;
  line-height: 1.25;
  letter-spacing: -0.02em;
  margin-top: 1.75em;
  margin-bottom: 0.6em;
  color: #0f172a;
}

.preview-content h1:first-child,
.preview-content h2:first-child,
.preview-content h3:first-child { margin-top: 0; }

.preview-content h1 {
  font-size: 2.1em;
  border-bottom: 2px solid #e2e8f0;
  padding-bottom: 0.35em;
}

.preview-content h2 {
  font-size: 1.55em;
  border-bottom: 1px solid #e2e8f0;
  padding-bottom: 0.25em;
}

.preview-content h3 { font-size: 1.3em; }
.preview-content h4 { font-size: 1.1em; }
.preview-content h5, .preview-content h6 { font-size: 1em; color: #374151; }

.preview-content p { margin: 0.85em 0; }

.preview-content a {
  color: #4f46e5;
  text-decoration: underline;
  text-decoration-color: #c7d2fe;
  text-underline-offset: 2px;
}

.preview-content strong { font-weight: 700; }
.preview-content em { font-style: italic; }
.preview-content del { text-decoration: line-through; color: #6b7280; }

.preview-content pre {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 18px 20px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font-size: 0.875em;
  line-height: 1.65;
  margin: 1.5em 0;
}

.preview-content code {
  font-family: 'Roboto Mono', 'Fira Code', 'Cascadia Code', ui-monospace, monospace;
  font-size: 0.875em;
  background: #f1f5f9;
  border: 1px solid #e2e8f0;
  border-radius: 4px;
  padding: 0.15em 0.45em;
  color: #be185d;
}

.preview-content pre code {
  background: none;
  border: none;
  padding: 0;
  font-size: inherit;
  color: inherit;
}

.preview-content blockquote {
  border-left: 4px solid #6366f1;
  margin: 1.25em 0;
  padding: 0.6em 1.25em;
  color: #475569;
  background: #f8f7ff;
  border-radius: 0 8px 8px 0;
}

.preview-content blockquote p { margin: 0; }

.preview-content table {
  border-collapse: collapse;
  width: 100%;
  margin: 1.5em 0;
  font-size: 0.95em;
  border: 1px solid #e2e8f0;
}

.preview-content th,
.preview-content td {
  border: 1px solid #e2e8f0;
  padding: 10px 16px;
  text-align: left;
}

.preview-content th {
  background: #f8fafc;
  font-weight: 600;
  color: #1e293b;
  font-size: 0.9em;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.preview-content thead { display: table-header-group; }
.preview-content tbody { display: table-row-group; }
.preview-content tr { page-break-inside: avoid; }
.preview-content table { page-break-inside: auto; }

.preview-content tr:nth-child(even) { background: #f8fafc; }

.preview-content ul,
.preview-content ol {
  padding-left: 1.75em;
  margin: 0.6em 0;
}

.preview-content li { margin: 0.35em 0; }
.preview-content ul > li { list-style-type: disc; }
.preview-content ol > li { list-style-type: decimal; }

.preview-content li.task-list-item {
  list-style: none;
}

.preview-content ul.contains-task-list {
  padding-left: 0.75em;
}

.preview-content li input[type="checkbox"] {
  margin-right: 0.5em;
  transform: translateY(2px);
  accent-color: #6366f1;
}

.preview-content hr {
  border: none;
  border-top: 2px solid #e2e8f0;
  margin: 2.5em 0;
}

.preview-content img {
  max-width: 100%;
  height: auto;
  border-radius: 8px;
  box-shadow: 0 2px 12px rgba(0,0,0,0.08);
}

.preview-content .mermaid {
  text-align: center;
  margin: 1.75em 0;
}

.preview-content .katex-display {
  margin: 1.5em 0;
  overflow-x: auto;
  padding: 0.4em 0;
}

/* ── Code line numbers ── */
.preview-content pre.line-numbers .code-line {
  display: block;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  /* Hanging indent: wrapped lines start after the line-number gutter (3.8em) */
  padding-left: 3.8em;
  text-indent: -3.8em;
}
.preview-content pre.line-numbers .line-num {
  display: inline-block;
  min-width: 2.2em;
  text-align: right;
  padding-right: 0.8em;
  margin-right: 0.8em;
  color: #94a3b8;
  font-size: inherit;
  line-height: inherit;
  user-select: none;
  -webkit-user-select: none;
  pointer-events: none;
  border-right: 1px solid #d1d5db;
  font-style: normal;
}

${scopeCustomCss(customCss)}
`.trimStart();
}
