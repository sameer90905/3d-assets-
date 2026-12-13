import React from 'react';
import { Sparkles, Bot, Save } from 'lucide-react';
import type { StudioProject, CharacterAsset } from '../types';

export type WorkspaceId =
  | 'create'
  | 'design'
  | 'segmentation'
  | 'build3d'
  | 'materials'
  | 'rigging'
  | 'inspection'
  | 'export';

export function TopNav({
  projects,
  project,
  character,
  workspace,
  acpConnected,
  assistantOpen,
  onSelectProject,
  onNewProject,
  onSelectCharacter,
  onNewCharacter,
  onToggleAssistant,
}: {
  projects: StudioProject[];
  project?: StudioProject;
  character?: CharacterAsset;
  workspace: WorkspaceId;
  acpConnected: boolean;
  assistantOpen: boolean;
  onSelectProject: (id: string) => void;
  onNewProject: () => void;
  onSelectCharacter: (id: string) => void;
  onNewCharacter: () => void;
  onToggleAssistant: () => void;
}) {
  return (
    <header className="flex h-10 shrink-0 items-center justify-between border-b border-zinc-800 bg-[#15171c] px-3 text-xs">
      <div className="flex items-center gap-2.5">
        <div className="flex items-center gap-1.5 font-bold tracking-wider text-amber-400">
          <Sparkles className="h-3.5 w-3.5" />
          <span>ANANDARA</span>
        </div>
        <span className="text-zinc-600">|</span>
        {project && (
          <select
            aria-label="Project selector"
            value={project.id}
            onChange={(e) => onSelectProject(e.target.value)}
            className="rounded border border-zinc-700/80 bg-[#0f1115] px-2 py-0.5 text-[11px] text-zinc-200"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        )}
        <button
          onClick={onNewProject}
          className="rounded border border-zinc-700 bg-zinc-800 px-2 py-0.5 text-[11px] font-medium text-zinc-200 hover:bg-zinc-700"
        >
          + New Project
        </button>
        {character && (
          <select
            aria-label="Character selector"
            value={character.id}
            onChange={(e) => onSelectCharacter(e.target.value)}
            className="rounded border border-zinc-700/80 bg-[#0f1115] px-2 py-0.5 text-[11px] text-zinc-200"
          >
            {project?.characters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}
        <button
          onClick={onNewCharacter}
          className="rounded bg-blue-600 px-2 py-0.5 text-[11px] font-medium text-white hover:bg-blue-500"
        >
          + New Character
        </button>
        <span className="rounded bg-blue-950/70 px-2 py-0.5 font-mono text-[10px] uppercase text-blue-300">
          {workspace}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <span className="flex items-center gap-1 text-[11px] text-emerald-400">
          <Save className="h-3 w-3" /> Local Saved
        </span>
        <span
          className={`rounded px-2 py-0.5 text-[10px] font-medium ${
            acpConnected
              ? 'bg-emerald-950/70 text-emerald-300'
              : 'bg-zinc-800 text-zinc-400'
          }`}
        >
          ACP: {acpConnected ? 'Connected' : 'Disconnected'}
        </span>
        <button
          onClick={onToggleAssistant}
          className={`flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-medium ${
            assistantOpen
              ? 'bg-blue-600 text-white'
              : 'bg-zinc-800 text-zinc-200 hover:bg-zinc-700'
          }`}
        >
          <Bot className="h-3.5 w-3.5" /> Assistant
        </button>
      </div>
    </header>
  );
}
