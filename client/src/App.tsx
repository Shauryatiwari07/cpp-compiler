import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Panel, PanelGroup, PanelResizeHandle } from "react-resizable-panels";
import {
  BookmarkPlus,
  Code2,
  Download,
  FilePlus2,
  Loader2,
  Moon,
  PanelLeft,
  Play,
  RotateCcw,
  Settings,
  Share2,
  ShieldCheck,
  Sun,
  TerminalSquare,
  Upload,
  X,
} from "lucide-react";
import { CodeEditor, type CodeEditorHandle } from "@/components/CodeEditor";
import { OutputPanel, type OutputTab } from "@/components/OutputPanel";
import { SettingsModal } from "@/components/SettingsModal";
import { Sidebar } from "@/components/Sidebar";
import { defaultTemplateFor, LANGUAGE_META, type CodeTemplate } from "@/data/templates";
import { compileAndRun, fetchCompilers, inspectSource, runTests } from "@/lib/api";
import {
  decodeSharePayload,
  encodeSharePayload,
  loadDraft,
  loadHistory,
  loadSettings,
  loadSnippets,
  saveDraft,
  saveHistory,
  saveSettings,
  saveSnippets,
} from "@/lib/storage";
import type {
  CompileResult,
  CompilerInfo,
  Diagnostic,
  EditorSettings,
  HistoryEntry,
  InspectResult,
  Language,
  Optimization,
  SavedSnippet,
  SourceFile,
  TestCase,
  TestResult,
  WarningPreset,
} from "@/types";

const OPT_LEVELS: Optimization[] = ["-O0", "-O1", "-O2", "-O3", "-Os"];
const WARNING_PRESETS: Array<{ value: WarningPreset; label: string }> = [
  { value: "none", label: "No warnings" },
  { value: "default", label: "-Wall -Wextra" },
  { value: "strict", label: "Strict (-Wpedantic)" },
  { value: "werror", label: "Warnings as errors" },
];

export default function App() {
  const editorRef = useRef<CodeEditorHandle>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  // Initial state: check URL share hash first, else localStorage draft for cpp
  const initial = useMemo(() => {
    const shared = decodeSharePayload(window.location.hash);
    if (shared) {
      return {
        language: shared.language,
        files: shared.files,
        stdin: shared.stdin,
        testCases: [] as TestCase[],
      };
    }
    const draft = loadDraft("cpp");
    const tpl = defaultTemplateFor("cpp");
    return {
      language: "cpp" as Language,
      files: draft?.files ?? tpl.files,
      stdin: draft?.stdin ?? tpl.stdin ?? "",
      testCases: tpl.testCases ?? [],
    };
  }, []);

  const [settings, setSettings] = useState<EditorSettings>(loadSettings);
  const [language, setLanguage] = useState<Language>(initial.language);
  const [files, setFiles] = useState<SourceFile[]>(initial.files);
  const [activeFileIndex, setActiveFileIndex] = useState(0);
  const [stdin, setStdin] = useState(initial.stdin);
  const [testCases, setTestCases] = useState<TestCase[]>(initial.testCases);

  // Compilers & options
  const [compilers, setCompilers] = useState<CompilerInfo[]>([]);
  const [isRefreshingCompilers, setIsRefreshingCompilers] = useState(false);
  const [compilerId, setCompilerId] = useState<string>("");
  const [standard, setStandard] = useState<string>("");
  const [optimization, setOptimization] = useState<Optimization>("-O2");
  const [warnings, setWarnings] = useState<WarningPreset>("default");
  const [extraFlags, setExtraFlags] = useState("");
  const [programArgs, setProgramArgs] = useState("");
  const [timeoutMs, setTimeoutMs] = useState(5000);

  // UI state
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [outputTab, setOutputTab] = useState<OutputTab>("console");
  const [toast, setToast] = useState<string | null>(null);

  // Results
  const [isRunning, setIsRunning] = useState(false);
  const [result, setResult] = useState<CompileResult | null>(null);
  const [runError, setRunError] = useState<string | null>(null);

  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<TestResult | null>(null);

  const [isInspecting, setIsInspecting] = useState(false);
  const [inspectResult, setInspectResult] = useState<InspectResult | null>(null);

  // Persistence
  const [snippets, setSnippets] = useState<SavedSnippet[]>(loadSnippets);
  const [history, setHistory] = useState<HistoryEntry[]>(loadHistory);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2400);
  }, []);

  // Theme sync
  useEffect(() => {
    document.documentElement.classList.toggle("dark", settings.theme === "dark");
    saveSettings(settings);
  }, [settings]);

  // Auto-save draft per language
  useEffect(() => {
    const id = window.setTimeout(() => {
      saveDraft(language, files, stdin);
    }, 400);
    return () => window.clearTimeout(id);
  }, [language, files, stdin]);

  // Load compilers
  const refreshCompilers = useCallback(
    async (refresh = false) => {
      setIsRefreshingCompilers(true);
      try {
        const res = await fetchCompilers(refresh);
        setCompilers(res.compilers);
        if (refresh) {
          showToast(`Detected ${res.compilers.length} compiler(s)`);
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : "Failed to detect compilers");
      } finally {
        setIsRefreshingCompilers(false);
      }
    },
    [showToast],
  );

  useEffect(() => {
    refreshCompilers(false);
  }, [refreshCompilers]);

  const languageCompilers = useMemo(
    () => compilers.filter((c) => c.language === language),
    [compilers, language],
  );

  const activeCompiler = useMemo(() => {
    return (
      languageCompilers.find((c) => c.id === compilerId) ??
      languageCompilers[0] ??
      null
    );
  }, [languageCompilers, compilerId]);

  useEffect(() => {
    if (activeCompiler) {
      if (compilerId !== activeCompiler.id) setCompilerId(activeCompiler.id);
      if (!activeCompiler.standards.includes(standard)) {
        setStandard(activeCompiler.defaultStandard);
      }
    }
  }, [activeCompiler, compilerId, standard]);

  const activeFile = files[activeFileIndex] ?? files[0];

  const handleLanguageChange = (nextLang: Language) => {
    if (nextLang === language) return;
    // Save current language draft right away
    saveDraft(language, files, stdin);
    const draft = loadDraft(nextLang);
    const tpl = defaultTemplateFor(nextLang);
    setLanguage(nextLang);
    setFiles(draft?.files ?? tpl.files);
    setStdin(draft?.stdin ?? tpl.stdin ?? "");
    setTestCases(tpl.testCases ?? []);
    setActiveFileIndex(0);
    setResult(null);
    setTestResult(null);
    setInspectResult(null);
    setRunError(null);
    setCompilerId("");
    setStandard("");
    if (nextLang !== "cpp" && nextLang !== "c" && outputTab === "inspect") {
      setOutputTab("console");
    }
  };

  const updateActiveFileContent = (content: string) => {
    setFiles((prev) => prev.map((f, idx) => (idx === activeFileIndex ? { ...f, content } : f)));
  };

  const handleAddFile = () => {
    const defaultExt =
      language === "cpp" ? ".hpp" : language === "c" ? ".h" : language === "java" ? ".java" : ".py";
    const name = window.prompt(`New file name (e.g. helper${defaultExt}):`, `helper${defaultExt}`);
    if (!name) return;
    const clean = name.trim();
    if (!/^[A-Za-z0-9_.-]+$/.test(clean) || clean.includes("..")) {
      showToast("Invalid file name");
      return;
    }
    if (files.some((f) => f.name === clean)) {
      showToast("File already exists");
      return;
    }
    const next = [...files, { name: clean, content: "" }];
    setFiles(next);
    setActiveFileIndex(next.length - 1);
  };

  const handleRemoveFile = (idx: number) => {
    if (files.length <= 1 || idx === 0) return;
    const next = files.filter((_, i) => i !== idx);
    setFiles(next);
    setActiveFileIndex((cur) => Math.min(cur, next.length - 1));
  };

  const runPayloadBase = () => ({
    language,
    compilerId: activeCompiler?.id,
    standard: standard || undefined,
    optimization,
    warnings,
    extraFlags: extraFlags.trim() || undefined,
    args: programArgs.trim() || undefined,
    timeoutMs,
    code: files[0].content,
    filename: files[0].name,
    files: files.slice(1),
  });

  const handleCompile = useCallback(
    async (checkOnly = false) => {
      if (!files[0]?.content.trim() || isRunning) return;
      setIsRunning(true);
      setRunError(null);
      setOutputTab("console");
      try {
        const res = await compileAndRun({
          ...runPayloadBase(),
          stdin: stdin || undefined,
          checkOnly,
        });
        setResult(res);

        if (!checkOnly) {
          const status: HistoryEntry["status"] =
            res.timedOut || res.compileTimedOut
              ? "timeout"
              : !res.compiled
                ? "compile-error"
                : res.exitCode !== 0 && res.exitCode !== null
                  ? "runtime-error"
                  : "success";
          const entry: HistoryEntry = {
            id: `h-${Date.now()}`,
            language,
            compilerId: res.compilerId,
            status,
            exitCode: res.exitCode,
            durationMs: res.durationMs,
            timestamp: Date.now(),
            files: files.map((f) => ({ ...f })),
            stdin,
            stdoutPreview: (res.stdout || res.compileOutput || "").trim().slice(0, 80),
          };
          setHistory((prev) => {
            const next = [entry, ...prev].slice(0, 40);
            saveHistory(next);
            return next;
          });
        }
      } catch (err) {
        setRunError(err instanceof Error ? err.message : "Failed to compile");
      } finally {
        setIsRunning(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [files, isRunning, language, activeCompiler, standard, optimization, warnings, extraFlags, programArgs, timeoutMs, stdin],
  );

  const handleRunTests = async () => {
    if (!files[0]?.content.trim() || testCases.length === 0 || isTesting) return;
    setIsTesting(true);
    setOutputTab("tests");
    try {
      const res = await runTests({
        ...runPayloadBase(),
        cases: testCases,
      });
      setTestResult(res);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Test execution failed");
    } finally {
      setIsTesting(false);
    }
  };

  const handleInspect = async (mode: "assembly" | "preprocess", intelSyntax: boolean) => {
    if (!files[0]?.content.trim() || isInspecting) return;
    setIsInspecting(true);
    setOutputTab("inspect");
    try {
      const res = await inspectSource({
        ...runPayloadBase(),
        mode,
        intelSyntax,
      });
      setInspectResult(res);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Inspection failed");
    } finally {
      setIsInspecting(false);
    }
  };

  const handleJumpToDiagnostic = (diag: Diagnostic) => {
    const idx = files.findIndex((f) => f.name === diag.file);
    if (idx >= 0) {
      setActiveFileIndex(idx);
    }
    window.setTimeout(() => {
      editorRef.current?.jumpTo(diag.line, diag.column);
    }, 30);
  };

  const handleSelectTemplate = (tpl: CodeTemplate) => {
    setLanguage(tpl.language);
    setFiles(tpl.files.map((f) => ({ ...f })));
    setStdin(tpl.stdin ?? "");
    setTestCases(tpl.testCases ?? []);
    setActiveFileIndex(0);
    setResult(null);
    setTestResult(null);
    setInspectResult(null);
    showToast(`Loaded "${tpl.title}"`);
  };

  const handleSaveSnippet = () => {
    const suggested = `${LANGUAGE_META[language].label} — ${files[0].name}`;
    const name = window.prompt("Save snippet as:", suggested);
    if (!name?.trim()) return;
    const snip: SavedSnippet = {
      id: `s-${Date.now()}`,
      name: name.trim(),
      language,
      files: files.map((f) => ({ ...f })),
      stdin,
      createdAt: Date.now(),
    };
    setSnippets((prev) => {
      const next = [snip, ...prev].slice(0, 50);
      saveSnippets(next);
      return next;
    });
    showToast(`Saved "${snip.name}"`);
  };

  const handleDeleteSnippet = (id: string) => {
    setSnippets((prev) => {
      const next = prev.filter((s) => s.id !== id);
      saveSnippets(next);
      return next;
    });
  };

  const handleLoadSnippet = (snip: SavedSnippet) => {
    setLanguage(snip.language);
    setFiles(snip.files.map((f) => ({ ...f })));
    setStdin(snip.stdin);
    setActiveFileIndex(0);
    showToast(`Loaded "${snip.name}"`);
  };

  const handleLoadHistory = (entry: HistoryEntry) => {
    setLanguage(entry.language);
    setFiles(entry.files.map((f) => ({ ...f })));
    setStdin(entry.stdin);
    setActiveFileIndex(0);
    showToast("Restored from history");
  };

  const handleClearHistory = () => {
    setHistory([]);
    saveHistory([]);
  };

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`Copied ${label}`);
    } catch {
      showToast("Clipboard permission denied");
    }
  };

  const handleDownload = () => {
    const file = activeFile;
    const blob = new Blob([file.content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Downloaded ${file.name}`);
  };

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result ?? "");
      const ext = file.name.toLowerCase();
      if (ext.endsWith(".py")) setLanguage("python");
      else if (ext.endsWith(".java")) setLanguage("java");
      else if (ext.endsWith(".c")) setLanguage("c");
      else if (ext.endsWith(".cpp") || ext.endsWith(".cc") || ext.endsWith(".cxx")) setLanguage("cpp");
      setFiles([{ name: file.name, content }]);
      setActiveFileIndex(0);
      showToast(`Opened ${file.name}`);
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleShare = async () => {
    const encoded = encodeSharePayload({ language, files, stdin });
    const url = `${window.location.origin}${window.location.pathname}#share=${encoded}`;
    window.history.replaceState(null, "", `#share=${encoded}`);
    try {
      await navigator.clipboard.writeText(url);
      showToast("Share link copied to clipboard!");
    } catch {
      showToast("Share link placed in URL bar");
    }
  };

  const handleReset = () => {
    const tpl = defaultTemplateFor(language);
    setFiles(tpl.files.map((f) => ({ ...f })));
    setStdin(tpl.stdin ?? "");
    setActiveFileIndex(0);
    setResult(null);
    setTestResult(null);
    setInspectResult(null);
    showToast("Reset to default template");
  };

  const supportsCompiledFlags = language === "cpp" || language === "c";

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-[var(--bg)] text-[var(--text)]">
      {/* Header */}
      <header className="flex h-13 shrink-0 items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-3">
        {/* Left: brand + sidebar toggle */}
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setSidebarOpen((v) => !v)}
            title="Toggle Sidebar"
            className="rounded p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--surface-alt)] hover:text-[var(--text)]"
          >
            <PanelLeft className="h-4 w-4" />
          </button>
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[var(--accent)] text-[var(--accent-fg)]">
              <Code2 className="h-4 w-4" />
            </div>
            <div className="hidden leading-tight sm:block">
              <div className="font-mono text-xs font-bold tracking-tight">
                CODE<span className="text-[var(--accent)]">FORGE</span>
              </div>
              <div className="text-[10px] text-[var(--text-muted)]">Multi-Compiler IDE</div>
            </div>
          </div>

          <div className="mx-1 h-5 w-px bg-[var(--border)]" />

          {/* Language Switcher */}
          <div className="flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface-alt)] p-0.5">
            {(["cpp", "c", "python", "java"] as Language[]).map((lang) => {
              const available = compilers.some((c) => c.language === lang);
              const active = language === lang;
              return (
                <button
                  key={lang}
                  onClick={() => handleLanguageChange(lang)}
                  title={available ? LANGUAGE_META[lang].label : `${LANGUAGE_META[lang].label} (compiler not detected)`}
                  className={`flex items-center gap-1 rounded px-2 py-1 font-mono text-[11px] font-semibold transition ${
                    active
                      ? "bg-[var(--surface)] text-[var(--accent)] shadow-xs"
                      : "text-[var(--text-muted)] hover:text-[var(--text)]"
                  } ${!available ? "opacity-50" : ""}`}
                >
                  {LANGUAGE_META[lang].label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Center/Right: compiler selectors & actions */}
        <div className="flex items-center gap-2">
          {/* Compiler dropdown if multiple exist */}
          {languageCompilers.length > 0 && (
            <select
              value={activeCompiler?.id ?? ""}
              onChange={(e) => setCompilerId(e.target.value)}
              title={activeCompiler?.version}
              className="hidden rounded border border-[var(--border)] bg-[var(--surface-alt)] px-2 py-1.5 font-mono text-[11px] text-[var(--text)] outline-none focus:border-[var(--accent)] lg:block"
            >
              {languageCompilers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.id}
                </option>
              ))}
            </select>
          )}

          {/* Standard selector */}
          {supportsCompiledFlags && activeCompiler && activeCompiler.standards.length > 0 && (
            <select
              value={standard}
              onChange={(e) => setStandard(e.target.value)}
              title="Language Standard"
              className="hidden rounded border border-[var(--border)] bg-[var(--surface-alt)] px-2 py-1.5 font-mono text-[11px] text-[var(--text)] outline-none focus:border-[var(--accent)] md:block"
            >
              {activeCompiler.standards.map((std) => (
                <option key={std} value={std}>
                  -std={std}
                </option>
              ))}
            </select>
          )}

          {/* Optimization selector */}
          {supportsCompiledFlags && (
            <select
              value={optimization}
              onChange={(e) => setOptimization(e.target.value as Optimization)}
              title="Optimization Level"
              className="hidden rounded border border-[var(--border)] bg-[var(--surface-alt)] px-2 py-1.5 font-mono text-[11px] text-[var(--text)] outline-none focus:border-[var(--accent)] xl:block"
            >
              {OPT_LEVELS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          )}

          {/* Warnings selector */}
          {(supportsCompiledFlags || language === "java") && (
            <select
              value={warnings}
              onChange={(e) => setWarnings(e.target.value as WarningPreset)}
              title="Warning Flags"
              className="hidden rounded border border-[var(--border)] bg-[var(--surface-alt)] px-2 py-1.5 font-mono text-[11px] text-[var(--text)] outline-none focus:border-[var(--accent)] 2xl:block"
            >
              {WARNING_PRESETS.map((w) => (
                <option key={w.value} value={w.value}>
                  {w.label}
                </option>
              ))}
            </select>
          )}

          {/* Icon toolbar */}
          <div className="hidden items-center gap-0.5 sm:flex">
            <button
              onClick={() => handleCompile(true)}
              disabled={isRunning}
              title="Syntax Check Only (Ctrl+Shift+Enter)"
              className="rounded p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-alt)] hover:text-[var(--text)] disabled:opacity-40"
            >
              <ShieldCheck className="h-4 w-4" />
            </button>
            <button
              onClick={handleSaveSnippet}
              title="Save Snippet (Ctrl+S)"
              className="rounded p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-alt)] hover:text-[var(--text)]"
            >
              <BookmarkPlus className="h-4 w-4" />
            </button>
            <button
              onClick={handleShare}
              title="Copy Share Link"
              className="rounded p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-alt)] hover:text-[var(--text)]"
            >
              <Share2 className="h-4 w-4" />
            </button>
            <button
              onClick={handleDownload}
              title="Download Current File"
              className="rounded p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-alt)] hover:text-[var(--text)]"
            >
              <Download className="h-4 w-4" />
            </button>
            <button
              onClick={() => uploadInputRef.current?.click()}
              title="Open Local File"
              className="rounded p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-alt)] hover:text-[var(--text)]"
            >
              <Upload className="h-4 w-4" />
            </button>
            <input
              ref={uploadInputRef}
              type="file"
              accept=".cpp,.cc,.cxx,.c,.h,.hpp,.py,.java,.txt"
              className="hidden"
              onChange={handleUpload}
            />
            <button
              onClick={handleReset}
              title="Reset to Template"
              className="rounded p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-alt)] hover:text-[var(--text)]"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <button
              onClick={() =>
                setSettings((s) => ({ ...s, theme: s.theme === "dark" ? "light" : "dark" }))
              }
              title="Toggle Theme"
              className="rounded p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-alt)] hover:text-[var(--text)]"
            >
              {settings.theme === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
            <button
              onClick={() => setSettingsOpen(true)}
              title="Editor & Compiler Settings"
              className="rounded p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-alt)] hover:text-[var(--text)]"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>

          {/* Primary RUN Button */}
          <button
            onClick={() => handleCompile(false)}
            disabled={isRunning}
            className="flex items-center gap-1.5 rounded-md bg-[var(--accent)] px-4 py-1.5 font-mono text-xs font-bold uppercase tracking-wider text-[var(--accent-fg)] shadow-sm transition hover:bg-[var(--accent-hover)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isRunning ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5 fill-current" />
            )}
            {isRunning ? "Running" : "Run"}
          </button>
        </div>
      </header>

      {/* Main Body */}
      <div className="flex flex-1 overflow-hidden">
        {sidebarOpen && (
          <Sidebar
            activeLanguage={language}
            compilers={compilers}
            snippets={snippets}
            history={history}
            onSelectTemplate={handleSelectTemplate}
            onLoadSnippet={handleLoadSnippet}
            onDeleteSnippet={handleDeleteSnippet}
            onLoadHistory={handleLoadHistory}
            onClearHistory={handleClearHistory}
            onRefreshCompilers={() => refreshCompilers(true)}
            isRefreshingCompilers={isRefreshingCompilers}
          />
        )}

        <main className="flex-1 overflow-hidden">
          <PanelGroup direction="horizontal" className="h-full">
            {/* Editor Pane */}
            <Panel defaultSize={56} minSize={30} className="flex flex-col bg-[var(--surface)]">
              {/* File Tabs */}
              <div className="flex h-9 shrink-0 items-center overflow-x-auto border-b border-[var(--border)] bg-[var(--surface-alt)]/50">
                {files.map((f, idx) => (
                  <div
                    key={f.name}
                    className={`group flex h-full shrink-0 items-center gap-1.5 border-r border-[var(--border)] px-3 font-mono text-[11px] transition ${
                      idx === activeFileIndex
                        ? "bg-[var(--surface)] font-semibold text-[var(--accent)]"
                        : "text-[var(--text-muted)] hover:bg-[var(--surface)]/60 hover:text-[var(--text)]"
                    }`}
                  >
                    <button onClick={() => setActiveFileIndex(idx)} className="h-full">
                      {f.name}
                    </button>
                    {idx > 0 && (
                      <button
                        onClick={() => handleRemoveFile(idx)}
                        title="Close file"
                        className="rounded p-0.5 opacity-60 hover:bg-red-500/20 hover:text-red-400 hover:opacity-100"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                ))}
                <button
                  onClick={handleAddFile}
                  title="Add file to project"
                  className="flex h-full items-center gap-1 px-2.5 text-[var(--text-muted)] hover:bg-[var(--surface)]/60 hover:text-[var(--accent)]"
                >
                  <FilePlus2 className="h-3.5 w-3.5" />
                </button>
                <div className="ml-auto hidden shrink-0 items-center gap-2 px-3 font-mono text-[10px] text-[var(--text-muted)] md:flex">
                  {activeCompiler && <span className="truncate max-w-[200px]">{activeCompiler.version}</span>}
                </div>
              </div>

              {/* CodeMirror */}
              <div className="flex-1 overflow-hidden">
                <CodeEditor
                  ref={editorRef}
                  value={activeFile.content}
                  onChange={updateActiveFileContent}
                  language={language}
                  filename={activeFile.name}
                  settings={settings}
                  onRun={() => handleCompile(false)}
                  onCheck={() => handleCompile(true)}
                  onSaveSnippet={handleSaveSnippet}
                />
              </div>
            </Panel>

            <PanelResizeHandle className="resize-handle-v" />

            {/* Right Pane: Stdin + Output */}
            <Panel defaultSize={44} minSize={24} className="flex flex-col">
              <PanelGroup direction="vertical">
                {/* Stdin */}
                <Panel defaultSize={22} minSize={10} className="flex flex-col bg-[var(--surface)]">
                  <div className="flex h-9 shrink-0 items-center justify-between border-b border-[var(--border)] bg-[var(--surface-alt)]/50 px-3">
                    <span className="flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      <TerminalSquare className="h-3.5 w-3.5" />
                      Standard Input (stdin)
                    </span>
                    {stdin && (
                      <button
                        onClick={() => setStdin("")}
                        className="text-[10px] text-[var(--text-muted)] hover:text-red-400"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <textarea
                    value={stdin}
                    onChange={(e) => setStdin(e.target.value)}
                    placeholder="Optional input passed to your program's stdin..."
                    spellCheck={false}
                    className="flex-1 resize-none bg-transparent p-3 font-mono text-xs leading-relaxed text-[var(--text)] outline-none placeholder:text-[var(--text-muted)]/50"
                  />
                </Panel>

                <PanelResizeHandle className="resize-handle-h" />

                {/* Output */}
                <Panel defaultSize={78} minSize={25}>
                  <OutputPanel
                    activeTab={outputTab}
                    onTabChange={setOutputTab}
                    result={result}
                    isRunning={isRunning}
                    error={runError}
                    onJumpToDiagnostic={handleJumpToDiagnostic}
                    testCases={testCases}
                    onChangeTestCases={setTestCases}
                    testResult={testResult}
                    isTesting={isTesting}
                    onRunTests={handleRunTests}
                    supportsInspect={supportsCompiledFlags}
                    inspectResult={inspectResult}
                    isInspecting={isInspecting}
                    onInspect={handleInspect}
                    onCopy={handleCopy}
                  />
                </Panel>
              </PanelGroup>
            </Panel>
          </PanelGroup>
        </main>
      </div>

      {/* Status Footer */}
      <footer className="flex h-6 shrink-0 items-center justify-between border-t border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-[10px] text-[var(--text-muted)]">
        <div className="flex items-center gap-3">
          <span>{LANGUAGE_META[language].label}</span>
          <span>
            {activeFile.content.split("\n").length} lines • {activeFile.content.length} chars
          </span>
          {extraFlags.trim() && (
            <span className="text-[var(--accent)]">flags: {extraFlags.trim()}</span>
          )}
          {programArgs.trim() && (
            <span className="text-sky-400">args: {programArgs.trim()}</span>
          )}
        </div>
        <div className="flex items-center gap-3">
          <span>UTF-8</span>
          <span>Spaces: {settings.tabSize}</span>
          <span>Timeout: {timeoutMs / 1000}s</span>
        </div>
      </footer>

      {/* Settings Modal */}
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onChangeSettings={setSettings}
        extraFlags={extraFlags}
        onChangeExtraFlags={setExtraFlags}
        programArgs={programArgs}
        onChangeProgramArgs={setProgramArgs}
        timeoutMs={timeoutMs}
        onChangeTimeoutMs={setTimeoutMs}
      />

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-9 right-4 z-50 rounded-md border border-[var(--accent)]/40 bg-[var(--surface)] px-3.5 py-2 text-xs font-medium text-[var(--text)] shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}
