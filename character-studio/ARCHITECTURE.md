# ANANDARA Character Studio — Architecture

## Modules
- **Frontend (`src/`):** React 19, TypeScript, Tailwind CSS v4, Three.js + React Three Fiber (`GLTFLoader`, `OrbitControls`, `Grid`).
  - `src/types.ts`: Shared TypeScript domain models (`StudioProject`, `CharacterAsset`, `CharacterComponent`, `QaMetrics`, `ApprovalStatus`).
  - `src/components/ModelViewer3D.tsx`: Interactive GLB viewer with camera presets (`persp`, `front`, `back`, `left`, `right`), wireframe toggle, grid/axes, bounding-box dimensions, mesh selection, and per-mesh visibility toggles.
  - `src/components/ImageCompare.tsx`: Side-by-side and interactive before/after slider with zoom.
  - `src/components/QaDashboard.tsx`: Verified geometry/UV metrics and markdown QA report viewer.
  - `src/App.tsx`: Project/Character selector, Component Manager, Input/Output 3D workspace, and Approval Workflow.
- **Local Backend (`server/index.mjs`):** Zero-dependency Node.js HTTP server (`port 3001`).
  - Confines all `/api/asset` reads strictly to `D:\ANANDARA_ENGINE` with extension allowlisting (`.glb`, `.png`, `.jpg`, `.jpeg`, `.md`, `.blend`).
  - Persists project & approval state to `data/projects.json` without modifying source assets.
- **Future Adapter Boundary:** Browser code never connects directly to Sculta MCP. Future automated geometry generation will be routed through a controlled backend adapter in `server/`.
