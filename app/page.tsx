"use client";

import { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import Toolbar from "@/components/Toolbar";
import SettingsModal, { type PaperSize } from "@/components/SettingsModal";
import { DEFAULT_FONT } from "@/lib/fonts";
import type { EditorHandle } from "@/components/Editor";
import type { PreviewHandle } from "@/components/Preview";

const Editor  = dynamic(() => import("@/components/Editor"),  { ssr: false });
const Preview = dynamic(() => import("@/components/Preview"), { ssr: false });

const SAMPLE_MARKDOWN = `# MD → PDF Converter

A self-hosted Markdown to PDF converter with live preview.

## Features

- **GitHub Flavored Markdown** — tables, task lists, strikethrough
- **Syntax highlighting** — code blocks with language support
- **KaTeX math** — inline $E = mc^2$ and display math
- **Mermaid diagrams** — flowcharts, sequence, Gantt, and more
- **Custom CSS** — full control over fonts and styles

## Code Example

\`\`\`python
def fibonacci(n: int) -> list[int]:
    a, b = 0, 1
    result = []
    for _ in range(n):
        result.append(a)
        a, b = b, a + b
    return result

print(fibonacci(10))
\`\`\`

## Math

Euler's identity: $e^{i\\pi} + 1 = 0$

$$
\\int_{-\\infty}^{\\infty} e^{-x^2} \\, dx = \\sqrt{\\pi}
$$

## Mermaid Diagram

\`\`\`mermaid
flowchart LR
    A[Markdown] --> B[Parser]
    B --> C[HTML]
    C --> D[Puppeteer]
    D --> E[PDF]
\`\`\`

## Table

| Feature | Supported | Notes |
|---|---|---|
| GFM | ✅ | Tables, task lists, strikethrough |
| Mermaid | ✅ | Flowcharts, sequence, Gantt |
| KaTeX | ✅ | Inline and display math |
| Custom CSS | ✅ | Override any style |

## Task List

- [x] GFM support
- [x] Syntax highlighting
- [x] Math rendering
- [ ] Dark mode theme
`;

interface Tab {
  id: string;
  name: string;
  markdown: string;
  history: string[];
  historyIdx: number;
}

function makeTab(name = "Untitled.md", markdown = ""): Tab {
  const id = crypto.randomUUID();
  return { id, name, markdown, history: [markdown], historyIdx: 0 };
}

type Theme = "dark" | "light";

const _initialTab = makeTab("Untitled.md", SAMPLE_MARKDOWN);

export default function Home() {
  const [tabs, setTabs]         = useState<Tab[]>([_initialTab]);
  const [activeId, setActiveId] = useState<string>(_initialTab.id);

  const [font, setFont]                   = useState(DEFAULT_FONT);
  const [paperSize, setPaperSize]         = useState<PaperSize>("A4");
  const [customCss, setCustomCss]         = useState("");
  const [downloading, setDownloading]     = useState(false);
  const [theme, setTheme]                 = useState<Theme>(() => {
    if (typeof window === "undefined") return "light";
    const saved = localStorage.getItem("markpdf-theme");
    return saved === "dark" ? "dark" : "light";
  });
  const [margin, setMargin]               = useState(10);
  const [showLineNumbers, setShowLineNumbers] = useState(false);
  const [settingsOpen, setSettingsOpen]   = useState(false);
  const [scrollSync, setScrollSync]       = useState(true);

  // Toast
  const [toast, setToast] = useState<{ id: number; message: string; detail: string } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function showToast(message: string, detail: string) {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), message, detail });
    toastTimerRef.current = setTimeout(() => setToast(null), 3800);
  }

  function dismissToast() {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast(null);
  }

  // Direct refs to child scroll functions — no React state involved
  const editorRef  = useRef<EditorHandle>(null);
  const previewRef = useRef<PreviewHandle>(null);

  function handleThemeChange(t: Theme) {
    setTheme(t);
    localStorage.setItem("markpdf-theme", t);
  }

  const activeTab = tabs.find(t => t.id === activeId) ?? tabs[0];

  function updateActiveTab(updater: (t: Tab) => Tab) {
    setTabs(prev => prev.map(t => t.id === activeId ? updater(t) : t));
  }

  function handleMarkdownChange(val: string) {
    updateActiveTab(t => {
      let hist = t.history.slice(0, t.historyIdx + 1);
      hist.push(val);
      if (hist.length > 200) hist = hist.slice(hist.length - 200);
      return { ...t, markdown: val, history: hist, historyIdx: hist.length - 1 };
    });
  }

  function handleUndo() {
    updateActiveTab(t => {
      if (t.historyIdx <= 0) return t;
      const idx = t.historyIdx - 1;
      return { ...t, historyIdx: idx, markdown: t.history[idx] };
    });
  }

  function handleRedo() {
    updateActiveTab(t => {
      if (t.historyIdx >= t.history.length - 1) return t;
      const idx = t.historyIdx + 1;
      return { ...t, historyIdx: idx, markdown: t.history[idx] };
    });
  }

  function handleEditorScroll(pct: number) {
    if (!scrollSync) return;
    previewRef.current?.scrollTo(pct);
  }

  function handlePreviewScroll(pct: number) {
    if (!scrollSync) return;
    editorRef.current?.scrollTo(pct);
  }

  function handleOpenFile(content: string, name: string) {
    const tab = makeTab(name, content);
    setTabs(prev => [...prev, tab]);
    setActiveId(tab.id);
  }

  function handleNewTab() {
    const tab = makeTab("Untitled.md", "");
    setTabs(prev => [...prev, tab]);
    setActiveId(tab.id);
  }

  function handleCloseTab(id: string) {
    if (tabs.length === 1) {
      const fresh = makeTab("Untitled.md", SAMPLE_MARKDOWN);
      setTabs([fresh]);
      setActiveId(fresh.id);
      return;
    }
    const idx = tabs.findIndex(t => t.id === id);
    const next = tabs.filter(t => t.id !== id);
    setTabs(next);
    if (id === activeId) {
      setActiveId(next[Math.min(idx, next.length - 1)].id);
    }
  }

  function handleReset() {
    setFont(DEFAULT_FONT);
    setPaperSize("A4");
    setMargin(10);
    setCustomCss("");
    setShowLineNumbers(false);
  }

  async function handleDownload() {
    if (!activeTab.markdown.trim()) {
      showToast("Nothing to export", "Write some Markdown content first, then export to PDF.");
      return;
    }
    setDownloading(true);
    try {
      const markdown = activeTab.markdown;
      const res = await fetch("/api/generate-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markdown, font, customCss, paperSize, margin, showLineNumbers }),
      });
      if (!res.ok) throw new Error("PDF generation failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = activeTab.name.replace(/\.md$/i, "") + ".pdf";
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error(err);
      alert("Failed to generate PDF. See console for details.");
    } finally {
      setDownloading(false);
    }
  }

  const isDark = theme === "dark";
  const rootBg       = isDark ? "#0d1117" : "#f1f5f9";
  const dividerColor = isDark ? "#30363d" : "#e2e8f0";
  const tabBarBg     = isDark ? "#0d1117" : "#f1f5f9";
  const tabBg        = isDark ? "#161b22" : "#ffffff";
  const tabActiveBg  = isDark ? "#1c2128" : "#ffffff";
  const tabBorder    = isDark ? "#30363d" : "#e2e8f0";
  const tabText      = isDark ? "#8b949e" : "#64748b";
  const tabActiveText= isDark ? "#e6edf3" : "#1e293b";
  const tabHoverBg   = isDark ? "#1c2128" : "#f8fafc";

  return (
    <div className="flex flex-col h-screen overflow-hidden" style={{ background: rootBg }}>
      <Toolbar
        font={font}
        paperSize={paperSize}
        onDownload={handleDownload}
        downloading={downloading}
        isEmpty={!activeTab.markdown.trim()}
        theme={theme}
        onThemeChange={handleThemeChange}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {/* Tab bar */}
      <div
        className="flex items-end flex-shrink-0 overflow-x-auto"
        style={{
          background: tabBarBg,
          borderBottom: `1px solid ${tabBorder}`,
          height: 36,
          gap: 0,
          paddingLeft: 12,
          paddingRight: 8,
        }}
      >
        {tabs.map(tab => {
          const isActive = tab.id === activeId;
          return (
            <div
              key={tab.id}
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveId(tab.id)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                height: 32,
                padding: "0 10px 0 12px",
                cursor: "pointer",
                flexShrink: 0,
                maxWidth: 200,
                borderRadius: "6px 6px 0 0",
                marginRight: 2,
                background: isActive ? tabActiveBg : "transparent",
                border: isActive ? `1px solid ${tabBorder}` : "1px solid transparent",
                borderBottom: isActive ? `1px solid ${tabActiveBg}` : "1px solid transparent",
                marginBottom: isActive ? -1 : 0,
                position: "relative",
                zIndex: isActive ? 1 : 0,
                transition: "background 0.1s",
              }}
              onMouseEnter={e => {
                if (!isActive) (e.currentTarget as HTMLDivElement).style.background = tabHoverBg;
              }}
              onMouseLeave={e => {
                if (!isActive) (e.currentTarget as HTMLDivElement).style.background = "transparent";
              }}
            >
              {/* File icon */}
              <svg
                width="11" height="11"
                viewBox="0 0 24 24"
                fill="none"
                stroke={isActive ? "#6366f1" : tabText}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ flexShrink: 0 }}
              >
                <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/>
                <polyline points="14 2 14 8 20 8"/>
              </svg>
              <span
                style={{
                  fontSize: 12,
                  fontWeight: isActive ? 600 : 400,
                  color: isActive ? tabActiveText : tabText,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  flex: 1,
                  minWidth: 0,
                }}
              >
                {tab.name}
              </span>
              <button
                type="button"
                onClick={e => { e.stopPropagation(); handleCloseTab(tab.id); }}
                title="Close tab"
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 16,
                  height: 16,
                  borderRadius: 3,
                  border: "none",
                  background: "transparent",
                  color: tabText,
                  cursor: "pointer",
                  flexShrink: 0,
                  padding: 0,
                  opacity: 0.7,
                }}
                onMouseEnter={e => {
                  (e.currentTarget as HTMLButtonElement).style.background = isDark ? "rgba(240,70,70,0.15)" : "rgba(220,38,38,0.1)";
                  (e.currentTarget as HTMLButtonElement).style.color = "#ef4444";
                  (e.currentTarget as HTMLButtonElement).style.opacity = "1";
                }}
                onMouseLeave={e => {
                  (e.currentTarget as HTMLButtonElement).style.background = "transparent";
                  (e.currentTarget as HTMLButtonElement).style.color = tabText;
                  (e.currentTarget as HTMLButtonElement).style.opacity = "0.7";
                }}
              >
                <svg width="8" height="8" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <line x1="1" y1="1" x2="11" y2="11"/><line x1="11" y1="1" x2="1" y2="11"/>
                </svg>
              </button>
            </div>
          );
        })}

        {/* New tab button */}
        <button
          type="button"
          onClick={handleNewTab}
          title="New tab"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 26,
            height: 26,
            borderRadius: 5,
            border: `1px solid ${tabBorder}`,
            background: "transparent",
            color: tabText,
            cursor: "pointer",
            flexShrink: 0,
            marginLeft: 4,
            alignSelf: "center",
          }}
          onMouseEnter={e => {
            (e.currentTarget as HTMLButtonElement).style.borderColor = "#6366f1";
            (e.currentTarget as HTMLButtonElement).style.color = "#6366f1";
          }}
          onMouseLeave={e => {
            (e.currentTarget as HTMLButtonElement).style.borderColor = tabBorder;
            (e.currentTarget as HTMLButtonElement).style.color = tabText;
          }}
        >
          <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <line x1="6" y1="1" x2="6" y2="11"/><line x1="1" y1="6" x2="11" y2="6"/>
          </svg>
        </button>
      </div>

      <div className="flex flex-1 overflow-hidden p-3 gap-3">
        <div
          className="flex-1 overflow-hidden flex flex-col rounded-xl"
          style={{
            border: `1px solid ${dividerColor}`,
            boxShadow: isDark ? "0 2px 8px rgba(0,0,0,0.3)" : "0 1px 4px rgba(0,0,0,0.07)",
          }}
        >
          <Editor
            key={activeId}
            ref={editorRef}
            value={activeTab.markdown}
            onChange={handleMarkdownChange}
            onOpenFile={handleOpenFile}
            onUndo={handleUndo}
            onRedo={handleRedo}
            scrollSync={scrollSync}
            onEditorScroll={handleEditorScroll}
            theme={theme}
          />
        </div>
        <div
          className="flex-1 overflow-hidden flex flex-col rounded-xl"
          style={{
            border: `1px solid ${dividerColor}`,
            boxShadow: isDark ? "0 2px 8px rgba(0,0,0,0.3)" : "0 1px 4px rgba(0,0,0,0.07)",
          }}
        >
          <Preview
            key={activeId}
            ref={previewRef}
            markdown={activeTab.markdown}
            font={font}
            customCss={customCss}
            paperSize={paperSize}
            margin={margin}
            showLineNumbers={showLineNumbers}
            theme={theme}
            scrollSync={scrollSync}
            onScrollSyncChange={setScrollSync}
            onPreviewScroll={handlePreviewScroll}
          />
        </div>
      </div>

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        font={font}
        paperSize={paperSize}
        margin={margin}
        customCss={customCss}
        showLineNumbers={showLineNumbers}
        onFontChange={setFont}
        onPaperSizeChange={setPaperSize}
        onMarginChange={setMargin}
        onCssChange={setCustomCss}
        onLineNumbersChange={setShowLineNumbers}
        onReset={handleReset}
        theme={theme}
      />

      {/* Toast notification */}
      {toast && (
        <div
          key={toast.id}
          style={{
            position: "fixed",
            bottom: 24,
            right: 24,
            zIndex: 9999,
            animation: "toast-slide-up 0.24s cubic-bezier(0.16,1,0.3,1) both",
          }}
        >
          <style>{`
            @keyframes toast-slide-up {
              from { transform: translateY(12px); opacity: 0; }
              to   { transform: translateY(0);    opacity: 1; }
            }
          `}</style>
          <div
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: 12,
              minWidth: 300,
              maxWidth: 380,
              padding: "14px 16px",
              borderRadius: 12,
              background: isDark ? "#1c2128" : "#ffffff",
              border: `1px solid ${isDark ? "#30363d" : "#e2e8f0"}`,
              boxShadow: isDark
                ? "0 8px 32px rgba(0,0,0,0.5), 0 2px 8px rgba(0,0,0,0.3)"
                : "0 8px 32px rgba(0,0,0,0.12), 0 2px 8px rgba(0,0,0,0.06)",
            }}
          >
            {/* Warning icon */}
            <div style={{
              flexShrink: 0,
              width: 32,
              height: 32,
              borderRadius: 8,
              background: isDark ? "rgba(251,191,36,0.12)" : "rgba(251,191,36,0.1)",
              border: `1px solid ${isDark ? "rgba(251,191,36,0.2)" : "rgba(251,191,36,0.2)"}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" stroke="#f59e0b" fill="rgba(251,191,36,0.15)" />
                <line x1="12" y1="9" x2="12" y2="13" stroke="#f59e0b" />
                <line x1="12" y1="17" x2="12.01" y2="17" stroke="#f59e0b" strokeWidth="2.5" />
              </svg>
            </div>

            {/* Text */}
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{
                margin: 0,
                marginBottom: 2,
                fontSize: 13,
                fontWeight: 600,
                color: isDark ? "#e6edf3" : "#1e293b",
                fontFamily: "ui-sans-serif, system-ui, sans-serif",
                lineHeight: 1.3,
              }}>
                {toast.message}
              </p>
              <p style={{
                margin: 0,
                fontSize: 12,
                color: isDark ? "#6e7681" : "#64748b",
                fontFamily: "ui-sans-serif, system-ui, sans-serif",
                lineHeight: 1.5,
              }}>
                {toast.detail}
              </p>
            </div>

            {/* Close button */}
            <button
              type="button"
              onClick={dismissToast}
              style={{
                flexShrink: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: 22,
                height: 22,
                borderRadius: 5,
                border: "none",
                background: "transparent",
                color: isDark ? "#484f58" : "#94a3b8",
                cursor: "pointer",
                padding: 0,
                marginTop: 1,
              }}
              onMouseEnter={e => {
                (e.currentTarget as HTMLButtonElement).style.background = isDark ? "#21262d" : "#f1f5f9";
                (e.currentTarget as HTMLButtonElement).style.color = isDark ? "#8b949e" : "#64748b";
              }}
              onMouseLeave={e => {
                (e.currentTarget as HTMLButtonElement).style.background = "transparent";
                (e.currentTarget as HTMLButtonElement).style.color = isDark ? "#484f58" : "#94a3b8";
              }}
            >
              <svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <line x1="1" y1="1" x2="11" y2="11"/><line x1="11" y1="1" x2="1" y2="11"/>
              </svg>
            </button>
          </div>

          {/* Progress bar */}
          <div style={{
            height: 2,
            borderRadius: "0 0 12px 12px",
            overflow: "hidden",
            background: isDark ? "#21262d" : "#f1f5f9",
          }}>
            <div style={{
              height: "100%",
              background: "linear-gradient(90deg, #f59e0b, #fbbf24)",
              animation: "toast-progress 3.8s linear forwards",
            }} />
            <style>{`
              @keyframes toast-progress {
                from { width: 100%; }
                to   { width: 0%;   }
              }
            `}</style>
          </div>
        </div>
      )}
    </div>
  );
}
