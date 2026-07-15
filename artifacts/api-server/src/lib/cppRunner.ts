import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { logger } from "./logger";

const COMPILE_TIMEOUT_MS = 10_000;
const RUN_TIMEOUT_MS = 5_000;
const MAX_OUTPUT_BYTES = 200_000; // truncate captured stdout/stderr past this size
const MAX_CPU_SECONDS = 5; // ulimit -t for the running program
const MAX_MEMORY_KB = 256_000; // ulimit -v for the running program (~256MB)
const MAX_OUTPUT_FILE_KB = 10_000; // ulimit -f for the running program

export interface CppRunResult {
  success: boolean;
  stdout: string;
  stderr: string;
  compileOutput: string;
  exitCode: number | null;
  timedOut: boolean;
  durationMs: number;
}

function truncate(buf: string): string {
  if (buf.length <= MAX_OUTPUT_BYTES) {
    return buf;
  }
  return `${buf.slice(0, MAX_OUTPUT_BYTES)}\n...[output truncated]`;
}

/** Replaces the ephemeral temp-dir source path with a stable, user-friendly name. */
function friendlyPaths(output: string, sourcePath: string): string {
  return output.split(sourcePath).join("main.cpp");
}

function runProcess(
  command: string,
  args: string[],
  options: { cwd: string; timeoutMs: number; input?: string },
): Promise<{ stdout: string; stderr: string; code: number | null; timedOut: boolean }> {
  return new Promise((resolve) => {
    const child = spawn(command, args, {
      cwd: options.cwd,
      stdio: ["pipe", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";
    let timedOut = false;
    let settled = false;

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
    }, options.timeoutMs);

    child.stdout.on("data", (chunk: Buffer) => {
      if (stdout.length < MAX_OUTPUT_BYTES) {
        stdout += chunk.toString("utf8");
      }
    });

    child.stderr.on("data", (chunk: Buffer) => {
      if (stderr.length < MAX_OUTPUT_BYTES) {
        stderr += chunk.toString("utf8");
      }
    });

    child.on("error", (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      stderr += `\n${err.message}`;
      resolve({ stdout, stderr, code: null, timedOut });
    });

    child.on("close", (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ stdout, stderr, code, timedOut });
    });

    if (options.input) {
      child.stdin.write(options.input);
    }
    child.stdin.end();
  });
}

/**
 * Compiles the given C++ source with clang++ and runs the resulting binary
 * inside an isolated temp directory. The run step is resource-limited via
 * `ulimit` (CPU time, virtual memory, output file size) and killed after a
 * wall-clock timeout regardless.
 */
export async function compileAndRunCpp(
  code: string,
  stdin: string | undefined,
): Promise<CppRunResult> {
  const start = Date.now();
  const workDir = await mkdtemp(path.join(tmpdir(), "cpp-run-"));
  const sourcePath = path.join(workDir, "main.cpp");
  const binaryPath = path.join(workDir, "a.out");

  try {
    await writeFile(sourcePath, code, "utf8");

    const compileResult = await runProcess(
      "clang++",
      [
        "-std=c++20",
        "-O2",
        "-Wall",
        "-Wextra",
        sourcePath,
        "-o",
        binaryPath,
      ],
      { cwd: workDir, timeoutMs: COMPILE_TIMEOUT_MS },
    );

    const compileOutput = truncate(
      friendlyPaths(compileResult.stdout + compileResult.stderr, sourcePath),
    );

    if (compileResult.code !== 0) {
      return {
        success: false,
        stdout: "",
        stderr: "",
        compileOutput: compileResult.timedOut
          ? `${compileOutput}\n[compilation timed out]`
          : compileOutput,
        exitCode: null,
        timedOut: compileResult.timedOut,
        durationMs: Date.now() - start,
      };
    }

    // Run the compiled binary through a small bash wrapper so we can apply
    // ulimit resource caps before exec'ing the untrusted binary.
    const runResult = await runProcess(
      "bash",
      [
        "-c",
        `ulimit -t ${MAX_CPU_SECONDS}; ulimit -v ${MAX_MEMORY_KB}; ulimit -f ${MAX_OUTPUT_FILE_KB}; exec "$1"`,
        "run-wrapper",
        binaryPath,
      ],
      { cwd: workDir, timeoutMs: RUN_TIMEOUT_MS, input: stdin },
    );

    return {
      success: !runResult.timedOut,
      stdout: truncate(runResult.stdout),
      stderr: truncate(runResult.stderr),
      compileOutput,
      exitCode: runResult.timedOut ? null : runResult.code,
      timedOut: runResult.timedOut,
      durationMs: Date.now() - start,
    };
  } catch (err) {
    logger.error({ err }, "Unexpected error compiling/running C++ code");
    return {
      success: false,
      stdout: "",
      stderr: "",
      compileOutput: "Internal error while compiling or running the program.",
      exitCode: null,
      timedOut: false,
      durationMs: Date.now() - start,
    };
  } finally {
    await rm(workDir, { recursive: true, force: true }).catch(() => {
      // best-effort cleanup
    });
  }
}

