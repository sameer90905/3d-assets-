import React from 'react';
import { ChevronDown, ChevronUp, Terminal } from 'lucide-react';

export interface ActivityEntry {
  id: string;
  time: string;
  source: string;
  message: string;
}

export function ActivityPanel({
  open,
  onToggle,
  entries,
}: {
  open: boolean;
  onToggle: () => void;
  entries: ActivityEntry[];
}) {
  return (
    <section className="shrink-0 border-t border-zinc-800 bg-[#13151a] text-xs">
      <div className="flex items-center justify-between px-3 py-1.5">
        <div className="flex items-center gap-2 font-semibold uppercase tracking-wider text-zinc-400">
          <Terminal className="h-3.5 w-3.5" />
          <span>ANANDARA ACTIVITY</span>
          <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-400">
            {entries.length}
          </span>
        </div>
        <button onClick={onToggle} className="text-zinc-400 hover:text-white">
          {open ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
        </button>
      </div>
      {open && (
        <div className="max-h-28 space-y-1 overflow-y-auto border-t border-zinc-800/80 bg-[#0f1115] px-3 py-2 font-mono text-[11px]">
          {entries.map((e) => (
            <div key={e.id} className="flex items-center gap-2 text-zinc-300">
              <span className="text-zinc-500">[{e.time}]</span>
              <span className="text-blue-400">{e.source}:</span>
              <span className="truncate">{e.message}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
