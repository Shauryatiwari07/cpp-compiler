import { useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Cpu,
  FlaskConical,
  Info,
  Loader2,
  Play,
  Plus,
  Terminal,
  Trash2,
  XCircle,
} from "lucide-react";
import type {
  CompileResult,
  Diagnostic,
  InspectResult,
  TestCase,
  TestResult,
} from "@/types";

export type OutputTab = "console" | "diagnostics" | "tests" | "inspect" | "info";

interface OutputPanelProps {
  activeTab: OutputTab;
  onTabChange: (tab: OutputTab) => void;
  result: CompileResult | null;
  isRunning: boolean;
  error: string | null;
  onJumpToDiagnostic: (diag: Diagnostic) => void;
  // Tests
  testCases: TestCase[];
  onChangeTestCases: (cases: TestCase[]) => void;
  testResult: TestResult | null;
  isTesting: boolean;
  onRunTests: () => void;
  // Assembly / Preprocessor
  supportsInspect: boolean;
  inspectResult: InspectResult | null;
  isInspecting: boolean;
  onInspect: (mode: "assembly" | "preprocess", intelSyntax: boolean) => void;
  onCopy: (text: string, label: string) => void;
}

export function OutputPanel({
  activeTab,
  onTabChange,
  result,
  isRunning,
  error,
  onJumpToDiagnostic,
  testCases,
  onChangeTestCases,
  testResult,
  isTesting,
  onRunTests,
  supportsInspect,
  inspectResult,
  isInspecting,
  onInspect,
  onCopy,
}: OutputPanelProps) {
  const [diagFilter, setDiagFilter] = useState<"all" | "error" | "warning">("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [intelSyntax, setIntelSyntax] = useState(true);

  const handleCopy = (text: string, label: string, id: string) => {
    onCopy(text, label);
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
  };

  const diagCount = result?.diagnostics.length ?? 0;
  const errCount = result?.diagnostics.filter((d) => d.severity === "error").length ?? 0;
  const warnCount = result?.diagnostics.filter((d) => d.severity === "warning").length ?? 0;

  const filteredDiags = (result?.diagnostics ?? []).filter((d) =>
    diagFilter === "all" ? true : d.severity === diagFilter,
  );

  const addTestCase = () => {
    const nextIdx = testCases.length + 1;
    onChangeTestCases([
      ...testCases,
      { id: `tc-${Date.now()}`, name: `Case ${nextIdx}`, stdin: "", expectedOutput: "" },
    ]);
  };

  const updateTestCase = (id: string, patch: Partial<TestCase>) => {
    onChangeTestCases(testCases.map((tc) => (tc.id === id ? { ...tc, ...patch } : tc)));
  };

  const removeTestCase = (id: string) => {
    onChangeTestCases(testCases.filter((tc) => tc.id !== id));
  };

  return (
    <div className="flex h-full flex-col bg-[var(--terminal)] text-slate-200">
      {/* Tab Bar */}
      <div className="flex items-center overflow-x-auto border-b border-[var(--border)] bg-black/30">
        {(
          [
            { id: "console", label: "Console", icon: Terminal },
            {
              id: "diagnostics",
              label: "Diagnostics",
              icon: AlertTriangle,
              badge:
                errCount > 0 ? (
                  <span className="rounded bg-red-500/20 px-1 font-mono text-[10px] text-red-400">
                    {errCount}
                  </span>
                ) : warnCount > 0 ? (
                  <span className="rounded bg-amber-500/20 px-1 font-mono text-[10px] text-amber-400">
                    {warnCount}
                  </span>
                ) : null,
            },
            {
              id: "tests",
              label: "Tests",
              icon: FlaskConical,
              badge: testResult ? (
                <span
                  className={`rounded px-1 font-mono text-[10px] ${
                    testResult.compiled && testResult.passedCount === testResult.totalCount
                      ? "bg-emerald-500/20 text-emerald-400"
                      : "bg-red-500/20 text-red-400"
                  }`}
                >
                  {testResult.passedCount}/{testResult.totalCount}
                </span>
              ) : null,
            },
            ...(supportsInspect
              ? [{ id: "inspect" as const, label: "ASM / -E", icon: Cpu }]
              : []),
            { id: "info", label: "Info", icon: Info },
          ] as Array<{
            id: OutputTab;
            label: string;
            icon: typeof Terminal;
            badge?: React.ReactNode;
          }>
        ).map(({ id, label, icon: Icon, badge }) => (
          <button
            key={id}
            onClick={() => onTabChange(id)}
            className={`flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-[11px] font-semibold tracking-wide transition-colors ${
              activeTab === id
                ? "border-[var(--accent)] text-[var(--accent)]"
                : "border-transparent text-slate-400 hover:text-slate-200"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
            {badge}
          </button>
        ))}

        {/* Right-aligned run status chip */}
        {result && !isRunning && (
          <div className="ml-auto flex shrink-0 items-center gap-3 px-3 font-mono text-[11px]">
            {result.timedOut || result.compileTimedOut ? (
              <span className="flex items-center gap-1 text-red-400">
                <AlertOctagon className="h-3.5 w-3.5" /> TIMEOUT
              </span>
            ) : !result.compiled ? (
              <span className="flex items-center gap-1 text-red-400">
                <XCircle className="h-3.5 w-3.5" /> COMPILE ERROR
              </span>
            ) : result.exitCode !== null && result.exitCode !== 0 ? (
              <span className="flex items-center gap-1 text-amber-400">
                <AlertTriangle className="h-3.5 w-3.5" /> EXIT {result.exitCode}
              </span>
            ) : (
              <span className="flex items-center gap-1 text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {result.checkOnly ? "SYNTAX OK" : "OK"}
              </span>
            )}
            <span className="flex items-center gap-1 text-slate-400">
              <Clock className="h-3 w-3" />
              {result.durationMs}ms
            </span>
          </div>
        )}
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-auto p-4 font-mono text-[13px] leading-relaxed">
        {/* CONSOLE TAB */}
        {activeTab === "console" && (
          <>
            {isRunning ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 text-[var(--accent)]">
                <Loader2 className="h-6 w-6 animate-spin" />
                <span className="text-xs font-semibold uppercase tracking-widest">
                  Compiling & Running...
                </span>
              </div>
            ) : error ? (
              <div className="rounded-md border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
                {error}
              </div>
            ) : !result ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-slate-500">
                <Terminal className="h-8 w-8 opacity-30" />
                <p className="text-xs uppercase tracking-widest">Ready to compile</p>
                <p className="text-[11px] opacity-70">
                  Press Ctrl/Cmd + Enter to run your code
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Compiler messages */}
                {result.compileOutput && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-amber-400">
                      <span className="flex items-center gap-1.5">
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                        Compiler Output
                      </span>
                      <button
                        onClick={() => handleCopy(result.compileOutput, "Compiler output", "cmp")}
                        className="flex items-center gap-1 text-[10px] text-slate-400 hover:text-white"
                      >
                        {copiedId === "cmp" ? (
                          <Check className="h-3 w-3 text-emerald-400" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        Copy
                      </button>
                    </div>
                    <pre
                      className={`whitespace-pre-wrap rounded-md border p-3 text-xs ${
                        result.compiled
                          ? "border-amber-500/25 bg-amber-500/10 text-amber-200"
                          : "border-red-500/30 bg-red-500/10 text-red-200"
                      }`}
                    >
                      {result.compileOutput}
                    </pre>
                  </div>
                )}

                {/* Syntax check OK */}
                {result.checkOnly && result.compiled && !result.compileOutput && (
                  <div className="flex items-center gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
                    <CheckCircle2 className="h-4 w-4" />
                    Syntax check passed with no warnings or errors ({result.compileMs}ms).
                  </div>
                )}

                {/* Stdout */}
                {!result.checkOnly &&
                  (result.stdout || (result.compiled && !result.stderr && !result.timedOut)) && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                        <span className="flex items-center gap-1.5">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                          Stdout
                        </span>
                        {result.stdout && (
                          <button
                            onClick={() => handleCopy(result.stdout, "Stdout", "out")}
                            className="flex items-center gap-1 text-[10px] text-slate-400 hover:text-white"
                          >
                            {copiedId === "out" ? (
                              <Check className="h-3 w-3 text-emerald-400" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            Copy
                          </button>
                        )}
                      </div>
                      <pre className="whitespace-pre-wrap rounded-md border border-white/5 bg-white/[0.03] p-3 text-slate-100">
                        {result.stdout || (
                          <span className="italic text-slate-500">{"<no output>"}</span>
                        )}
                      </pre>
                    </div>
                  )}

                {/* Stderr */}
                {result.stderr && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-red-400">
                      <span className="flex items-center gap-1.5">
                        <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
                        Stderr
                      </span>
                      <button
                        onClick={() => handleCopy(result.stderr, "Stderr", "err")}
                        className="flex items-center gap-1 text-[10px] text-slate-400 hover:text-white"
                      >
                        {copiedId === "err" ? (
                          <Check className="h-3 w-3 text-emerald-400" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        Copy
                      </button>
                    </div>
                    <pre className="whitespace-pre-wrap rounded-md border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200">
                      {result.stderr}
                    </pre>
                  </div>
                )}

                {/* Timeout message */}
                {(result.timedOut || result.compileTimedOut) && (
                  <div className="flex items-center gap-2 rounded-md border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-300">
                    <AlertOctagon className="h-4 w-4 shrink-0" />
                    {result.compileTimedOut
                      ? "Compilation timed out and was terminated."
                      : "Program execution exceeded the time limit and was terminated."}
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* DIAGNOSTICS TAB */}
        {activeTab === "diagnostics" && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              {(["all", "error", "warning"] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setDiagFilter(f)}
                  className={`rounded px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide transition ${
                    diagFilter === f
                      ? "bg-[var(--accent)] text-black"
                      : "bg-white/5 text-slate-400 hover:text-white"
                  }`}
                >
                  {f}
                  {f === "all" && ` (${diagCount})`}
                  {f === "error" && ` (${errCount})`}
                  {f === "warning" && ` (${warnCount})`}
                </button>
              ))}
            </div>

            {filteredDiags.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 py-12 text-center text-slate-500">
                <CheckCircle2 className="h-7 w-7 text-emerald-500/60" />
                <p className="text-xs">
                  {diagCount === 0
                    ? "No compiler errors or warnings."
                    : `No ${diagFilter} diagnostics.`}
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {filteredDiags.map((d, idx) => (
                  <button
                    key={`${d.file}-${d.line}-${idx}`}
                    onClick={() => onJumpToDiagnostic(d)}
                    className={`w-full rounded-md border p-3 text-left transition hover:brightness-110 ${
                      d.severity === "error"
                        ? "border-red-500/30 bg-red-500/10"
                        : d.severity === "warning"
                          ? "border-amber-500/30 bg-amber-500/10"
                          : "border-sky-500/30 bg-sky-500/10"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span
                        className={`font-bold uppercase ${
                          d.severity === "error"
                            ? "text-red-400"
                            : d.severity === "warning"
                              ? "text-amber-400"
                              : "text-sky-400"
                        }`}
                      >
                        {d.severity}
                      </span>
                      <span className="text-slate-400">
                        {d.file}:{d.line}
                        {d.column ? `:${d.column}` : ""} → Jump
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-100">{d.message}</p>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TESTS TAB */}
        {activeTab === "tests" && (
          <div className="space-y-3 font-sans">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  onClick={onRunTests}
                  disabled={isTesting || testCases.length === 0}
                  className="flex items-center gap-1.5 rounded bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                >
                  {isTesting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Play className="h-3.5 w-3.5 fill-current" />
                  )}
                  Run All Tests
                </button>
                <button
                  onClick={addTestCase}
                  className="flex items-center gap-1 rounded border border-[var(--border)] bg-white/5 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-white/10"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Case
                </button>
              </div>
              {testResult && (
                <span className="font-mono text-xs text-slate-400">
                  {testResult.passedCount}/{testResult.totalCount} passed • compile{" "}
                  {testResult.compileMs}ms • run {testResult.totalRunMs}ms
                </span>
              )}
            </div>

            {testResult && !testResult.compiled && (
              <pre className="whitespace-pre-wrap rounded-md border border-red-500/30 bg-red-500/10 p-3 font-mono text-xs text-red-200">
                {testResult.compileOutput || "Compilation failed."}
              </pre>
            )}

            <div className="space-y-2.5">
              {testCases.map((tc) => {
                const res = testResult?.results.find((r) => r.id === tc.id);
                return (
                  <div
                    key={tc.id}
                    className={`rounded-md border p-3 ${
                      res
                        ? res.passed
                          ? "border-emerald-500/30 bg-emerald-500/5"
                          : "border-red-500/30 bg-red-500/5"
                        : "border-[var(--border)] bg-white/[0.02]"
                    }`}
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <input
                        value={tc.name}
                        onChange={(e) => updateTestCase(tc.id, { name: e.target.value })}
                        className="bg-transparent text-xs font-semibold text-slate-100 outline-none focus:underline"
                      />
                      <div className="flex items-center gap-2">
                        {res && (
                          <span
                            className={`flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                              res.passed
                                ? "bg-emerald-500/20 text-emerald-400"
                                : "bg-red-500/20 text-red-400"
                            }`}
                          >
                            {res.timedOut ? "TIMEOUT" : res.passed ? "PASS" : "FAIL"} ({res.runMs}ms)
                          </span>
                        )}
                        <button
                          onClick={() => removeTestCase(tc.id)}
                          className="rounded p-1 text-slate-500 hover:bg-red-500/15 hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block text-[10px] font-semibold uppercase text-slate-400">
                          Stdin
                        </label>
                        <textarea
                          rows={2}
                          value={tc.stdin}
                          onChange={(e) => updateTestCase(tc.id, { stdin: e.target.value })}
                          className="w-full resize-y rounded border border-[var(--border)] bg-black/30 p-2 font-mono text-xs text-slate-100 outline-none focus:border-[var(--accent)]"
                          spellCheck={false}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[10px] font-semibold uppercase text-slate-400">
                          Expected Output
                        </label>
                        <textarea
                          rows={2}
                          value={tc.expectedOutput}
                          onChange={(e) =>
                            updateTestCase(tc.id, { expectedOutput: e.target.value })
                          }
                          className="w-full resize-y rounded border border-[var(--border)] bg-black/30 p-2 font-mono text-xs text-slate-100 outline-none focus:border-[var(--accent)]"
                          spellCheck={false}
                        />
                      </div>
                    </div>

                    {res && !res.passed && (
                      <div className="mt-2 rounded border border-red-500/20 bg-black/30 p-2 font-mono text-xs">
                        <div className="text-[10px] font-bold uppercase text-red-400">
                          Actual Output (exit {res.exitCode ?? "killed"})
                        </div>
                        <pre className="mt-1 whitespace-pre-wrap text-red-200">
                          {res.actualOutput || "<empty>"}
                        </pre>
                        {res.stderr && (
                          <pre className="mt-1 whitespace-pre-wrap text-amber-300">{res.stderr}</pre>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {testCases.length === 0 && (
                <div className="rounded-md border border-dashed border-[var(--border)] p-6 text-center text-xs text-slate-500">
                  No test cases yet. Click "Add Case" to verify your program against multiple inputs.
                </div>
              )}
            </div>
          </div>
        )}

        {/* INSPECT TAB (ASM / PREPROCESSOR) */}
        {activeTab === "inspect" && supportsInspect && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 font-sans">
              <button
                onClick={() => onInspect("assembly", intelSyntax)}
                disabled={isInspecting}
                className="flex items-center gap-1.5 rounded bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-black hover:bg-[var(--accent-hover)] disabled:opacity-50"
              >
                {isInspecting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Cpu className="h-3.5 w-3.5" />}
                Generate Assembly (-S)
              </button>
              <button
                onClick={() => onInspect("preprocess", intelSyntax)}
                disabled={isInspecting}
                className="flex items-center gap-1.5 rounded border border-[var(--border)] bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/10 disabled:opacity-50"
              >
                Preprocess (-E)
              </button>
              <label className="ml-2 flex items-center gap-1.5 text-xs text-slate-400">
                <input
                  type="checkbox"
                  checked={intelSyntax}
                  onChange={(e) => setIntelSyntax(e.target.checked)}
                  className="accent-[var(--accent)]"
                />
                Intel syntax
              </label>
              {inspectResult?.output && (
                <button
                  onClick={() => handleCopy(inspectResult.output, "Inspection output", "insp")}
                  className="ml-auto flex items-center gap-1 rounded border border-[var(--border)] px-2 py-1 text-[11px] text-slate-300 hover:bg-white/10"
                >
                  {copiedId === "insp" ? (
                    <Check className="h-3 w-3 text-emerald-400" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  Copy
                </button>
              )}
            </div>

            {inspectResult ? (
              <div className="space-y-2">
                <div className="truncate rounded bg-white/5 px-2.5 py-1.5 text-[11px] text-slate-400">
                  $ {inspectResult.command} ({inspectResult.durationMs}ms)
                </div>
                {inspectResult.compileOutput && (
                  <pre className="whitespace-pre-wrap rounded border border-amber-500/25 bg-amber-500/10 p-2 text-xs text-amber-200">
                    {inspectResult.compileOutput}
                  </pre>
                )}
                <pre className="max-h-[60vh] overflow-auto whitespace-pre rounded-md border border-white/5 bg-black/40 p-3 text-xs text-sky-200">
                  {inspectResult.output || "<empty output>"}
                </pre>
              </div>
            ) : (
              <div className="py-12 text-center font-sans text-xs text-slate-500">
                Inspect compiler-generated assembly or preprocessor output using your active flags.
              </div>
            )}
          </div>
        )}

        {/* INFO TAB */}
        {activeTab === "info" && (
          <div className="space-y-3 text-xs">
            {!result ? (
              <p className="font-sans text-slate-500">
                Run your code once to see the exact command line, compiler version, and timing breakdown.
              </p>
            ) : (
              <div className="space-y-2 rounded-md border border-[var(--border)] bg-white/[0.02] p-3">
                <div className="flex justify-between gap-4 border-b border-[var(--border)] pb-2">
                  <span className="text-slate-400">Compiler</span>
                  <span className="text-right text-slate-100">{result.compilerVersion}</span>
                </div>
                <div className="flex justify-between gap-4 border-b border-[var(--border)] pb-2">
                  <span className="text-slate-400">Command</span>
                  <code className="break-all text-right text-amber-300">
                    {result.command || "—"}
                  </code>
                </div>
                <div className="flex justify-between gap-4 border-b border-[var(--border)] pb-2">
                  <span className="text-slate-400">Exit Code</span>
                  <span className="text-slate-100">{result.exitCode ?? "null (terminated)"}</span>
                </div>
                <div className="flex justify-between gap-4 border-b border-[var(--border)] pb-2">
                  <span className="text-slate-400">Compile Time</span>
                  <span className="text-slate-100">{result.compileMs} ms</span>
                </div>
                <div className="flex justify-between gap-4 border-b border-[var(--border)] pb-2">
                  <span className="text-slate-400">Run Time</span>
                  <span className="text-slate-100">{result.runMs} ms</span>
                </div>
                <div className="flex justify-between gap-4 border-b border-[var(--border)] pb-2">
                  <span className="text-slate-400">Total Wall Time</span>
                  <span className="text-slate-100">{result.durationMs} ms</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-400">Output Size</span>
                  <span className="text-slate-100">
                    {result.stdout.length} B stdout / {result.stderr.length} B stderr
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
