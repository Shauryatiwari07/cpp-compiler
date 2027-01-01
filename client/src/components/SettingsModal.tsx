import { X } from "lucide-react";
import type { EditorSettings } from "@/types";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: EditorSettings;
  onChangeSettings: (next: EditorSettings) => void;
  extraFlags: string;
  onChangeExtraFlags: (v: string) => void;
  programArgs: string;
  onChangeProgramArgs: (v: string) => void;
  timeoutMs: number;
  onChangeTimeoutMs: (v: number) => void;
}

export function SettingsModal({
  open,
  onClose,
  settings,
  onChangeSettings,
  extraFlags,
  onChangeExtraFlags,
  programArgs,
  onChangeProgramArgs,
  timeoutMs,
  onChangeTimeoutMs,
}: SettingsModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-lg border border-[var(--border)] bg-[var(--surface)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-3.5">
          <h2 className="text-sm font-bold tracking-wide text-[var(--text)]">
            Editor & Compiler Settings
          </h2>
          <button
            onClick={onClose}
            className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--surface-alt)] hover:text-[var(--text)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 p-5 text-xs">
          {/* Compiler section */}
          <div className="space-y-3">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">
              Compiler & Execution
            </h3>

            <div>
              <label className="mb-1 block font-medium text-[var(--text)]">
                Extra Compiler Flags
              </label>
              <input
                value={extraFlags}
                onChange={(e) => onChangeExtraFlags(e.target.value)}
                placeholder="e.g. -lm -pthread -DDEBUG=1 -fno-elide-constructors"
                className="w-full rounded border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 font-mono text-xs text-[var(--text)] outline-none focus:border-[var(--accent)]"
              />
              <p className="mt-1 text-[10px] text-[var(--text-muted)]">
                Safe allowlisted flags only (-W*, -f*, -O*, -D*, -lm, -pthread, etc.).
              </p>
            </div>

            <div>
              <label className="mb-1 block font-medium text-[var(--text)]">
                Program CLI Arguments (argv)
              </label>
              <input
                value={programArgs}
                onChange={(e) => onChangeProgramArgs(e.target.value)}
                placeholder='e.g. --verbose "hello world" 42'
                className="w-full rounded border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 font-mono text-xs text-[var(--text)] outline-none focus:border-[var(--accent)]"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="font-medium text-[var(--text)]">Execution Timeout</label>
                <span className="font-mono text-[var(--accent)]">{timeoutMs / 1000}s</span>
              </div>
              <input
                type="range"
                min={1000}
                max={15000}
                step={1000}
                value={timeoutMs}
                onChange={(e) => onChangeTimeoutMs(Number(e.target.value))}
                className="w-full accent-[var(--accent)]"
              />
            </div>
          </div>

          {/* Editor section */}
          <div className="space-y-3 border-t border-[var(--border)] pt-4">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">
              Editor Appearance
            </h3>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="mb-1 flex justify-between">
                  <label className="font-medium text-[var(--text)]">Font Size</label>
                  <span className="font-mono text-[var(--text-muted)]">{settings.fontSize}px</span>
                </div>
                <input
                  type="range"
                  min={12}
                  max={22}
                  value={settings.fontSize}
                  onChange={(e) =>
                    onChangeSettings({ ...settings, fontSize: Number(e.target.value) })
                  }
                  className="w-full accent-[var(--accent)]"
                />
              </div>

              <div>
                <label className="mb-1 block font-medium text-[var(--text)]">Tab Size</label>
                <div className="flex gap-2">
                  {([2, 4] as const).map((sz) => (
                    <button
                      key={sz}
                      onClick={() => onChangeSettings({ ...settings, tabSize: sz })}
                      className={`flex-1 rounded border px-3 py-1.5 font-mono text-xs font-semibold ${
                        settings.tabSize === sz
                          ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]"
                          : "border-[var(--border)] text-[var(--text-muted)]"
                      }`}
                    >
                      {sz} spaces
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <label className="flex items-center justify-between">
              <span className="font-medium text-[var(--text)]">Word Wrap</span>
              <input
                type="checkbox"
                checked={settings.wordWrap}
                onChange={(e) => onChangeSettings({ ...settings, wordWrap: e.target.checked })}
                className="h-4 w-4 accent-[var(--accent)]"
              />
            </label>
          </div>

          {/* Keyboard shortcuts */}
          <div className="space-y-1.5 border-t border-[var(--border)] pt-4">
            <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">
              Keyboard Shortcuts
            </h3>
            {[
              ["Run Code", "Ctrl / Cmd + Enter"],
              ["Syntax Check Only", "Ctrl / Cmd + Shift + Enter"],
              ["Save Snippet", "Ctrl / Cmd + S"],
              ["Find / Replace", "Ctrl / Cmd + F"],
              ["Toggle Comment", "Ctrl / Cmd + /"],
            ].map(([label, keys]) => (
              <div key={label} className="flex items-center justify-between text-[11px]">
                <span className="text-[var(--text-muted)]">{label}</span>
                <kbd className="rounded border border-[var(--border)] bg-[var(--surface-alt)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text)]">
                  {keys}
                </kbd>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
