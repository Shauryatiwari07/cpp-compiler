import type {
  EditorSettings,
  HistoryEntry,
  Language,
  SavedSnippet,
  SourceFile,
} from "@/types";

const KEYS = {
  settings: "codeforge:settings:v1",
  snippets: "codeforge:snippets:v1",
  history: "codeforge:history:v1",
  draftPrefix: "codeforge:draft:v1:",
};

export const DEFAULT_SETTINGS: EditorSettings = {
  theme: "dark",
  fontSize: 14,
  tabSize: 4,
  wordWrap: false,
};

export function loadSettings(): EditorSettings {
  try {
    const raw = localStorage.getItem(KEYS.settings);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: EditorSettings): void {
  try {
    localStorage.setItem(KEYS.settings, JSON.stringify(settings));
  } catch {
    // ignore quota errors
  }
}

export function loadDraft(language: Language): { files: SourceFile[]; stdin: string } | null {
  try {
    const raw = localStorage.getItem(KEYS.draftPrefix + language);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed?.files) && parsed.files.length > 0) {
      return { files: parsed.files, stdin: typeof parsed.stdin === "string" ? parsed.stdin : "" };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveDraft(language: Language, files: SourceFile[], stdin: string): void {
  try {
    localStorage.setItem(KEYS.draftPrefix + language, JSON.stringify({ files, stdin }));
  } catch {
    // ignore quota errors
  }
}

export function loadSnippets(): SavedSnippet[] {
  try {
    const raw = localStorage.getItem(KEYS.snippets);
    return raw ? (JSON.parse(raw) as SavedSnippet[]) : [];
  } catch {
    return [];
  }
}

export function saveSnippets(snippets: SavedSnippet[]): void {
  try {
    localStorage.setItem(KEYS.snippets, JSON.stringify(snippets.slice(0, 50)));
  } catch {
    // ignore
  }
}

export function loadHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(KEYS.history);
    return raw ? (JSON.parse(raw) as HistoryEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveHistory(entries: HistoryEntry[]): void {
  try {
    localStorage.setItem(KEYS.history, JSON.stringify(entries.slice(0, 40)));
  } catch {
    // ignore
  }
}

export interface SharePayload {
  language: Language;
  files: SourceFile[];
  stdin: string;
}

export function encodeSharePayload(payload: SharePayload): string {
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeSharePayload(hash: string): SharePayload | null {
  try {
    const match = hash.match(/#share=([A-Za-z0-9_-]+)/);
    if (!match) return null;
    const base64 = match[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as SharePayload;
    if (!parsed?.language || !Array.isArray(parsed?.files) || parsed.files.length === 0) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
