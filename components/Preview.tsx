"use client";

import { useEffect, useRef, useState, forwardRef, useImperativeHandle } from "react";
import { markdownToHtml } from "@/lib/markdown";
import { getPreviewStyles } from "@/lib/preview-styles";

export interface PreviewHandle {
  scrollTo: (pct: number) => void;
}

interface PreviewProps {
  markdown: string;
  font: string;
  customCss: string;
  paperSize: string;
  margin: number; // mm
  showLineNumbers: boolean;
  theme: "dark" | "light";
  scrollSync: boolean;
  onScrollSyncChange: (v: boolean) => void;
  onPreviewScroll: (pct: number) => void;
}

// Paper dimensions at 96 dpi
const PAPER: Record<string, { widthPx: number; heightPx: number }> = {
  A3:        { widthPx: 1123, heightPx: 1587 },
  A4:        { widthPx: 794,  heightPx: 1123 },
  A5:        { widthPx: 559,  heightPx: 794 },
  Letter:    { widthPx: 816,  heightPx: 1056 },
  Legal:     { widthPx: 816,  heightPx: 1344 },
  Tabloid:   { widthPx: 1056, heightPx: 1632 },
  Executive: { widthPx: 696,  heightPx: 1008 },
};

const STYLE_ID = "markpdf-preview-styles";

type PreviewMode = "continuous" | "paginated";

const Preview = forwardRef<PreviewHandle, PreviewProps>(function Preview({ markdown, font, customCss, paperSize, margin, showLineNumbers, theme, scrollSync, onScrollSyncChange, onPreviewScroll }, ref) {
  const contentRef  = useRef<HTMLDivElement>(null);
  const paperRef    = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const [html, setHtml] = useState("");
  const [previewMode, setPreviewMode] = useState<PreviewMode>("continuous");
  const [contentHeight, setContentHeight] = useState(0);
  const [paperScale, setPaperScale] = useState(1);

  // Inject preview styles
  useEffect(() => {
    let styleEl = document.getElementById(STYLE_ID) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.id = STYLE_ID;
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = getPreviewStyles(font, customCss);
    return () => { document.getElementById(STYLE_ID)?.remove(); };
  }, [font, customCss]);

  // Convert markdown to HTML
  useEffect(() => {
    markdownToHtml(markdown).then(setHtml);
  }, [markdown]);

  // Inject HTML + run mermaid + optionally add line numbers
  useEffect(() => {
    if (!contentRef.current || !html) return;
    contentRef.current.innerHTML = html;

    import("mermaid").then(({ default: mermaid }) => {
      mermaid.initialize({ startOnLoad: false, theme: "default", securityLevel: "strict" });
      const nodes = contentRef.current?.querySelectorAll("code.language-mermaid");
      nodes?.forEach((node) => {
        const pre = node.parentElement;
        if (!pre) return;
        const container = document.createElement("div");
        container.className = "mermaid";
        container.textContent = node.textContent ?? "";
        pre.replaceWith(container);
      });
      mermaid.run({ nodes: contentRef.current?.querySelectorAll(".mermaid") ?? [] });
    });
  }, [html]);

  // Add / remove line numbers on code blocks
  useEffect(() => {
    const root = contentRef.current;
    if (!root) return;
    root.querySelectorAll("pre code").forEach((codeEl) => {
      const pre = codeEl.parentElement;
      if (!pre) return;
      if (showLineNumbers) {
        if (pre.classList.contains("line-numbers")) return;
        const rawLines = codeEl.innerHTML.split("\n");
        if (rawLines[rawLines.length - 1] === "") rawLines.pop();
        // join("") — no \n between blocks (they're display:block so they stack fine,
        // and white-space:pre on a \n text node between blocks creates blank lines)
        codeEl.innerHTML = rawLines
          .map((line, i) => `<span class="code-line"><span class="line-num" aria-hidden="true">${i + 1}</span>${line || "​"}</span>`)
          .join("");
        pre.classList.add("line-numbers");
      } else {
        if (!pre.classList.contains("line-numbers")) return;
        // Reconstruct original: strip line-num spans, re-join with \n
        const lines = Array.from(codeEl.querySelectorAll<HTMLElement>(".code-line"))
          .map((el) => {
            el.querySelector(".line-num")?.remove();
            return el.innerHTML;
          });
        codeEl.innerHTML = lines.join("\n");
        pre.classList.remove("line-numbers");
      }
    });
  }, [html, showLineNumbers]);

  // Track content height for page-break markers
  useEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    const obs = new ResizeObserver((entries) => {
      setContentHeight(entries[0].contentRect.height);
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // ── Layout calculations ──
  const mmToPx = (mm: number) => mm * (96 / 25.4);
  const marginPx = mmToPx(margin);
  const { widthPx, heightPx: pageHeightPx } = PAPER[paperSize] ?? PAPER.A4;

  // Scale paper to fit viewport width (no horizontal scroll)
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const update = () => {
      const available = el.clientWidth - 48; // 24px padding each side
      setPaperScale(Math.min(1, Math.max(0.3, available / widthPx)));
    };
    update();
    const obs = new ResizeObserver(update);
    obs.observe(el);
    return () => obs.disconnect();
  }, [widthPx]);
  // Scroll sync: expose scrollTo via ref; suppress echo events with follower timestamp
  const followerUntilRef = useRef(0);

  useImperativeHandle(ref, () => ({
    scrollTo(pct: number) {
      const el = viewportRef.current;
      if (!el) return;
      const max = el.scrollHeight - el.clientHeight;
      if (max <= 0) return;
      followerUntilRef.current = Date.now() + 100;
      el.scrollTop = pct * max;
    },
  }));

  function handleViewportScroll(e: React.UIEvent<HTMLDivElement>) {
    if (Date.now() < followerUntilRef.current) return;
    const el = e.currentTarget;
    const max = el.scrollHeight - el.clientHeight;
    if (max > 0) onPreviewScroll(el.scrollTop / max);
  }

  // Content area per page (margin top + bottom, +6mm reserved for footer)
  const pageContentH = pageHeightPx - marginPx * 2 - mmToPx(6);

  // Page break line positions (from top of paper element, which has padding = marginPx)
  const numBreaks = Math.max(0, Math.ceil(contentHeight / pageContentH) - 1);
  const breakLines = Array.from({ length: numBreaks }, (_, i) => ({
    y: marginPx + (i + 1) * pageContentH,
    pageNum: i + 2,
  }));

  // Scaled paper dimensions for the wrapper (transform doesn't affect layout flow)
  const paperActualH = Math.max(pageHeightPx, contentHeight + marginPx * 2);
  const scaledW = widthPx * paperScale;
  const scaledH = paperActualH * paperScale;

  // ── Theme tokens ──
  const isDark = theme === "dark";
  const outerBg      = isDark ? "#1e293b" : "#dde1e7";
  const headerBg     = isDark ? "#161b22" : "#f1f5f9";
  const headerBorder = isDark ? "#30363d" : "#e2e8f0";
  const headerText   = isDark ? "#8b949e" : "#64748b";
  const badgeBg      = isDark ? "#0d1117" : "#e2e8f0";
  const badgeText    = isDark ? "#6e7681" : "#64748b";
  const badgeBorder  = isDark ? "#30363d" : "#d1d5db";
  const toggleActiveBg = isDark ? "rgba(99,102,241,0.2)" : "rgba(99,102,241,0.12)";
  const toggleBorder   = isDark ? "#30363d" : "#d1d5db";

  function ModeBtn({ mode, title, children }: { mode: PreviewMode; title: string; children: React.ReactNode }) {
    const active = previewMode === mode;
    return (
      <button
        type="button"
        title={title}
        onClick={() => setPreviewMode(mode)}
        style={{
          display: "flex", alignItems: "center", justifyContent: "center",
          width: "26px", height: "22px", borderRadius: "4px",
          border: active ? "1px solid #6366f1" : `1px solid ${toggleBorder}`,
          background: active ? toggleActiveBg : "transparent",
          color: active ? "#6366f1" : (isDark ? "#6e7681" : "#94a3b8"),
          cursor: "pointer", padding: 0,
        }}
      >
        {children}
      </button>
    );
  }

  return (
    <div className="flex flex-col h-full overflow-hidden" style={{ background: outerBg }}>
      {/* Pane header */}
      <div
        className="flex items-center justify-between px-4 flex-shrink-0 border-b"
        style={{ background: headerBg, borderColor: headerBorder, height: "38px" }}
      >
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full" style={{ background: "#22c55e" }} />
          <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: headerText }}>
            Preview
          </span>
        </div>
        <div className="flex items-center gap-2">
          {/* Scroll sync toggle */}
          <button
            type="button"
            title={scrollSync ? "Scroll sync on — click to disable" : "Scroll sync off — click to enable"}
            onClick={() => onScrollSyncChange(!scrollSync)}
            style={{
              display: "flex", alignItems: "center", justifyContent: "center",
              width: 26, height: 22, borderRadius: 4, padding: 0, cursor: "pointer",
              border: scrollSync ? "1px solid #6366f1" : `1px solid ${toggleBorder}`,
              background: scrollSync ? toggleActiveBg : "transparent",
              color: scrollSync ? "#6366f1" : (isDark ? "#6e7681" : "#94a3b8"),
            }}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M8 3H5a2 2 0 00-2 2v14a2 2 0 002 2h3"/><path d="M16 3h3a2 2 0 012 2v14a2 2 0 01-2 2h-3"/>
              <path d="M12 7v10"/><path d="M9 10l3-3 3 3"/><path d="M9 17l3 3 3-3"/>
            </svg>
          </button>
          {/* View mode toggle */}
          <div className="flex items-center gap-1">
            <ModeBtn mode="continuous" title="Continuous scroll">
              {/* single-scroll icon */}
              <svg width="11" height="13" viewBox="0 0 11 13" fill="none">
                <rect x="1" y="1" width="9" height="11" rx="1" stroke="currentColor" strokeWidth="1.5"/>
                <line x1="3" y1="4" x2="8" y2="4" stroke="currentColor" strokeWidth="1" strokeLinecap="round"/>
                <line x1="3" y1="6.5" x2="8" y2="6.5" stroke="currentColor" strokeWidth="1" strokeLinecap="round"/>
                <line x1="3" y1="9" x2="6" y2="9" stroke="currentColor" strokeWidth="1" strokeLinecap="round"/>
              </svg>
            </ModeBtn>
            <ModeBtn mode="paginated" title="Paginated (see page breaks)">
              {/* stacked-pages icon */}
              <svg width="11" height="13" viewBox="0 0 11 13" fill="none">
                <rect x="1" y="1" width="9" height="4.5" rx="1" stroke="currentColor" strokeWidth="1.5"/>
                <rect x="1" y="7.5" width="9" height="4.5" rx="1" stroke="currentColor" strokeWidth="1.5"/>
              </svg>
            </ModeBtn>
          </div>
          <span
            className="text-xs font-mono px-2 py-0.5 rounded"
            style={{ background: badgeBg, color: badgeText, border: `1px solid ${badgeBorder}` }}
          >
            {paperSize}
          </span>
        </div>
      </div>

      {/* Paper viewport — overflow-y scroll only, paper scales to fit width */}
      <div ref={viewportRef} className="flex-1 overflow-y-auto" style={{ background: outerBg }} onScroll={handleViewportScroll}>
        {!markdown.trim() ? (
          /* ── Empty state ── */
          <div style={{
            height: "100%", minHeight: "100%",
            display: "flex", flexDirection: "column",
            alignItems: "center", justifyContent: "center",
            padding: "24px", userSelect: "none",
          }}>
            {/* Glow halo */}
            <div style={{
              position: "absolute",
              width: 220, height: 220, borderRadius: "50%",
              background: isDark
                ? "radial-gradient(circle, rgba(34,197,94,0.06) 0%, transparent 70%)"
                : "radial-gradient(circle, rgba(34,197,94,0.05) 0%, transparent 70%)",
              pointerEvents: "none",
            }} />

            {/* SVG illustration: ghost PDF pages */}
            <svg width="110" height="100" viewBox="0 0 110 100" fill="none" style={{ marginBottom: 20, flexShrink: 0 }}>
              {/* Back page */}
              <rect x="22" y="14" width="52" height="68" rx="4"
                fill={isDark ? "rgba(34,197,94,0.05)" : "rgba(34,197,94,0.04)"}
                stroke={isDark ? "rgba(34,197,94,0.14)" : "rgba(34,197,94,0.12)"}
                strokeWidth="1.5" transform="rotate(-5 48 48)" />
              {/* Middle page */}
              <rect x="26" y="10" width="52" height="68" rx="4"
                fill={isDark ? "rgba(34,197,94,0.07)" : "rgba(34,197,94,0.06)"}
                stroke={isDark ? "rgba(34,197,94,0.18)" : "rgba(34,197,94,0.14)"}
                strokeWidth="1.5" transform="rotate(2 52 44)" />
              {/* Front page */}
              <rect x="29" y="8" width="52" height="68" rx="4"
                fill={isDark ? "#161b22" : "#ffffff"}
                stroke={isDark ? "#30363d" : "#e2e8f0"}
                strokeWidth="1.5" />
              {/* PDF label */}
              <rect x="36" y="16" width="22" height="8" rx="2"
                fill={isDark ? "rgba(34,197,94,0.12)" : "rgba(34,197,94,0.1)"} />
              <text x="47" y="23" fontSize="6" fontWeight="700" fontFamily="ui-monospace,monospace"
                fill="#22c55e" textAnchor="middle">PDF</text>
              {/* Ghost content lines */}
              {[
                { y: 32, w: 36 }, { y: 38, w: 28 }, { y: 44, w: 32 },
                { y: 50, w: 20 }, { y: 56, w: 30 }, { y: 62, w: 24 },
              ].map(({ y, w }) => (
                <rect key={y} x="36" y={y} width={w} height="3" rx="1.5"
                  fill={isDark ? "rgba(140,150,160,0.18)" : "rgba(100,116,139,0.13)"} />
              ))}
              {/* Eye badge */}
              <circle cx="81" cy="72" r="14"
                fill={isDark ? "#161b22" : "#ffffff"}
                stroke={isDark ? "#30363d" : "#e2e8f0"}
                strokeWidth="1.5" />
              <circle cx="81" cy="72" r="10" fill="url(#eyeGrad)" />
              <path d="M75 72 Q81 66 87 72 Q81 78 75 72Z" fill="white" fillOpacity="0.9" />
              <circle cx="81" cy="72" r="3" fill="url(#eyeGrad)" />
              <circle cx="81" cy="72" r="1.5" fill="white" />
              <defs>
                <linearGradient id="eyeGrad" x1="71" y1="62" x2="91" y2="82" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#4ade80" />
                  <stop offset="1" stopColor="#16a34a" />
                </linearGradient>
              </defs>
            </svg>

            {/* Title */}
            <p style={{
              margin: 0, marginBottom: 8,
              fontSize: 15, fontWeight: 700,
              color: isDark ? "#e6edf3" : "#1e293b",
              textAlign: "center",
              fontFamily: "ui-sans-serif, system-ui, sans-serif",
              letterSpacing: "-0.01em",
            }}>
              Live preview
            </p>
            <p style={{
              margin: 0, marginBottom: 22,
              fontSize: 12, lineHeight: 1.6,
              color: isDark ? "#6e7681" : "#94a3b8",
              textAlign: "center",
              fontFamily: "ui-sans-serif, system-ui, sans-serif",
              maxWidth: 230,
            }}>
              Your rendered document will appear here as you write Markdown on the left
            </p>

            {/* Settings pills */}
            <div style={{ display: "flex", gap: 8, marginBottom: 22 }}>
              {[
                {
                  icon: (
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="3" width="18" height="18" rx="2"/>
                    </svg>
                  ),
                  label: paperSize,
                },
                {
                  icon: (
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/>
                    </svg>
                  ),
                  label: font,
                },
              ].map(({ icon, label }) => (
                <div key={label} style={{
                  display: "flex", alignItems: "center", gap: 6,
                  padding: "5px 11px", borderRadius: 8,
                  border: `1px solid ${isDark ? "#21262d" : "#e2e8f0"}`,
                  background: isDark ? "rgba(22,27,34,0.8)" : "rgba(248,250,252,0.9)",
                  color: isDark ? "#8b949e" : "#64748b",
                  fontSize: 11.5, fontWeight: 500,
                  fontFamily: "ui-sans-serif, system-ui, sans-serif",
                }}>
                  {icon}
                  {label}
                </div>
              ))}
            </div>

            {/* Feature chips */}
            <div style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap", justifyContent: "center" }}>
              {["Math", "Diagrams", "Tables", "Export PDF"].map((tag, i, arr) => (
                <span key={tag} style={{ display: "flex", alignItems: "center", gap: 5 }}>
                  <span style={{
                    fontSize: 10, fontWeight: 500, letterSpacing: "0.02em",
                    color: isDark ? "#484f58" : "#94a3b8",
                    fontFamily: "ui-sans-serif, system-ui, sans-serif",
                  }}>{tag}</span>
                  {i < arr.length - 1 && (
                    <span style={{ fontSize: 9, color: isDark ? "#21262d" : "#cbd5e1" }}>·</span>
                  )}
                </span>
              ))}
            </div>
          </div>
        ) : (
          <div style={{ padding: 24, display: "flex", justifyContent: "center", alignItems: "flex-start", minHeight: "100%" }}>
            {/* Wrapper holds the scaled paper's visual space */}
            <div style={{ width: scaledW, height: scaledH, flexShrink: 0, position: "relative" }}>
              <div
                ref={paperRef}
                className="bg-white"
                style={{
                  width: widthPx,
                  minHeight: pageHeightPx,
                  padding: marginPx,
                  position: "absolute",
                  top: 0,
                  left: 0,
                  transformOrigin: "top left",
                  transform: `scale(${paperScale})`,
                  boxShadow: isDark
                    ? "0 0 0 1px rgba(0,0,0,0.1), 0 8px 40px rgba(0,0,0,0.35)"
                    : "0 0 0 1px rgba(0,0,0,0.06), 0 4px 24px rgba(0,0,0,0.1)",
                }}
              >
                <div ref={contentRef} className="preview-content" />

                {/* Page break indicators — only in paginated mode */}
                {previewMode === "paginated" && breakLines.map(({ y, pageNum }) => (
                  <div
                    key={y}
                    style={{
                      position: "absolute",
                      left: 0, right: 0,
                      top: y,
                      height: 1,
                      background: "rgba(99,102,241,0.35)",
                      pointerEvents: "none",
                      zIndex: 20,
                    }}
                  >
                    <div style={{
                      position: "absolute", inset: 0,
                      backgroundImage: "repeating-linear-gradient(90deg, rgba(99,102,241,0.5) 0px, rgba(99,102,241,0.5) 6px, transparent 6px, transparent 12px)",
                    }} />
                    <div style={{
                      position: "absolute", right: 0, top: 2,
                      fontSize: "9px",
                      fontFamily: "system-ui, sans-serif",
                      color: "#6366f1",
                      background: "rgba(238,240,255,0.95)",
                      padding: "1px 7px",
                      borderRadius: "0 0 5px 5px",
                      border: "1px solid rgba(99,102,241,0.25)",
                      borderTop: "none",
                      fontWeight: 600,
                      letterSpacing: "0.04em",
                    }}>
                      p.{pageNum}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
});

export default Preview;
