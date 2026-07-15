import React, { useRef, useEffect } from 'react';

interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  onRun?: () => void;
}

export function CodeEditor({ value, onChange, onRun }: CodeEditorProps) {
  const lineCount = value.split('\n').length;
  // Ensure we always have at least 1 line, and generate the line numbers
  const lines = Array.from({ length: Math.max(lineCount, 1) }, (_, i) => i + 1);
  
  const lineNumbersRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleScroll = () => {
    if (lineNumbersRef.current && textareaRef.current) {
      lineNumbersRef.current.scrollTop = textareaRef.current.scrollTop;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.target as HTMLTextAreaElement;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const newValue = value.substring(0, start) + '    ' + value.substring(end);
      onChange(newValue);
      
      // Use requestAnimationFrame to ensure the state has updated before moving cursor
      requestAnimationFrame(() => {
        target.selectionStart = target.selectionEnd = start + 4;
      });
    }
    
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      onRun?.();
    }
  };

  return (
    <div className="flex flex-1 overflow-hidden bg-card text-card-foreground font-mono text-[13px] leading-[1.6] relative">
      <div 
        ref={lineNumbersRef}
        className="flex flex-col items-end px-4 py-4 bg-background/50 text-muted-foreground/40 select-none overflow-hidden border-r border-border min-w-[3.5rem] shadow-none"
      >
        {lines.map(l => (
          <div key={l} className="min-h-[1.6em]">{l}</div>
        ))}
      </div>
      <textarea
        ref={textareaRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onScroll={handleScroll}
        onKeyDown={handleKeyDown}
        spellCheck={false}
        className="flex-1 resize-none bg-transparent p-4 outline-none whitespace-pre overflow-auto text-card-foreground shadow-none selection:bg-primary/30"
        style={{ tabSize: 4 }}
      />
    </div>
  );
}
