import React from 'react';
import { ChevronRight, ChevronLeft } from 'lucide-react';
import type { CharacterAsset, CharacterComponent } from '../types';

export function RightInspector({
  open,
  onToggle,
  character,
  component,
}: {
  open: boolean;
  onToggle: () => void;
  character?: CharacterAsset;
  component?: CharacterComponent;
}) {
  if (!open) {
    return (
      <div className="flex w-7 shrink-0 flex-col items-center border-l border-zinc-800 bg-[#14161a] py-2">
        <button onClick={onToggle} title="Expand Inspector" className="text-zinc-400 hover:text-white">
          <ChevronLeft className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <aside className="flex w-72 shrink-0 flex-col border-l border-zinc-800 bg-[#14161a] text-xs">
      <div className="flex items-center justify-between border-b border-zinc-800 px-3 py-2 font-semibold uppercase tracking-wider text-zinc-400">
        <span>Inspector</span>
        <button onClick={onToggle} title="Collapse Inspector" className="text-zinc-400 hover:text-white">
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto p-3">
        {character && (
          <div className="space-y-1 rounded border border-zinc-800 bg-[#101216] p-2.5">
            <div className="text-[10px] font-semibold uppercase text-zinc-500">Character</div>
            <div className="font-medium text-zinc-200">{character.name}</div>
            <div className="font-mono text-[11px] text-zinc-400">
              {character.targetHeightMm} mm · {character.headRatio} H
            </div>
            <div className="text-[11px] text-blue-300">{character.currentStage}</div>
          </div>
        )}
        {component && (
          <div className="space-y-1.5 rounded border border-zinc-800 bg-[#101216] p-2.5">
            <div className="text-[10px] font-semibold uppercase text-zinc-500">Component</div>
            <div className="font-medium text-zinc-200">{component.name}</div>
            <div className="grid grid-cols-2 gap-1 text-[11px]">
              <span className="text-zinc-500">ID:</span>
              <span className="font-mono text-zinc-300">{component.id}</span>
              <span className="text-zinc-500">Version:</span>
              <span className="font-mono text-zinc-300">{component.version}</span>
              <span className="text-zinc-500">Status:</span>
              <span className="text-zinc-300">{component.status}</span>
              <span className="text-zinc-500">Vertices:</span>
              <span className="font-mono text-zinc-300">
                {component.qa.vertices?.toLocaleString() ?? 'Unavailable'}
              </span>
              <span className="text-zinc-500">Triangles:</span>
              <span className="font-mono text-zinc-300">
                {component.qa.triangles?.toLocaleString() ?? 'Unavailable'}
              </span>
              <span className="text-zinc-500">Watertight:</span>
              <span className="font-mono text-zinc-300">
                {component.qa.watertight === null ? 'Unavailable' : component.qa.watertight ? 'OK' : 'FAIL'}
              </span>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
