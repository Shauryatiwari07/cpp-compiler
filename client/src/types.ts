export type Language = "cpp" | "c" | "python" | "java";
export type Optimization = "-O0" | "-O1" | "-O2" | "-O3" | "-Os";
export type WarningPreset = "none" | "default" | "strict" | "werror";

export interface SourceFile {
  name: string;
  content: string;
}

export interface CompilerInfo {
  id: string;
  language: Language;
  label: string;
  command: string;
  version: string;
  standards: string[];
  defaultStandard: string;
  supportsOptimization: boolean;
  supportsWarnings: boolean;
  supportsAssembly: boolean;
  supportsPreprocess: boolean;
}

export interface Diagnostic {
  file: string;
  line: number;
  column: number | null;
  severity: "error" | "warning" | "note";
  message: string;
  raw: string;
}

export interface CompileResult {
  success: boolean;
  compiled: boolean;
  language: Language;
  compilerId: string;
  compilerVersion: string;
  command: string;
  stdout: string;
  stderr: string;
  compileOutput: string;
  diagnostics: Diagnostic[];
  exitCode: number | null;
  timedOut: boolean;
  compileTimedOut: boolean;
  compileMs: number;
  runMs: number;
  durationMs: number;
  checkOnly: boolean;
}

export interface TestCase {
  id: string;
  name: string;
  stdin: string;
  expectedOutput: string;
}

export interface TestCaseResult {
  id: string;
  name: string;
  passed: boolean;
  actualOutput: string;
  expectedOutput: string;
  stderr: string;
  exitCode: number | null;
  timedOut: boolean;
  runMs: number;
}

export interface TestResult {
  compiled: boolean;
  compileOutput: string;
  diagnostics: Diagnostic[];
  command: string;
  compilerId: string;
  compilerVersion: string;
  compileMs: number;
  totalRunMs: number;
  passedCount: number;
  totalCount: number;
  results: TestCaseResult[];
}

export interface InspectResult {
  success: boolean;
  mode: "assembly" | "preprocess";
  output: string;
  compileOutput: string;
  diagnostics: Diagnostic[];
  command: string;
  compilerId: string;
  compilerVersion: string;
  durationMs: number;
}

export interface EditorSettings {
  theme: "dark" | "light";
  fontSize: number;
  tabSize: 2 | 4;
  wordWrap: boolean;
  minimap?: boolean;
}

export interface SavedSnippet {
  id: string;
  name: string;
  language: Language;
  files: SourceFile[];
  stdin: string;
  createdAt: number;
}

export interface HistoryEntry {
  id: string;
  language: Language;
  compilerId: string;
  status: "success" | "compile-error" | "runtime-error" | "timeout";
  exitCode: number | null;
  durationMs: number;
  timestamp: number;
  files: SourceFile[];
  stdin: string;
  stdoutPreview: string;
}

export interface CompileOptionsPayload {
  language: Language;
  compilerId?: string;
  standard?: string;
  optimization: Optimization;
  warnings: WarningPreset;
  extraFlags?: string;
  args?: string;
  timeoutMs: number;
}
