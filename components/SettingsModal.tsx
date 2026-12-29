"use client";

import { useEffect, useRef } from "react";
import { FONT_CATEGORIES, type Font } from "@/lib/fonts";

function Section({ title, color, dividerColor }: { title: string; color: string; dividerColor: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "20px 0 12px" }}>
      <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color }}>
        {title}
      </span>
      <div style={{ flex: 1, height: 1, background: dividerColor }} />
    </div>
  );
}

function Field({ label, labelColor, children }: { label: string; labelColor: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ fontSize: 12, fontWeight: 500, color: labelColor, marginBottom: 6 }}>{label}</div>
      {children}
    </div>
  );
}

export type PaperSize = "A4" | "A3" | "A5" | "Letter" | "Legal" | "Tabloid" | "Executive";

export const PAPER_OPTIONS: { value: PaperSize; label: string; desc: string }[] = [
  { value: "A4",        label: "A4",        desc: "210 × 297 mm" },
  { value: "A3",        label: "A3",        desc: "297 × 420 mm" },
  { value: "A5",        label: "A5",        desc: "148 × 210 mm" },
  { value: "Letter",    label: "Letter",    desc: "8.5 × 11 in" },
  { value: "Legal",     label: "Legal",     desc: "8.5 × 14 in" },
  { value: "Tabloid",   label: "Tabloid",   desc: "11 × 17 in" },
  { value: "Executive", label: "Executive", desc: "7.25 × 10.5 in" },
];

export const MARGIN_OPTIONS = [
  { value: 5,  label: "5 mm",  desc: "Tight" },
  { value: 10, label: "10 mm", desc: "Narrow" },
  { value: 15, label: "15 mm", desc: "Compact" },
  { value: 20, label: "20 mm", desc: "Normal" },
  { value: 25, label: "25 mm", desc: "Comfortable" },
  { value: 30, label: "30 mm", desc: "Wide" },
  { value: 40, label: "40 mm", desc: "Very Wide" },
];

const CSS_TEMPLATE = `/* Custom CSS — overrides built-in defaults.
   .preview-content is the root (replaces 'body'). */

/* .preview-content { font-size: 16px; line-height: 1.8; }
.preview-content h1 { color: #1d4ed8; border-color: #bfdbfe; }
.preview-content h2 { color: #1e40af; }
.preview-content a  { color: #7c3aed; }
.preview-content blockquote { border-color: #22c55e; background: #f0fdf4; }
.preview-content code { font-size: 0.8em; color: #0f766e; }
.preview-content pre  { background: #0f172a; border-color: #1e293b; }
.preview-content th   { background: #eff6ff; color: #1e40af; } */`;

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  font: Font;
  paperSize: PaperSize;
  margin: number;
  customCss: string;
  showLineNumbers: boolean;
  onFontChange: (f: Font) => void;
  onPaperSizeChange: (p: PaperSize) => void;
  onMarginChange: (m: number) => void;
  onCssChange: (css: string) => void;
  onLineNumbersChange: (v: boolean) => void;
  onReset: () => void;
  theme: "dark" | "light";
}

export default function SettingsModal({
  isOpen, onClose,
  font, paperSize, margin, customCss, showLineNumbers,
  onFontChange, onPaperSizeChange, onMarginChange, onCssChange, onLineNumbersChange,
  onReset,
  theme,
}: SettingsModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    function onKey(e: KeyboardEvent) { if (e.key === "Escape") onClose(); }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isDark = theme === "dark";
  const overlay  = "rgba(0,0,0,0.45)";
  const bg       = isDark ? "#161b22" : "#ffffff";
  const border   = isDark ? "#30363d" : "#e2e8f0";
  const heading  = isDark ? "#f0f6fc" : "#0f172a";
  const sub      = isDark ? "#8b949e" : "#64748b";
  const label    = isDark ? "#6e7681" : "#94a3b8";
  const inputBg  = isDark ? "#0d1117" : "#f8fafc";
  const inputText= isDark ? "#e6edf3" : "#1e293b";
  const inputBrd = isDark ? "#30363d" : "#d1d5db";
  const sectionHd= isDark ? "#8b949e" : "#64748b";
  const divider  = isDark ? "#21262d" : "#f1f5f9";
  const toggleOnBg = "#6366f1";
  const toggleOffBg= isDark ? "#30363d" : "#d1d5db";

  const selectStyle: React.CSSProperties = {
    background: inputBg, color: inputText,
    border: `1px solid ${inputBrd}`, borderRadius: 8,
    fontSize: 13, padding: "8px 10px", width: "100%",
    outline: "none", cursor: "pointer",
    appearance: "none" as const,
    backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%2394a3b8' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`,
    backgroundRepeat: "no-repeat",
    backgroundPosition: "right 10px center",
    paddingRight: 32,
  };

  const currentCategory = Object.entries(FONT_CATEGORIES).find(([, fonts]) =>
    fonts.some((f) => f.name === font)
  )?.[0] ?? "Professional";

  return (
    <div
      style={{ position: "fixed", inset: 0, zIndex: 1000, background: overlay, display: "flex", alignItems: "center", justifyContent: "center" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        ref={panelRef}
        style={{
          width: 520, maxHeight: "88vh", display: "flex", flexDirection: "column",
          background: bg, borderRadius: 14,
          border: `1px solid ${border}`,
          boxShadow: "0 24px 64px rgba(0,0,0,0.3), 0 4px 16px rgba(0,0,0,0.15)",
          overflow: "hidden",
        }}
      >
        {/* Modal header */}
        <div style={{
          display: "flex", alignItems: "center", justifyContent: "space-between",
          padding: "18px 24px 14px", borderBottom: `1px solid ${border}`,
          flexShrink: 0,
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{
              width: 30, height: 30, borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center",
              background: "linear-gradient(135deg,#6366f1,#8b5cf6)",
            }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/>
                <line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/>
                <line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/>
                <line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>
              </svg>
            </div>
            <div>
              <div style={{ fontSize: 15, fontWeight: 600, color: heading }}>Settings</div>
              <div style={{ fontSize: 11, color: label }}>Customize your document</div>
            </div>
          </div>
          <button
            onClick={onClose}
            style={{ background: "none", border: "none", cursor: "pointer", color: label, padding: 4, borderRadius: 6 }}
            onMouseEnter={(e) => (e.currentTarget.style.color = heading)}
            onMouseLeave={(e) => (e.currentTarget.style.color = label)}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        {/* Scrollable body */}
        <div style={{ overflowY: "auto", padding: "4px 24px 20px", flex: 1 }}>

          {/* ── TYPOGRAPHY ── */}
          <Section title="Typography" color={sectionHd} dividerColor={divider} />

          <Field label="Font family" labelColor={sub}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              {/* Category selector */}
              <div>
                <div style={{ fontSize: 11, color: label, marginBottom: 4 }}>Category</div>
                <select
                  value={currentCategory}
                  style={selectStyle}
                  onChange={(e) => {
                    const firstInCat = FONT_CATEGORIES[e.target.value]?.[0];
                    if (firstInCat) onFontChange(firstInCat.name);
                  }}
                >
                  {Object.keys(FONT_CATEGORIES).map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
              {/* Font selector */}
              <div>
                <div style={{ fontSize: 11, color: label, marginBottom: 4 }}>Font</div>
                <select value={font} style={selectStyle} onChange={(e) => onFontChange(e.target.value)}>
                  {(FONT_CATEGORIES[currentCategory] ?? []).map((f) => (
                    <option key={f.name} value={f.name}>{f.name}</option>
                  ))}
                </select>
              </div>
            </div>
            {/* Font preview */}
            <div style={{
              marginTop: 8, padding: "10px 14px", borderRadius: 8,
              background: inputBg, border: `1px solid ${inputBrd}`,
              fontSize: 14, color: inputText,
              fontFamily: `'${font}', system-ui, sans-serif`,
              lineHeight: 1.6,
            }}>
              The quick brown fox jumps over the lazy dog. 1234567890
            </div>
          </Field>

          {/* ── PAGE LAYOUT ── */}
          <Section title="Page Layout" color={sectionHd} dividerColor={divider} />

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <Field label="Paper size" labelColor={sub}>
              <select value={paperSize} style={selectStyle} onChange={(e) => onPaperSizeChange(e.target.value as PaperSize)}>
                {PAPER_OPTIONS.map((p) => (
                  <option key={p.value} value={p.value}>{p.label} — {p.desc}</option>
                ))}
              </select>
            </Field>
            <Field label="Page margin" labelColor={sub}>
              <select value={margin} style={selectStyle} onChange={(e) => onMarginChange(Number(e.target.value))}>
                {MARGIN_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>{m.label} · {m.desc}</option>
                ))}
              </select>
            </Field>
          </div>

          {/* ── CODE BLOCKS ── */}
          <Section title="Code Blocks" color={sectionHd} dividerColor={divider} />

          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
            <div>
              <div style={{ fontSize: 13, color: inputText, fontWeight: 500 }}>Line numbers</div>
              <div style={{ fontSize: 11, color: label, marginTop: 2 }}>Numbers don&apos;t copy when selecting text</div>
            </div>
            <button
              role="switch"
              aria-checked={showLineNumbers}
              onClick={() => onLineNumbersChange(!showLineNumbers)}
              style={{
                width: 40, height: 22, borderRadius: 11, border: "none", cursor: "pointer",
                background: showLineNumbers ? toggleOnBg : toggleOffBg,
                position: "relative", flexShrink: 0,
                transition: "background 0.2s",
              }}
            >
              <span style={{
                position: "absolute", top: 3, width: 16, height: 16, borderRadius: "50%",
                background: "white", transition: "left 0.2s",
                left: showLineNumbers ? 21 : 3,
                boxShadow: "0 1px 3px rgba(0,0,0,0.3)",
              }} />
            </button>
          </div>

          {/* ── CUSTOM CSS ── */}
          <Section title="Custom CSS" color={sectionHd} dividerColor={divider} />

          <div style={{ marginBottom: 6, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: 11, color: label }}>Applied to preview &amp; PDF</span>
            {!customCss.trim() && (
              <button
                onClick={() => onCssChange(CSS_TEMPLATE)}
                style={{ fontSize: 11, color: "#6366f1", background: "none", border: "none", cursor: "pointer", textDecoration: "underline" }}
              >
                Load template
              </button>
            )}
          </div>
          <textarea
            value={customCss}
            onChange={(e) => onCssChange(e.target.value)}
            rows={9}
            spellCheck={false}
            style={{
              width: "100%", resize: "vertical", borderRadius: 8, padding: "10px 12px",
              fontFamily: "'Roboto Mono', 'Fira Code', ui-monospace, monospace",
              fontSize: 12, lineHeight: 1.65, background: inputBg, color: inputText,
              border: `1px solid ${inputBrd}`, outline: "none", caretColor: "#6366f1",
            }}
            placeholder={`.preview-content h1 { color: #1d4ed8; }\n.preview-content code { font-size: 0.8em; }\n\n/* Click "Load template" for a full starter */`}
            onFocus={(e) => (e.currentTarget.style.borderColor = "#6366f1")}
            onBlur={(e)  => (e.currentTarget.style.borderColor = inputBrd)}
          />
        </div>

        {/* Modal footer with Reset */}
        <div style={{
          display: "flex", alignItems: "center", justifyContent: "space-between",
          padding: "12px 24px 16px", borderTop: `1px solid ${border}`,
          flexShrink: 0,
        }}>
          <button
            onClick={onReset}
            style={{
              display: "flex", alignItems: "center", gap: 6,
              fontSize: 12, fontWeight: 500, cursor: "pointer",
              color: isDark ? "#8b949e" : "#64748b",
              background: "none", border: `1px solid ${isDark ? "#30363d" : "#d1d5db"}`,
              borderRadius: 7, padding: "6px 14px",
            }}
            onMouseEnter={(e) => { e.currentTarget.style.borderColor = "#ef4444"; e.currentTarget.style.color = "#ef4444"; }}
            onMouseLeave={(e) => { e.currentTarget.style.borderColor = isDark ? "#30363d" : "#d1d5db"; e.currentTarget.style.color = isDark ? "#8b949e" : "#64748b"; }}
          >
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
              <path d="M3 3v5h5"/>
            </svg>
            Reset to defaults
          </button>
          <button
            onClick={onClose}
            style={{
              fontSize: 12, fontWeight: 600, cursor: "pointer",
              color: "#fff",
              background: "linear-gradient(135deg, #6366f1, #4f46e5)",
              border: "none", borderRadius: 7, padding: "6px 20px",
              boxShadow: "0 1px 3px rgba(99,102,241,0.35)",
            }}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
