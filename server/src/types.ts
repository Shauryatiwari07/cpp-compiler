import { z } from "zod";

export const LanguageSchema = z.enum(["cpp", "c", "python", "java"]);
export type Language = z.infer<typeof LanguageSchema>;

export const OptimizationSchema = z.enum(["-O0", "-O1", "-O2", "-O3", "-Os"]);
export type Optimization = z.infer<typeof OptimizationSchema>;

export const WarningPresetSchema = z.enum(["none", "default", "strict", "werror"]);
export type WarningPreset = z.infer<typeof WarningPresetSchema>;

export const SourceFileSchema = z.object({
  name: z
    .string()
    .min(1)
    .max(64)
    .regex(/^[A-Za-z0-9_.-]+$/, "File names may only contain letters, numbers, dots, underscores, and hyphens.")
    .refine((name) => !name.includes("..") && !name.startsWith("."), "Invalid file name."),
  content: z.string().max(100_000),
});
export type SourceFile = z.infer<typeof SourceFileSchema>;

export const CompileOptionsSchema = z.object({
  language: LanguageSchema.default("cpp"),
  compilerId: z.string().max(32).optional(),
  standard: z.string().max(16).optional(),
  optimization: OptimizationSchema.optional().default("-O2"),
  warnings: WarningPresetSchema.optional().default("default"),
  extraFlags: z.string().max(256).optional(),
  args: z.string().max(512).optional(),
  timeoutMs: z.number().int().min(500).max(15_000).optional(),
  checkOnly: z.boolean().optional().default(false),
});

export const CompileRequestSchema = CompileOptionsSchema.extend({
  code: z.string().min(1, "Source code cannot be empty.").max(100_000),
  filename: z.string().max(64).optional(),
  files: z.array(SourceFileSchema).max(9).optional(),
  stdin: z.string().max(50_000).optional(),
});
export type CompileRequest = z.infer<typeof CompileRequestSchema>;

export const InspectRequestSchema = CompileOptionsSchema.extend({
  code: z.string().min(1, "Source code cannot be empty.").max(100_000),
  filename: z.string().max(64).optional(),
  files: z.array(SourceFileSchema).max(9).optional(),
  mode: z.enum(["assembly", "preprocess"]),
  intelSyntax: z.boolean().optional().default(true),
});
export type InspectRequest = z.infer<typeof InspectRequestSchema>;

export const TestCaseSchema = z.object({
  id: z.string().max(64),
  name: z.string().max(100),
  stdin: z.string().max(50_000).default(""),
  expectedOutput: z.string().max(50_000).default(""),
});

export const TestRequestSchema = CompileOptionsSchema.extend({
  code: z.string().min(1, "Source code cannot be empty.").max(100_000),
  filename: z.string().max(64).optional(),
  files: z.array(SourceFileSchema).max(9).optional(),
  cases: z.array(TestCaseSchema).min(1).max(20),
});
export type TestRequest = z.infer<typeof TestRequestSchema>;

export interface Diagnostic {
  file: string;
  line: number;
  column: number | null;
  severity: "error" | "warning" | "note";
  message: string;
  raw: string;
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
