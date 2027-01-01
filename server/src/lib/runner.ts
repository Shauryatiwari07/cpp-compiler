import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type {
  CompileRequest,
  CompileResult,
  CompilerInfo,
  InspectRequest,
  InspectResult,
  Language,
  Optimization,
  SourceFile,
  TestCaseResult,
  TestRequest,
  TestResult,
  WarningPreset,
} from "../types.js";
import { resolveCompiler } from "./compilers.js";
import { parseDiagnostics } from "./diagnostics.js";

const isWin = process.platform === "win32";
const COMPILE_TIMEOUT_MS = 15_000;
const DEFAULT_RUN_TIMEOUT_MS = 5_000;
const MAX_OUTPUT_BYTES = 256_000;
const MAX_CPU_SECONDS = 5;
const MAX_MEMORY_KB = 512_000;
const MAX_OUTPUT_FILE_KB = 16_000;
const MAX_CONCURRENT = 4;

// Simple semaphore to keep concurrent compilations bounded.
let activeJobs = 0;
const waiters: Array<() => void> = [];

async function withConcurrencyLimit<T>(fn: () => Promise<T>): Promise<T> {
  if (activeJobs >= MAX_CONCURRENT) {
    await new Promise<void>((resolve) => waiters.push(resolve));
  }
  activeJobs += 1;
  try {
    return await fn();
  } finally {
    activeJobs -= 1;
    const next = waiters.shift();
    if (next) next();
  }
}

function truncate(text: string): string {
  if (text.length <= MAX_OUTPUT_BYTES) return text;
  return `${text.slice(0, MAX_OUTPUT_BYTES)}\n...[output truncated at ${MAX_OUTPUT_BYTES} bytes]`;
}

function friendlyPaths(output: string, workDir: string): string {
  if (!output) return "";
  const normalized = workDir.replace(/\\/g, "/");
  return output
    .split(workDir + path.sep).join("")
    .split(workDir).join("")
    .split(normalized + "/").join("")
    .split(normalized).join("");
}

/** Splits a user-provided argument string respecting simple single/double quotes. */
export function splitArgs(raw?: string): string[] {
  if (!raw || !raw.trim()) return [];
  const args: string[] = [];
  const re = /"([^"\\]*(?:\\.[^"\\]*)*)"|'([^']*)'|(\S+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw)) !== null) {
    if (m[1] !== undefined) args.push(m[1].replace(/\\(["\\])/g, "$1"));
    else if (m[2] !== undefined) args.push(m[2]);
    else if (m[3] !== undefined) args.push(m[3]);
  }
  return args.slice(0, 32);
}

/** Strictly allowlist extra compiler flags to block unsafe paths/plugins. */
const SAFE_FLAG_RE = /^(?:-W[a-zA-Z0-9=+-]*|-f[a-zA-Z0-9=+-]*|-O[0-3sgz]|-g[0-3]?|-pedantic(?:-errors)?|-ansi|-pthread|-lm|-lstdc\+\+|-D[A-Za-z_][A-Za-z0-9_]*(?:=[A-Za-z0-9_.-]+)?|-U[A-Za-z_][A-Za-z0-9_]*|-march=native|-pipe|-static-libgcc|-static-libstdc\+\+|-Xlint(?::[a-z,-]+)?|-parameters)$/;

function sanitizeExtraFlags(raw?: string): { flags: string[]; rejected: string[] } {
  const tokens = splitArgs(raw);
  const flags: string[] = [];
  const rejected: string[] = [];
  for (const token of tokens) {
    if (SAFE_FLAG_RE.test(token)) {
      flags.push(token);
    } else {
      rejected.push(token);
    }
  }
  return { flags, rejected };
}

function warningFlagsFor(preset: WarningPreset, language: Language): string[] {
  if (language === "java") {
    if (preset === "strict") return ["-Xlint:all"];
    if (preset === "werror") return ["-Xlint:all", "-Werror"];
    if (preset === "default") return ["-Xlint:unchecked"];
    return [];
  }
  if (language !== "cpp" && language !== "c") return [];
  switch (preset) {
    case "none":
      return [];
    case "default":
      return ["-Wall", "-Wextra"];
    case "strict":
      return ["-Wall", "-Wextra", "-Wpedantic", "-Wshadow"];
    case "werror":
      return ["-Wall", "-Wextra", "-Werror"];
  }
}

function defaultMainFilename(language: Language, code: string, requested?: string): string {
  if (requested && /^[A-Za-z0-9_.-]+$/.test(requested) && !requested.includes("..")) {
    return requested;
  }
  switch (language) {
    case "cpp":
      return "main.cpp";
    case "c":
      return "main.c";
    case "python":
      return "main.py";
    case "java": {
      const publicClassMatch = code.match(/\bpublic\s+(?:final\s+)?class\s+([A-Za-z_][A-Za-z0-9_]*)/);
      if (publicClassMatch) return `${publicClassMatch[1]}.java`;
      const anyClassMatch = code.match(/\bclass\s+([A-Za-z_][A-Za-z0-9_]*)/);
      if (anyClassMatch) return `${anyClassMatch[1]}.java`;
      return "Main.java";
    }
  }
}

function detectJavaMainClass(code: string, mainFilename: string): string {
  const publicClassMatch = code.match(/\bpublic\s+(?:final\s+)?class\s+([A-Za-z_][A-Za-z0-9_]*)/);
  if (publicClassMatch) return publicClassMatch[1];
  const mainMethodClass = code.match(/\bclass\s+([A-Za-z_][A-Za-z0-9_]*)[\s\S]*?\bpublic\s+static\s+void\s+main\s*\(/);
  if (mainMethodClass) return mainMethodClass[1];
  return path.basename(mainFilename, ".java");
}

function killProcessTree(pid: number | undefined): void {
  if (!pid) return;
  if (isWin) {
    try {
      spawn("taskkill", ["/pid", String(pid), "/t", "/f"], {
        stdio: "ignore",
        windowsHide: true,
      });
    } catch {
      // ignore
    }
  } else {
    try {
      process.kill(-pid, "SIGKILL");
    } catch {
      try {
        process.kill(pid, "SIGKILL");
      } catch {
        // ignore
      }
    }
  }
}

interface ProcessOutput {
  stdout: string;
  stderr: string;
  code: number | null;
  timedOut: boolean;
  durationMs: number;
}

function runProcess(
  command: string,
  args: string[],
  options: { cwd: string; timeoutMs: number; input?: string },
): Promise<ProcessOutput> {
  const start = Date.now();
  return new Promise((resolve) => {
    let child;
    try {
      child = spawn(command, args, {
        cwd: options.cwd,
        stdio: ["pipe", "pipe", "pipe"],
        windowsHide: true,
        detached: !isWin,
      });
    } catch (err) {
      resolve({
        stdout: "",
        stderr: err instanceof Error ? err.message : String(err),
        code: null,
        timedOut: false,
        durationMs: Date.now() - start,
      });
      return;
    }

    let stdout = "";
    let stderr = "";
    let timedOut = false;
    let settled = false;

    const timer = setTimeout(() => {
      timedOut = true;
      killProcessTree(child.pid);
    }, options.timeoutMs);

    child.stdout.on("data", (chunk: Buffer) => {
      if (stdout.length <= MAX_OUTPUT_BYTES) {
        stdout += chunk.toString("utf8");
      }
    });

    child.stderr.on("data", (chunk: Buffer) => {
      if (stderr.length <= MAX_OUTPUT_BYTES) {
        stderr += chunk.toString("utf8");
      }
    });

    child.on("error", (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      stderr += err.message;
      resolve({ stdout, stderr, code: null, timedOut, durationMs: Date.now() - start });
    });

    child.on("close", (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ stdout, stderr, code, timedOut, durationMs: Date.now() - start });
    });

    child.stdin.on("error", () => {
      // Child may exit before consuming all stdin (EPIPE)
    });

    if (options.input) {
      child.stdin.write(options.input);
    }
    child.stdin.end();
  });
}

function runBinary(
  command: string,
  args: string[],
  options: { cwd: string; timeoutMs: number; input?: string },
): Promise<ProcessOutput> {
  if (!isWin) {
    // On Unix, wrap with ulimit resource caps before exec'ing untrusted code.
    const quotedArgs = args.map((a) => `'${a.replace(/'/g, `'\\''`)}'`).join(" ");
    const quotedCmd = `'${command.replace(/'/g, `'\\''`)}'`;
    return runProcess(
      "bash",
      [
        "-c",
        `ulimit -t ${MAX_CPU_SECONDS}; ulimit -v ${MAX_MEMORY_KB}; ulimit -f ${MAX_OUTPUT_FILE_KB}; exec ${quotedCmd} ${quotedArgs}`,
      ],
      options,
    );
  }
  return runProcess(command, args, options);
}

interface WorkspacePlan {
  workDir: string;
  mainFilename: string;
  allFiles: SourceFile[];
  binaryPath: string;
  binaryDisplay: string;
}

async function prepareWorkspace(
  language: Language,
  code: string,
  requestedFilename?: string,
  extraFiles?: SourceFile[],
): Promise<WorkspacePlan> {
  const workDir = await mkdtemp(path.join(tmpdir(), "codeforge-"));
  const mainFilename = defaultMainFilename(language, code, requestedFilename);
  const allFiles: SourceFile[] = [{ name: mainFilename, content: code }];
  const seen = new Set<string>([mainFilename]);

  for (const f of extraFiles ?? []) {
    if (!seen.has(f.name)) {
      allFiles.push(f);
      seen.add(f.name);
    }
  }

  for (const f of allFiles) {
    await writeFile(path.join(workDir, f.name), f.content, "utf8");
  }

  const binaryName = isWin ? "program.exe" : "program";
  return {
    workDir,
    mainFilename,
    allFiles,
    binaryPath: path.join(workDir, binaryName),
    binaryDisplay: binaryName,
  };
}

function buildCompileArgs(
  compiler: CompilerInfo,
  plan: WorkspacePlan,
  opts: {
    standard?: string;
    optimization: Optimization;
    warnings: WarningPreset;
    extraFlags: string[];
    checkOnly?: boolean;
  },
): { args: string[]; displayCmd: string; executableSources: string[] } {
  if (compiler.language === "cpp" || compiler.language === "c") {
    const extRe = compiler.language === "cpp" ? /\.(cpp|cc|cxx|C)$/ : /\.c$/;
    const sources = plan.allFiles
      .filter((f) => extRe.test(f.name))
      .map((f) => f.name);
    const executableSources = sources.length > 0 ? sources : [plan.mainFilename];

    const std =
      opts.standard && compiler.standards.includes(opts.standard)
        ? opts.standard
        : compiler.defaultStandard;

    const args = [
      `-std=${std}`,
      opts.optimization,
      ...warningFlagsFor(opts.warnings, compiler.language),
      ...opts.extraFlags,
      ...executableSources,
    ];

    if (opts.checkOnly) {
      args.push("-fsyntax-only");
    } else {
      args.push("-o", plan.binaryDisplay);
    }

    return {
      args,
      displayCmd: `${compiler.command} ${args.join(" ")}`,
      executableSources,
    };
  }

  if (compiler.language === "java") {
    const javaSources = plan.allFiles
      .filter((f) => f.name.endsWith(".java"))
      .map((f) => f.name);
    const args = [
      ...warningFlagsFor(opts.warnings, "java"),
      ...opts.extraFlags,
      "-encoding",
      "UTF-8",
      ...javaSources,
    ];
    return {
      args,
      displayCmd: `javac ${args.join(" ")}`,
      executableSources: javaSources,
    };
  }

  // Python
  const args = opts.checkOnly
    ? ["-m", "py_compile", plan.mainFilename]
    : [plan.mainFilename];
  return {
    args,
    displayCmd: `${compiler.command} ${args.join(" ")}`,
    executableSources: [plan.mainFilename],
  };
}

export async function compileAndRun(req: CompileRequest): Promise<CompileResult> {
  return withConcurrencyLimit(async () => {
    const totalStart = Date.now();
    const compiler = await resolveCompiler(req.language, req.compilerId);
    if (!compiler) {
      return {
        success: false,
        compiled: false,
        language: req.language,
        compilerId: req.compilerId ?? "unavailable",
        compilerVersion: "Not installed",
        command: "",
        stdout: "",
        stderr: "",
        compileOutput: `No compiler/runtime found for "${req.language}" on this server. Install the required toolchain and refresh compilers.`,
        diagnostics: [],
        exitCode: null,
        timedOut: false,
        compileTimedOut: false,
        compileMs: 0,
        runMs: 0,
        durationMs: Date.now() - totalStart,
        checkOnly: req.checkOnly,
      };
    }

    const { flags: extraFlags, rejected } = sanitizeExtraFlags(req.extraFlags);
    const rejectedNote =
      rejected.length > 0 ? `Note: Ignored unsupported/disallowed flag(s): ${rejected.join(" ")}\n` : "";

    const plan = await prepareWorkspace(req.language, req.code, req.filename, req.files);
    const runTimeoutMs = req.timeoutMs ?? DEFAULT_RUN_TIMEOUT_MS;
    const programArgs = splitArgs(req.args);

    try {
      const { args, displayCmd } = buildCompileArgs(compiler, plan, {
        standard: req.standard,
        optimization: req.optimization,
        warnings: req.warnings,
        extraFlags,
        checkOnly: req.checkOnly,
      });

      // Python runs directly unless checkOnly is requested.
      if (compiler.language === "python") {
        const res = await runBinary(
          compiler.command,
          req.checkOnly ? args : [...args, ...programArgs],
          { cwd: plan.workDir, timeoutMs: req.checkOnly ? COMPILE_TIMEOUT_MS : runTimeoutMs, input: req.stdin },
        );

        const cleanErr = truncate(friendlyPaths(res.stderr, plan.workDir));
        const cleanOut = truncate(friendlyPaths(res.stdout, plan.workDir));
        const fullCmd = req.checkOnly
          ? displayCmd
          : `${displayCmd}${programArgs.length ? " " + programArgs.join(" ") : ""}`;

        return {
          success: !res.timedOut && (req.checkOnly ? res.code === 0 : true),
          compiled: !req.checkOnly || res.code === 0,
          language: req.language,
          compilerId: compiler.id,
          compilerVersion: compiler.version,
          command: fullCmd,
          stdout: req.checkOnly ? "" : cleanOut,
          stderr: req.checkOnly ? "" : cleanErr,
          compileOutput: req.checkOnly ? `${rejectedNote}${cleanErr}` : rejectedNote.trim(),
          diagnostics: parseDiagnostics(req.checkOnly ? cleanErr : cleanErr, "python"),
          exitCode: res.timedOut ? null : res.code,
          timedOut: res.timedOut,
          compileTimedOut: req.checkOnly && res.timedOut,
          compileMs: req.checkOnly ? res.durationMs : 0,
          runMs: req.checkOnly ? 0 : res.durationMs,
          durationMs: Date.now() - totalStart,
          checkOnly: req.checkOnly,
        };
      }

      // Compile step (C, C++, Java)
      const compileRes = await runProcess(compiler.command, args, {
        cwd: plan.workDir,
        timeoutMs: COMPILE_TIMEOUT_MS,
      });

      const rawCompileOutput = friendlyPaths(compileRes.stdout + compileRes.stderr, plan.workDir);
      const compileOutput = truncate(`${rejectedNote}${rawCompileOutput}`);
      const diagnostics = parseDiagnostics(rawCompileOutput, req.language);

      if (compileRes.code !== 0) {
        return {
          success: false,
          compiled: false,
          language: req.language,
          compilerId: compiler.id,
          compilerVersion: compiler.version,
          command: displayCmd,
          stdout: "",
          stderr: "",
          compileOutput: compileRes.timedOut
            ? `${compileOutput}\n[compilation timed out after ${COMPILE_TIMEOUT_MS / 1000}s]`
            : compileOutput,
          diagnostics,
          exitCode: null,
          timedOut: false,
          compileTimedOut: compileRes.timedOut,
          compileMs: compileRes.durationMs,
          runMs: 0,
          durationMs: Date.now() - totalStart,
          checkOnly: req.checkOnly,
        };
      }

      if (req.checkOnly) {
        return {
          success: true,
          compiled: true,
          language: req.language,
          compilerId: compiler.id,
          compilerVersion: compiler.version,
          command: displayCmd,
          stdout: "",
          stderr: "",
          compileOutput,
          diagnostics,
          exitCode: 0,
          timedOut: false,
          compileTimedOut: false,
          compileMs: compileRes.durationMs,
          runMs: 0,
          durationMs: Date.now() - totalStart,
          checkOnly: true,
        };
      }

      // Run step
      const runRes =
        compiler.language === "java"
          ? await runBinary(
              "java",
              ["-Xmx256m", detectJavaMainClass(req.code, plan.mainFilename), ...programArgs],
              { cwd: plan.workDir, timeoutMs: runTimeoutMs, input: req.stdin },
            )
          : await runBinary(plan.binaryPath, programArgs, {
              cwd: plan.workDir,
              timeoutMs: runTimeoutMs,
              input: req.stdin,
            });

      const stdout = truncate(runRes.stdout);
      const stderr = truncate(friendlyPaths(runRes.stderr, plan.workDir));

      return {
        success: !runRes.timedOut,
        compiled: true,
        language: req.language,
        compilerId: compiler.id,
        compilerVersion: compiler.version,
        command: displayCmd,
        stdout,
        stderr,
        compileOutput,
        diagnostics,
        exitCode: runRes.timedOut ? null : runRes.code,
        timedOut: runRes.timedOut,
        compileTimedOut: false,
        compileMs: compileRes.durationMs,
        runMs: runRes.durationMs,
        durationMs: Date.now() - totalStart,
        checkOnly: false,
      };
    } catch (err) {
      return {
        success: false,
        compiled: false,
        language: req.language,
        compilerId: compiler.id,
        compilerVersion: compiler.version,
        command: "",
        stdout: "",
        stderr: "",
        compileOutput: `Internal compiler error: ${err instanceof Error ? err.message : String(err)}`,
        diagnostics: [],
        exitCode: null,
        timedOut: false,
        compileTimedOut: false,
        compileMs: 0,
        runMs: 0,
        durationMs: Date.now() - totalStart,
        checkOnly: req.checkOnly,
      };
    } finally {
      await rm(plan.workDir, { recursive: true, force: true }).catch(() => {});
    }
  });
}

function normalizeOutput(text: string): string {
  return text.replace(/\r\n/g, "\n").trimEnd();
}

export async function runTestCases(req: TestRequest): Promise<TestResult> {
  return withConcurrencyLimit(async () => {
    const compiler = await resolveCompiler(req.language, req.compilerId);
    if (!compiler) {
      return {
        compiled: false,
        compileOutput: `No compiler/runtime found for "${req.language}".`,
        diagnostics: [],
        command: "",
        compilerId: req.compilerId ?? "unavailable",
        compilerVersion: "Not installed",
        compileMs: 0,
        totalRunMs: 0,
        passedCount: 0,
        totalCount: req.cases.length,
        results: [],
      };
    }

    const { flags: extraFlags, rejected } = sanitizeExtraFlags(req.extraFlags);
    const rejectedNote =
      rejected.length > 0 ? `Note: Ignored unsupported/disallowed flag(s): ${rejected.join(" ")}\n` : "";

    const plan = await prepareWorkspace(req.language, req.code, req.filename, req.files);
    const runTimeoutMs = req.timeoutMs ?? DEFAULT_RUN_TIMEOUT_MS;
    const programArgs = splitArgs(req.args);

    try {
      const { args, displayCmd } = buildCompileArgs(compiler, plan, {
        standard: req.standard,
        optimization: req.optimization,
        warnings: req.warnings,
        extraFlags,
        checkOnly: false,
      });

      let compileOutput = rejectedNote;
      let compileMs = 0;
      let diagnostics: ReturnType<typeof parseDiagnostics> = [];

      if (compiler.language !== "python") {
        const compileRes = await runProcess(compiler.command, args, {
          cwd: plan.workDir,
          timeoutMs: COMPILE_TIMEOUT_MS,
        });
        compileMs = compileRes.durationMs;
        const rawOut = friendlyPaths(compileRes.stdout + compileRes.stderr, plan.workDir);
        compileOutput = truncate(`${rejectedNote}${rawOut}`);
        diagnostics = parseDiagnostics(rawOut, req.language);

        if (compileRes.code !== 0) {
          return {
            compiled: false,
            compileOutput,
            diagnostics,
            command: displayCmd,
            compilerId: compiler.id,
            compilerVersion: compiler.version,
            compileMs,
            totalRunMs: 0,
            passedCount: 0,
            totalCount: req.cases.length,
            results: [],
          };
        }
      }

      const results: TestCaseResult[] = [];
      let totalRunMs = 0;
      let passedCount = 0;

      for (const tc of req.cases) {
        const runRes =
          compiler.language === "python"
            ? await runBinary(compiler.command, [plan.mainFilename, ...programArgs], {
                cwd: plan.workDir,
                timeoutMs: runTimeoutMs,
                input: tc.stdin,
              })
            : compiler.language === "java"
              ? await runBinary(
                  "java",
                  ["-Xmx256m", detectJavaMainClass(req.code, plan.mainFilename), ...programArgs],
                  { cwd: plan.workDir, timeoutMs: runTimeoutMs, input: tc.stdin },
                )
              : await runBinary(plan.binaryPath, programArgs, {
                  cwd: plan.workDir,
                  timeoutMs: runTimeoutMs,
                  input: tc.stdin,
                });

        totalRunMs += runRes.durationMs;
        const actual = truncate(runRes.stdout);
        const passed =
          !runRes.timedOut &&
          runRes.code === 0 &&
          normalizeOutput(actual) === normalizeOutput(tc.expectedOutput);
        if (passed) passedCount += 1;

        results.push({
          id: tc.id,
          name: tc.name,
          passed,
          actualOutput: actual,
          expectedOutput: tc.expectedOutput,
          stderr: truncate(friendlyPaths(runRes.stderr, plan.workDir)),
          exitCode: runRes.timedOut ? null : runRes.code,
          timedOut: runRes.timedOut,
          runMs: runRes.durationMs,
        });
      }

      return {
        compiled: true,
        compileOutput,
        diagnostics,
        command: displayCmd,
        compilerId: compiler.id,
        compilerVersion: compiler.version,
        compileMs,
        totalRunMs,
        passedCount,
        totalCount: req.cases.length,
        results,
      };
    } finally {
      await rm(plan.workDir, { recursive: true, force: true }).catch(() => {});
    }
  });
}

export async function inspectCode(req: InspectRequest): Promise<InspectResult> {
  return withConcurrencyLimit(async () => {
    const start = Date.now();
    const compiler = await resolveCompiler(req.language, req.compilerId);
    if (!compiler || (compiler.language !== "cpp" && compiler.language !== "c")) {
      return {
        success: false,
        mode: req.mode,
        output: "",
        compileOutput: "Assembly and preprocessor inspection are supported for C and C++ only.",
        diagnostics: [],
        command: "",
        compilerId: compiler?.id ?? "unavailable",
        compilerVersion: compiler?.version ?? "Not installed",
        durationMs: Date.now() - start,
      };
    }

    const { flags: extraFlags } = sanitizeExtraFlags(req.extraFlags);
    const plan = await prepareWorkspace(req.language, req.code, req.filename, req.files);

    try {
      const std =
        req.standard && compiler.standards.includes(req.standard)
          ? req.standard
          : compiler.defaultStandard;

      const args = [
        `-std=${std}`,
        req.optimization,
        ...warningFlagsFor(req.warnings, compiler.language),
        ...extraFlags,
      ];

      if (req.mode === "assembly") {
        args.push("-S");
        if (req.intelSyntax) args.push("-masm=intel");
        args.push("-o", "-", plan.mainFilename);
      } else {
        args.push("-E", plan.mainFilename);
      }

      const displayCmd = `${compiler.command} ${args.join(" ")}`;
      const res = await runProcess(compiler.command, args, {
        cwd: plan.workDir,
        timeoutMs: COMPILE_TIMEOUT_MS,
      });

      const cleanErr = truncate(friendlyPaths(res.stderr, plan.workDir));
      const cleanOut = truncate(friendlyPaths(res.stdout, plan.workDir));

      return {
        success: res.code === 0 && !res.timedOut,
        mode: req.mode,
        output: cleanOut,
        compileOutput: res.timedOut
          ? `${cleanErr}\n[inspection timed out]`
          : cleanErr,
        diagnostics: parseDiagnostics(cleanErr, req.language),
        command: displayCmd,
        compilerId: compiler.id,
        compilerVersion: compiler.version,
        durationMs: Date.now() - start,
      };
    } finally {
      await rm(plan.workDir, { recursive: true, force: true }).catch(() => {});
    }
  });
}
