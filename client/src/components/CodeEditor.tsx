import { forwardRef, useImperativeHandle, useMemo, useRef } from "react";
import CodeMirror, { type ReactCodeMirrorRef } from "@uiw/react-codemirror";
import { cpp } from "@codemirror/lang-cpp";
import { python } from "@codemirror/lang-python";
import { java } from "@codemirror/lang-java";
import { oneDark } from "@codemirror/theme-one-dark";
import { EditorView, keymap } from "@codemirror/view";
import { indentUnit } from "@codemirror/language";
import type { EditorSettings, Language } from "@/types";

export interface CodeEditorHandle {
  jumpTo: (line: number, column?: number | null) => void;
}

interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  language: Language;
  filename: string;
  settings: EditorSettings;
  onRun: () => void;
  onCheck: () => void;
  onSaveSnippet: () => void;
}

function getLangExtension(language: Language, filename: string) {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".py")) return python();
  if (lower.endsWith(".java")) return java();
  if (lower.endsWith(".c") || lower.endsWith(".h") || lower.endsWith(".cpp") || lower.endsWith(".hpp") || lower.endsWith(".cc") || lower.endsWith(".cxx")) {
    return cpp();
  }
  switch (language) {
    case "python":
      return python();
    case "java":
      return java();
    default:
      return cpp();
  }
}

export const CodeEditor = forwardRef<CodeEditorHandle, CodeEditorProps>(
  function CodeEditor(
    { value, onChange, language, filename, settings, onRun, onCheck, onSaveSnippet },
    ref,
  ) {
    const cmRef = useRef<ReactCodeMirrorRef>(null);

    const onRunRef = useRef(onRun);
    onRunRef.current = onRun;
    const onCheckRef = useRef(onCheck);
    onCheckRef.current = onCheck;
    const onSaveRef = useRef(onSaveSnippet);
    onSaveRef.current = onSaveSnippet;

    useImperativeHandle(ref, () => ({
      jumpTo(line: number, column?: number | null) {
        const view = cmRef.current?.view;
        if (!view) return;
        const safeLine = Math.max(1, Math.min(line, view.state.doc.lines));
        const lineInfo = view.state.doc.line(safeLine);
        const colOffset = column ? Math.max(0, Math.min(column - 1, lineInfo.length)) : 0;
        const pos = lineInfo.from + colOffset;
        view.dispatch({
          selection: { anchor: pos },
          effects: EditorView.scrollIntoView(pos, { y: "center" }),
        });
        view.focus();
      },
    }));

    const extensions = useMemo(() => {
      const list = [
        getLangExtension(language, filename),
        indentUnit.of(" ".repeat(settings.tabSize)),
        keymap.of([
          {
            key: "Mod-Enter",
            run: () => {
              onRunRef.current();
              return true;
            },
          },
          {
            key: "Mod-Shift-Enter",
            run: () => {
              onCheckRef.current();
              return true;
            },
          },
          {
            key: "Mod-s",
            run: () => {
              onSaveRef.current();
              return true;
            },
          },
        ]),
        EditorView.theme({
          "&": {
            fontSize: `${settings.fontSize}px`,
            height: "100%",
          },
        }),
      ];
      if (settings.wordWrap) {
        list.push(EditorView.lineWrapping);
      }
      return list;
    }, [language, filename, settings.tabSize, settings.fontSize, settings.wordWrap]);

    return (
      <div className="h-full w-full overflow-hidden">
        <CodeMirror
          ref={cmRef}
          value={value}
          height="100%"
          className="h-full"
          theme={settings.theme === "dark" ? oneDark : "light"}
          extensions={extensions}
          onChange={onChange}
          basicSetup={{
            lineNumbers: true,
            highlightActiveLineGutter: true,
            highlightSpecialChars: true,
            history: true,
            foldGutter: true,
            drawSelection: true,
            dropCursor: true,
            allowMultipleSelections: true,
            indentOnInput: true,
            syntaxHighlighting: true,
            bracketMatching: true,
            closeBrackets: true,
            autocompletion: true,
            rectangularSelection: true,
            crosshairCursor: false,
            highlightActiveLine: true,
            highlightSelectionMatches: true,
            closeBracketsKeymap: true,
            defaultKeymap: true,
            searchKeymap: true,
            historyKeymap: true,
            foldKeymap: true,
            completionKeymap: true,
            lintKeymap: true,
            tabSize: settings.tabSize,
          }}
        />
      </div>
    );
  },
);
