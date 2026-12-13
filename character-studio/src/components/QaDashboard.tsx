import React, { useEffect, useState } from 'react';
import type { CharacterComponent } from '../types';

export function QaDashboard({ component }: { component: CharacterComponent }) {
  const [reportText, setReportText] = useState<string | null>(null);

  useEffect(() => {
    setReportText(null);
    if (!component.qa.reportFile) return;
    fetch(`/api/asset?path=${encodeURIComponent(component.qa.reportFile)}`)
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then(setReportText)
      .catch(() => setReportText('Report file unavailable.'));
  }, [component.id, component.qa.reportFile]);

  const rows: Array<[string, string]> = [
    ['Vertices', component.qa.vertices?.toLocaleString() ?? 'Unavailable'],
    ['Faces', component.qa.faces?.toLocaleString() ?? 'Unavailable'],
    ['Triangles', component.qa.triangles?.toLocaleString() ?? 'Unavailable'],
    [
      'Watertight',
      component.qa.watertight === null ? 'Unavailable' : component.qa.watertight ? 'PASS (WT=ok)' : 'FAIL',
    ],
    [
      'Normals',
      component.qa.normalsOk === null ? 'Unavailable' : component.qa.normalsOk ? 'PASS' : 'FAIL',
    ],
    ['Boundary Edges', component.qa.boundaryEdges?.toString() ?? 'Unavailable'],
    ['UV Max Stretch', component.qa.uvStretchMax?.toFixed(3) ?? 'Unavailable'],
    ['UV Inversions', component.qa.uvInversions?.toString() ?? 'Unavailable'],
    [
      'Output Size',
      component.outputFile?.sizeBytes != null
        ? `${(component.outputFile.sizeBytes / 1024).toFixed(1)} KB`
        : 'Unavailable',
    ],
  ];

  return (
    <div className="flex flex-col gap-3 rounded border border-zinc-800 bg-[#16181d] p-3 text-xs">
      <div className="font-semibold uppercase tracking-wider text-zinc-400">
        QA Metrics — {component.name} ({component.version})
      </div>
      <div className="grid grid-cols-3 gap-2">
        {rows.map(([k, v]) => (
          <div key={k} className="rounded border border-zinc-800 bg-[#111317] px-2.5 py-1.5">
            <div className="text-[10px] text-zinc-500">{k}</div>
            <div
              className={`font-mono text-xs ${
                v === 'Unavailable'
                  ? 'text-zinc-500'
                  : v.startsWith('PASS')
                  ? 'text-emerald-400'
                  : 'text-zinc-200'
              }`}
            >
              {v}
            </div>
          </div>
        ))}
      </div>
      {reportText && (
        <div className="max-h-48 overflow-y-auto rounded border border-zinc-800 bg-[#101216] p-2.5 font-mono text-[11px] whitespace-pre-wrap text-zinc-300">
          {reportText}
        </div>
      )}
    </div>
  );
}
