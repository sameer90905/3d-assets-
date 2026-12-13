import React, { useEffect, useRef, useState } from 'react';
import { Plus, Trash2, CheckCircle2, AlertTriangle, Lock, Upload, Sparkles } from 'lucide-react';
import { DecompositionCanvas, type DecompComponent } from './DecompositionCanvas';

interface CharProject {
  id: string;
  name: string;
  artStyle: string;
  targetHeightMm: number;
  engine: string;
  references: Array<{ id: string; filename: string; angle: string }>;
  analysis: { visible: string[]; inferred: string[]; unknown: string[] } | null;
  decomposition: {
    version: number;
    status: 'draft' | 'changes_requested' | 'approved';
    readyForDesign: boolean;
    components: DecompComponent[];
  };
}

export function DecompositionStudio() {
  const [projects, setProjects] = useState<CharProject[]>([]);
  const [activeId, setActiveId] = useState<string>(() => localStorage.getItem('anandara_decomp_projectId') || '');
  const [selectedCompId, setSelectedCompId] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newStyle, setNewStyle] = useState('Anime Stylized');
  const [newHeight, setNewHeight] = useState('1780');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function refresh() {
    const r = await fetch('/api/char-projects');
    const d = await r.json();
    const list: CharProject[] = d.projects || [];
    setProjects(list);
    if (!activeId && list[0]) setActiveId(list[0].id);
  }

  useEffect(() => {
    if (activeId) localStorage.setItem('anandara_decomp_projectId', activeId);
  }, [activeId]);

  useEffect(() => {
    refresh();
  }, []);

  const project = projects.find((p) => p.id === activeId) || projects[0];
  const components = project?.decomposition?.components || [];
  const selectedComp = components.find((c) => c.component_id === selectedCompId) || components[0];

  async function handleCreate() {
    if (!newName.trim()) return;
    setError(null);
    const r = await fetch('/api/char-projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newName, artStyle: newStyle, targetHeightMm: Number(newHeight), engine: 'UE5.5' }),
    });
    const d = await r.json();
    if (!r.ok) return setError(d.error);
    setNewName('');
    await refresh();
    setActiveId(d.project.id);
  }

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !project) return;
    setError(null);
    const reader = new FileReader();
    reader.onload = async () => {
      const r = await fetch(`/api/char-projects/${project.id}/references`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename: file.name, data: reader.result, angle: 'front' }),
      });
      const d = await r.json();
      if (!r.ok) return setError(d.error);
      await refresh();
    };
    reader.readAsDataURL(file);
  }

  async function handleAnalyze() {
    if (!project) return;
    const r = await fetch(`/api/char-projects/${project.id}/analyze`, { method: 'POST' });
    const d = await r.json();
    if (!r.ok) return setError(d.error);
    await refresh();
  }

  async function saveDecomp(nextComps: DecompComponent[], status?: string, feedbackNote?: string) {
    if (!project) return;
    const r = await fetch(`/api/char-projects/${project.id}/decomposition`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ components: nextComps, status, feedbackNote }),
    });
    if (r.ok) await refresh();
  }

  const latestRef = project?.references?.[project.references.length - 1];
  const refUrl = latestRef
    ? `/api/char-projects/${project.id}/references/${encodeURIComponent(latestRef.filename)}`
    : null;

  return (
    <div className="grid h-full grid-cols-1 gap-3 lg:grid-cols-12">
      {/* Left: Create & Component List */}
      <div className="flex flex-col gap-3 overflow-y-auto rounded border border-zinc-800 bg-[#14161a] p-3 text-xs lg:col-span-3">
        <div className="font-semibold uppercase tracking-wider text-zinc-400">New Character Project</div>
        <div className="space-y-1.5">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Character name (e.g. Character 002)"
            className="w-full rounded border border-zinc-700 bg-[#0f1115] px-2 py-1 text-xs"
          />
          <div className="grid grid-cols-2 gap-1.5">
            <input value={newStyle} onChange={(e) => setNewStyle(e.target.value)} className="rounded border border-zinc-700 bg-[#0f1115] px-2 py-1 text-xs" />
            <input value={newHeight} onChange={(e) => setNewHeight(e.target.value)} className="rounded border border-zinc-700 bg-[#0f1115] px-2 py-1 text-xs" />
          </div>
          <button onClick={handleCreate} className="w-full rounded bg-blue-600 py-1 font-medium text-white hover:bg-blue-500">
            Create Character
          </button>
        </div>

        {error && <div className="rounded bg-red-950/60 p-2 text-[11px] text-red-300">{error}</div>}

        {project && (
          <>
            <div className="border-t border-zinc-800 pt-2">
              <div className="mb-1 flex items-center justify-between font-medium text-zinc-300">
                <span>Project: {project.name}</span>
                <span className="font-mono text-[10px] text-zinc-500">v{project.decomposition.version}</span>
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded border border-dashed border-zinc-700 bg-[#0f1115] py-2 text-[11px] text-zinc-300 hover:border-blue-500"
              >
                <Upload className="h-3.5 w-3.5" /> Upload Reference (PNG/JPG/WebP)
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  handleUpload(e);
                  e.target.value = '';
                }}
                className="hidden"
              />
              <button
                onClick={handleAnalyze}
                disabled={project.references.length === 0}
                className="mt-2 flex w-full items-center justify-center gap-1.5 rounded bg-amber-600 py-1.5 font-medium text-white hover:bg-amber-500 disabled:opacity-40"
              >
                <Sparkles className="h-3.5 w-3.5" /> Analyze & Decompose
              </button>
            </div>

            <div className="border-t border-zinc-800 pt-2">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="font-semibold text-zinc-400">Components ({components.length})</span>
                <button
                  onClick={() =>
                    saveDecomp([
                      ...components,
                      {
                        component_id: `comp_${Date.now()}`,
                        component_name: 'New Component',
                        component_category: 'accessory',
                        parent_component: 'torso',
                        description: 'User-added component',
                        bounding_region: [[0.45, 0.45], [0.55, 0.45], [0.55, 0.55], [0.45, 0.55]],
                        confidence: 1.0,
                        modelling_priority: components.length + 1,
                        review_status: 'draft',
                      },
                    ])
                  }
                  className="flex items-center gap-0.5 rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-200"
                >
                  <Plus className="h-3 w-3" /> Add
                </button>
              </div>
              <div className="space-y-1">
                {components.map((c) => (
                  <div
                    key={c.component_id}
                    className={`flex items-center justify-between rounded px-2 py-1 ${
                      selectedComp?.component_id === c.component_id ? 'bg-blue-600/25 text-white' : 'hover:bg-zinc-800'
                    }`}
                  >
                    <button onClick={() => setSelectedCompId(c.component_id)} className="truncate text-left">
                      {c.component_name}
                    </button>
                    <button
                      onClick={() => saveDecomp(components.filter((x) => x.component_id !== c.component_id))}
                      className="text-zinc-500 hover:text-red-400"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Center: Decomposition Canvas */}
      <div className="lg:col-span-6">
        <DecompositionCanvas
          imageUrl={refUrl}
          components={components}
          selectedId={selectedComp?.component_id || null}
          onSelect={setSelectedCompId}
        />
      </div>

      {/* Right: Approval & Production Gate */}
      <div className="flex flex-col gap-3 rounded border border-zinc-800 bg-[#14161a] p-3 text-xs lg:col-span-3">
        <div className="font-semibold uppercase tracking-wider text-zinc-400">Decomposition Approval</div>
        {project && (
          <>
            <div className="rounded border border-zinc-800 bg-[#101216] p-2">
              <div>Status: <strong className="uppercase text-blue-300">{project.decomposition.status}</strong></div>
              <div className="mt-1 flex items-center gap-1 text-[11px] text-zinc-400">
                <Lock className="h-3 w-3" />
                {project.decomposition.readyForDesign
                  ? 'Approved — Ready for Design Sheets'
                  : 'Locked — Approval required before 3D'}
              </div>
            </div>
            <textarea
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder="Correction notes for Antigravity..."
              rows={3}
              className="w-full rounded border border-zinc-700 bg-[#0f1115] p-2 text-xs"
            />
            <button
              onClick={() => saveDecomp(components, 'approved')}
              disabled={components.length === 0}
              className="flex items-center justify-center gap-1.5 rounded bg-emerald-700 py-1.5 font-medium text-white hover:bg-emerald-600 disabled:opacity-40"
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> APPROVE DECOMPOSITION
            </button>
            <button
              onClick={() => saveDecomp(components, 'changes_requested', feedback)}
              disabled={components.length === 0}
              className="flex items-center justify-center gap-1.5 rounded bg-amber-700 py-1.5 font-medium text-white hover:bg-amber-600 disabled:opacity-40"
            >
              <AlertTriangle className="h-3.5 w-3.5" /> REQUEST CHANGES
            </button>
          </>
        )}
      </div>
    </div>
  );
}
