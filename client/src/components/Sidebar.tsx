import { useState } from "react";
import {
  Bookmark,
  CheckCircle2,
  Clock,
  FileCode2,
  History,
  Layers,
  Trash2,
  XCircle,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";
import { LANGUAGE_META, TEMPLATES, type CodeTemplate } from "@/data/templates";
import type { CompilerInfo, HistoryEntry, Language, SavedSnippet } from "@/types";

interface SidebarProps {
  activeLanguage: Language;
  compilers: CompilerInfo[];
  snippets: SavedSnippet[];
  history: HistoryEntry[];
  onSelectTemplate: (template: CodeTemplate) => void;
  onLoadSnippet: (snippet: SavedSnippet) => void;
  onDeleteSnippet: (id: string) => void;
  onLoadHistory: (entry: HistoryEntry) => void;
  onClearHistory: () => void;
  onRefreshCompilers: () => void;
  isRefreshingCompilers: boolean;
}

type Tab = "templates" | "snippets" | "history";

function formatTime(ts: number): string {
  const diffSec = Math.floor((Date.now() - ts) / 1000);
  if (diffSec < 60) return "just now";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(ts).toLocaleDateString();
}

export function Sidebar({
  activeLanguage,
  compilers,
  snippets,
  history,
  onSelectTemplate,
  onLoadSnippet,
  onDeleteSnippet,
  onLoadHistory,
  onClearHistory,
  onRefreshCompilers,
  isRefreshingCompilers,
}: SidebarProps) {
  const [tab, setTab] = useState<Tab>("templates");
  const [showAllLangs, setShowAllLangs] = useState(false);

  const visibleTemplates = showAllLangs
    ? TEMPLATES
    : TEMPLATES.filter((t) => t.language === activeLanguage);

  return (
    <aside className="flex h-full w-64 shrink-0 flex-col border-r border-[var(--border)] bg-[var(--surface)]">
      {/* Tabs */}
      <div className="flex border-b border-[var(--border)]">
        {(
          [
            { id: "templates", label: "Templates", icon: Layers },
            { id: "snippets", label: "Saved", icon: Bookmark },
            { id: "history", label: "History", icon: History },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex flex-1 items-center justify-center gap-1.5 border-b-2 px-2 py-2.5 text-[11px] font-semibold tracking-wide transition-colors ${
              tab === id
                ? "border-[var(--accent)] text-[var(--accent)]"
                : "border-transparent text-[var(--text-muted)] hover:text-[var(--text)]"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-3">
        {tab === "templates" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                {showAllLangs ? "All Templates" : `${LANGUAGE_META[activeLanguage].label} Templates`}
              </span>
              <button
                onClick={() => setShowAllLangs((v) => !v)}
                className="text-[11px] font-medium text-[var(--accent)] hover:underline"
              >
                {showAllLangs ? "Current" : "Show all"}
              </button>
            </div>
            <div className="space-y-2">
              {visibleTemplates.map((tpl) => {
                const meta = LANGUAGE_META[tpl.language];
                return (
                  <button
                    key={tpl.id}
                    onClick={() => onSelectTemplate(tpl)}
                    className="group w-full rounded-md border border-[var(--border)] bg-[var(--surface-alt)]/60 p-2.5 text-left transition-all hover:border-[var(--accent)]/60 hover:bg-[var(--surface-alt)]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-[var(--text)] group-hover:text-[var(--accent)]">
                        {tpl.title}
                      </span>
                      <span
                        className="shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold text-white"
                        style={{ backgroundColor: meta.color }}
                      >
                        {meta.short}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[var(--text-muted)]">
                      {tpl.description}
                    </p>
                    <div className="mt-1.5 flex items-center gap-2 text-[10px] text-[var(--text-muted)]">
                      <span>{tpl.category}</span>
                      {tpl.files.length > 1 && (
                        <span className="rounded bg-[var(--border)] px-1 py-0.5 font-mono">
                          {tpl.files.length} files
                        </span>
                      )}
                      {tpl.testCases && tpl.testCases.length > 0 && (
                        <span className="rounded bg-emerald-500/15 px-1 py-0.5 font-mono text-emerald-500">
                          {tpl.testCases.length} tests
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {tab === "snippets" && (
          <div className="space-y-2">
            {snippets.length === 0 ? (
              <div className="rounded-md border border-dashed border-[var(--border)] p-4 text-center text-xs text-[var(--text-muted)]">
                No saved snippets yet. Press{" "}
                <kbd className="rounded border border-[var(--border)] px-1 py-0.5 font-mono text-[10px]">
                  Ctrl+S
                </kbd>{" "}
                or click Save to keep a snapshot.
              </div>
            ) : (
              snippets.map((snip) => {
                const meta = LANGUAGE_META[snip.language];
                return (
                  <div
                    key={snip.id}
                    className="group flex items-start justify-between gap-2 rounded-md border border-[var(--border)] bg-[var(--surface-alt)]/60 p-2.5 transition-colors hover:border-[var(--accent)]/60"
                  >
                    <button
                      onClick={() => onLoadSnippet(snip)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex items-center gap-1.5">
                        <FileCode2 className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                        <span className="truncate text-xs font-semibold text-[var(--text)]">
                          {snip.name}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-[10px] text-[var(--text-muted)]">
                        <span style={{ color: meta.color }} className="font-mono font-bold">
                          {meta.short}
                        </span>
                        <span>{snip.files.length} file(s)</span>
                        <span>{formatTime(snip.createdAt)}</span>
                      </div>
                    </button>
                    <button
                      onClick={() => onDeleteSnippet(snip.id)}
                      title="Delete snippet"
                      className="rounded p-1 text-[var(--text-muted)] opacity-60 transition hover:bg-red-500/15 hover:text-red-500 hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        )}

        {tab === "history" && (
          <div className="space-y-2">
            {history.length > 0 && (
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Recent Runs ({history.length})
                </span>
                <button
                  onClick={onClearHistory}
                  className="text-[11px] text-red-500 hover:underline"
                >
                  Clear
                </button>
              </div>
            )}
            {history.length === 0 ? (
              <div className="rounded-md border border-dashed border-[var(--border)] p-4 text-center text-xs text-[var(--text-muted)]">
                Your run history will appear here automatically.
              </div>
            ) : (
              history.map((entry) => {
                const meta = LANGUAGE_META[entry.language];
                return (
                  <button
                    key={entry.id}
                    onClick={() => onLoadHistory(entry)}
                    className="w-full rounded-md border border-[var(--border)] bg-[var(--surface-alt)]/60 p-2.5 text-left transition-colors hover:border-[var(--accent)]/60"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-[11px] font-semibold">
                        {entry.status === "success" && (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                        )}
                        {entry.status === "compile-error" && (
                          <XCircle className="h-3.5 w-3.5 text-red-500" />
                        )}
                        {entry.status === "runtime-error" && (
                          <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                        )}
                        {entry.status === "timeout" && (
                          <Clock className="h-3.5 w-3.5 text-red-500" />
                        )}
                        <span className="font-mono">{meta.short}</span>
                        <span className="text-[10px] font-normal text-[var(--text-muted)]">
                          {entry.compilerId}
                        </span>
                      </span>
                      <span className="font-mono text-[10px] text-[var(--text-muted)]">
                        {entry.durationMs}ms
                      </span>
                    </div>
                    {entry.stdoutPreview && (
                      <div className="mt-1 truncate rounded bg-black/20 px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                        {entry.stdoutPreview}
                      </div>
                    )}
                    <div className="mt-1 text-[10px] text-[var(--text-muted)]">
                      {formatTime(entry.timestamp)}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Installed Compilers Status */}
      <div className="border-t border-[var(--border)] bg-[var(--surface-alt)]/40 p-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Toolchains ({compilers.length})
          </span>
          <button
            onClick={onRefreshCompilers}
            disabled={isRefreshingCompilers}
            title="Re-detect installed compilers"
            className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--border)] hover:text-[var(--text)] disabled:opacity-40"
          >
            <RefreshCw className={`h-3 w-3 ${isRefreshingCompilers ? "animate-spin" : ""}`} />
          </button>
        </div>
        <div className="space-y-1">
          {(["cpp", "c", "python", "java"] as Language[]).map((lang) => {
            const list = compilers.filter((c) => c.language === lang);
            const available = list.length > 0;
            return (
              <div
                key={lang}
                className="flex items-center justify-between text-[11px]"
                title={available ? list.map((c) => c.version).join("\n") : "Not installed"}
              >
                <span className="flex items-center gap-1.5 text-[var(--text)]">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      available ? "bg-emerald-500" : "bg-zinc-500/40"
                    }`}
                  />
                  {LANGUAGE_META[lang].label}
                </span>
                <span className="truncate font-mono text-[10px] text-[var(--text-muted)]">
                  {available ? list.map((c) => c.id).join(", ") : "missing"}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
