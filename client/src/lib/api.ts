import type {
  CompileOptionsPayload,
  CompileResult,
  CompilerInfo,
  InspectResult,
  SourceFile,
  TestCase,
  TestResult,
} from "@/types";

async function jsonFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function fetchCompilers(refresh = false): Promise<{
  compilers: CompilerInfo[];
  platform: string;
}> {
  return jsonFetch(`/api/compilers${refresh ? "?refresh=1" : ""}`);
}

export async function compileAndRun(payload: CompileOptionsPayload & {
  code: string;
  filename: string;
  files: SourceFile[];
  stdin?: string;
  checkOnly?: boolean;
}): Promise<CompileResult> {
  return jsonFetch<CompileResult>("/api/compile", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function runTests(payload: CompileOptionsPayload & {
  code: string;
  filename: string;
  files: SourceFile[];
  cases: TestCase[];
}): Promise<TestResult> {
  return jsonFetch<TestResult>("/api/test", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function inspectSource(payload: CompileOptionsPayload & {
  code: string;
  filename: string;
  files: SourceFile[];
  mode: "assembly" | "preprocess";
  intelSyntax: boolean;
}): Promise<InspectResult> {
  return jsonFetch<InspectResult>("/api/inspect", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
