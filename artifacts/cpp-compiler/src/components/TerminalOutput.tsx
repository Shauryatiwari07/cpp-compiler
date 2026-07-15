import React from 'react';
import type { CompileResult } from '@workspace/api-client-react/src/generated/api.schemas';
import { Clock, AlertOctagon, CheckSquare, XSquare, Loader2 } from 'lucide-react';

interface TerminalOutputProps {
  result?: CompileResult;
  isPending: boolean;
}

export function TerminalOutput({ result, isPending }: TerminalOutputProps) {
  if (isPending) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-[#050508] text-primary/70 font-mono text-sm">
        <Loader2 className="w-6 h-6 animate-spin mb-4" />
        <span className="tracking-widest uppercase">Executing</span>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="flex-1 flex items-center justify-center bg-[#050508] text-muted-foreground/30 font-mono text-sm select-none tracking-widest uppercase">
        Awaiting Input //
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col h-full bg-[#050508] overflow-hidden terminal-panel">
      {/* Status Bar */}
      <div className="flex items-center gap-6 px-4 py-2 bg-black/40 border-b border-border text-xs font-mono font-medium tracking-wider">
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground">STATUS</span>
          {result.timedOut ? (
            <span className="text-destructive flex items-center gap-1.5"><AlertOctagon className="w-3.5 h-3.5"/> TIMEOUT</span>
          ) : result.success ? (
            <span className="text-emerald-400 flex items-center gap-1.5"><CheckSquare className="w-3.5 h-3.5"/> SUCCESS</span>
          ) : (
            <span className="text-destructive flex items-center gap-1.5"><XSquare className="w-3.5 h-3.5"/> FAILED</span>
          )}
        </div>
        
        {result.exitCode !== null && (
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">EXIT CODE</span>
            <span className={result.exitCode === 0 ? "text-emerald-400" : "text-destructive"}>
              {result.exitCode}
            </span>
          </div>
        )}
        
        {result.durationMs !== undefined && (
          <div className="flex items-center gap-2 ml-auto">
            <Clock className="w-3.5 h-3.5 text-muted-foreground" />
            <span className="text-muted-foreground">{result.durationMs}ms</span>
          </div>
        )}
      </div>

      {/* Logs Area */}
      <div className="flex-1 overflow-auto p-4 space-y-6 font-mono text-[13px] leading-relaxed">
        
        {/* Compiler Output */}
        {result.compileOutput && (
          <div className="space-y-2">
            <div className="text-[11px] font-bold text-muted-foreground flex items-center gap-2 tracking-widest uppercase">
              <div className="w-1.5 h-1.5 bg-amber-500 rounded-full"></div>
              Compiler
            </div>
            <pre className="text-amber-500/90 whitespace-pre-wrap font-inherit bg-amber-500/10 p-3 rounded-sm border border-amber-500/20">
              {result.compileOutput}
            </pre>
          </div>
        )}
        
        {/* Standard Output - Only show if it succeeded or has stdout, or if it failed purely via exit code but compiled */}
        {(result.stdout || (!result.compileOutput && !result.stderr && result.success)) && (
          <div className="space-y-2">
            <div className="text-[11px] font-bold text-muted-foreground flex items-center gap-2 tracking-widest uppercase">
              <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full"></div>
              Stdout
            </div>
            <pre className="text-gray-300 whitespace-pre-wrap font-inherit">
              {result.stdout || <span className="text-muted-foreground/30 italic">{"<empty>"}</span>}
            </pre>
          </div>
        )}

        {/* Standard Error */}
        {result.stderr && (
          <div className="space-y-2">
            <div className="text-[11px] font-bold text-muted-foreground flex items-center gap-2 tracking-widest uppercase">
              <div className="w-1.5 h-1.5 bg-destructive rounded-full"></div>
              Stderr
            </div>
            <pre className="text-destructive/90 whitespace-pre-wrap font-inherit bg-destructive/10 p-3 rounded-sm border border-destructive/20">
              {result.stderr}
            </pre>
          </div>
        )}

        {/* Timeout Explanation */}
        {result.timedOut && (
          <div className="text-destructive font-bold text-sm bg-destructive/10 p-3 rounded-sm border border-destructive/30 flex items-center gap-2">
            <AlertOctagon className="w-4 h-4" />
            Process killed: Exceeded 5-second time limit.
          </div>
        )}
      </div>
    </div>
  );
}
