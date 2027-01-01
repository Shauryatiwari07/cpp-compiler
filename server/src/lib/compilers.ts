import { spawn } from "node:child_process";
import type { CompilerInfo, Language } from "../types.js";

const isWin = process.platform === "win32";

interface ProbeResult {
  ok: boolean;
  stdout: string;
  stderr: string;
}

function probe(command: string, args: string[], input = "", timeoutMs = 4000): Promise<ProbeResult> {
  return new Promise((resolve) => {
    let stdout = "";
    let stderr = "";
    let settled = false;

    let child;
    try {
      child = spawn(command, args, {
        stdio: ["pipe", "pipe", "pipe"],
        windowsHide: true,
      });
    } catch {
      resolve({ ok: false, stdout: "", stderr: "" });
      return;
    }

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        child.kill();
        resolve({ ok: false, stdout, stderr });
      }
    }, timeoutMs);

    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf8");
    });
    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8");
    });
    child.on("error", () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ ok: false, stdout, stderr });
    });
    child.on("close", (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ ok: code === 0, stdout, stderr });
    });

    if (input) {
      child.stdin.write(input);
    }
    child.stdin.end();
  });
}

function firstLine(text: string): string {
  return (
    text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find(Boolean) ?? ""
  );
}

async function probeSupportedStandards(
  command: string,
  langFlag: "c++" | "c",
  candidates: string[],
): Promise<string[]> {
  const supported: string[] = [];
  for (const std of candidates) {
    const res = await probe(command, ["-x", langFlag, `-std=${std}`, "-E", "-"], "\n");
    if (res.ok) {
      supported.push(std);
    }
  }
  return supported;
}

let cachedCompilers: CompilerInfo[] | null = null;
let detectPromise: Promise<CompilerInfo[]> | null = null;

async function detectAll(): Promise<CompilerInfo[]> {
  const found: CompilerInfo[] = [];

  // C++ compilers
  for (const cmd of ["g++", "clang++"]) {
    const ver = await probe(cmd, ["--version"]);
    if (!ver.ok) continue;
    const versionText = firstLine(ver.stdout + ver.stderr);
    const standards = await probeSupportedStandards(cmd, "c++", [
      "c++23",
      "c++20",
      "c++17",
      "c++14",
      "c++11",
      "c++98",
    ]);
    const defaultStandard = standards.includes("c++20")
      ? "c++20"
      : standards.includes("c++17")
        ? "c++17"
        : standards.includes("c++14")
          ? "c++14"
          : standards[0] ?? "c++11";
    found.push({
      id: cmd,
      language: "cpp",
      label: cmd === "clang++" ? "Clang++" : "GCC (g++)",
      command: cmd,
      version: versionText || cmd,
      standards,
      defaultStandard,
      supportsOptimization: true,
      supportsWarnings: true,
      supportsAssembly: true,
      supportsPreprocess: true,
    });
  }

  // C compilers
  for (const cmd of ["gcc", "clang"]) {
    const ver = await probe(cmd, ["--version"]);
    if (!ver.ok) continue;
    const versionText = firstLine(ver.stdout + ver.stderr);
    const standards = await probeSupportedStandards(cmd, "c", [
      "c23",
      "c17",
      "c11",
      "c99",
      "c89",
    ]);
    const defaultStandard = standards.includes("c17")
      ? "c17"
      : standards.includes("c11")
        ? "c11"
        : standards[0] ?? "c99";
    found.push({
      id: cmd,
      language: "c",
      label: cmd === "clang" ? "Clang" : "GCC (gcc)",
      command: cmd,
      version: versionText || cmd,
      standards,
      defaultStandard,
      supportsOptimization: true,
      supportsWarnings: true,
      supportsAssembly: true,
      supportsPreprocess: true,
    });
  }

  // Python interpreters
  const pyCandidates = isWin ? ["python", "python3", "py"] : ["python3", "python"];
  for (const cmd of pyCandidates) {
    const ver = await probe(cmd, ["--version"]);
    if (!ver.ok) continue;
    const versionText = firstLine(ver.stdout + ver.stderr);
    if (!versionText.toLowerCase().includes("python")) continue;
    found.push({
      id: cmd,
      language: "python",
      label: `Python (${cmd})`,
      command: cmd,
      version: versionText,
      standards: ["3.x"],
      defaultStandard: "3.x",
      supportsOptimization: false,
      supportsWarnings: false,
      supportsAssembly: false,
      supportsPreprocess: false,
    });
    break; // avoid duplicate Python entries pointing at the same interpreter
  }

  // Java (requires both javac and java)
  const javacVer = await probe("javac", ["-version"]);
  const javaVer = await probe("java", ["-version"]);
  if (javacVer.ok && javaVer.ok) {
    const versionText = firstLine(javacVer.stdout + javacVer.stderr) || firstLine(javaVer.stdout + javaVer.stderr);
    found.push({
      id: "javac",
      language: "java",
      label: "Java (javac)",
      command: "javac",
      version: versionText || "javac",
      standards: ["default"],
      defaultStandard: "default",
      supportsOptimization: false,
      supportsWarnings: true,
      supportsAssembly: false,
      supportsPreprocess: false,
    });
  }

  return found;
}

export async function getCompilers(refresh = false): Promise<CompilerInfo[]> {
  if (!refresh && cachedCompilers) {
    return cachedCompilers;
  }
  if (!refresh && detectPromise) {
    return detectPromise;
  }
  detectPromise = detectAll().then((list) => {
    cachedCompilers = list;
    detectPromise = null;
    return list;
  });
  return detectPromise;
}

export async function resolveCompiler(
  language: Language,
  preferredId?: string,
): Promise<CompilerInfo | undefined> {
  const all = await getCompilers();
  if (preferredId) {
    const exact = all.find((c) => c.language === language && c.id === preferredId);
    if (exact) return exact;
  }
  return all.find((c) => c.language === language);
}
