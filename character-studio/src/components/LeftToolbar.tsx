import React from 'react';
import {
  ImagePlus,
  PenTool,
  Layers,
  Box,
  Palette,
  Bone,
  ShieldCheck,
  Download,
} from 'lucide-react';
import type { WorkspaceId } from './TopNav';

const TOOLS: Array<{ id: WorkspaceId; label: string; icon: React.ReactNode }> = [
  { id: 'create', label: 'Create', icon: <ImagePlus className="h-4 w-4" /> },
  { id: 'design', label: 'Design', icon: <PenTool className="h-4 w-4" /> },
  { id: 'segmentation', label: 'Segmentation', icon: <Layers className="h-4 w-4" /> },
  { id: 'build3d', label: '3D Build', icon: <Box className="h-4 w-4" /> },
  { id: 'materials', label: 'Materials', icon: <Palette className="h-4 w-4" /> },
  { id: 'rigging', label: 'Rigging', icon: <Bone className="h-4 w-4" /> },
  { id: 'inspection', label: 'Inspection', icon: <ShieldCheck className="h-4 w-4" /> },
  { id: 'export', label: 'Export', icon: <Download className="h-4 w-4" /> },
];

export function LeftToolbar({
  active,
  onSelect,
}: {
  active: WorkspaceId;
  onSelect: (id: WorkspaceId) => void;
}) {
  return (
    <nav
      aria-label="Workspace tools"
      className="flex w-16 shrink-0 flex-col items-center gap-1 border-r border-zinc-800 bg-[#13151a] py-2"
    >
      {TOOLS.map((t) => (
        <button
          key={t.id}
          onClick={() => onSelect(t.id)}
          className={`flex w-14 flex-col items-center gap-1 rounded py-2 text-[10px] transition-colors ${
            active === t.id
              ? 'bg-blue-600/25 text-blue-300 ring-1 ring-blue-500/40'
              : 'text-zinc-400 hover:bg-zinc-800/70 hover:text-zinc-200'
          }`}
        >
          {t.icon}
          <span className="truncate">{t.label}</span>
        </button>
      ))}
    </nav>
  );
}
