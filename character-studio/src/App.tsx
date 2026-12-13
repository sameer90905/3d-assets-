import React, { useEffect, useMemo, useState } from 'react';
import { RefreshCw, Box, Image as ImageIcon, FileText, ChevronLeft, ChevronRight, ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';
import { ModelViewer3D } from './components/ModelViewer3D';

interface Artifact {
  id: string;
  name: string;
  type: 'model' | 'image' | 'report';
  file: string;
  stage: string;
  exists: boolean;
  sizeBytes: number | null;
  mtime: string | null;
}

export function App() {
  const [source, setSource] = useState('');
  const [projectName, setProjectName] = useState('ANANDARA');
  const [artifacts, setArtifacts] = useState<Artifact[]>([]);
  const [stageFilter, setStageFilter] = useState<string>('ALL');
  const [selectedId, setSelectedId] = useState<string>('');
  const [rightOpen, setRightOpen] = useState(true);
  const [imgZoom, setImgZoom] = useState(1);
  const [reportText, setReportText] = useState<string>('');

  async function refresh() {
    const r = await fetch('/api/outputs');
    const d = await r.json();
    setSource(d.source || '');
    setProjectName(d.project_name || 'ANANDARA');
    const list: Artifact[] = d.artifacts || [];
    setArtifacts(list);
    if (!selectedId && list[0]) {
      const preferred = list.find((a) => a.file === 'char001_stage3_2_final.glb') || list[0];
      setSelectedId(preferred.id);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  const stages = useMemo(() => ['ALL', ...Array.from(new Set(artifacts.map((a) => a.stage)))], [artifacts]);
  const filtered = useMemo(
    () => (stageFilter === 'ALL' ? artifacts : artifacts.filter((a) => a.stage === stageFilter)),
    [artifacts, stageFilter]
  );
  const selected = artifacts.find((a) => a.id === selectedId) || filtered[0] || null;

  useEffect(() => {
    setImgZoom(1);
    setReportText('');
    if (selected?.type === 'report' && selected.exists) {
      fetch(`/api/asset?path=${encodeURIComponent(selected.file)}`)
        .then((r) => r.text())
        .then(setReportText)
        .catch(() => setReportText('Failed to load report.'));
    }
  }, [selected?.id]);

  return (
    <div className="flex h-screen flex-col bg-[#101216] text-zinc-200">
      {/* Top Bar */}
      <header className="flex h-10 shrink-0 items-center justify-between border-b border-zinc-800 bg-[#15171c] px-4 text-xs">
        <div className="flex items-center gap-3">
          <span className="font-bold tracking-wider text-amber-400">ANANDARA</span>
          <span className="text-zinc-500">Output Viewer</span>
          <span className="rounded bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-300">{projectName}</span>
          <span className="rounded bg-emerald-950/70 px-2 py-0.5 text-[10px] text-emerald-300">
            READ-ONLY
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-mono text-[10px] text-zinc-500">Source: {source || 'loading'}</span>
          <button
            onClick={refresh}
            className="flex items-center gap-1 rounded border border-zinc-700 bg-zinc-800 px-2.5 py-1 text-[11px] text-zinc-200 hover:bg-zinc-700"
          >
            <RefreshCw className="h-3 w-3" /> Refresh
          </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Left Panel: Project & Production History */}
        <aside className="flex w-72 shrink-0 flex-col border-r border-zinc-800 bg-[#14161a] text-xs">
          <div className="border-b border-zinc-800 p-2.5">
            <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              Production Stage
            </div>
            <select
              aria-label="Stage filter"
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
              className="w-full rounded border border-zinc-700 bg-[#0f1115] px-2 py-1 text-xs text-zinc-200"
            >
              {stages.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="flex-1 overflow-y-auto p-2">
            <div className="mb-1.5 px-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              Artifacts ({filtered.length})
            </div>
            <div className="space-y-1">
              {filtered.map((a) => (
                <button
                  key={a.id}
                  onClick={() => setSelectedId(a.id)}
                  className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-left ${
                    selected?.id === a.id
                      ? 'bg-blue-600/25 text-white ring-1 ring-blue-500/40'
                      : 'text-zinc-300 hover:bg-zinc-800/70'
                  }`}
                >
                  {a.type === 'model' ? (
                    <Box className="h-3.5 w-3.5 shrink-0 text-blue-400" />
                  ) : a.type === 'image' ? (
                    <ImageIcon className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  ) : (
                    <FileText className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{a.name}</div>
                    <div className="text-[10px] text-zinc-500">{a.stage}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Central Canvas: Output Viewer */}
        <main className="flex flex-1 flex-col overflow-hidden bg-[#0e1014] p-2.5">
          {!selected ? (
            <div className="flex h-full items-center justify-center text-xs text-zinc-500">
              Select an artifact to inspect.
            </div>
          ) : selected.type === 'model' ? (
            <ModelViewer3D
              file={{ path: selected.file, label: selected.name, exists: selected.exists, sizeBytes: selected.sizeBytes }}
              title={selected.name}
            />
          ) : selected.type === 'image' ? (
            <div className="flex h-full flex-col rounded border border-zinc-800 bg-[#14161a]">
              <div className="flex items-center justify-between border-b border-zinc-800 px-3 py-1.5 text-xs">
                <span className="font-medium text-zinc-200">{selected.name}</span>
                <div className="flex items-center gap-1">
                  <button onClick={() => setImgZoom((z) => Math.max(0.25, +(z - 0.25).toFixed(2)))} className="rounded bg-zinc-800 p-1 hover:bg-zinc-700" title="Zoom Out">
                    <ZoomOut className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-10 text-center font-mono text-[10px] text-zinc-400">{imgZoom}x</span>
                  <button onClick={() => setImgZoom((z) => Math.min(4, +(z + 0.25).toFixed(2)))} className="rounded bg-zinc-800 p-1 hover:bg-zinc-700" title="Zoom In">
                    <ZoomIn className="h-3.5 w-3.5" />
                  </button>
                  <button onClick={() => setImgZoom(1)} className="rounded bg-zinc-800 p-1 hover:bg-zinc-700" title="Fit">
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="flex flex-1 items-center justify-center overflow-auto bg-[#0b0d10] p-4">
                {selected.exists ? (
                  <img
                    src={`/api/asset?path=${encodeURIComponent(selected.file)}`}
                    alt={selected.name}
                    style={{ transform: `scale(${imgZoom})`, transformOrigin: 'center' }}
                    className="max-h-full rounded object-contain transition-transform"
                  />
                ) : (
                  <div className="text-xs text-red-400">Missing file: {selected.file}</div>
                )}
              </div>
            </div>
          ) : (
            <div className="flex h-full flex-col rounded border border-zinc-800 bg-[#14161a]">
              <div className="border-b border-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200">
                {selected.name}
              </div>
              <pre className="flex-1 overflow-auto bg-[#0b0d10] p-4 font-mono text-xs whitespace-pre-wrap text-zinc-300">
                {reportText || 'Loading report...'}
              </pre>
            </div>
          )}
        </main>

        {/* Right Panel: Collapsible Inspection & Details */}
        {!rightOpen ? (
          <div className="flex w-7 shrink-0 flex-col items-center border-l border-zinc-800 bg-[#14161a] py-2">
            <button onClick={() => setRightOpen(true)} title="Expand Details" className="text-zinc-400 hover:text-white">
              <ChevronLeft className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <aside className="flex w-72 shrink-0 flex-col border-l border-zinc-800 bg-[#14161a] text-xs">
            <div className="flex items-center justify-between border-b border-zinc-800 px-3 py-2 font-semibold uppercase tracking-wider text-zinc-400">
              <span>Inspection & Details</span>
              <button onClick={() => setRightOpen(false)} title="Collapse Details" className="text-zinc-400 hover:text-white">
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
            {selected && (
              <div className="space-y-2 p-3">
                <div className="rounded border border-zinc-800 bg-[#101216] p-2.5 space-y-1.5">
                  <div className="text-[10px] font-semibold uppercase text-zinc-500">Artifact</div>
                  <div className="font-medium text-zinc-200 break-all">{selected.name}</div>
                  <div className="grid grid-cols-2 gap-1 text-[11px]">
                    <span className="text-zinc-500">Type:</span>
                    <span className="font-mono text-zinc-300">{selected.type}</span>
                    <span className="text-zinc-500">Stage:</span>
                    <span className="text-zinc-300">{selected.stage}</span>
                    <span className="text-zinc-500">Size:</span>
                    <span className="font-mono text-zinc-300">
                      {selected.sizeBytes != null ? `${(selected.sizeBytes / 1024).toFixed(1)} KB` : 'Unavailable'}
                    </span>
                    <span className="text-zinc-500">Status:</span>
                    <span className={selected.exists ? 'text-emerald-400' : 'text-red-400'}>
                      {selected.exists ? 'Available' : 'Missing'}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}
