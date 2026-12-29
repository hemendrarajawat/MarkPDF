import { NextRequest, NextResponse } from "next/server";
import net from "node:net";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import puppeteer, { type PaperFormat as PuppeteerPaperFormat } from "puppeteer";
import { buildHtmlDocument } from "@/lib/pdf-html";
import { markdownToHtml } from "@/lib/markdown";

const MAX_MARKDOWN_LENGTH = 2_000_000;
const MAX_CSS_LENGTH = 100_000;
const MAX_CONCURRENT_PDFS = 3;

const PUPPETEER_PAPER_FORMATS = new Set<PuppeteerPaperFormat>([
  "A3",
  "A4",
  "A5",
  "Letter",
  "Legal",
  "Tabloid",
]);

const CUSTOM_PAPER_DIMENSIONS: Record<string, { width: string; height: string }> = {
  Executive: { width: "7.25in", height: "10.5in" },
};

const ALLOWED_FONT_HOSTS = new Set(["fonts.googleapis.com", "fonts.gstatic.com"]);

let activePdfJobs = 0;

function isPrivateOrBlockedHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host === "metadata.google.internal"
  ) {
    return true;
  }

  const ipType = net.isIP(host);
  if (ipType === 4) {
    const parts = host.split(".").map(Number);
    const [a, b] = parts;
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    ) {
      return true;
    }
  } else if (ipType === 6) {
    if (
      host === "::1" ||
      host === "::" ||
      host.startsWith("fc") ||
      host.startsWith("fd") ||
      host.startsWith("fe80") ||
      host.startsWith("::ffff:127.") ||
      host.startsWith("::ffff:10.") ||
      host.startsWith("::ffff:169.254.") ||
      host.startsWith("::ffff:192.168.")
    ) {
      return true;
    }
  }

  return false;
}

function isAllowedPuppeteerUrl(rawUrl: string, resolvedKatexFontsDir: string): boolean {
  if (rawUrl === "about:blank" || rawUrl.startsWith("data:")) {
    return true;
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }

  if (parsed.protocol === "file:") {
    try {
      const targetPath = path.resolve(fileURLToPath(parsed));
      return targetPath.startsWith(resolvedKatexFontsDir + path.sep);
    } catch {
      return false;
    }
  }

  if (parsed.protocol === "https:") {
    if (ALLOWED_FONT_HOSTS.has(parsed.hostname.toLowerCase())) {
      return true;
    }
    return !isPrivateOrBlockedHost(parsed.hostname);
  }

  return false;
}

export async function POST(req: NextRequest) {
  if (activePdfJobs >= MAX_CONCURRENT_PDFS) {
    return NextResponse.json(
      { error: "PDF renderer is busy. Please try again in a few seconds." },
      { status: 429, headers: { "Retry-After": "5" } },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const { markdown, font, customCss, paperSize, margin, showLineNumbers } = body as {
    markdown?: unknown;
    font?: unknown;
    customCss?: unknown;
    paperSize?: unknown;
    margin?: unknown;
    showLineNumbers?: unknown;
  };

  if (typeof markdown !== "string") {
    return NextResponse.json({ error: "markdown must be a string" }, { status: 400 });
  }
  if (markdown.length > MAX_MARKDOWN_LENGTH) {
    return NextResponse.json({ error: "Markdown input exceeds maximum size" }, { status: 413 });
  }
  if (customCss !== undefined && typeof customCss !== "string") {
    return NextResponse.json({ error: "customCss must be a string" }, { status: 400 });
  }
  if (typeof customCss === "string" && customCss.length > MAX_CSS_LENGTH) {
    return NextResponse.json({ error: "Custom CSS exceeds maximum size" }, { status: 413 });
  }

  const requestedPaper = typeof paperSize === "string" ? paperSize : "A4";
  const isKnownFormat = PUPPETEER_PAPER_FORMATS.has(requestedPaper as PuppeteerPaperFormat);
  const customDims = CUSTOM_PAPER_DIMENSIONS[requestedPaper];
  if (!isKnownFormat && !customDims) {
    return NextResponse.json({ error: "Unsupported paper size" }, { status: 400 });
  }

  const marginMm =
    typeof margin === "number" && Number.isFinite(margin) && margin >= 0 && margin <= 60
      ? margin
      : 20;
  const marginIn = `${(marginMm / 25.4).toFixed(4)}in`;
  // Extra bottom space so the footer page number fits comfortably
  const bottomIn = `${((marginMm + 6) / 25.4).toFixed(4)}in`;

  activePdfJobs += 1;
  try {
    const nodeModules = path.join(process.cwd(), "node_modules");
    const katexCssPath = path.join(nodeModules, "katex/dist/katex.min.css");
    const resolvedKatexFontsDir = path.resolve(path.dirname(katexCssPath), "fonts");

    // Render markdown → HTML on the server (mermaid blocks stay as <pre><code>)
    const bodyHtml = await markdownToHtml(markdown);

    const html = buildHtmlDocument({
      bodyHtml,
      font: typeof font === "string" ? font : "Inter",
      customCss: typeof customCss === "string" ? customCss : "",
      katexCssPath,
      highlightCssPath: path.join(nodeModules, "highlight.js/styles/github.css"),
      pdfBaseCssPath: path.join(process.cwd(), "styles/pdf-base.css"),
    });

    const browser = await puppeteer.launch({
      headless: true,
      executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
      args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
    });

    try {
      const page = await browser.newPage();

      // Prevent SSRF and arbitrary local file reads from user-supplied Markdown/CSS
      await page.setRequestInterception(true);
      page.on("request", (request) => {
        if (isAllowedPuppeteerUrl(request.url(), resolvedKatexFontsDir)) {
          request.continue().catch(() => {});
        } else {
          request.abort("blockedbyclient").catch(() => {});
        }
      });

      // Load the HTML; wait for DOM + give fonts a chance to load
      await page.setContent(html, { waitUntil: "load", timeout: 30_000 });
      await page.evaluate(() => document.fonts.ready).catch(() => {});

      // Render mermaid diagrams (the HTML has <div class="mermaid"> from buildHtmlDocument)
      const mermaidPath = path.join(nodeModules, "mermaid/dist/mermaid.min.js");
      if (fs.existsSync(mermaidPath)) {
        await page.addScriptTag({ path: mermaidPath });
        await page.evaluate(async () => {
          const nodes = Array.from(document.querySelectorAll<HTMLElement>(".mermaid"));
          if (!nodes.length) return;
          try {
            // window.mermaid is injected via addScriptTag — not typed
            const m = (window as unknown as { mermaid: { initialize: (o: object) => void; run: (o: object) => Promise<void> } }).mermaid;
            m.initialize({ startOnLoad: false, theme: "default", securityLevel: "strict" });
            await m.run({ nodes });
          } catch { /* diagram parse errors are non-fatal */ }
        });
        // Allow SVG painting to settle
        await new Promise((r) => setTimeout(r, 400));
      }

      // Apply line numbers to code blocks if requested
      if (showLineNumbers === true) {
        await page.evaluate(() => {
          document.querySelectorAll("pre code").forEach((codeEl) => {
            const pre = codeEl.parentElement;
            if (!pre || pre.classList.contains("line-numbers")) return;
            const rawLines = (codeEl as HTMLElement).innerHTML.split("\n");
            if (rawLines[rawLines.length - 1] === "") rawLines.pop();
            (codeEl as HTMLElement).innerHTML = rawLines
              .map((line: string, i: number) => `<span class="code-line"><span class="line-num" aria-hidden="true">${i + 1}</span>${line || "​"}</span>`)
              .join("");
            pre.classList.add("line-numbers");
          });
        });
      }

      const pdfBuffer = await page.pdf({
        ...(isKnownFormat
          ? { format: requestedPaper as PuppeteerPaperFormat }
          : customDims),
        printBackground: true,
        margin: { top: marginIn, right: marginIn, bottom: bottomIn, left: marginIn },
        displayHeaderFooter: true,
        headerTemplate: "<span></span>",
        footerTemplate: `<div style="width:100%;text-align:center;font-size:9px;color:#94a3b8;font-family:system-ui,sans-serif;padding-bottom:2px;">
        <span class="pageNumber"></span>
      </div>`,
      });

      return new NextResponse(Buffer.from(pdfBuffer), {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": 'attachment; filename="document.pdf"',
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    } finally {
      await browser.close().catch(() => {});
    }
  } catch (err) {
    console.error("PDF generation error:", err);
    return NextResponse.json({ error: "PDF generation failed" }, { status: 500 });
  } finally {
    activePdfJobs = Math.max(0, activePdfJobs - 1);
  }
}
