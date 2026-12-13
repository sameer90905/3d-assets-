import React, { useState } from 'react';
import { ZoomIn, ZoomOut, Eye, EyeOff, RotateCcw } from 'lucide-react';

export interface DecompComponent {
  component_id: string;
  component_name: string;
  component_category: string;
  parent_component: string;
  description: string;
  bounding_region: Array<[number, number]>;
  confidence: number;
  modelling_priority: number;
  review_status: string;
}

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4'];

export function DecompositionCanvas({
  imageUrl,
  components,
  selectedId,
  hiddenIds = new Set(),
  onSelect,
}: {
  imageUrl: string | null;
  components: DecompComponent[];
  selectedId: string | null;
  hiddenIds?: Set<string>;
  onSelect: (id: string) => void;
}) {
  const [opacity, setOpacity] = useState(0.45);
  const [showOverlay, setShowOverlay] = useState(true);
  const [zoom, setZoom] = useState(1);

  if (!imageUrl) {
    return (
      <div className="flex h-full min-h-[420px] items-center justify-center rounded border border-zinc-800 bg-[#101216] text-xs text-zinc-500">
        Upload a character reference image in the left panel to view and edit the decomposition sheet.
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col rounded border border-zinc-800 bg-[#14161a]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 px-3 py-1.5 text-xs">
        <span className="font-medium text-zinc-200">Reference & Decomposition Canvas</span>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowOverlay((s) => !s)}
            className="flex items-center gap-1 rounded bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-200 hover:bg-zinc-700"
          >
            {showOverlay ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
            Overlay
          </button>
          <label className="flex items-center gap-1 text-[11px] text-zinc-400">
            Opacity
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={opacity}
              onChange={(e) => setOpacity(Number(e.target.value))}
              className="w-20 accent-blue-600"
            />
          </label>
          <button onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)))} className="rounded bg-zinc-800 p-1 hover:bg-zinc-700" title="Zoom Out">
            <ZoomOut className="h-3 w-3" />
          </button>
          <span className="font-mono text-[10px] text-zinc-400">{zoom}x</span>
          <button onClick={() => setZoom((z) => Math.min(2.5, +(z + 0.25).toFixed(2)))} className="rounded bg-zinc-800 p-1 hover:bg-zinc-700" title="Zoom In">
            <ZoomIn className="h-3 w-3" />
          </button>
          <button onClick={() => setZoom(1)} className="rounded bg-zinc-800 p-1 hover:bg-zinc-700" title="Reset View">
            <RotateCcw className="h-3 w-3" />
          </button>
        </div>
      </div>

      <div className="relative flex-1 overflow-auto bg-[#0b0d10] p-4">
        <div
          className="relative mx-auto w-fit origin-top transition-transform"
          style={{ transform: `scale(${zoom})` }}
        >
          <img src={imageUrl} alt="Character Reference" className="max-h-[640px] rounded object-contain" />
          {showOverlay && (
            <svg viewBox="0 0 1 1" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
              {components.map((c, idx) => {
                if (hiddenIds.has(c.component_id)) return null;
                const color = COLORS[idx % COLORS.length];
                const pts = (c.bounding_region || []).map(([x, y]) => `${x},${y}`).join(' ');
                const isSel = c.component_id === selectedId;
                const cx = c.bounding_region?.[0]?.[0] ?? 0.1;
                const cy = c.bounding_region?.[0]?.[1] ?? 0.1;
                return (
                  <g key={c.component_id} onClick={() => onSelect(c.component_id)} className="cursor-pointer">
                    <polygon
                      points={pts}
                      fill={color}
                      fillOpacity={isSel ? Math.min(1, opacity + 0.25) : opacity}
                      stroke={isSel ? '#ffffff' : color}
                      strokeWidth={isSel ? 0.006 : 0.003}
                    />
                    <text x={cx + 0.01} y={cy + 0.03} fontSize="0.024" fill="#ffffff" fontWeight="bold">
                      {idx + 1}. {c.component_name}
                    </text>
                  </g>
                );
              })}
            </svg>
          )}
        </div>
      </div>
    </div>
  );
}
