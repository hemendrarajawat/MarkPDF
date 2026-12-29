"use client";

import { useRef, useMemo, useEffect, useState, forwardRef, useImperativeHandle } from "react";

export interface EditorHandle {
  scrollTo: (pct: number) => void;
}

interface EditorProps {
  value: string;
  onChange: (v: string) => void;
  onOpenFile: (content: string, name: string) => void;
  theme: "dark" | "light";
  onUndo: () => void;
  onRedo: () => void;
  scrollSync: boolean;
  onEditorScroll: (pct: number) => void;
}

function wordCount(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

type InlineAction = "bold" | "italic" | "strikethrough" | "inline-code" | "link" | "image" | "math-inline";
type BlockAction  = "code-block" | "blockquote" | "hr" | "bullet" | "ordered" | "checkbox" | "table" | "math-block";

const Editor = forwardRef<EditorHandle, EditorProps>(function Editor({ value, onChange, onOpenFile, theme, onUndo, onRedo, scrollSync, onEditorScroll }, ref) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const words = useMemo(() => wordCount(value), [value]);
  const [headingDropOpen, setHeadingDropOpen] = useState(false);
  const [currentHeading, setCurrentHeading] = useState(0); // 0 = paragraph, 1-4 = H1-H4
  const headingRef = useRef<HTMLDivElement>(null);
  const headingBtnRef = useRef<HTMLButtonElement>(null);
  const headingDropRef = useRef<HTMLDivElement>(null);
  const [dropPos, setDropPos] = useState({ top: 0, left: 0 });

  // After onChange from toolbar, restore cursor + scroll, then sync heading indicator
  const pendingCursor = useRef<{ start: number; end: number; scrollTop: number } | null>(null);
  useEffect(() => {
    const p = pendingCursor.current;
    if (!p || !textareaRef.current) return;
    pendingCursor.current = null;
    textareaRef.current.focus();
    textareaRef.current.scrollTop = p.scrollTop;
    textareaRef.current.setSelectionRange(p.start, p.end);
    // Re-detect heading on the new cursor position after toolbar insert
    const ta = textareaRef.current;
    const lineStart = value.lastIndexOf("\n", ta.selectionStart - 1) + 1;
    const lineEnd = value.indexOf("\n", ta.selectionStart);
    const line = value.substring(lineStart, lineEnd === -1 ? value.length : lineEnd);
    const m = line.match(/^(#{1,4})\s/);
    setCurrentHeading(m ? m[1].length : 0);
  }, [value]);

  // Close heading dropdown on outside click (works even inside overflow:hidden parents)
  useEffect(() => {
    if (!headingDropOpen) return;
    function handler(e: MouseEvent) {
      const t = e.target as Node;
      const inBtn  = headingRef.current?.contains(t);
      const inDrop = headingDropRef.current?.contains(t);
      if (!inBtn && !inDrop) setHeadingDropOpen(false);
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [headingDropOpen]);

  // Scroll sync: expose scrollTo via ref; suppress echo events with follower timestamp
  const followerUntilRef = useRef(0);

  useImperativeHandle(ref, () => ({
    scrollTo(pct: number) {
      const el = textareaRef.current;
      if (!el) return;
      const max = el.scrollHeight - el.clientHeight;
      if (max <= 0) return;
      followerUntilRef.current = Date.now() + 100;
      el.scrollTop = pct * max;
    },
  }));

  function handleTextareaScroll(e: React.UIEvent<HTMLTextAreaElement>) {
    if (Date.now() < followerUntilRef.current) return;
    const el = e.currentTarget;
    const max = el.scrollHeight - el.clientHeight;
    if (max > 0) onEditorScroll(el.scrollTop / max);
  }

  function detectHeading() {
    const ta = textareaRef.current;
    if (!ta) return;
    const lineStart = value.lastIndexOf("\n", ta.selectionStart - 1) + 1;
    const lineEnd = value.indexOf("\n", ta.selectionStart);
    const line = value.substring(lineStart, lineEnd === -1 ? value.length : lineEnd);
    const m = line.match(/^(#{1,4})\s/);
    setCurrentHeading(m ? m[1].length : 0);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    const files = Array.from(e.dataTransfer.files).filter(
      f => f.name.endsWith(".md") || f.type === "text/markdown"
    );
    files.forEach(file => {
      const reader = new FileReader();
      reader.onload = (ev) => onOpenFile(ev.target?.result as string, file.name);
      reader.readAsText(file);
    });
  }

  function handleFileInput(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    files.forEach(file => {
      const reader = new FileReader();
      reader.onload = (ev) => onOpenFile(ev.target?.result as string, file.name);
      reader.readAsText(file);
    });
    e.target.value = "";
  }

  // ── Insert helpers ──

  function insertInline(before: string, after = "", placeholder = "text") {
    const ta = textareaRef.current;
    if (!ta) return;
    const scrollTop = ta.scrollTop;
    const start = ta.selectionStart, end = ta.selectionEnd;
    const selected = value.substring(start, end) || placeholder;
    const newVal = value.substring(0, start) + before + selected + after + value.substring(end);
    pendingCursor.current = { start: start + before.length, end: start + before.length + selected.length, scrollTop };
    onChange(newVal);
  }

  function insertLinePrefix(prefix: string) {
    const ta = textareaRef.current;
    if (!ta) return;
    const scrollTop = ta.scrollTop;
    const start = ta.selectionStart;
    const lineStart = value.lastIndexOf("\n", start - 1) + 1;
    const lineEnd = value.indexOf("\n", start);
    const end = lineEnd === -1 ? value.length : lineEnd;
    const line = value.substring(lineStart, end);
    const stripped = line.replace(/^(#{1,6}\s+|[-*]\s+(\[[ x]\]\s+)?|>\s*|\d+\.\s+)/, "");
    const newVal = value.substring(0, lineStart) + prefix + stripped + value.substring(end);
    const cp = lineStart + prefix.length + stripped.length;
    pendingCursor.current = { start: cp, end: cp, scrollTop };
    onChange(newVal);
  }

  function insertBlock(template: string) {
    const ta = textareaRef.current;
    if (!ta) return;
    const scrollTop = ta.scrollTop;
    const start = ta.selectionStart;
    const needsBefore = start > 0 && value[start - 1] !== "\n";
    const prefix = needsBefore ? "\n" : "";
    const newVal = value.substring(0, start) + prefix + template + "\n" + value.substring(start);
    const cp = start + prefix.length + template.length + 1;
    pendingCursor.current = { start: cp, end: cp, scrollTop };
    onChange(newVal);
  }

  function applyHeading(level: number) {
    setHeadingDropOpen(false);
    if (level === 0) {
      // Remove heading prefix
      const ta = textareaRef.current;
      if (!ta) return;
      const scrollTop = ta.scrollTop;
      const start = ta.selectionStart;
      const lineStart = value.lastIndexOf("\n", start - 1) + 1;
      const lineEnd = value.indexOf("\n", start);
      const end = lineEnd === -1 ? value.length : lineEnd;
      const line = value.substring(lineStart, end);
      const stripped = line.replace(/^#{1,6}\s*/, "");
      const newVal = value.substring(0, lineStart) + stripped + value.substring(end);
      const cp = Math.min(start, lineStart + stripped.length);
      pendingCursor.current = { start: cp, end: cp, scrollTop };
      onChange(newVal);
    } else {
      insertLinePrefix("#".repeat(level) + " ");
    }
    // Refocus textarea
    setTimeout(() => textareaRef.current?.focus(), 0);
  }

  function applyInline(action: InlineAction) {
    switch (action) {
      case "bold":         return insertInline("**", "**", "bold text");
      case "italic":       return insertInline("*", "*", "italic text");
      case "strikethrough":return insertInline("~~", "~~", "text");
      case "inline-code":  return insertInline("`", "`", "code");
      case "link":         return insertInline("[", "](url)", "link text");
      case "image":        return insertInline("![", "](url)", "alt text");
      case "math-inline":  return insertInline("$", "$", "E = mc^2");
    }
  }

  function applyBlock(action: BlockAction) {
    switch (action) {
      case "code-block":  return insertBlock("```\ncode\n```");
      case "blockquote":  return insertLinePrefix("> ");
      case "hr":          return insertBlock("---");
      case "bullet":      return insertLinePrefix("- ");
      case "ordered":     return insertLinePrefix("1. ");
      case "checkbox":    return insertLinePrefix("- [ ] ");
      case "table":       return insertBlock("| Column 1 | Column 2 | Column 3 |\n|----------|----------|----------|\n| Cell     | Cell     | Cell     |");
      case "math-block":  return insertBlock("$$\n\\int_{-\\infty}^{\\infty} e^{-x^2} dx = \\sqrt{\\pi}\n$$");
    }
  }

  // ── Theme tokens ──
  const isDark = theme === "dark";
  const headerBg      = isDark ? "#161b22" : "#f8fafc";
  const headerBorder  = isDark ? "#30363d" : "#e2e8f0";
  const headerText    = isDark ? "#8b949e" : "#64748b";
  const countText     = isDark ? "#484f58" : "#94a3b8";
  const editorBg      = isDark ? "#0d1117" : "#ffffff";
  const editorText    = isDark ? "#e6edf3" : "#1e293b";
  const scrollClass   = isDark ? "dark-scroll" : "";
  const toolbarBg     = isDark ? "#13181f" : "#f1f5f9";
  const toolbarBorder = isDark ? "#21262d" : "#e2e8f0";
  const btnColor      = isDark ? "#8b949e" : "#475569";
  const sepColor      = isDark ? "#21262d" : "#dde2ea";
  const dropBg        = isDark ? "#1c2128" : "#ffffff";
  const dropBorder    = isDark ? "#30363d" : "#d1d5db";
  const dropHover     = isDark ? "#2d333b" : "#f1f5f9";

  const headingLabel = currentHeading === 0 ? "Normal" : `H${currentHeading}`;

  const HEADING_OPTIONS = [
    { level: 0, label: "Normal",    size: "13px", weight: 400, hint: "¶" },
    { level: 1, label: "Heading 1", size: "17px", weight: 700, hint: "#" },
    { level: 2, label: "Heading 2", size: "15px", weight: 700, hint: "##" },
    { level: 3, label: "Heading 3", size: "13.5px", weight: 700, hint: "###" },
    { level: 4, label: "Heading 4", size: "12.5px", weight: 600, hint: "####" },
  ];

  function Sep() {
    return <div style={{ width: 1, height: 14, background: sepColor, flexShrink: 0, margin: "0 2px" }} />;
  }

  function Btn({
    title, onClick, children,
  }: { title: string; onClick: () => void; children: React.ReactNode }) {
    return (
      <button
        type="button"
        title={title}
        onMouseDown={(e) => e.preventDefault()}
        onClick={onClick}
        style={{
          display: "flex", alignItems: "center", justifyContent: "center",
          width: 26, height: 22, borderRadius: 4, cursor: "pointer",
          border: "none", background: "transparent", color: btnColor,
          flexShrink: 0, padding: 0,
        }}
        onMouseEnter={(e) => { e.currentTarget.style.background = isDark ? "rgba(99,102,241,0.15)" : "rgba(99,102,241,0.1)"; e.currentTarget.style.color = "#6366f1"; }}
        onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = btnColor; }}
      >
        {children}
      </button>
    );
  }

  return (
    <div
      className="flex flex-col h-full"
      style={{ background: editorBg }}
      onDrop={handleDrop}
      onDragOver={(e) => e.preventDefault()}
    >
      {/* Pane header */}
      <div
        className="flex items-center justify-between px-4 flex-shrink-0 border-b"
        style={{ background: headerBg, borderColor: headerBorder, height: "38px" }}
      >
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full" style={{ background: "#6366f1" }} />
          <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: headerText }}>
            Markdown
          </span>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-xs" style={{ color: countText }}>
            {words.toLocaleString()} {words === 1 ? "word" : "words"}
          </span>
          <label
            className="text-xs cursor-pointer flex items-center gap-1.5"
            style={{
              color: isDark ? "#c9d1d9" : "#475569",
              background: isDark ? "#21262d" : "#e2e8f0",
              border: `1px solid ${isDark ? "#30363d" : "#cbd5e1"}`,
              borderRadius: 5, padding: "2px 8px",
              fontWeight: 500,
            }}
            onMouseOver={(e) => { e.currentTarget.style.borderColor = "#6366f1"; e.currentTarget.style.color = "#6366f1"; }}
            onMouseOut={(e)  => { e.currentTarget.style.borderColor = isDark ? "#30363d" : "#cbd5e1"; e.currentTarget.style.color = isDark ? "#c9d1d9" : "#475569"; }}
          >
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/>
            </svg>
            Open file
            <input type="file" accept=".md,text/markdown" multiple className="hidden" onChange={handleFileInput} />
          </label>
        </div>
      </div>

      {/* ── Formatting toolbar ── */}
      <div
        className="flex items-center gap-0.5 px-2 flex-shrink-0 border-b overflow-x-auto"
        style={{ background: toolbarBg, borderColor: toolbarBorder, height: 34 }}
      >
        {/* Undo / Redo */}
        <Btn title="Undo (Ctrl+Z)" onClick={onUndo}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 7v6h6"/><path d="M21 17a9 9 0 00-9-9 9 9 0 00-6 2.3L3 13"/>
          </svg>
        </Btn>
        <Btn title="Redo (Ctrl+Y)" onClick={onRedo}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 7v6h-6"/><path d="M3 17a9 9 0 019-9 9 9 0 016 2.3L21 13"/>
          </svg>
        </Btn>

        <Sep />

        {/* Heading dropdown */}
        <div ref={headingRef} style={{ position: "relative", flexShrink: 0 }}>
          <button
            ref={headingBtnRef}
            type="button"
            onClick={() => {
              if (!headingDropOpen && headingBtnRef.current) {
                const rect = headingBtnRef.current.getBoundingClientRect();
                setDropPos({ top: rect.bottom + 4, left: rect.left });
              }
              setHeadingDropOpen((v) => !v);
            }}
            style={{
              display: "flex", alignItems: "center", gap: 4, height: 22,
              padding: "0 6px 0 8px", borderRadius: 4, cursor: "pointer",
              border: headingDropOpen ? "1px solid #6366f1" : `1px solid ${dropBorder}`,
              background: headingDropOpen ? (isDark ? "rgba(99,102,241,0.15)" : "rgba(99,102,241,0.1)") : "transparent",
              color: headingDropOpen ? "#6366f1" : btnColor,
              fontSize: 11, fontWeight: 600, whiteSpace: "nowrap",
            }}
          >
            {headingLabel}
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <polyline points="6 9 12 15 18 9"/>
            </svg>
          </button>
          {headingDropOpen && (
            <div ref={headingDropRef} style={{
              position: "fixed", top: dropPos.top, left: dropPos.left, zIndex: 9999,
              background: dropBg, border: `1px solid ${dropBorder}`, borderRadius: 8,
              boxShadow: "0 8px 24px rgba(0,0,0,0.15), 0 2px 8px rgba(0,0,0,0.1)",
              minWidth: 180, padding: "4px 0", overflow: "hidden",
            }}>
              {HEADING_OPTIONS.map(({ level, label, size, weight, hint }) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => applyHeading(level)}
                  style={{
                    display: "flex", alignItems: "center", justifyContent: "space-between",
                    width: "100%", padding: "7px 14px", border: "none", cursor: "pointer",
                    background: currentHeading === level ? (isDark ? "rgba(99,102,241,0.15)" : "rgba(99,102,241,0.08)") : "transparent",
                    color: currentHeading === level ? "#6366f1" : (isDark ? "#e6edf3" : "#1e293b"),
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = dropHover)}
                  onMouseLeave={(e) => (e.currentTarget.style.background = currentHeading === level ? (isDark ? "rgba(99,102,241,0.15)" : "rgba(99,102,241,0.08)") : "transparent")}
                >
                  <span style={{ fontSize: size, fontWeight: weight }}>{label}</span>
                  <span style={{ fontSize: 10, color: isDark ? "#484f58" : "#94a3b8", fontFamily: "monospace" }}>{hint}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <Sep />

        {/* Inline: B I S */}
        <Btn title="Bold (Ctrl+B)" onClick={() => applyInline("bold")}>
          <span style={{ fontSize: 13, fontWeight: 800, fontFamily: "ui-sans-serif, system-ui, sans-serif", lineHeight: 1 }}>B</span>
        </Btn>
        <Btn title="Italic (Ctrl+I)" onClick={() => applyInline("italic")}>
          <span style={{ fontSize: 13, fontStyle: "italic", fontWeight: 700, fontFamily: "Georgia, 'Times New Roman', serif", lineHeight: 1 }}>I</span>
        </Btn>
        <Btn title="Strikethrough" onClick={() => applyInline("strikethrough")}>
          <span style={{ fontSize: 12, textDecoration: "line-through", fontFamily: "ui-sans-serif, system-ui, sans-serif", lineHeight: 1 }}>S</span>
        </Btn>

        <Sep />

        {/* Code */}
        <Btn title="Inline code" onClick={() => applyInline("inline-code")}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>
          </svg>
        </Btn>
        <Btn title="Code block" onClick={() => applyBlock("code-block")}>
          <svg width="13" height="12" viewBox="0 0 26 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="2" y="3" width="22" height="18" rx="2"/><polyline points="8 10 5 13 8 16"/><polyline points="14 10 17 13 14 16"/>
          </svg>
        </Btn>

        <Sep />

        {/* Block: quote, hr */}
        <Btn title="Blockquote" onClick={() => applyBlock("blockquote")}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
            <path d="M3 21c3 0 7-1 7-8V5c0-1.25-.756-2.017-2-2H4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V20c0 1 0 1 1 1z"/>
            <path d="M15 21c3 0 7-1 7-8V5c0-1.25-.757-2.017-2-2h-4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2h.75c0 2.25.25 4-2.75 4v3c0 1 0 1 1 1z"/>
          </svg>
        </Btn>
        <Btn title="Horizontal rule" onClick={() => applyBlock("hr")}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <line x1="3" y1="12" x2="21" y2="12"/>
          </svg>
        </Btn>

        <Sep />

        {/* Lists */}
        <Btn title="Bullet list" onClick={() => applyBlock("bullet")}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="9" y1="6" x2="20" y2="6"/><line x1="9" y1="12" x2="20" y2="12"/><line x1="9" y1="18" x2="20" y2="18"/>
            <circle cx="4" cy="6" r="1.5" fill="currentColor" stroke="none"/>
            <circle cx="4" cy="12" r="1.5" fill="currentColor" stroke="none"/>
            <circle cx="4" cy="18" r="1.5" fill="currentColor" stroke="none"/>
          </svg>
        </Btn>
        <Btn title="Numbered list" onClick={() => applyBlock("ordered")}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="10" y1="6" x2="21" y2="6"/><line x1="10" y1="12" x2="21" y2="12"/><line x1="10" y1="18" x2="21" y2="18"/>
            <path d="M4 6h1v4" stroke="currentColor" strokeWidth="1.5"/><path d="M4 10h2" stroke="currentColor" strokeWidth="1.5"/>
            <path d="M6 18H4c0-1 2-2 2-3s-1-1.5-2-1" stroke="currentColor" strokeWidth="1.5"/>
          </svg>
        </Btn>
        <Btn title="Task list" onClick={() => applyBlock("checkbox")}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="5" width="6" height="6" rx="1"/>
            <polyline points="4 8 6 10 9 6" strokeWidth="1.8"/>
            <line x1="13" y1="8" x2="21" y2="8"/>
            <rect x="3" y="15" width="6" height="6" rx="1"/>
            <line x1="13" y1="18" x2="21" y2="18"/>
          </svg>
        </Btn>

        <Sep />

        {/* Insert */}
        <Btn title="Insert table" onClick={() => applyBlock("table")}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="3" width="18" height="18" rx="2"/>
            <line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/>
            <line x1="9" y1="3" x2="9" y2="21"/><line x1="15" y1="3" x2="15" y2="21"/>
          </svg>
        </Btn>
        <Btn title="Insert link" onClick={() => applyInline("link")}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
            <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
          </svg>
        </Btn>
        <Btn title="Insert image" onClick={() => applyInline("image")}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/>
            <polyline points="21 15 16 10 5 21"/>
          </svg>
        </Btn>
        <Btn title="Insert math (KaTeX)" onClick={() => applyInline("math-inline")}>
          <span style={{ fontSize: 11, fontWeight: 600 }}>∑</span>
        </Btn>
      </div>

      {/* Editor textarea + empty state */}
      <div className="flex-1 relative min-h-0">
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.ctrlKey || e.metaKey) {
              if (e.key === "z" && !e.shiftKey) { e.preventDefault(); onUndo(); }
              else if (e.key === "y" || (e.key === "z" && e.shiftKey)) { e.preventDefault(); onRedo(); }
            }
          }}
          onKeyUp={detectHeading}
          onClick={detectHeading}
          onScroll={handleTextareaScroll}
          spellCheck={false}
          className={`absolute inset-0 w-full h-full resize-none p-5 outline-none overflow-y-auto ${scrollClass}`}
          style={{
            background: "transparent", color: editorText, caretColor: "#6366f1",
            fontFamily: "'Roboto Mono', 'Cascadia Code', 'Fira Code', ui-monospace, monospace",
            fontSize: "13px", lineHeight: "1.75", tabSize: 2,
            zIndex: 1,
          }}
        />

        {/* Empty state illustration */}
        {!value && (
          <div style={{
            position: "absolute", inset: 0,
            display: "flex", flexDirection: "column",
            alignItems: "center", justifyContent: "center",
            background: editorBg,
            pointerEvents: "none", userSelect: "none",
            zIndex: 0, padding: "24px",
          }}>
            {/* Dashed drop-zone border */}
            <div style={{
              position: "absolute", inset: 16, borderRadius: 14,
              border: `1.5px dashed ${isDark ? "rgba(99,102,241,0.22)" : "rgba(99,102,241,0.2)"}`,
            }} />

            {/* Glow halo */}
            <div style={{
              position: "absolute",
              width: 220, height: 220,
              borderRadius: "50%",
              background: isDark
                ? "radial-gradient(circle, rgba(99,102,241,0.07) 0%, transparent 70%)"
                : "radial-gradient(circle, rgba(99,102,241,0.06) 0%, transparent 70%)",
            }} />

            {/* SVG illustration: upload cloud + doc */}
            <svg width="96" height="96" viewBox="0 0 96 96" fill="none" style={{ marginBottom: 20, flexShrink: 0 }}>
              {/* Cloud upload */}
              <circle cx="48" cy="48" r="40" fill={isDark ? "rgba(99,102,241,0.08)" : "rgba(99,102,241,0.07)"} />
              <circle cx="48" cy="48" r="40" stroke={isDark ? "rgba(99,102,241,0.18)" : "rgba(99,102,241,0.15)"} strokeWidth="1.5" />
              {/* Document body */}
              <rect x="30" y="28" width="26" height="34" rx="3" fill={isDark ? "#1c2128" : "#ffffff"} stroke={isDark ? "#30363d" : "#d1d5db"} strokeWidth="1.5" />
              {/* Dog-ear */}
              <path d="M50 28 L56 34 L50 34 Z" fill={isDark ? "#30363d" : "#d1d5db"} />
              <rect x="30" y="28" width="20" height="34" rx="3" fill={isDark ? "#1c2128" : "#ffffff"} />
              <path d="M30 28 h16 l6 6 v28 a3 3 0 01-3 3 H33 a3 3 0 01-3-3 V31 a3 3 0 013-3z" fill={isDark ? "#1c2128" : "#ffffff"} stroke={isDark ? "#30363d" : "#d1d5db"} strokeWidth="1.5" />
              <path d="M46 28 v6 h6" fill="none" stroke={isDark ? "#30363d" : "#d1d5db"} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              {/* MD text on doc */}
              <text x="38" y="43" fontSize="7" fontWeight="800" fontFamily="ui-monospace,monospace" fill="#6366f1" textAnchor="middle">MD</text>
              {/* Skeleton lines */}
              <rect x="34" y="48" width="14" height="2.5" rx="1.25" fill={isDark ? "rgba(140,150,160,0.25)" : "rgba(100,116,139,0.18)"} />
              <rect x="34" y="53" width="10" height="2.5" rx="1.25" fill={isDark ? "rgba(140,150,160,0.2)" : "rgba(100,116,139,0.14)"} />
              <rect x="34" y="58" width="12" height="2.5" rx="1.25" fill={isDark ? "rgba(140,150,160,0.17)" : "rgba(100,116,139,0.11)"} />
              {/* Upload arrow */}
              <circle cx="64" cy="58" r="12" fill="url(#uploadGrad)" />
              <path d="M64 65 V51" stroke="white" strokeWidth="2" strokeLinecap="round" />
              <path d="M59 56 L64 51 L69 56" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              <defs>
                <linearGradient id="uploadGrad" x1="56" y1="46" x2="76" y2="70" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#818cf8" />
                  <stop offset="1" stopColor="#4f46e5" />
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
              Drop files or start writing
            </p>
            <p style={{
              margin: 0, marginBottom: 22,
              fontSize: 12, lineHeight: 1.6,
              color: isDark ? "#6e7681" : "#94a3b8",
              textAlign: "center",
              fontFamily: "ui-sans-serif, system-ui, sans-serif",
              maxWidth: 240,
            }}>
              Drag & drop one or more{" "}
              <span style={{
                fontFamily: "ui-monospace, monospace", fontSize: 11,
                background: isDark ? "rgba(99,102,241,0.14)" : "rgba(99,102,241,0.09)",
                color: "#6366f1", borderRadius: 3, padding: "1px 5px",
              }}>.md</span>{" "}
              files, or click <strong style={{ color: isDark ? "#c9d1d9" : "#475569", fontWeight: 600 }}>Open file</strong> above
            </p>

            {/* Action hints */}
            <div style={{ display: "flex", gap: 8, marginBottom: 22 }}>
              {[
                { icon: "↑", label: "Open file" },
                { icon: "✎", label: "Type Markdown" },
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
                  <span style={{ fontSize: 13, lineHeight: 1 }}>{icon}</span>
                  {label}
                </div>
              ))}
            </div>

            {/* Capability chips */}
            <div style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap", justifyContent: "center" }}>
              {["GFM", "KaTeX", "Mermaid", "Syntax hi-lite"].map((tag, i, arr) => (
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
        )}
      </div>
    </div>
  );
});

export default Editor;
