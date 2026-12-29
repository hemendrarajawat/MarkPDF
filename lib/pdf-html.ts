import fs from "fs";
import path from "path";
import { getFontUrl, getFontStack } from "./fonts";

/** Convert <pre><code class="…language-mermaid…">…</code></pre> → <div class="mermaid">…</div>
 *  rehype-highlight prepends "hljs " to the class, so we match loosely on the attribute. */
function transformMermaid(html: string): string {
  return html.replace(
    /<pre[^>]*><code[^>]*class="[^"]*language-mermaid[^"]*"[^>]*>([\s\S]*?)<\/code><\/pre>/gi,
    (_, code) => `<div class="mermaid">${code.trim()}</div>`,
  );
}

/** Neutralize HTML tag breakout (`</style>`) and dangerous CSS constructs in user-supplied CSS. */
function sanitizeCustomCss(css: string): string {
  return css
    .replace(/</g, "\\3c ")
    .replace(/@import\b[^;]*;?/gi, "/* @import blocked */")
    .replace(/url\s*\(\s*['"]?\s*(?:file|javascript|vbscript):[^)]*\)/gi, "none")
    .replace(/expression\s*\(/gi, "blocked(");
}

export function buildHtmlDocument(options: {
  bodyHtml: string;
  font: string;
  customCss: string;
  katexCssPath: string;
  highlightCssPath: string;
  pdfBaseCssPath: string;
}): string {
  const { bodyHtml, font, customCss, katexCssPath, highlightCssPath, pdfBaseCssPath } = options;

  const fontUrl   = getFontUrl(font);
  const fontStack = getFontStack(font);

  const katexFontsDir = path.join(path.dirname(katexCssPath), "fonts");
  const rawKatexCss = fs.readFileSync(katexCssPath, "utf8");
  // Puppeteer's setContent() has no base URL — rewrite relative font paths to file:// so they resolve
  const katexCss = rawKatexCss.replace(/url\(fonts\//g, `url(file://${katexFontsDir}/`);
  const highlightCss = fs.readFileSync(highlightCssPath, "utf8");
  const pdfBaseCss = fs.readFileSync(pdfBaseCssPath, "utf8");

  const processedHtml = transformMermaid(bodyHtml);
  const safeCustomCss = sanitizeCustomCss(customCss);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="stylesheet" href="${fontUrl}" />
<style>
${katexCss}
</style>
<style>
${highlightCss}
</style>
<style>
${pdfBaseCss.replace(/--font-body:.*?;/, `--font-body: ${fontStack};`)}
</style>
<style>
${safeCustomCss}
</style>
</head>
<body>
${processedHtml}
</body>
</html>`;
}
