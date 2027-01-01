import type { Diagnostic, Language } from "../types.js";

/**
 * Parses compiler/interpreter diagnostics into structured items so the UI can
 * display badges, filter by severity, and jump straight to the offending line.
 */
export function parseDiagnostics(output: string, language: Language): Diagnostic[] {
  if (!output.trim()) return [];
  const diagnostics: Diagnostic[] = [];
  const lines = output.split(/\r?\n/);

  if (language === "cpp" || language === "c") {
    // GCC / Clang format: file.cpp:12:5: error: message
    const gccRe = /^(.+?):(\d+)(?::(\d+))?:\s*(fatal error|error|warning|note):\s*(.+)$/;
    for (const raw of lines) {
      const m = raw.match(gccRe);
      if (!m) continue;
      const severityRaw = m[4];
      const severity: Diagnostic["severity"] =
        severityRaw === "warning" ? "warning" : severityRaw === "note" ? "note" : "error";
      diagnostics.push({
        file: m[1].trim(),
        line: Number.parseInt(m[2], 10),
        column: m[3] ? Number.parseInt(m[3], 10) : null,
        severity,
        message: m[5].trim(),
        raw,
      });
    }
    return diagnostics;
  }

  if (language === "java") {
    // javac format: Main.java:4: error: ';' expected
    const javaRe = /^(.+?\.java):(\d+):\s*(error|warning|note):\s*(.+)$/;
    for (const raw of lines) {
      const m = raw.match(javaRe);
      if (!m) continue;
      diagnostics.push({
        file: m[1].trim(),
        line: Number.parseInt(m[2], 10),
        column: null,
        severity: m[3] as Diagnostic["severity"],
        message: m[4].trim(),
        raw,
      });
    }
    return diagnostics;
  }

  if (language === "python") {
    // Python traceback/syntax error: File "main.py", line 3
    const pyFileRe = /^\s*File\s+"([^"]+)",\s+line\s+(\d+)/;
    const pyErrRe = /^([A-Za-z_][A-Za-z0-9_]*(?:Error|Exception|Warning)):\s*(.+)$/;
    let lastFile = "main.py";
    let lastLine = 1;
    let seenFile = false;

    for (const raw of lines) {
      const fm = raw.match(pyFileRe);
      if (fm) {
        lastFile = fm[1];
        lastLine = Number.parseInt(fm[2], 10);
        seenFile = true;
        continue;
      }
      const em = raw.match(pyErrRe);
      if (em && seenFile) {
        diagnostics.push({
          file: lastFile,
          line: lastLine,
          column: null,
          severity: em[1].endsWith("Warning") ? "warning" : "error",
          message: `${em[1]}: ${em[2].trim()}`,
          raw,
        });
      }
    }
  }

  return diagnostics;
}
