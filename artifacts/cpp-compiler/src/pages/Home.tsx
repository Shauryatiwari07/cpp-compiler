import React, { useState } from 'react';
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels';
import { Play, Code2, TerminalSquare } from 'lucide-react';
import { useCompileAndRun } from '@workspace/api-client-react';
import { CodeEditor } from '@/components/Editor';
import { TerminalOutput } from '@/components/TerminalOutput';

const INITIAL_CODE = `#include <iostream>
#include <string>

int main() {
    std::string target = "World";
    std::cout << "Hello, " << target << "!" << std::endl;
    return 0;
}`;

export default function Home() {
  const [code, setCode] = useState(INITIAL_CODE);
  const [stdin, setStdin] = useState('');
  
  const compileMutation = useCompileAndRun();

  const handleRun = () => {
    if (!code.trim()) return;
    compileMutation.mutate({
      data: {
        code,
        stdin: stdin || undefined
      }
    });
  };

  return (
    <div className="h-[100dvh] w-full flex flex-col bg-background overflow-hidden">
      {/* Header */}
      <header className="flex-none h-14 border-b border-border bg-card flex items-center justify-between px-4 z-20">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-primary rounded-md flex items-center justify-center text-primary-foreground shadow-[0_0_15px_rgba(245,158,11,0.2)]">
            <Code2 className="w-5 h-5" />
          </div>
          <h1 className="font-mono font-bold tracking-tight text-sm flex items-center gap-2">
            <span className="text-foreground">C++</span> 
            <span className="text-muted-foreground/40 font-normal">//</span>
            <span className="text-muted-foreground tracking-widest">PLAYGROUND</span>
          </h1>
        </div>
        
        <div className="flex items-center gap-4">
          <span className="hidden sm:block text-[11px] font-mono text-muted-foreground/60 tracking-widest">
            CMD/CTRL + ENTER TO RUN
          </span>
          <button
            onClick={handleRun}
            disabled={compileMutation.isPending}
            className="group relative flex items-center gap-2 bg-primary text-primary-foreground px-5 py-2 rounded-sm font-mono text-xs font-bold uppercase tracking-widest hover:bg-primary/90 transition-all disabled:opacity-50 disabled:hover:bg-primary disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 ring-primary ring-offset-2 ring-offset-background active:scale-[0.98]"
          >
            {compileMutation.isPending ? (
              <div className="w-3.5 h-3.5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current transition-transform group-hover:scale-110" />
            )}
            {compileMutation.isPending ? 'EXECUTING' : 'RUN'}
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="flex-1 overflow-hidden">
        <PanelGroup direction="horizontal" className="h-full">
          {/* Code Pane */}
          <Panel defaultSize={55} minSize={30} className="flex flex-col bg-card relative">
            <div className="flex-none h-10 border-b border-border flex items-center px-4 bg-background/30">
              <span className="font-mono text-[11px] font-bold text-muted-foreground tracking-widest uppercase">main.cpp</span>
            </div>
            <CodeEditor value={code} onChange={setCode} onRun={handleRun} />
          </Panel>

          {/* Resizer */}
          <PanelResizeHandle className="w-1.5 bg-border hover:bg-primary/50 active:bg-primary transition-colors cursor-col-resize z-10 flex flex-col items-center justify-center">
            <div className="h-8 w-0.5 bg-muted-foreground/20 rounded-full" />
          </PanelResizeHandle>

          {/* IO Pane */}
          <Panel defaultSize={45} minSize={20} className="flex flex-col bg-card">
            <PanelGroup direction="vertical">
              
              {/* Stdin Pane */}
              <Panel defaultSize={20} minSize={10} className="flex flex-col border-b border-border">
                <div className="flex-none h-10 border-b border-border flex items-center px-4 bg-background/30">
                  <span className="font-mono text-[11px] font-bold text-muted-foreground tracking-widest uppercase flex items-center gap-2">
                    <TerminalSquare className="w-3.5 h-3.5" />
                    Standard Input
                  </span>
                </div>
                <textarea
                  value={stdin}
                  onChange={(e) => setStdin(e.target.value)}
                  placeholder="Program input goes here..."
                  spellCheck={false}
                  className="flex-1 bg-transparent p-4 font-mono text-[13px] leading-relaxed resize-none outline-none placeholder:text-muted-foreground/20 text-foreground selection:bg-primary/30"
                />
              </Panel>
              
              {/* Resizer */}
              <PanelResizeHandle className="h-1.5 bg-border hover:bg-primary/50 active:bg-primary transition-colors cursor-row-resize z-10 flex items-center justify-center">
                <div className="w-8 h-0.5 bg-muted-foreground/20 rounded-full" />
              </PanelResizeHandle>

              {/* Output Pane */}
              <Panel defaultSize={80} minSize={20} className="flex flex-col">
                <TerminalOutput 
                  result={compileMutation.data} 
                  isPending={compileMutation.isPending} 
                />
              </Panel>
              
            </PanelGroup>
          </Panel>
        </PanelGroup>
      </main>
    </div>
  );
}
