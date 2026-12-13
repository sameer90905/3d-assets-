import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { CharacterAsset, CharacterComponent } from '../types';
import type { WorkspaceId } from './TopNav';

export function ContextualPanel({
  open,
  onToggle,
  workspace,
  character,
  component,
  onSelectComponent,
}: {
  open: boolean;
  onToggle: () => void;
  workspace: WorkspaceId;
  character?: CharacterAsset;
  component?: CharacterComponent;
  onSelectComponent: (id: string) => void;
}) {
  if (!open) {
    return (
      <div className="flex w-7 shrink-0 flex-col items-center border-r border-zinc-800 bg-[#14161a] py-2">
        <button onClick={onToggle} title="Expand Panel" className="text-zinc-400 hover:text-white">
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-zinc-800 bg-[#14161a] text-xs">
      <div className="flex items-center justify-between border-b border-zinc-800 px-3 py-2 font-semibold uppercase tracking-wider text-zinc-400">
        <span>{workspace}</span>
        <button onClick={onToggle} title="Collapse Panel" className="text-zinc-400 hover:text-white">
          <ChevronLeft className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-3">
        {workspace === 'create' && (
          <div className="space-y-2">
            <div className="text-[11px] font-medium text-zinc-300">Reference Images</div>
            {character?.referenceImages.map((img) => (
              <div key={img.path} className="rounded border border-zinc-800 bg-[#101216] p-2">
                <div className="mb-1 text-[11px] text-zinc-400">{img.label}</div>
                {img.exists !== false ? (
                  <img
                    src={`/api/asset?path=${encodeURIComponent(img.path)}`}
                    alt={img.label}
                    className="h-24 w-full rounded object-contain"
                  />
                ) : (
                  <div className="text-[10px] text-red-400">Missing: {img.path}</div>
                )}
              </div>
            ))}
          </div>
        )}

        {(workspace === 'design' || workspace === 'segmentation') && (
          <div className="space-y-1">
            <div className="mb-1.5 text-[11px] font-medium text-zinc-300">
              Components ({character?.components.length || 0})
            </div>
            {character?.components.map((c) => (
              <button
                key={c.id}
                onClick={() => onSelectComponent(c.id)}
                className={`flex w-full items-center justify-between rounded px-2 py-1.5 text-left ${
                  component?.id === c.id
                    ? 'bg-blue-600/25 text-white ring-1 ring-blue-500/40'
                    : 'text-zinc-300 hover:bg-zinc-800'
                }`}
              >
                <span>{c.name}</span>
                <span className="font-mono text-[10px] text-zinc-500">{c.version}</span>
              </button>
            ))}
          </div>
        )}

        {workspace === 'build3d' && component && (
          <div className="space-y-2 rounded border border-zinc-800 bg-[#101216] p-2.5 text-[11px]">
            <div className="font-medium text-zinc-200">Selected: {component.name}</div>
            <div className="text-zinc-400">Engine: Sculta MCP (Local Stdio)</div>
            <div className="text-zinc-400">Stage: {component.stage}</div>
            <div className="text-zinc-500">Automated geometry generation disabled in Milestone 001.3.</div>
          </div>
        )}

        {workspace === 'inspection' && component && (
          <div className="space-y-1.5 rounded border border-zinc-800 bg-[#101216] p-2.5 text-[11px]">
            <div className="font-medium text-zinc-200">QA Summary: {component.name}</div>
            <div>Watertight: {component.qa.watertight ? 'PASS' : 'Unavailable'}</div>
            <div>UV Stretch: {component.qa.uvStretchMax ?? 'Unavailable'}</div>
            <div>UV Inversions: {component.qa.uvInversions ?? 'Unavailable'}</div>
          </div>
        )}

        {(workspace === 'materials' || workspace === 'rigging' || workspace === 'export') && (
          <div className="rounded border border-zinc-800 bg-[#101216] p-2.5 text-[11px] text-zinc-400">
            {workspace.toUpperCase()} workspace ready. Select a component in Design or Segmentation to inspect its assets.
          </div>
        )}
      </div>
    </aside>
  );
}
