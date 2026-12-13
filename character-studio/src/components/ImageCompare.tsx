import React, { useState } from 'react';
import { Columns2, SlidersHorizontal, ZoomIn, ZoomOut } from 'lucide-react';
import type { ImageComparisonPair } from '../types';

export function ImageCompare({ pairs }: { pairs: ImageComparisonPair[] }) {
  const [selectedId, setSelectedId] = useState(pairs[0]?.id || '');
  const [mode, setMode] = useState<'side' | 'slider'>('side');
  const [slider, setSlider] = useState(50);
  const [zoom, setZoom] = useState(1);

  const pair = pairs.find((p) => p.id === selectedId) || pairs[0];
  if (!pair) {
    return <div className="p-4 text-xs text-zinc-500">No comparison pairs configured.</div>;
  }

  const beforeUrl = `/api/asset?path=${encodeURIComponent(pair.before.path)}`;
  const afterUrl = `/api/asset?path=${encodeURIComponent(pair.after.path)}`;

  return (
    <div className="flex flex-col rounded border border-zinc-800 bg-[#16181d]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 px-3 py-1.5 text-xs">
        <div className="flex items-center gap-2">
          <span className="font-medium text-zinc-200">Stage Comparison</span>
          <select
            value={pair.id}
            onChange={(e) => setSelectedId(e.target.value)}
            className="rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-xs text-zinc-200"
          >
            {pairs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setMode('side')}
            className={`flex items-center gap-1 rounded px-2 py-0.5 text-[11px] ${
              mode === 'side' ? 'bg-blue-600 text-white' : 'bg-zinc-800 text-zinc-300'
            }`}
          >
            <Columns2 className="h-3 w-3" /> Side-by-Side
          </button>
          <button
            onClick={() => setMode('slider')}
            className={`flex items-center gap-1 rounded px-2 py-0.5 text-[11px] ${
              mode === 'slider' ? 'bg-blue-600 text-white' : 'bg-zinc-800 text-zinc-300'
            }`}
          >
            <SlidersHorizontal className="h-3 w-3" /> Slider
          </button>
          <button
            onClick={() => setZoom((z) => Math.max(1, +(z - 0.25).toFixed(2)))}
            className="ml-2 rounded bg-zinc-800 p-1 text-zinc-300 hover:bg-zinc-700"
          >
            <ZoomOut className="h-3 w-3" />
          </button>
          <span className="w-10 text-center font-mono text-[10px] text-zinc-400">{zoom}x</span>
          <button
            onClick={() => setZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)))}
            className="rounded bg-zinc-800 p-1 text-zinc-300 hover:bg-zinc-700"
          >
            <ZoomIn className="h-3 w-3" />
          </button>
        </div>
      </div>

      {mode === 'side' ? (
        <div className="grid grid-cols-2 gap-2 p-2">
          {[pair.before, pair.after].map((img, idx) => (
            <div key={idx} className="overflow-hidden rounded border border-zinc-800 bg-[#101216]">
              <div className="border-b border-zinc-800 px-2 py-1 text-[11px] text-zinc-400">
                {idx === 0 ? 'BEFORE' : 'AFTER'}: {img.label}
              </div>
              {img.exists === false ? (
                <div className="flex h-64 items-center justify-center text-xs text-red-400">
                  Missing: {img.path}
                </div>
              ) : (
                <div className="flex h-64 items-center justify-center overflow-auto">
                  <img
                    src={`/api/asset?path=${encodeURIComponent(img.path)}`}
                    alt={img.label}
                    style={{ transform: `scale(${zoom})`, transformOrigin: 'center' }}
                    className="max-h-full object-contain transition-transform"
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="p-2">
          <div className="relative mx-auto h-72 w-full max-w-md overflow-hidden rounded border border-zinc-800 bg-[#101216]">
            <img src={afterUrl} alt="After" className="h-full w-full object-contain" />
            <div
              className="absolute inset-0 overflow-hidden"
              style={{ clipPath: `inset(0 ${100 - slider}% 0 0)` }}
            >
              <img src={beforeUrl} alt="Before" className="h-full w-full object-contain" />
            </div>
            <div
              className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-blue-500"
              style={{ left: `${slider}%` }}
            />
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={slider}
            onChange={(e) => setSlider(Number(e.target.value))}
            className="mt-2 w-full accent-blue-600"
          />
        </div>
      )}
    </div>
  );
}
