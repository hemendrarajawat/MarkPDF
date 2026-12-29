"use client";

interface ToolbarProps {
  onDownload: () => void;
  downloading: boolean;
  isEmpty: boolean;
  theme: "dark" | "light";
  onThemeChange: (t: "dark" | "light") => void;
  onOpenSettings: () => void;
  font: string;
  paperSize: string;
}

export default function Toolbar({
  onDownload, downloading, isEmpty,
  theme, onThemeChange,
  onOpenSettings,
  font, paperSize,
}: ToolbarProps) {
  const isDark = theme === "dark";
  const toolbarBg    = isDark ? "#0d1117" : "#ffffff";
  const toolbarBorder= isDark ? "#30363d" : "#e2e8f0";
  const selectBg     = isDark ? "#161b22" : "#f8fafc";
  const selectBorder = isDark ? "#30363d" : "#d1d5db";
  const selectHover  = isDark ? "#6e7681" : "#94a3b8";
  const dimText      = isDark ? "#8b949e" : "#64748b";

  return (
    <header className="flex-shrink-0" style={{ background: toolbarBg }}>
      <div
        className="flex items-center gap-3 px-5 border-b"
        style={{ borderColor: toolbarBorder, height: "52px" }}
      >
        {/* Brand */}
        <div className="flex items-center gap-2.5 select-none">
          <div
            className="w-7 h-7 rounded-lg flex items-center justify-center font-bold text-white text-xs flex-shrink-0"
            style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}
          >
            M
          </div>
          <span
            className="font-semibold text-sm tracking-tight whitespace-nowrap"
            style={{ color: isDark ? "#f0f6fc" : "#1e293b" }}
          >
            MarkPDF
          </span>
        </div>

        <div className="w-px h-5 self-center flex-shrink-0" style={{ background: toolbarBorder }} />

        {/* Current settings summary (read-only chips) */}
        <div className="flex items-center gap-2">
          <span
            className="text-xs px-2.5 py-1 rounded-full cursor-pointer select-none"
            style={{ background: selectBg, color: dimText, border: `1px solid ${selectBorder}` }}
            onClick={onOpenSettings}
            title="Open settings"
          >
            {font}
          </span>
          <span
            className="text-xs px-2.5 py-1 rounded-full cursor-pointer select-none"
            style={{ background: selectBg, color: dimText, border: `1px solid ${selectBorder}` }}
            onClick={onOpenSettings}
            title="Open settings"
          >
            {paperSize}
          </span>
        </div>

        {/* Spacer */}
        <div className="flex-1" />

        {/* Settings button */}
        <button
          onClick={onOpenSettings}
          title="Settings"
          className="flex items-center justify-center rounded-md transition-all flex-shrink-0"
          style={{
            width: 32, height: 32,
            border: `1px solid ${selectBorder}`,
            background: selectBg,
            color: dimText,
          }}
          onMouseEnter={(e) => { e.currentTarget.style.borderColor = "#6366f1"; e.currentTarget.style.color = "#6366f1"; }}
          onMouseLeave={(e) => { e.currentTarget.style.borderColor = selectBorder; e.currentTarget.style.color = dimText; }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/>
            <line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/>
            <line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/>
            <line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>
          </svg>
        </button>

        {/* Light/Dark toggle */}
        <button
          onClick={() => onThemeChange(isDark ? "light" : "dark")}
          title={isDark ? "Switch to light mode" : "Switch to dark mode"}
          className="flex items-center justify-center rounded-md transition-all flex-shrink-0"
          style={{ width: 32, height: 32, border: `1px solid ${selectBorder}`, background: selectBg, color: dimText }}
          onMouseEnter={(e) => { e.currentTarget.style.borderColor = selectHover; }}
          onMouseLeave={(e) => { e.currentTarget.style.borderColor = selectBorder; }}
        >
          {isDark ? (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="5"/>
              <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/>
            </svg>
          ) : (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/>
            </svg>
          )}
        </button>

        {/* Export PDF */}
        <button
          onClick={onDownload}
          className="flex items-center gap-2 text-xs font-semibold rounded-md px-4 flex-shrink-0 transition-all"
          style={{
            height: 32,
            background: downloading
              ? (isDark ? "#312e81" : "#e0e7ff")
              : isEmpty
                ? (isDark ? "#1c2128" : "#f1f5f9")
                : "linear-gradient(135deg, #6366f1, #4f46e5)",
            color: downloading
              ? (isDark ? "#818cf8" : "#6366f1")
              : isEmpty
                ? (isDark ? "#484f58" : "#94a3b8")
                : "#fff",
            cursor: downloading ? "wait" : isEmpty ? "not-allowed" : "pointer",
            boxShadow: (downloading || isEmpty) ? "none" : "0 1px 3px rgba(99,102,241,0.35), inset 0 1px 0 rgba(255,255,255,0.1)",
            border: isEmpty ? `1px solid ${isDark ? "#21262d" : "#e2e8f0"}` : "none",
            opacity: isEmpty ? 0.65 : 1,
          }}
        >
          {downloading ? (
            <>
              <svg className="animate-spin" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/>
              </svg>
              Generating…
            </>
          ) : (
            <>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/>
                <polyline points="7 10 12 15 17 10"/>
                <line x1="12" y1="15" x2="12" y2="3"/>
              </svg>
              Export PDF
            </>
          )}
        </button>
      </div>
    </header>
  );
}
